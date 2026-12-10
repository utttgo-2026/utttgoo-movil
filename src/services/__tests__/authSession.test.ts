import type { ApiResponse } from '@/types/api';
import type { User } from '@/types/models';

import { ApiError } from '../api/errors';
import { sessionContract, type SessionContract } from '../api/sessionContract';
import { AuthSession } from '../authSession';
import { orderJournalFixture } from '../__fixtures__/orderJournal';
import { PendingRegistrationStore, pendingRegistration } from '../pendingRegistration';
import { createEmailConfirmation } from '../emailConfirmation';

jest.mock('../sessionStorage', () => ({ sessionStorage: {} }));

// Fixtures sintéticos para probar el coordinador, NO representan el contrato de AWS.
const user: User = { id: 'fixture-user', role: 'buyer', fullName: 'Fixture', email: 'fixture@uttt.edu.mx' };
const response = (data: unknown, status = 200): ApiResponse => ({ data, status, headers: {} });
const contract: SessionContract = {
  decodeLogin: (data) => {
    if (data !== 'synthetic-login') throw new ApiError('invalid_response', 'Fixture inválido');
    return 'synthetic.jwt';
  },
  decodeIdentity: (data) => {
    if (data !== 'synthetic-identity') throw new ApiError('invalid_response', 'Fixture inválido');
    return user;
  },
  decodeProfile: (data) => {
    if (data !== 'synthetic-profile') throw new ApiError('invalid_response', 'Fixture inválido');
    return user;
  },
};

function fixture() {
  const deps = {
    journal: orderJournalFixture(),
    storage: { read: jest.fn().mockResolvedValue(null), save: jest.fn().mockResolvedValue(undefined), clear: jest.fn().mockResolvedValue(undefined) },
    auth: {
      login: jest.fn().mockResolvedValue(response('synthetic-login')),
      register: jest.fn().mockResolvedValue(response(null, 202)),
      getMe: jest.fn().mockResolvedValue(response('synthetic-identity')),
    },
    users: { getMe: jest.fn().mockResolvedValue(response('synthetic-profile')), updateMe: jest.fn().mockResolvedValue(response(null)) },
    contract: contract as SessionContract | null,
    assertSecureTransport: jest.fn(),
  };
  return { deps, session: new AuthSession(deps) };
}

