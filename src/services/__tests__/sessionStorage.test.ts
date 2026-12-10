import * as SecureStore from 'expo-secure-store';

import { sessionStorage } from '../sessionStorage';

jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(), getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only-fixture',
}));

describe('Persistencia segura (SecureStore simulado)', () => {
  const secure = jest.mocked(SecureStore);
  beforeEach(() => {
    jest.clearAllMocks();
    secure.isAvailableAsync.mockResolvedValue(true);
    secure.getItemAsync.mockResolvedValue(null);
    secure.setItemAsync.mockResolvedValue(undefined);
    secure.deleteItemAsync.mockResolvedValue(undefined);
  });

  test('guarda solo el token y usa la misma clave/opciones al leer y borrar', async () => {
    await sessionStorage.save('synthetic.jwt');
    secure.getItemAsync.mockResolvedValueOnce('synthetic.jwt');
    expect(await sessionStorage.read()).toBe('synthetic.jwt');
    await sessionStorage.clear();
    const [key, token, options] = secure.setItemAsync.mock.calls[0];
    expect(key).toBe('uttgo.aws.jwt');
    expect(token).toBe('synthetic.jwt');
    expect(options?.requireAuthentication).not.toBe(true);
    expect(secure.getItemAsync).toHaveBeenCalledWith(key, options);
    expect(secure.deleteItemAsync).toHaveBeenCalledWith(key, options);
  });

  test('no inventa una sesión si no hay token', async () => {
    expect(await sessionStorage.read()).toBeNull();
  });

  test('no usa fallback si SecureStore no está disponible', async () => {
    secure.isAvailableAsync.mockResolvedValueOnce(false);
    await expect(sessionStorage.read()).rejects.toMatchObject({ kind: 'storage' });
    expect(secure.getItemAsync).not.toHaveBeenCalled();
  });

  test('fallas nativas se reportan sin revelar tokens', async () => {
    secure.setItemAsync.mockRejectedValueOnce(new Error('synthetic.jwt'));
    await expect(sessionStorage.save('synthetic.jwt')).rejects.toMatchObject({ kind: 'storage' });
    secure.setItemAsync.mockRejectedValueOnce(new Error('native error'));
    secure.deleteItemAsync.mockRejectedValueOnce(new Error('native error'));
    await expect(sessionStorage.clear()).rejects.toMatchObject({ kind: 'storage' });
    await expect(sessionStorage.read()).resolves.toBeNull();
  });

  test('el marcador persistido no autentica tras recrear el módulo aunque falle el borrado', async () => {
    secure.deleteItemAsync.mockRejectedValueOnce(new Error('mock native delete'));
    await expect(sessionStorage.clear()).resolves.toBeUndefined();
    const [key, marker] = secure.setItemAsync.mock.calls[0];
    secure.getItemAsync.mockResolvedValueOnce(marker);
    const restarted = jest.isolateModulesAsync(async () => {
      const fresh = jest.requireActual<typeof import('../sessionStorage')>('../sessionStorage');
      await expect(fresh.sessionStorage.read()).resolves.toBeNull();
    });
    await restarted;
    expect(key).toBe('uttgo.aws.jwt');
  });

  test('serializa save → clear para que logout sea la última escritura', async () => {
    const order: string[] = [];
    secure.setItemAsync.mockImplementationOnce(async () => { order.push('save'); });
    secure.deleteItemAsync.mockImplementationOnce(async () => { order.push('clear'); });
    await Promise.all([sessionStorage.save('synthetic.jwt'), sessionStorage.clear()]);
    expect(order).toEqual(['save', 'clear']);
  });

  test('rechaza tokens vacíos sin escribir', () => {
    expect(() => sessionStorage.save('')).toThrow();
    expect(secure.setItemAsync).not.toHaveBeenCalled();
  });

  test('limpieza tardía de A después de guardar B no reemplaza ni borra su JWT', async () => {
    let stored: string | null = null;
    secure.setItemAsync.mockImplementation(async (_key, value) => { stored = value; });
    secure.getItemAsync.mockImplementation(async () => stored);
    secure.deleteItemAsync.mockImplementation(async () => { stored = null; });
    const digest = async (value: string) => `digest:${value}`;
    await Promise.all([sessionStorage.save('synthetic.b'), sessionStorage.retireMatching!('digest:synthetic.a', digest)]);
    expect(await sessionStorage.read()).toBe('synthetic.b');
    expect(secure.deleteItemAsync).not.toHaveBeenCalled();
    await sessionStorage.retireMatching!('digest:synthetic.b', digest);
    expect(await sessionStorage.read()).toBeNull();
  });

  test('la invalidación por bearer sólo elimina la sesión y no toca otros slots', async () => {
    const keys = new Map([['uttgo.aws.jwt', 'fixture-b'], ['deletion-journal-fixture', 'pending'], ['device-journal-fixture', 'pending']]);
    secure.getItemAsync.mockImplementation(async (key) => keys.get(key) ?? null);
    secure.setItemAsync.mockImplementation(async (key, value) => { keys.set(key, value); });
    secure.deleteItemAsync.mockImplementation(async (key) => { keys.delete(key); });
    await sessionStorage.retireIfCurrent!('fixture-a');
    expect(await sessionStorage.read()).toBe('fixture-b');
    await sessionStorage.retireIfCurrent!('fixture-b');
    expect([...keys]).toEqual([['deletion-journal-fixture', 'pending'], ['device-journal-fixture', 'pending']]);
  });

  test('separa orígenes y un retiro tardío de A no borra la pareja de B ni el diario', async () => {
    const keys = new Map([['deletion-journal-fixture', 'pending']]);
    secure.getItemAsync.mockImplementation(async (key) => keys.get(key) ?? null);
    secure.setItemAsync.mockImplementation(async (key, value) => { keys.set(key, value); });
    secure.deleteItemAsync.mockImplementation(async (key) => { keys.delete(key); });
    const first = { accountId: 'a', origin: 'https://fixture-a.test', accessToken: 'fixture.access.a', refreshToken: 'fixture.refresh.a',
      lineage: 'lineage-a', sessionId: 'session-a', expiresAt: Date.now() + 10000 };
    const second = { ...first, accountId: 'b', origin: 'https://fixture-b.test', lineage: 'lineage-b' };
    await sessionStorage.saveSession!(first, () => {});
    await expect(sessionStorage.readSession!(second.origin)).resolves.toBeNull();
    await sessionStorage.saveSession!(second, () => {});
    await sessionStorage.retireSession!(first.origin, first.lineage);
    await expect(sessionStorage.readSession!(second.origin)).resolves.toEqual({ accessToken: second.accessToken, credentials: second });
    expect(keys.get('deletion-journal-fixture')).toBe('pending');
  });
});
