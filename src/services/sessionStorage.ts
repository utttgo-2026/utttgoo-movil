import * as SecureStore from 'expo-secure-store';

import { ApiError } from './api/errors';
import { authDiagnostic } from './authDiagnostics';
import { bearerToken } from '@/utils/apiValidation';

const TOKEN_KEY = 'uttgo.aws.jwt';
const SIGNED_OUT = 'signed-out:v1';
let restoreBlocked = false;
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface SessionStorage {
  read: () => Promise<string | null>;
  save: (token: string) => Promise<void>;
  clear: () => Promise<void>;
  retireForLogin?: () => Promise<void>;
  retireMatching?: (fingerprint: string, digest: (token: string) => Promise<string>) => Promise<void>;
}

// Serializa escritura y borrado: un login pendiente no puede reescribir después de logout.
let pending: Promise<unknown> = Promise.resolve();
function storedOperation<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(async () => {
    try {
      if (!await SecureStore.isAvailableAsync()) throw new Error('Unavailable');
      return await operation();
    } catch {
      throw new ApiError('storage', 'No se pudo acceder al almacenamiento seguro de la sesión.');
    }
  });
  pending = result.catch(() => undefined);
  return result;
}

export const sessionStorage: SessionStorage = {
  read: () => storedOperation(async () => {
    if (restoreBlocked) return null;
    authDiagnostic('SECURESTORE_READ_START');
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY, options);
      const found = token !== null && token !== SIGNED_OUT;
      authDiagnostic('SECURESTORE_READ_SUCCESS', { found });
      return found ? bearerToken(token) : null;
    } catch (error) {
      authDiagnostic('AUTH_BOOT_ERROR', { operation: 'securestore_read', kind: error instanceof ApiError ? error.kind : 'native' });
      throw error;
    }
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
    const token = await SecureStore.getItemAsync(TOKEN_KEY, options);
    if (token !== null && token !== SIGNED_OUT && await digest(token) === fingerprint) await retireToken();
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
