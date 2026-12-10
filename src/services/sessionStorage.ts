import * as SecureStore from 'expo-secure-store';

import { ApiError } from './api/errors';
import { bearerToken } from '@/utils/apiValidation';

const TOKEN_KEY = 'uttgo.aws.jwt';
const SIGNED_OUT = 'signed-out:v1';
const LEGACY_ORIGIN = 'https://3.129.142.54.nip.io';
let restoreBlocked = false;
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export type SessionCredentials = { accessToken: string; refreshToken: string; sessionId: string; accountId: string; origin: string; lineage: string; expiresAt: number };

export interface SessionStorage {
  read: () => Promise<string | null>;
  save: (token: string) => Promise<void>;
  clear: () => Promise<void>;
  retireIfCurrent?: (token: string) => Promise<void>;
  retireForLogin?: () => Promise<void>;
  retireMatching?: (fingerprint: string, digest: (token: string) => Promise<string>) => Promise<void>;
  readSession?: (origin: string) => Promise<{ accessToken: string; credentials?: SessionCredentials } | null>;
  saveSession?: (value: SessionCredentials, current: () => void, previous?: SessionCredentials) => Promise<void>;
  retireSession?: (origin: string, lineage?: string, accountId?: string) => Promise<void>;
}

function decodeStored(raw: string | null): { accessToken: string; credentials?: SessionCredentials } | null {
  if (!raw || raw === SIGNED_OUT) return null;
  if (!raw.startsWith('{')) return { accessToken: bearerToken(raw) };
  const value = JSON.parse(raw) as Record<string, unknown>;
  const { origin, accountId, sessionId, lineage, expiresAt } = value;
  if (value.v !== 2 || typeof origin !== 'string' || !origin.startsWith('https://') || typeof accountId !== 'string' || !accountId ||
      typeof sessionId !== 'string' || !sessionId || typeof lineage !== 'string' || !lineage ||
      typeof expiresAt !== 'number' || !Number.isSafeInteger(expiresAt) || expiresAt <= 0) throw new Error('Invalid stored session');
  if (typeof value.accessToken !== 'string' || typeof value.refreshToken !== 'string') throw new Error('Invalid stored credentials');
  const accessToken = bearerToken(value.accessToken);
  const refreshToken = bearerToken(value.refreshToken);
  if (accessToken === refreshToken || refreshToken === sessionId) throw new Error('Invalid stored credentials');
  return { accessToken, credentials: { accessToken, refreshToken, origin, accountId, sessionId, lineage, expiresAt } };
}

// Serializa escritura y borrado: un login pendiente no puede reescribir después de logout.
let pending: Promise<unknown> = Promise.resolve();
function storedOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(async () => {
    try {
      if (!await SecureStore.isAvailableAsync()) throw new Error('Unavailable');
      return await operation();
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'cancelled') throw error;
      throw new ApiError('storage', 'No se pudo acceder al almacenamiento seguro de la sesión.');
    }
  });
  pending = result.catch(() => undefined);
  return result;
}

export const sessionStorage: SessionStorage = {
  read: () => storedOperation(async () => {
    if (restoreBlocked) return null;
    return decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options))?.accessToken ?? null;
  }),
  save: (token) => {
    const validated = bearerToken(token);
    return storedOperation(async () => {
      await SecureStore.setItemAsync(TOKEN_KEY, validated, options);
      restoreBlocked = false;
    });
  },
  clear: () => {
    restoreBlocked = true;
    return storedOperation(retireToken);
  },
  retireIfCurrent: (token) => storedOperation(async () => {
    if (decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options))?.accessToken === token) await retireToken();
  }),
  retireForLogin: () => {
    restoreBlocked = true;
    return storedOperation(async () => {
      restoreBlocked = true;
      const token = await SecureStore.getItemAsync(TOKEN_KEY, options);
      if (token !== null && token !== SIGNED_OUT) await retireToken();
      else restoreBlocked = false;
    });
  },
  retireMatching: (fingerprint, digest) => storedOperation(async () => {
    const session = decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options));
    if (session && await digest(session.accessToken) === fingerprint) await retireToken();
  }),
  readSession: (origin) => storedOperation(async () => {
    if (restoreBlocked) return null;
    const session = decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options));
    return session && (session.credentials?.origin ?? LEGACY_ORIGIN) === origin ? session : null;
  }),
  saveSession: (value, current, previous) => storedOperation(async () => {
    current();
    if (previous) {
      const saved = decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options))?.credentials;
      if (!saved || saved.origin !== previous.origin || saved.accountId !== previous.accountId ||
          saved.lineage !== previous.lineage || saved.refreshToken !== previous.refreshToken) {
        throw new ApiError('cancelled', 'La operación de sesión fue cancelada.');
      }
    }
    current();
    const encoded = JSON.stringify({ v: 2, ...value });
    await SecureStore.setItemAsync(TOKEN_KEY, encoded, options);
    if (await SecureStore.getItemAsync(TOKEN_KEY, options) !== encoded) throw new Error('Session write not confirmed');
    restoreBlocked = false;
  }),
  retireSession: (origin, lineage, accountId) => storedOperation(async () => {
    const session = decodeStored(await SecureStore.getItemAsync(TOKEN_KEY, options));
    if (session && (session.credentials?.origin ?? LEGACY_ORIGIN) === origin &&
        (lineage === undefined || session.credentials?.lineage === lineage) &&
        (accountId === undefined || session.credentials?.accountId === accountId)) await retireToken();
  }),
};

async function retireToken() {
  restoreBlocked = true;
  let overwritten = false;
  try { await SecureStore.setItemAsync(TOKEN_KEY, SIGNED_OUT, options); overwritten = true; }
  catch { /* A successful delete can still retire the credential. */ }
  try { await SecureStore.deleteItemAsync(TOKEN_KEY, options); }
  catch (error) { if (!overwritten) throw error; }
  restoreBlocked = false;
}
