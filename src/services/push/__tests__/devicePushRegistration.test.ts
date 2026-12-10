import * as Crypto from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { ApiError } from '@/services/api/errors';
import { createDevicePushRegistration } from '../devicePushRegistration';
import { parseOrderPushPayload } from '../orderPushPayload';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_algorithm: string, value: string) => jest.requireActual<typeof import('node:crypto')>('node:crypto').createHash('sha256').update(value).digest('hex'),
  randomUUID: jest.fn(() => '12345678-1234-4123-8123-123456789012'),
}));

function permissionStatus(granted: boolean) {
  return { granted } as unknown as Notifications.NotificationPermissionsStatus;
}

function fixture() {
  const values = new Map<string, string>();
  const storage = {
    get: jest.fn(async (key: string) => values.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => { values.set(key, value); }),
    remove: jest.fn(async (key: string) => { values.delete(key); }),
  };
  const api = { register: jest.fn(async ({ installationId }: { installationId: string }) => ({ deviceTokenId: '507f1f77bcf86cd799439011', installationId, platform: 'android' as const, active: true as const, updatedAt: '2026-11-29T00:00:00Z' })),
    remove: jest.fn(async () => ({ status: 204, headers: {}, data: null })) };
  const native = { runtime: jest.fn(() => true), setChannel: jest.fn(async (): Promise<Notifications.NotificationChannel | null> => null), getPermissions: jest.fn(async () => permissionStatus(true)),
    requestPermissions: jest.fn(async () => permissionStatus(true)), getToken: jest.fn(async () => ({ type: 'android', data: 'fcm-token-fixture-0001' })) };
  return { storage, values, api, native, registration: createDevicePushRegistration(storage, api, native) };
}

test('Expo Go and unsupported platforms do not request native FCM tokens or register', async () => {
  const { registration, native, api } = fixture();
  native.runtime.mockReturnValue(false);
  expect(await registration.permission(true)).toBe('unsupported');
  expect(await registration.register('a'.repeat(24), 'jwt', 'fcm-token-fixture-0001')).toBe('unsupported');
  expect(native.requestPermissions).not.toHaveBeenCalled();
  expect(native.getToken).not.toHaveBeenCalled();
  expect(api.register).not.toHaveBeenCalled();
});

test('Android 13 denial prevents token retrieval; permission request follows channel setup', async () => {
  const { registration, native, api } = fixture();
  native.getPermissions.mockResolvedValueOnce(permissionStatus(false));
  native.requestPermissions.mockResolvedValueOnce(permissionStatus(false));
  expect(await registration.permission(true)).toBe('denied');
  expect(native.setChannel).toHaveBeenCalledWith('orders', expect.objectContaining({ name: 'Pedidos' }));
  expect(native.getPermissions).toHaveBeenCalledTimes(1);
  expect(api.register).not.toHaveBeenCalled();
});

test('remote Android token is obtained only with the native FCM API and never an Expo Push Token', async () => {
  const { registration, native } = fixture();
  await expect(registration.nativeToken()).resolves.toBe('fcm-token-fixture-0001');
  expect(native.getToken).toHaveBeenCalledTimes(1);
  expect(native.getToken.mock.calls).toHaveLength(1);
});

test('overlapping permission checks share channel setup and a failed setup can recover', async () => {
  const { registration, native } = fixture();
  native.setChannel.mockRejectedValueOnce(new Error('native channel unavailable'));
  native.setChannel.mockResolvedValue({ id: 'orders' } as Notifications.NotificationChannel);
  await Promise.all([registration.permission(false), registration.permission(false)]);
  expect(native.setChannel).toHaveBeenCalledTimes(1);
  await registration.permission(false);
  await registration.permission(false);
  expect(native.setChannel).toHaveBeenCalledTimes(2);
});

