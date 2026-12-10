import React from 'react';
import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { createAuthSession } from '../authSession';
import { fetch as expoFetch } from 'expo/fetch';
import ProfileScreen from '@/app/buyer/(tabs)/profile';
import ForgotPasswordScreen from '@/app/(auth)/forgot-password';
import EditProfileScreen from '@/app/buyer/(private)/edit-profile';
import AccountSettingsScreen from '@/app/buyer/(private)/account-settings';
import DeleteAccountScreen from '@/app/buyer/(private)/delete-account';
import EditBusinessScreen from '@/app/seller/edit-profile';
import { SellerEntry } from '@/components/seller/SellerEntry';
import { productService } from '../api/productService';
import { orderService } from '../api/orderService';
import { ApiError } from '../api/errors';
import { httpClient } from '../api/httpClient';
import { devicePushService } from '../api/devicePushService';
import type { ProductResponse } from '@/types/api';
import type { OrderPr27 } from '../api/orderContractsPr27';
import { productMetadata } from '../__fixtures__/product';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-crypto', () => ({
  randomUUID: () => '12345678-1234-4123-8123-123456789012',
  getRandomBytesAsync: async (length: number) => new Uint8Array(length).fill(31),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_algorithm: string, value: string) => jest.requireActual<typeof import('node:crypto')>('node:crypto')
    .createHash('sha256').update(value).digest('hex'),
}));
jest.mock('expo/fetch', () => ({ fetch: jest.fn((...args: Parameters<typeof fetch>) => globalThis.fetch(...args)) }));
const mockNavigate = jest.fn();
const mockPush = jest.fn();
const mockDismissTo = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate, dismissTo: mockDismissTo, back: mockBack, replace: mockReplace, canGoBack: mockCanGoBack }),
  useFocusEffect: (callback: () => void | (() => void)) => jest.requireActual<typeof React>('react').useEffect(callback, [callback]),
}));
jest.mock('@/navigation/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'fixture-device-only',
  isAvailableAsync: jest.fn(), getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
}));

const valid = {
  accessToken: 'synthetic.aws.token', expiresIn: 3600, tokenType: 'Bearer',
  refreshToken: 'synthetic.refresh.fixture', sessionId: 'synthetic-session',
  user: { id: 'synthetic-mongo-id', roles: ['Buyer'], accountStatus: 'Active' },
};
const secure = jest.mocked(SecureStore);
const origin = 'https://3.129.142.54.nip.io'; // All requests in this suite are intercepted by fetch fixtures.
const identity = { id: valid.user.id, email: 'fixture@uttt.edu.mx', displayName: 'Identity fixture', roles: ['Buyer'], accountStatus: 'Active' };
const profile = { id: valid.user.id, email: identity.email, displayName: 'Profile fixture', phone: null, avatarUrl: null, roles: ['Buyer'] };
const expectedUser = { id: valid.user.id, role: 'buyer', fullName: profile.displayName, email: identity.email, accountStatus: 'Active', phone: null, avatar: null };

