import { fetch as expoFetch } from 'expo/fetch';
import { createDeletionTransport, DeletionBeforeDispatch } from './accountDeletionTransport';
import { getApiBaseUrl } from './config';
import { HttpClient } from './httpClient';
import { passwordLogin } from './authService';

/** Bind identity verification, submission and proof-only tracking to the configured API. */
export function createAccountDeletionService() {
  let origin: string;
  try { origin = getApiBaseUrl(); } catch { return undefined; }
  if (!origin.startsWith('https://')) return undefined;
  const wire: typeof fetch = (url, init) => {
    if (getApiBaseUrl() !== origin || typeof url !== 'string' || new URL(url).origin !== origin) {
      throw new DeletionBeforeDispatch('ORIGIN_REJECTED');
    }
    return expoFetch(url, { ...init, credentials: 'omit', redirect: 'error' });
  };
  const client = new HttpClient({ baseUrl: () => origin, fetch: wire });
  return {
    transport: createDeletionTransport(origin, wire),
    reauthenticate: (email: string, password: string) => passwordLogin({ email, password }, client),
  };
}