test('FCM registration is installation-stable, token-rotation aware, account-bound and stores no raw token', async () => {
  const { registration, storage, values, api, native } = fixture();
  expect(Crypto.randomUUID).toHaveBeenCalledTimes(0);
  const a = 'a'.repeat(24), b = 'b'.repeat(24), jwtA = 'jwt-a', jwtB = 'jwt-b';
  expect(await registration.register(a, jwtA, 'fcm-token-fixture-0001')).toBe('registered');
  const encoded = [...values.values()].find((value) => value.includes('deviceTokenId'))!;
  expect(encoded).not.toContain('fcm-token-fixture-0001');
  await registration.register(a, jwtA, 'fcm-token-fixture-0001');
  expect(api.register).toHaveBeenCalledTimes(1);
  native.getToken.mockResolvedValueOnce({ type: 'android', data: 'fcm-token-fixture-0002' });
  expect(await registration.register(a, jwtA, 'fcm-token-fixture-0002')).toBe('registered');
  expect(api.register).toHaveBeenLastCalledWith(expect.objectContaining({ installationId: '12345678-1234-4123-8123-123456789012', token: 'fcm-token-fixture-0002' }), jwtA);
  native.getToken.mockResolvedValueOnce({ type: 'android', data: 'fcm-token-fixture-0002' });
  await registration.register(b, jwtB, 'fcm-token-fixture-0002');
  expect(api.register).toHaveBeenLastCalledWith(expect.objectContaining({ token: 'fcm-token-fixture-0002' }), jwtB);
  expect(await registration.currentOwner()).toBe(b);
  expect(storage.set).toHaveBeenCalled();
});

test('registration network failure reports retryable error without storing an owner', async () => {
  const { registration, values, api } = fixture();
  api.register.mockRejectedValueOnce(new Error('fixture-private'));
  expect(await registration.register('a'.repeat(24), 'jwt', 'fcm-token-fixture-0001')).toBe('error');
  expect(await registration.currentOwner()).toBeNull();
  expect(JSON.stringify([...values.values()])).not.toContain('fixture-private');
});

test('a cached record does not skip backend registration after restart or app version change', async () => {
  const { registration, storage, api, native } = fixture();
  const args = ['a'.repeat(24), 'jwt', 'fcm-token-fixture-0001'] as const;
  expect(await registration.register(...args, '1.0.0')).toBe('registered');
  const restarted = createDevicePushRegistration(storage, api, native);
  expect(await restarted.register(...args, '1.0.0')).toBe('registered');
  expect(await restarted.register(...args, '1.0.1')).toBe('registered');
  expect(api.register.mock.calls.map(([body]) => body)).toEqual([
    expect.objectContaining({ appVersion: '1.0.0' }),
    expect.objectContaining({ appVersion: '1.0.0' }),
    expect.objectContaining({ appVersion: '1.0.1' }),
  ]);
});

test('logout unlinks only the locally registered device and preserves the record when unlink fails', async () => {
  const { registration, api, values } = fixture();
  await registration.register('a'.repeat(24), 'jwt-a', 'fcm-token-fixture-0001');
  expect(await registration.unregisterCurrent('jwt-a')).toBe(true);
  expect(api.remove).toHaveBeenCalledWith('507f1f77bcf86cd799439011', 'jwt-a');
  expect(await registration.currentOwner()).toBeNull();
  await registration.register('b'.repeat(24), 'jwt-b', 'fcm-token-fixture-0002');
  api.remove.mockRejectedValueOnce(new ApiError('network', 'fixture'));
  expect(await registration.unregisterCurrent('jwt-b')).toBe(false);
  expect(await registration.currentOwner()).toBe('b'.repeat(24));
  const record = [...values.values()].find((value) => value.includes('deviceTokenId'));
  expect(record && JSON.parse(record).needsSync).toBe(true);
});

test('logout anterior no toca el FCM de otra cuenta ni un registro de otra instalación', async () => {
  const { registration, values, api } = fixture();
  const buyer = 'b'.repeat(24);
  await registration.register(buyer, 'jwt-b', 'fcm-token-fixture');
  expect(await registration.unregisterCurrent('jwt-a', api, 'a'.repeat(24))).toBe(false);
  values.set('uttgo.push.installation.v1', 'other-installation');
  expect(await registration.unregisterCurrent('jwt-b', api, buyer)).toBe(false);
  expect(api.remove).not.toHaveBeenCalled();
  expect(await registration.currentOwner()).toBe(buyer);
});