describe('Login real del cliente/contrato/contexto con fetch y SecureStore simulados', () => {
  const previous = process.env.EXPO_PUBLIC_API_BASE_URL;
  let storedToken: string | null;
  let storedPair: { raw: string; accessToken: string } | undefined;
  let transport: jest.SpyInstance<ReturnType<typeof fetch>, Parameters<typeof fetch>>;
  beforeEach(() => {
    jest.clearAllMocks(); storedToken = null; storedPair = undefined;
    const journal = new Map<string, string>();
    process.env.EXPO_PUBLIC_API_BASE_URL = origin;
    secure.isAvailableAsync.mockResolvedValue(true);
    secure.getItemAsync.mockImplementation(async (key) => key === 'uttgo.aws.jwt' ?
      (storedPair && storedPair.accessToken === storedToken ? storedPair.raw : storedToken) : journal.get(key) ?? null);
    secure.setItemAsync.mockImplementation(async (key, token) => {
      if (key !== 'uttgo.aws.jwt') { journal.set(key, token); return; }
      storedPair = token.startsWith('{') ? { raw: token, accessToken: (JSON.parse(token) as { accessToken: string }).accessToken } : undefined;
      storedToken = storedPair?.accessToken ?? token;
    });
    secure.deleteItemAsync.mockImplementation(async (key) => { if (key === 'uttgo.aws.jwt') storedToken = null; else journal.delete(key); });
    transport = jest.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const path = String(url);
      if (path.endsWith('/auth/logout')) return new Response(null, { status: 204 });
      const body = path.endsWith('/auth/login') ? valid : path.endsWith('/auth/me') ? identity : path.endsWith('/users/me') ? profile : null;
      return new Response(JSON.stringify(body), { status: body ? 200 : 404 });
    });
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL; else process.env.EXPO_PUBLIC_API_BASE_URL = previous;
    jest.restoreAllMocks();
  });

  const getStoredPair = () => JSON.parse(storedPair?.raw ?? 'null') as typeof valid | null;
  const unauthorized = (code = 'UNAUTHORIZED') => Response.json({ correlationId: 'fixture', status: 401, code, message: 'fixture' }, { status: 401 });
  const credentialFields = ({ accessToken, refreshToken, sessionId }: typeof valid) => ({ accessToken, refreshToken, sessionId });

  test('dos rotaciones, restauración, logout 204 y rechazo de credenciales anteriores (protocolo simulado)', async () => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    const pairs = [valid, { ...valid, accessToken: 'fixture.access.1', refreshToken: 'fixture.refresh.1' },
      { ...valid, accessToken: 'fixture.access.2', refreshToken: 'fixture.refresh.2' }];
    let step = 0, expire = true, revoked = false;
    const observed: number[] = [];
    transport.mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      const bearer = new Headers(init?.headers).get('authorization');
      if (path.endsWith('/refresh')) {
        const token = (JSON.parse(String(init?.body)) as { refreshToken: string }).refreshToken;
        expect(bearer).toBeNull();
        if (revoked || token !== pairs[step].refreshToken || step === 2) return unauthorized();
        expire = false;
        return Response.json(pairs[++step]);
      }
      if (path.endsWith('/logout')) {
        if (bearer !== `Bearer ${pairs[step].accessToken}`) return unauthorized();
        expect(init?.body).toBeUndefined();
        revoked = true; observed.push(204);
        return new Response(null, { status: 204 });
      }
      return revoked || expire || bearer !== `Bearer ${pairs[step].accessToken}` ? unauthorized() :
        Response.json(path.endsWith('/auth/me') ? identity : profile);
    });
    await expect(session.refreshProfile()).resolves.toEqual(expectedUser);
    expect(getStoredPair()).toMatchObject(credentialFields(pairs[1]));
    const replay = () => fetch(`${origin}/api/v1/auth/refresh`, { method: 'POST', body: JSON.stringify({ refreshToken: valid.refreshToken }) });
    expect((await replay()).status).toBe(401);
    expire = true;
    await expect(session.refreshProfile()).resolves.toEqual(expectedUser);
    expect(getStoredPair()).toMatchObject(credentialFields(pairs[2]));
    session.cancelPendingOperations();
    const reopened = createAuthSession();
    await expect(reopened.restore()).resolves.toEqual(expectedUser);
    await reopened.logout();
    expect(observed).toEqual([204]);
    expect(getStoredPair()).toBeNull();
    expect((await fetch(`${origin}/api/v1/auth/me`, { headers: { Authorization: `Bearer ${pairs[2].accessToken}` } })).status).toBe(401);
    expect((await fetch(`${origin}/api/v1/auth/refresh`, { method: 'POST', body: JSON.stringify({ refreshToken: pairs[2].refreshToken }) })).status).toBe(401);
  });

  test('caducidad y dos lecturas concurrentes comparten una rotación; PATCH no se reintenta', async () => {
    const session = createAuthSession();
    transport.mockResolvedValueOnce(Response.json({ ...valid, expiresIn: 1 }));
    await session.login(identity.email, 'fixture-password');
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 2000);
    const next = { ...valid, accessToken: 'fixture.access.next', refreshToken: 'fixture.refresh.next' };
    let rotations = 0, writes = 0;
    transport.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.endsWith('/refresh')) { rotations++; return Response.json(next); }
      if (init?.method === 'PATCH') { writes++; return unauthorized(); }
      expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${next.accessToken}`);
      return Response.json(path.endsWith('/auth/me') ? identity : profile);
    });
    await Promise.all([session.revalidateOnForeground(), session.refreshProfile()]);
    expect(rotations).toBe(1);
    await expect(session.refreshProfile({ displayName: 'Fixture' })).rejects.toMatchObject({ status: 401 });
    expect(writes).toBe(1);
    expect(rotations).toBe(1);
    expect(getStoredPair()).toMatchObject(credentialFields(next));
    now.mockRestore();
  });

  test.each(['network', 403, 429, 401] as const)('refresh %s conserva la sesión salvo rechazo definitivo', async (failure) => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    const notice = jest.fn(); session.subscribeInvalidation(notice);
    transport.mockImplementation(async (url) => {
      if (!String(url).endsWith('/refresh')) return unauthorized();
      if (failure === 'network') throw new Error('fixture connectivity');
      return failure === 401 ? unauthorized() : Response.json({}, { status: failure });
    });
    await expect(session.refreshProfile()).rejects.toMatchObject(failure === 'network' ? { kind: 'network' } : { status: failure });
    expect(storedToken).toBe(failure === 401 ? null : valid.accessToken);
    expect(notice.mock.calls).toEqual(failure === 401 ? [['unauthorized']] : []);
  });

  test.each(['access', 'refresh'] as const)('SESSION_REPLACED explícito en %s invalida y no permite otra renovación', async (kind) => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    const notice = jest.fn(); session.subscribeInvalidation(notice);
    transport.mockImplementation(async (url) => unauthorized(kind === 'access' || String(url).endsWith('/refresh') ? 'SESSION_REPLACED' : 'UNAUTHORIZED'));
    await expect(session.refreshProfile()).rejects.toMatchObject({ code: 'SESSION_REPLACED' });
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
    expect(notice.mock.calls).toEqual([['replaced']]);
    expect(transport.mock.calls.filter(([url]) => String(url).endsWith('/refresh'))).toHaveLength(kind === 'access' ? 0 : 1);
    expect(storedToken).toBeNull();
  });

  test.each(['logout', 'login'] as const)('respuesta de rotación de A no reabre o sobrescribe tras %s', async (action) => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    let finish!: (response: Response) => void, ready!: () => void;
    const started = new Promise<void>((resolve) => { ready = resolve; });
    const other = { ...identity, id: 'fixture-other-id', email: 'other@uttt.edu.mx' };
    const second = { ...valid, accessToken: 'fixture.access.other', refreshToken: 'fixture.refresh.other', user: other };
    const late = { ...valid, accessToken: 'fixture.access.late', refreshToken: 'fixture.refresh.late' };
    transport.mockImplementation(async (url, init) => {
      const path = String(url);
      if (path.endsWith('/refresh')) return new Promise<Response>((resolve) => { finish = resolve; ready(); });
      if (path.endsWith('/logout')) {
        expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${late.accessToken}`);
        return new Response(null, { status: 204 });
      }
      if (path.endsWith('/login')) return Response.json(second);
      if (new Headers(init?.headers).get('authorization') !== `Bearer ${second.accessToken}`) return unauthorized();
      return Response.json(path.endsWith('/auth/me') ? other : { ...profile, ...other });
    });
    const renewing = expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'cancelled' });
    await started;
    const switching = action === 'logout' ? session.logout() : session.login(other.email, 'fixture-password');
    if (action === 'login') await switching;
    finish(Response.json(late));
    await Promise.all([switching, renewing]);
    expect(storedToken).toBe(action === 'login' ? second.accessToken : null);
  });

  test('fallo de almacenamiento tras rotación confirmada retira la pareja consumida', async () => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    transport.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(Response.json({ ...valid, refreshToken: 'fixture.refresh.next' }));
    secure.setItemAsync.mockRejectedValueOnce(new Error('storage fixture'));
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'storage' });
    expect(storedToken).toBeNull();
    await expect(createAuthSession().restore()).resolves.toBeNull();
  });

  test('login sin refreshToken se rechaza antes de abrir sesión', async () => {
    transport.mockResolvedValueOnce(Response.json({ ...valid, refreshToken: undefined }));
    await expect(createAuthSession().login(identity.email, 'fixture-password')).rejects.toMatchObject({ kind: 'invalid_response' });
    expect(storedToken).toBeNull();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  test('FCM registra con el access renovado y desvincula esa cuenta al cerrar sesión', async () => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    jest.spyOn(devicePushService, 'isSupported').mockReturnValue(true);
    jest.spyOn(devicePushService, 'permission').mockResolvedValue('granted');
    const sync = jest.spyOn(devicePushService, 'sync').mockResolvedValue('registered');
    const unlink = jest.spyOn(devicePushService, 'unregister').mockResolvedValue(true);
    const next = { ...valid, accessToken: 'fixture.push.access', refreshToken: 'fixture.push.refresh' };
    transport.mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(Response.json(next));
    await expect(session.syncOrderPush(false, 'fixture-fcm-token')).resolves.toBe('registered');
    expect(sync).toHaveBeenCalledTimes(1);
    expect(sync).toHaveBeenCalledWith(identity.id, next.accessToken, 'fixture-fcm-token', expect.any(Function));
    await expect(session.logout()).resolves.toEqual({ revocationPending: false });
    expect(unlink).toHaveBeenCalledWith(next.accessToken, identity.id);
  });

  test('cambio de cuenta intenta desvincular con A antes de iniciar B, incluso si el DELETE no se confirma', async () => {
    const session = createAuthSession();
    await session.login(identity.email, 'fixture-password');
    const unlink = jest.spyOn(devicePushService, 'unregister').mockResolvedValue(false);
    const other = { ...identity, id: 'fixture-other-id', email: 'other@uttt.edu.mx' };
    transport.mockClear();
    transport.mockResolvedValueOnce(Response.json({ ...valid, user: other }))
      .mockResolvedValueOnce(Response.json(other)).mockResolvedValueOnce(Response.json({ ...profile, ...other }));
    await expect(session.login(other.email, 'fixture-password')).resolves.toMatchObject({ id: other.id });
    expect(unlink).toHaveBeenCalledWith(valid.accessToken, identity.id);
    expect(unlink.mock.invocationCallOrder[0]).toBeLessThan(transport.mock.invocationCallOrder[0]);
  });

  test('login HTTPS valida Buyer/Active y almacena ambas credenciales antes de autenticar', async () => {
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { expect(await result.current.login(' Fixture@UTTT.EDU.MX ', 'synthetic-password')).toEqual({ success: true }); });
    expect(transport).toHaveBeenCalledTimes(3);
    expect(transport).toHaveBeenCalledWith(`${origin}/api/v1/auth/login`, expect.objectContaining({
      method: 'POST', body: JSON.stringify({ email: 'fixture@uttt.edu.mx', password: 'synthetic-password' }), redirect: 'error',
    }));
    expect(secure.setItemAsync).toHaveBeenCalledWith('uttgo.aws.jwt', expect.any(String), { keychainAccessible: 'fixture-device-only' });
    expect(JSON.parse(storedPair!.raw)).toMatchObject({ accessToken: valid.accessToken, refreshToken: valid.refreshToken, sessionId: valid.sessionId, origin, accountId: valid.user.id });
    expect(storedToken).toBe(valid.accessToken);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual(expectedUser);
    expect(transport).toHaveBeenCalledWith(`${origin}/api/v1/auth/me`, expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${valid.accessToken}` }) }));
    expect(transport).toHaveBeenCalledWith(`${origin}/api/v1/users/me`, expect.objectContaining({ headers: expect.objectContaining({ Authorization: `Bearer ${valid.accessToken}` }) }));
    expect(JSON.stringify(secure.setItemAsync.mock.calls)).not.toContain('synthetic-password');
  });

  test.each(['SESSION_REPLACED', 'UNAUTHORIZED'])('restauración reconoce %s y muestra el motivo correcto', async (code) => {
    storedToken = valid.accessToken;
    transport.mockResolvedValueOnce(Response.json({ code, status: 401, correlationId: 'fixture', message: 'backend fixture' }, { status: 401 }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(storedToken).toBeNull());
    expect(result.current.invalidationRevision).toBe(1);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionError).toBe(code === 'SESSION_REPLACED' ? 'Tu sesión se cerró porque se inició sesión en otro dispositivo.' : 'Tu sesión dejó de ser válida. Inicia sesión nuevamente.');
  });

  test('el rechazo explícito de A cancela transportes vigentes y no afecta un login B', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    const replaced = () => Response.json({ code: 'SESSION_REPLACED', status: 401, correlationId: 'fixture', message: 'backend fixture' }, { status: 401 });
    let staleSignal: AbortSignal | null | undefined;
    let finish!: (r: Response) => void;
    transport.mockImplementationOnce((_url, options) => { staleSignal = options?.signal; return new Promise((resolve) => { finish = resolve; }); });
    const stale = httpClient.request('/api/v1/auth/me', { token: valid.accessToken }).catch((error: unknown) => error);
    transport.mockResolvedValueOnce(replaced());
    await act(async () => {
      await expect(httpClient.request('/api/v1/auth/me', { token: valid.accessToken })).rejects.toMatchObject({ code: 'SESSION_REPLACED' });
    });
    expect(result.current.sessionError).toBe('Tu sesión se cerró porque se inició sesión en otro dispositivo.');
    expect(staleSignal?.aborted).toBe(true);
    const b = { ...identity, id: 'another-account', email: 'other@uttt.edu.mx' };
    transport.mockResolvedValueOnce(Response.json({ ...valid, accessToken: 'fixture.b.jwt', sessionId: 'fixture-b-session', user: b }))
      .mockResolvedValueOnce(Response.json(b)).mockResolvedValueOnce(Response.json({ ...profile, id: b.id, email: b.email }));
    await act(async () => { expect((await result.current.login(b.email, 'fixture-password')).success).toBe(true); });
    await act(async () => { finish(replaced()); expect(await stale).toMatchObject({ kind: 'cancelled' }); });
    expect(result.current.user?.id).toBe(b.id);
    expect(storedToken).toBe('fixture.b.jwt');
    expect(result.current.invalidationRevision).toBe(1);
    expect(JSON.parse(storedPair!.raw)).toMatchObject({ sessionId: 'fixture-b-session', accountId: b.id });
  });

  test('logout individual usa el JWT capturado y no despacha logout con el de B', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    let finish!: (response: Response) => void;
    transport.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    let logout!: ReturnType<typeof result.current.logout>;
    await act(async () => { logout = result.current.logout(); });
    await waitFor(() => expect(finish).toBeDefined());
    expect(transport).toHaveBeenLastCalledWith(`${origin}/api/v1/auth/logout`, expect.objectContaining({
      method: 'POST', headers: expect.objectContaining({ Authorization: `Bearer ${valid.accessToken}` }),
    }));
    let login!: ReturnType<typeof result.current.login>;
    await act(async () => { login = result.current.login(identity.email, 'fixture-password'); });
    transport.mockResolvedValueOnce(Response.json({ ...valid, accessToken: 'fixture.b.jwt', sessionId: 'fixture-session-b' }));
    await act(async () => {
      finish(Response.json({ status: 401, code: 'SESSION_REPLACED', correlationId: 'fixture', message: 'fixture' }, { status: 401 }));
      await logout;
      expect(await login).toMatchObject({ success: true });
    });
    expect(storedToken).toBe('fixture.b.jwt');
    expect(transport.mock.calls.filter(([url]) => String(url).endsWith('/auth/logout'))).toHaveLength(1);
  });

  test.each([['Buyer'], ['Seller'], ['Buyer', 'Seller']].map(roles => ({ roles })))('baja propia en la fábrica normal ($roles): exige contraseña y nunca permite elegir otra cuenta', async ({ roles }) => {
    storedToken = valid.accessToken;
    const body = (url: string) => url.endsWith('/auth/me') ? { ...identity, roles } : { ...profile, roles };
    const wire = jest.mocked(expoFetch);
    const reply = async (url: unknown) => String(url).endsWith('/auth/login')
      ? new Response(JSON.stringify({ code: 'INVALID_CREDENTIALS' }), { status: 401 })
      : new Response(JSON.stringify(body(String(url))), { status: 200 });
    transport.mockImplementation(reply);
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect({ status: result.current.status, error: result.current.sessionError, enabled: result.current.deletionEnabled }).toEqual({ status: 'authenticated', error: undefined, enabled: true }));
    await expect(result.current.reauthenticateDeletion('another-account', identity.email, 'fixture-password')).rejects.toMatchObject({ reason: 'permit' });
    expect(wire.mock.calls.filter(([url]) => String(url).endsWith('/auth/login'))).toHaveLength(0);
    await expect(result.current.reauthenticateDeletion(identity.id, identity.email, 'fixture-password')).rejects.toThrow();
    expect(wire.mock.calls.filter(([url]) => String(url).endsWith('/auth/login'))).toHaveLength(1);
    expect(wire).toHaveBeenCalledWith(`${origin}/api/v1/auth/login`, expect.objectContaining({ method: 'POST' }));
    await expect(result.current.submitDeletion(identity.id)).rejects.toThrow();
    expect(storedToken).toBe(valid.accessToken);
  });

  test('el editor personal usa PATCH propio, valida el GET posterior y actualiza el contexto sin cerrar sesión', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.user).toEqual(expectedUser));
    const updated = { ...profile, displayName: 'Nuevo nombre', phone: '+521234567890' };
    const json = (data: object) => new Response(JSON.stringify(data), { status: 200 });
    await act(async () => {
      await expect(result.current.editOwnProfile(valid.user.id)).resolves.toMatchObject({ success: true, data: expectedUser });
      transport.mockResolvedValueOnce(json(identity)).mockResolvedValueOnce(json(profile)).mockResolvedValueOnce(json(updated))
        .mockResolvedValueOnce(json(identity)).mockResolvedValueOnce(json(updated));
      await expect(result.current.editOwnProfile(valid.user.id, { displayName: updated.displayName, phone: updated.phone })).resolves.toMatchObject({ success: true });
    });
    const writes = transport.mock.calls.filter(([, options]) => options?.method === 'PATCH');
    expect(writes).toHaveLength(1);
    expect(writes[0]).toEqual([`${origin}/api/v1/users/me`, expect.objectContaining({ body: JSON.stringify({ displayName: updated.displayName, phone: updated.phone }) })]);
    expect(transport.mock.calls.at(-1)?.[1]).toMatchObject({ method: 'GET', cache: 'no-store' });
    expect(result.current.user).toMatchObject({ fullName: updated.displayName, phone: updated.phone });
    expect(result.current.isAuthenticated).toBe(true);
  });

  test.each([403, 409])('PATCH personal %i conserva sesión y no confirma edición', async (status) => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    transport.mockResolvedValueOnce(new Response(JSON.stringify(identity), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(profile), { status: 200 })).mockResolvedValueOnce(new Response('{}', { status }));
    await act(async () => { await expect(result.current.editOwnProfile(valid.user.id, { displayName: 'Nuevo nombre' })).resolves.toMatchObject({ success: false }); });
    expect(result.current.user).toEqual(expectedUser);
    expect(storedToken).toBe(valid.accessToken);
  });

  test.each([true, false])('el perfil confirmado regresa a Perfil con historial=%s', async (canGoBack) => {
    storedToken = valid.accessToken;
    mockCanGoBack.mockReturnValue(canGoBack);
    let latest = profile;
    transport.mockImplementation(async (url, options) => {
      if (options?.method === 'PATCH') latest = { ...latest, displayName: 'Nombre actualizado' };
      return Response.json(String(url).endsWith('/auth/me') ? identity : latest);
    });
    const screen = await render(<AuthProvider><EditProfileScreen /><ProfileScreen /></AuthProvider>);
    const name = await screen.findByLabelText('Nombre completo');
    expect(name).toHaveDisplayValue(profile.displayName);
    expect(screen.getByLabelText('Correo institucional')).toHaveProp('editable', false);
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    await fireEvent.changeText(name, ' Nombre actualizado ');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Datos actualizados')).toBeOnTheScreen();
    expect(screen.getByText('Nombre actualizado')).toBeOnTheScreen();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'PATCH').map(([, options]) => options?.body))
      .toEqual([JSON.stringify({ displayName: 'Nombre actualizado' })]);
    expect(transport.mock.calls.at(-1)).toEqual([expect.stringMatching(/\/users\/me$/), expect.objectContaining({ method: 'GET' })]);
    await fireEvent.press(screen.getByRole('button', { name: 'Listo' }));
    if (canGoBack) {
      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(mockReplace).not.toHaveBeenCalled();
    } else {
      expect(mockReplace).toHaveBeenCalledWith('/buyer/profile');
      expect(mockBack).not.toHaveBeenCalled();
    }
  });

  test('tras el GET de confirmación Mi negocio muestra su nombre nuevo sin cambiar el perfil personal', async () => {
    storedToken = valid.accessToken;
    const roles = ['Buyer', 'Seller'];
    const seller = { sellerId: 'synthetic-seller-id', storeName: 'Negocio fixture', description: 'Descripción inicial', phone: '5551234567',
      status: 'Active', isActive: true, roles, createdAt: '2026-11-16T12:00:00Z', updatedAt: '2026-11-16T12:00:00Z' };
    const changed = { ...seller, storeName: 'Nombre nuevo del negocio' };
    let latest = seller;
    transport.mockImplementation(async (url, options) => {
      const path = String(url);
      if (path.endsWith('/sellers/me')) {
        if (options?.method === 'PATCH') latest = changed;
        return Response.json(latest);
      }
      return Response.json(path.endsWith('/auth/me') ? { ...identity, roles } : { ...profile, roles });
    });
    const screen = await render(<AuthProvider><EditBusinessScreen /><SellerEntry /><ProfileScreen /></AuthProvider>);
    const editor = await screen.findByLabelText('Nombre del negocio');
    await screen.findByRole('button', { name: 'Editar mi negocio' });
    await fireEvent.changeText(editor, changed.storeName);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Datos actualizados')).toBeOnTheScreen();
    expect(await screen.findByDisplayValue(changed.storeName)).toHaveProp('editable', false);
    expect(screen.getByText(profile.displayName)).toBeOnTheScreen();
    expect(transport.mock.calls.filter(([, options]) => options?.method === 'PATCH'))
      .toEqual([[expect.stringMatching(/\/sellers\/me$/), expect.objectContaining({ body: JSON.stringify({ storeName: changed.storeName }) })]]);
  });

  test.each([409, 503])('negocio: PATCH %i bloquea el reenvío hasta la reconsulta explícita', async (status) => {
    storedToken = valid.accessToken;
    const roles = ['Buyer', 'Seller'];
    const seller = { sellerId: 'synthetic-seller-id', storeName: 'Negocio fixture', description: 'Descripción inicial', phone: '5551234567',
      status: 'Active', isActive: true, roles, createdAt: '2026-11-16T12:00:00Z', updatedAt: '2026-11-16T12:00:00Z' };
    transport.mockImplementation(async (url, options) => {
      const path = String(url);
      if (options?.method === 'PATCH') return Response.json({}, { status });
      return Response.json(path.endsWith('/sellers/me') ? seller : path.endsWith('/auth/me') ? { ...identity, roles } : { ...profile, roles });
    });
    const screen = await render(<AuthProvider><EditBusinessScreen /></AuthProvider>);
    expect(await screen.findByLabelText('Nombre del negocio')).toHaveDisplayValue(seller.storeName);
    expect(screen.queryByLabelText('Correo institucional')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Descripción'), 'Otra descripción');
    const save = () => fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await save(); await save();
    const read = await screen.findByRole('button', { name: 'Volver a consultar datos' });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.queryByText('Datos actualizados')).toBeNull();
    await fireEvent.press(read);
    await waitFor(() => expect(screen.getByLabelText('Descripción')).toHaveDisplayValue(seller.description));
    const writes = transport.mock.calls.filter(([, options]) => options?.method === 'PATCH');
    expect(writes).toEqual([[expect.stringMatching(/\/sellers\/me$/), expect.objectContaining({ body: JSON.stringify({ description: 'Otra descripción' }) })]]);
  });

  test('la confirmación local de cierre no llama a la red ni elimina la sesión', async () => {
    storedToken = valid.accessToken;
    const screen = await render(<AuthProvider><ProfileScreen /><AccountSettingsScreen /><DeleteAccountScreen /></AuthProvider>);
    await screen.findByText(profile.displayName);
    transport.mockClear();
    secure.deleteItemAsync.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }));
    expect(mockPush).toHaveBeenCalledWith('/buyer/edit-profile');
    await fireEvent.press(screen.getByRole('button', { name: 'Configuración de cuenta' }));
    expect(mockPush).toHaveBeenCalledWith('/buyer/account-settings');
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
    expect(mockPush).toHaveBeenCalledWith('/buyer/delete-account');
    expect(screen.getByRole('button', { name: 'Entiendo y quiero eliminar mi cuenta' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Entiendo y quiero eliminar mi cuenta' }));
    expect(screen.getByLabelText('Contraseña')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Confirmar eliminación' })).toBeNull();
    expect(transport).not.toHaveBeenCalled();
    expect(secure.deleteItemAsync).not.toHaveBeenCalled();
    expect(storedToken).toBe(valid.accessToken);
    expect(screen.getByText(profile.displayName)).toBeOnTheScreen();
  });

  test.each([['Buyer'], ['Seller'], ['Buyer', 'Seller']].map(roles => ({ roles })))('Perfil ($roles) conserva accesos reales y retira filas decorativas', async ({ roles }) => {
    storedToken = valid.accessToken;
    transport.mockImplementation(async (url) => Response.json({ ...(String(url).endsWith('/auth/me') ? identity : profile), roles }));
    const view = await render(<AuthProvider><ProfileScreen /></AuthProvider>);
    await view.findByText(profile.displayName);
    for (const label of ['Tarjeta universitaria', 'Dirección de entrega', 'Ayuda y soporte', /N\/A/]) {
      expect(view.queryByText(label)).toBeNull();
    }
    const press = async (name: string) => fireEvent.press(view.getByRole('button', { name }));
    await press(roles.includes('Seller') ? 'Mi negocio' : 'Quiero vender');
    expect(mockNavigate).toHaveBeenCalledWith('/seller');
    if (roles.includes('Seller')) {
      await press('Pedidos recibidos');
      expect(mockNavigate).toHaveBeenCalledWith('/seller/orders');
    } else expect(view.queryByRole('button', { name: 'Pedidos recibidos' })).toBeNull();
    await press('Notificaciones');
    expect(mockNavigate).toHaveBeenCalledWith('/buyer/notifications');
    await press('Aviso de Privacidad');
    expect(mockPush).toHaveBeenCalledWith('/privacy-notice');
  });

  test('abrir recuperación desde un enlace directo no altera una sesión AWS activa', async () => {
    storedToken = valid.accessToken;
    mockCanGoBack.mockReturnValue(false);
    const view = await render(<AuthProvider><ProfileScreen /><ForgotPasswordScreen /></AuthProvider>);
    await view.findByText(profile.displayName);
    transport.mockClear(); secure.deleteItemAsync.mockClear(); secure.setItemAsync.mockClear();
    expect(view.getByRole('button', { name: 'Enviar enlace' })).toBeOnTheScreen();
    await fireEvent.press(view.getByRole('button', { name: 'Volver a iniciar sesión' }));
    expect(mockReplace).toHaveBeenCalledWith('/login');
    expect(transport).not.toHaveBeenCalled();
    expect(secure.deleteItemAsync).not.toHaveBeenCalled();
    expect(secure.setItemAsync).not.toHaveBeenCalled();
    expect(storedToken).toBe(valid.accessToken);
  });

  test('PATCH personal con 401 en la sesión vigente invalida el perfil y elimina su token', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    transport.mockResolvedValueOnce(Response.json(identity)).mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(Response.json({}, { status: 401 }));
    await act(async () => { await expect(result.current.editOwnProfile(valid.user.id, { displayName: 'Nuevo nombre' })).resolves.toMatchObject({ success: false }); });
    expect(result.current.user).toBeNull();
    expect(storedToken).toBeNull();
  });

  test('una respuesta PATCH tardía no modifica ni invalida la cuenta que acaba de iniciar sesión', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    let finish!: (response: Response) => void;
    const response = new Promise<Response>((resolve) => { finish = resolve; });
    transport.mockResolvedValueOnce(Response.json(identity)).mockResolvedValueOnce(Response.json(profile)).mockReturnValueOnce(response);
    let pending!: ReturnType<typeof result.current.editOwnProfile>;
    await act(async () => { pending = result.current.editOwnProfile(valid.user.id, { displayName: 'Nombre tardío' }); });
    await waitFor(() => expect(transport.mock.calls.at(-1)?.[1]?.method).toBe('PATCH'));
    await act(async () => { await result.current.logout(); });
    const second = { ...identity, id: 'second-fixture', email: 'second@uttt.edu.mx' };
    const secondToken = 'second.synthetic.token';
    transport.mockResolvedValueOnce(Response.json({ ...valid, accessToken: secondToken, user: { ...valid.user, id: second.id } }))
      .mockResolvedValueOnce(Response.json(second)).mockResolvedValueOnce(Response.json({ ...profile, id: second.id, email: second.email }));
    await act(async () => { await expect(result.current.login(second.email, 'synthetic-password')).resolves.toMatchObject({ success: true }); });
    await act(async () => {
      finish(Response.json({}, { status: 401 }));
      await expect(pending).resolves.toMatchObject({ success: false });
    });
    expect(result.current.user).toMatchObject({ id: second.id, fullName: profile.displayName });
    expect(storedToken).toBe(secondToken);
  });

  test('factory real restaurada expone contrato seller completo y consulta Active con mismo JWT, sin POST', async () => {
    storedToken = valid.accessToken;
    const seller = { sellerId: 'synthetic-seller-id', storeName: 'Negocio fixture', description: 'Comida del campus fixture', phone: '5551234567',
      status: 'Active', isActive: true, roles: ['Buyer', 'Seller'], createdAt: '2026-11-16T12:00:00Z', updatedAt: '2026-11-16T12:00:00Z' };
    transport.mockImplementation(async (url) => {
      const path = String(url);
      const body = path.endsWith('/sellers/me') ? seller : path.endsWith('/auth/me') ? { ...identity, roles: ['Buyer', 'Seller'] } :
        path.endsWith('/users/me') ? { ...profile, roles: ['Buyer', 'Seller'] } : null;
      return new Response(JSON.stringify(body), { status: body ? 200 : 404 });
    });
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    await act(async () => {
      await expect(result.current.consultSeller()).resolves.toMatchObject({ success: true, kind: 'active', seller, roleSynced: true, received: false, uncertain: false });
    });
    expect(result.current.role).toBe('seller'); expect(storedToken).toBe(valid.accessToken);
    expect(transport).toHaveBeenCalledWith(`${origin}/api/v1/sellers/me`, expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ Authorization: `Bearer ${valid.accessToken}` }) }));
    expect(transport.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true);
    expect(secure.setItemAsync).not.toHaveBeenCalled();
  });

  test.each([
    ['token vacío', { ...valid, accessToken: '' }], ['expiración inválida', { ...valid, expiresIn: 0 }],
    ['tipo no Bearer', { ...valid, tokenType: 'Basic' }],
    ['cuenta no Active', { ...valid, user: { ...valid.user, accountStatus: 'PendingEmailVerification' } }],
    ['rol no confirmado', { ...valid, user: { ...valid.user, roles: ['Admin'] } }],
  ])('%s no guarda token ni activa AuthContext', async (_name, payload) => {
    transport.mockResolvedValueOnce(new Response(JSON.stringify(payload), { status: 200 }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { expect((await result.current.login('fixture@uttt.edu.mx', 'synthetic-password')).success).toBe(false); });
    expect(secure.setItemAsync).not.toHaveBeenCalled();
    expect(result.current.user).toBeNull(); expect(result.current.isAuthenticated).toBe(false);
  });

  test('fallo SecureStore no produce sesión aunque el login sea válido', async () => {
    secure.setItemAsync.mockRejectedValueOnce(new Error('private-native-error'));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { expect((await result.current.login('fixture@uttt.edu.mx', 'synthetic-password')).success).toBe(false); });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionError).not.toContain('private-native-error');
  });

  test('logout borra solo JWT AWS y restauración sin token vuelve a anónimo', async () => {
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { await result.current.login('fixture@uttt.edu.mx', 'synthetic-password'); });
    await act(async () => { expect(await result.current.logout()).toEqual({ success: true }); });
    expect(storedToken).toBeNull(); expect(result.current.isAuthenticated).toBe(false);
    expect(secure.deleteItemAsync).toHaveBeenCalledWith('uttgo.aws.jwt', { keychainAccessible: 'fixture-device-only' });
    expect(await createAuthSession().restore()).toBeNull();
    expect(transport).toHaveBeenCalledTimes(4);
    expect(transport).toHaveBeenLastCalledWith(`${origin}/api/v1/auth/logout`, expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: `Bearer ${valid.accessToken}` }) }));
  });

  test('sin conexión confirma solo el cierre local y ya no restaura el token', async () => {
    const session = createAuthSession();
    await session.login(identity.email, 'synthetic-password');
    transport.mockRejectedValueOnce(new Error('offline'));
    await expect(session.logout()).resolves.toEqual({ revocationPending: true });
    expect(storedToken).toBeNull();
    await expect(createAuthSession().restore()).resolves.toBeNull();
  });

  test('un login de reemplazo fallido no permite restaurar la credencial previa', async () => {
    storedToken = valid.accessToken;
    transport.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    const session = createAuthSession();
    await expect(session.login(identity.email, 'synthetic-password')).rejects.toMatchObject({ status: 401 });
    expect(storedToken).toBeNull();
    await expect(createAuthSession().restore()).resolves.toBeNull();
  });

  test('preparación de un producto sobrevive403; solo201 válido entrega recibo y limpia preparación', async () => {
    const product: ProductResponse = { id: 'aws-product', sellerId: 'aws-seller', categoryId: 'aws-category', name: 'Alimento AWS', description: 'Descripción',
      ...productMetadata, ingredients: [], price: 35.5, stock: 4, status: 'Active' };
    const order: OrderPr27 = { orderId: 'aws-order', buyerId: valid.user.id, sellerId: product.sellerId, productId: product.id, productName: product.name,
      quantity: 2, unitPrice: 35.5, totalAmount: 71, status: 'Pending', currency: 'MXN', paymentMethod: 'Cash', pickupPoint: '', deliveredAt: null, completedAt: null, version: 1, updatedAt: '2026-11-16T12:00:00Z', createdAt: '2026-11-16T12:00:00Z' };
    jest.spyOn(productService, 'getById').mockResolvedValue(product);
    const post = jest.spyOn(orderService, 'create').mockRejectedValueOnce(new ApiError('http', 'Fixture forbidden', 403)).mockResolvedValue(order);
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { await result.current.login(identity.email, 'synthetic-password'); });
    await act(async () => { expect(result.current.prepareOrder(product, 2).success).toBe(true); });
    await act(async () => {
      expect(result.current.updateOrderNotes('x'.repeat(251)).success).toBe(false);
      expect(result.current.updateOrderNotes('Sin cebolla').success).toBe(true);
    });
    await act(async () => { expect((await result.current.submitOrder()).success).toBe(false); });
    expect(result.current.orderPreparation?.quantity).toBe(2); expect(result.current.lastOrder).toBeNull();
    expect(result.current.orderPreparation?.notes).toBe('Sin cebolla');
    expect(result.current.orderRevision).toBe(0);
    await act(async () => { expect((await result.current.submitOrder()).success).toBe(true); });
    expect(result.current.orderPreparation).toBeNull(); expect(result.current.lastOrder).toEqual(order);
    expect(post).toHaveBeenLastCalledWith(valid.accessToken, { productId: product.id, quantity: 2, notes: 'Sin cebolla' }, '12345678-1234-4123-8123-123456789012');
    expect(result.current.orderRevision).toBe(1);
    await act(async () => { expect((await result.current.submitOrder()).success).toBe(false); });
    expect(post).toHaveBeenCalledTimes(2);
    await act(async () => { await result.current.logout(); });
    expect(result.current.lastOrder).toBeNull(); expect(result.current.sessionProducts).toEqual([]);
  });

  test('logout durantePOST pedido descarta respuesta tardía y no repuebla recibo ni preparación', async () => {
    const product: ProductResponse = { id: 'aws-product', sellerId: 'aws-seller', categoryId: 'aws-category', name: 'Alimento AWS', description: 'Descripción',
      ...productMetadata, ingredients: [], price: 35, stock: 4, status: 'Active' };
    jest.spyOn(productService, 'getById').mockResolvedValue(product);
    let finish!: (order: OrderPr27) => void;
    const post = jest.spyOn(orderService, 'create').mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { await result.current.login(identity.email, 'synthetic-password'); });
    await act(async () => { result.current.prepareOrder(product, 1); });
    let pending!: ReturnType<typeof result.current.submitOrder>;
    await act(async () => { pending = result.current.submitOrder(); });
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await act(async () => { await result.current.logout(); });
    await act(async () => {
      finish({ orderId: 'aws-order', buyerId: valid.user.id, sellerId: product.sellerId, productId: product.id, productName: product.name,
        quantity: 1, unitPrice: 35, totalAmount: 35, status: 'Pending', currency: 'MXN', paymentMethod: 'Cash', pickupPoint: '', deliveredAt: null, completedAt: null, version: 1, updatedAt: '2026-11-16T12:00:00Z', createdAt: '2026-11-16T12:00:00Z' });
      expect((await pending).success).toBe(false);
    });
    expect(result.current.lastOrder).toBeNull(); expect(result.current.orderPreparation).toBeNull(); expect(result.current.user).toBeNull();
  });

  test('JWT persistido restaura únicamente después de validar ambos /me', async () => {
    storedToken = valid.accessToken;
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user).toEqual(expectedUser);
    expect(storedToken).toBe(valid.accessToken); expect(secure.deleteItemAsync).not.toHaveBeenCalled();
    expect(transport).toHaveBeenCalledTimes(2);
    expect(secure.setItemAsync).not.toHaveBeenCalled();
  });

  test('PATCH permitido mantiene lista blanca y vuelve a validar identidad/perfil', async () => {
    const session = createAuthSession();
    await session.login('fixture@uttt.edu.mx', 'synthetic-password');
    expect(await session.refreshProfile({ displayName: 'Fixture' })).toEqual(expectedUser);
    expect(transport).toHaveBeenCalledWith(`${origin}/api/v1/users/me`, expect.objectContaining({ method: 'PATCH', body: '{"displayName":"Fixture"}' }));
    expect(transport).toHaveBeenCalledTimes(6);
  });

  test('HTTP y correo externo permanecen bloqueados antes de transmitir credenciales', async () => {
    const session = createAuthSession();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://aws.example.test';
    await expect(session.login('fixture@uttt.edu.mx', 'synthetic-password')).rejects.toMatchObject({ kind: 'insecure_transport' });
    process.env.EXPO_PUBLIC_API_BASE_URL = origin;
    await expect(session.login('fixture@uttt.edu.mx.evil.test', 'synthetic-password')).rejects.toMatchObject({ kind: 'validation' });
    expect(transport).not.toHaveBeenCalled(); expect(secure.setItemAsync).not.toHaveBeenCalled();
  });

  test('logout durante POST pendiente no deja que la respuesta tardía guarde un JWT', async () => {
    let finish!: (response: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    let login!: ReturnType<typeof result.current.login>;
    await act(async () => { login = result.current.login('fixture@uttt.edu.mx', 'synthetic-password'); });
    await act(async () => { await result.current.logout(); });
    await act(async () => {
      finish(new Response(JSON.stringify(valid), { status: 200 }));
      expect((await login).success).toBe(false);
    });
    expect(storedToken).toBeNull(); expect(result.current.isAuthenticated).toBe(false);
    expect(secure.setItemAsync).not.toHaveBeenCalledWith('uttgo.aws.jwt', valid.accessToken, expect.anything());
  });

  test.each([401, 403, 500])('restauración HTTP%s oculta datos y solo401 borra JWT', async (status) => {
    storedToken = valid.accessToken;
    transport.mockResolvedValueOnce(new Response('{}', { status }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.status).toBe('blocked'));
    expect(result.current.user).toBeNull();
    expect(storedToken).toBe(status === 401 ? null : valid.accessToken);
    expect(secure.deleteItemAsync).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  });

  test('restauración temporalmente sin red no borra token ni expone perfil', async () => {
    storedToken = valid.accessToken;
    transport.mockRejectedValueOnce(new Error('private-network-fixture'));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.status).toBe('blocked'));
    expect(result.current.user).toBeNull(); expect(storedToken).toBe(valid.accessToken);
    expect(secure.deleteItemAsync).not.toHaveBeenCalled();
  });

  test('identidad de otra cuenta no puede completar login ni guardar token', async () => {
    transport.mockResolvedValueOnce(new Response(JSON.stringify(valid), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...identity, id: 'different-mongo-id' }), { status: 200 }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await act(async () => { expect((await result.current.login(identity.email, 'synthetic-password')).success).toBe(false); });
    expect(secure.setItemAsync).not.toHaveBeenCalled(); expect(result.current.user).toBeNull();
  });

  test('users/me de otra cuenta bloquea restauración sin inventar perfil', async () => {
    storedToken = valid.accessToken;
    transport.mockResolvedValueOnce(new Response(JSON.stringify(identity), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...profile, id: 'different-mongo-id' }), { status: 200 }));
    const { result } = await renderHook(useAuth, { wrapper: AuthProvider });
    await waitFor(() => expect(result.current.status).toBe('blocked'));
    expect(result.current.user).toBeNull(); expect(storedToken).toBe(valid.accessToken);
  });

  test('perfil existente muestra datos users/me al restaurar, sin bucle de consultas; logout oculta datos', async () => {
    storedToken = valid.accessToken;
    const view = await render(<AuthProvider><ProfileScreen /></AuthProvider>);
    await waitFor(() => expect(view.getByText(profile.displayName)).toBeTruthy());
    expect(view.getByText(profile.email)).toBeTruthy();
    expect(view.queryByText('Mariana López Cruz')).toBeNull();
    expect(transport).toHaveBeenCalledTimes(2);
    await fireEvent.press(view.getByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/welcome'));
    expect(storedToken).toBeNull(); expect(view.queryByText(profile.email)).toBeNull();
  });

  test('guarda privada no monta perfil mientras /me está pendiente ni tras error temporal; permite seguir explorando', async () => {
    storedToken = valid.accessToken;
    let finish!: (response: Response) => void;
    transport.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    const view = await render(<AuthProvider><ProfileScreen /></AuthProvider>);
    expect(view.queryByText(profile.displayName)).toBeNull();
    await act(async () => { finish(new Response('{}', { status: 500 })); });
    await waitFor(() => expect(view.getByText('Exploras como invitado')).toBeTruthy());
    expect(view.queryByText(profile.email)).toBeNull(); expect(storedToken).toBe(valid.accessToken);
    await fireEvent.press(view.getByRole('button', { name: 'Seguir explorando' }));
    expect(mockNavigate).toHaveBeenCalledWith('/buyer');
  });
});