describe('Coordinador de sesión única', () => {
  afterEach(() => pendingRegistration.reset());
  test('sin token no hay usuario ni petición autenticada', async () => {
    const { deps, session } = fixture();
    expect(await session.restore()).toBeNull();
    expect(deps.auth.getMe).not.toHaveBeenCalled();
  });

  test('sin contrato login falla cerrado sin transmitir credenciales', async () => {
    const { deps, session } = fixture();
    deps.contract = null;
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ kind: 'contract_unavailable' });
    expect(deps.auth.login).not.toHaveBeenCalled();
    expect(deps.storage.save).not.toHaveBeenCalled();
  });

  test('HTTP bloquea login/registro y restauración antes de llamadas autenticadas', async () => {
    const { deps, session } = fixture();
    deps.assertSecureTransport.mockImplementation(() => { throw new ApiError('insecure_transport', 'HTTPS requerido'); });
    deps.storage.read.mockResolvedValue('synthetic.jwt');
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ kind: 'insecure_transport' });
    await expect(session.register('Fixture', user.email, 'synthetic-password')).rejects.toMatchObject({ kind: 'insecure_transport' });
    await expect(session.restore()).rejects.toMatchObject({ kind: 'insecure_transport' });
    expect(deps.auth.login).not.toHaveBeenCalled();
    expect(deps.auth.register).not.toHaveBeenCalled();
    expect(deps.auth.getMe).not.toHaveBeenCalled();
    expect(deps.storage.clear).not.toHaveBeenCalled();
  });

  test('valida identidad y perfil antes de guardar únicamente JWT', async () => {
    const { deps, session } = fixture();
    expect(await session.login(user.email, 'synthetic-password')).toEqual(user);
    expect(deps.auth.getMe).toHaveBeenCalledWith('synthetic.jwt');
    expect(deps.users.getMe).toHaveBeenCalledWith('synthetic.jwt');
    expect(deps.storage.save).toHaveBeenCalledWith('synthetic.jwt');
    expect(deps.storage.save.mock.calls[0]).not.toContain('synthetic-password');
  });

  test('token/identidad no decodificables no crean sesión', async () => {
    const { deps, session } = fixture();
    deps.auth.login.mockResolvedValueOnce(response({ unexpected: 'fixture' }));
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ kind: 'invalid_response' });
    expect(deps.storage.save).not.toHaveBeenCalled();
  });

  test('rechazo del servidor no activa usuario demo', async () => {
    const { deps, session } = fixture();
    deps.auth.login.mockRejectedValue(new ApiError('http', 'Unauthorized', 401));
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ status: 401 });
    expect(deps.storage.save).not.toHaveBeenCalled();
  });

  test('restauración necesita ambas respuestas remotas', async () => {
    const { deps, session } = fixture();
    deps.storage.read.mockResolvedValue('synthetic.jwt');
    expect(await session.restore()).toEqual(user);
    expect(deps.auth.getMe).toHaveBeenCalledTimes(1);
    expect(deps.users.getMe).toHaveBeenCalledTimes(1);
  });

  test.each(['network', 'timeout'] as const)('%s no borra el token persistido', async (kind) => {
    const { deps, session } = fixture();
    deps.storage.read.mockResolvedValue('synthetic.jwt');
    deps.auth.getMe.mockRejectedValue(new ApiError(kind, 'Fixture'));
    await expect(session.restore()).rejects.toMatchObject({ kind });
    expect(deps.storage.clear).not.toHaveBeenCalled();
  });

  test('restauración rechazada con 401 elimina token pero no inventa causa de correo', async () => {
    const { deps, session } = fixture();
    deps.storage.read.mockResolvedValue('synthetic.jwt');
    deps.auth.getMe.mockRejectedValue(new ApiError('http', 'Unauthorized', 401));
    await expect(session.restore()).rejects.toMatchObject({ status: 401 });
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
  });

  test('foreground agrupa consultas y un 401 retira sólo la sesión examinada; permite reingreso', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    const invalidated = jest.fn();
    session.subscribeInvalidation(invalidated);
    let reject!: (error: Error) => void;
    deps.auth.getMe.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    const first = session.revalidateOnForeground();
    expect(session.revalidateOnForeground()).toBe(first);
    reject(new ApiError('http', 'Fixture expired', 401));
    await first;
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
    expect(invalidated).toHaveBeenCalledTimes(1);
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
    await expect(session.login(user.email, 'synthetic-password')).resolves.toEqual(user);
  });

  test.each([new ApiError('network', 'Fixture offline'), new ApiError('http', 'Fixture denied', 403), new ApiError('http', 'Fixture rate limit', 429)])(
    'foreground conserva la sesión ante $kind/$status', async (error) => {
      const { deps, session } = fixture();
      await session.login(user.email, 'synthetic-password');
      deps.auth.getMe.mockRejectedValueOnce(error);
      await session.revalidateOnForeground();
      expect(deps.storage.clear).not.toHaveBeenCalled();
      await expect(session.refreshProfile()).resolves.toEqual(user);
    },
  );

  test('401 tardío de foreground no retira la siguiente sesión', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    let reject!: (error: Error) => void;
    deps.users.getMe.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    const stale = session.revalidateOnForeground();
    await Promise.resolve();
    await session.logout();
    await session.login(user.email, 'synthetic-password');
    reject(new ApiError('http', 'Fixture expired', 401));
    await stale;
    expect(deps.storage.clear).toHaveBeenCalledTimes(1); // logout only
    await expect(session.refreshProfile()).resolves.toEqual(user);
  });

  test.each([200, 202])('registro %s no guarda token ni inicia sesión', async (status) => {
    const { deps, session } = fixture();
    deps.auth.register.mockResolvedValueOnce(response({ fixture: true }, status));
    await session.register('Fixture', user.email, 'synthetic-password');
    expect(deps.auth.register).toHaveBeenCalledTimes(1);
    expect(deps.storage.save).not.toHaveBeenCalled();
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  test('login rechazado mientras el correo está pendiente no escribe sesión ni consulta un perfil privado', async () => {
    const { deps, session } = fixture();
    pendingRegistration.begin(user.email);
    deps.auth.login.mockRejectedValue(new ApiError('http', 'Credenciales no válidas.', 401));
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ status: 401 });
    expect(deps.storage.save).not.toHaveBeenCalled();
    expect(deps.auth.getMe).not.toHaveBeenCalled();
    expect(pendingRegistration.read()?.verified).toBe(false);
  });

  test('OTP exitoso no activa sesión; solo Login y el perfil Active de AWS autorizan acceso', async () => {
    const { deps } = fixture();
    const session = new AuthSession({ ...deps, contract: sessionContract });
    const store = new PendingRegistrationStore(); store.begin(user.email);
    const verify = jest.fn().mockResolvedValue(undefined);
    await createEmailConfirmation({ verify, resend: jest.fn() }, store).verify(store.read()!.id, '012345');
    expect(store.read()?.verified).toBe(true);
    expect(deps.auth.login).not.toHaveBeenCalled();
    expect(deps.storage.save).not.toHaveBeenCalled();
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });

    const identity = { id: user.id, email: user.email, displayName: user.fullName, roles: ['Buyer'], accountStatus: 'Active' };
    deps.auth.login.mockResolvedValueOnce(response({ accessToken: 'synthetic.jwt', tokenType: 'Bearer', expiresIn: 3600,
      user: { id: user.id, roles: ['Buyer'], accountStatus: 'Active' } }));
    deps.auth.getMe.mockResolvedValueOnce(response(identity));
    deps.users.getMe.mockResolvedValueOnce(response({ ...identity, phone: null, avatarUrl: null }));
    await expect(session.login(user.email, 'synthetic-password')).resolves.toMatchObject({ id: user.id, accountStatus: 'Active' });
    expect(deps.storage.save).toHaveBeenCalledWith('synthetic.jwt');
    expect(deps.auth.register).not.toHaveBeenCalled();
  });

  test('logout local elimina token sin llamar endpoint remoto', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    await session.logout();
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  test('logout desvincula el dispositivo antes de revocar JWT y reporta desvinculación offline pendiente', async () => {
    const { deps } = fixture();
    const events: string[] = [];
    const push = {
      markSignedOut: jest.fn(async () => { events.push('mark-pending'); }),
      unregister: jest.fn(async () => { events.push('unlink-device'); return false; }),
      forgetCurrent: jest.fn(async () => { events.push('forget-device'); }),
    } as unknown as NonNullable<ConstructorParameters<typeof AuthSession>[0]['push']>;
    const auth = { ...deps.auth, logout: jest.fn(async () => { events.push('revoke-jwt'); return response(null); }) };
    const session = new AuthSession({ ...deps, auth, push });
    await session.login(user.email, 'synthetic-password');
    events.length = 0;
    await expect(session.logout()).resolves.toEqual({ revocationPending: true });
    expect(events).toEqual(['mark-pending', 'unlink-device', 'revoke-jwt']);
    expect(push.forgetCurrent).not.toHaveBeenCalled();
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
  });

  test('logout durante restauración impide que la respuesta tardía reabra sesión', async () => {
    const { deps, session } = fixture();
    let finish: (response: ApiResponse) => void = () => { throw new Error('Not started'); };
    deps.storage.read.mockResolvedValue('synthetic.jwt');
    deps.auth.getMe.mockImplementationOnce(() => new Promise<ApiResponse>((resolve) => { finish = resolve; }));
    const restoring = session.restore();
    const assertion = expect(restoring).rejects.toMatchObject({ kind: 'cancelled' });
    await Promise.resolve();
    await session.logout();
    finish(response('synthetic-identity'));
    await assertion;
    expect(deps.users.getMe).not.toHaveBeenCalled();
    expect(deps.storage.save).not.toHaveBeenCalled();
  });

  test('logout durante login impide escritura tardía de JWT', async () => {
    const { deps, session } = fixture();
    let finish: (response: ApiResponse) => void = () => { throw new Error('Not started'); };
    deps.auth.login.mockImplementationOnce(() => new Promise<ApiResponse>((resolve) => { finish = resolve; }));
    const loggingIn = session.login(user.email, 'synthetic-password');
    const assertion = expect(loggingIn).rejects.toMatchObject({ kind: 'cancelled' });
    await session.logout();
    finish(response('synthetic-login'));
    await assertion;
    expect(deps.storage.save).not.toHaveBeenCalled();
  });

  test('fallo de almacenamiento impide reportar login/logout exitoso', async () => {
    const { deps, session } = fixture();
    deps.storage.save.mockRejectedValueOnce(new ApiError('storage', 'Fixture'));
    await expect(session.login(user.email, 'synthetic-password')).rejects.toMatchObject({ kind: 'storage' });
    deps.storage.clear.mockRejectedValueOnce(new ApiError('storage', 'Fixture'));
    await expect(session.logout()).rejects.toMatchObject({ kind: 'storage' });
  });

  test('perfil actualiza por lista blanca del servicio y vuelve a validar identidad', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    expect(await session.refreshProfile({ displayName: 'Fixture' })).toEqual(user);
    expect(deps.users.updateMe).toHaveBeenCalledWith('synthetic.jwt', { displayName: 'Fixture' });
  });

  test('perfil 401 invalida el token local', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    deps.auth.getMe.mockRejectedValueOnce(new ApiError('http', 'Unauthorized', 401));
    await expect(session.refreshProfile()).rejects.toMatchObject({ status: 401 });
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  test('401 de una lectura anterior invalida si sigue siendo la misma credencial', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    let failOld!: (error: Error) => void;
    deps.users.getMe.mockImplementationOnce(() => new Promise<ApiResponse>((_resolve, reject) => { failOld = reject; }));
    const old = session.refreshProfile();
    const oldResult = expect(old).rejects.toMatchObject({ status: 401 });
    await Promise.resolve();
    expect(deps.users.getMe).toHaveBeenCalledTimes(2);
    expect(await session.refreshProfile()).toEqual(user);
    failOld(new ApiError('http', 'Synthetic late401', 401));
    await oldResult;
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
    await expect(session.refreshProfile()).rejects.toMatchObject({ kind: 'unauthenticated' });
  });

  test('perfil pendiente después de logout y otro login no reemplaza identidad ni borra JWT nuevo', async () => {
    const { deps, session } = fixture();
    await session.login(user.email, 'synthetic-password');
    let failOld!: (error: Error) => void;
    deps.users.getMe.mockImplementationOnce(() => new Promise<ApiResponse>((_resolve, reject) => { failOld = reject; }));
    const old = session.refreshProfile();
    const oldResult = expect(old).rejects.toMatchObject({ kind: 'cancelled' });
    await Promise.resolve();
    await session.logout();
    await session.login(user.email, 'synthetic-password');
    failOld(new ApiError('http', 'Synthetic late401', 401));
    await oldResult;
    expect(deps.storage.clear).toHaveBeenCalledTimes(1);
    expect(await session.refreshProfile()).toEqual(user);
  });
});