test('DELETE no confirmado queda pendiente al pasar de A a B; se reintenta solo con autorización de A', async () => {
  const { registration, values, api } = fixture();
  const a = 'a'.repeat(24), b = 'b'.repeat(24);
  await registration.register(a, 'jwt-a', 'fcm-token-fixture-0001');
  api.remove.mockRejectedValueOnce(new ApiError('http', 'fixture', 404));
  expect(await registration.unregisterCurrent('jwt-a', api, a)).toBe(false);
  const slot = `uttgo.push.unlink.v1.${a}`;
  expect(values.has(slot)).toBe(true);
  api.register.mockImplementationOnce(async ({ installationId }) => ({ deviceTokenId: '507f1f77bcf86cd799439012', installationId,
    platform: 'android', active: true, updatedAt: '2026-11-29T00:00:00Z' }));
  await registration.register(b, 'jwt-b', 'fcm-token-fixture-0001');
  expect(await registration.currentOwner()).toBe(b);
  expect(values.has(slot)).toBe(true);
  expect(api.remove).toHaveBeenCalledTimes(1);
  await expect(registration.unregisterCurrent('jwt-a-new', api, a)).resolves.toBe(true);
  expect(api.remove).toHaveBeenLastCalledWith('507f1f77bcf86cd799439011', 'jwt-a-new');
  expect(values.has(slot)).toBe(false);
  expect(await registration.currentOwner()).toBe(b);
});

test('cambiar el access token no duplica un registro FCM confirmado', async () => {
  const { registration, api } = fixture();
  const account = 'a'.repeat(24);
  await registration.register(account, 'access-before', 'fcm-token-fixture-0001');
  await expect(registration.register(account, 'access-after', 'fcm-token-fixture-0001')).resolves.toBe('registered');
  expect(api.register).toHaveBeenCalledTimes(1);
  await expect(registration.register(account, 'access-after', 'ExpoPushToken[synthetic]')).resolves.toBe('error');
  expect(api.register).toHaveBeenCalledTimes(1);
});

test('un ID reasignado a B no se intenta borrar al reconciliar A', async () => {
  const { registration, api } = fixture();
  const a = 'a'.repeat(24), b = 'b'.repeat(24);
  await registration.register(a, 'jwt-a', 'fcm-token-fixture-0001');
  await registration.markSignedOut(a);
  await registration.register(b, 'jwt-b', 'fcm-token-fixture-0001');
  await expect(registration.unregisterCurrent('jwt-a', api, a)).resolves.toBe(false);
  expect(api.remove).not.toHaveBeenCalled();
  expect(await registration.currentOwner()).toBe(b);
});

test('push payload accepts only contract events and valid order identifiers', () => {
  const id = '507f1f77bcf86cd799439011';
  expect(parseOrderPushPayload({ eventId: 'event-1', eventType: 'order.created', orderId: id, status: 'Pending' })).toMatchObject({ audience: 'seller', eventId: 'event-1' });
  expect(parseOrderPushPayload({ eventId: 'event-2', eventType: 'order.status.changed', orderId: id, status: 'Accepted' })).toMatchObject({ audience: 'buyer' });
  expect(parseOrderPushPayload({ eventId: 'event-ready', eventType: 'order.status.changed', orderId: id, status: 'Ready' })).toMatchObject({ audience: 'buyer', status: 'Ready' });
  expect(parseOrderPushPayload({ eventId: 'event-rejected', eventType: 'order.status.changed', orderId: id, status: 'Rejected' })).toMatchObject({ audience: 'buyer' });
  expect(parseOrderPushPayload({ eventId: 'event-cancelled', eventType: 'order.status.changed', orderId: id, status: 'CancelledByBuyer' })).toMatchObject({ audience: 'seller' });
  expect(parseOrderPushPayload({ eventId: 'order.status.changed:507f1f77bcf86cd799439011:Delivered', eventType: 'order.status.changed', orderId: id, status: 'Delivered' })).toMatchObject({ audience: 'buyer', status: 'Delivered' });
  for (const payload of [null, { eventId: 'event-1', eventType: 'account.deleted', orderId: id, status: 'Pending' },
    { eventId: 'event-1', eventType: 'order.created', orderId: id, status: 'Accepted' }, { eventId: 'event-1', eventType: 'order.status.changed', orderId: 'bad/id', status: 'Ready' },
    { eventType: 'order.ready', eventId: 'event', orderId: id, status: 'Ready' },
    { eventType: 'order.status.changed', notificationId: 'event', orderId: id, status: 'Accepted' }]) expect(parseOrderPushPayload(payload)).toBeNull();
});
