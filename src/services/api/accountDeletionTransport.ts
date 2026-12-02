export const deletionStatuses = ['Pending', 'Processing', 'Completed', 'RequiresIntervention'] as const;
export type DeletionStatus = typeof deletionStatuses[number];
export type MediaPurgeStatus = 'Pending' | 'Completed';
export type DeletionTarget = { origin: string; id: string; proof: string };
export interface DeletionTransport {
  submit(target: DeletionTarget, token: string): Promise<'accepted' | 'conflict' | 'unauthorized' | 'uncertain'>;
  status(target: DeletionTarget): Promise<{ status: DeletionStatus; mediaPurgeStatus: MediaPurgeStatus }>;
}

export const deletionUuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
export const deletionProof = /^[\da-f]{64}$/;

export class DeletionRateLimit extends Error {
  constructor(readonly waitMs: number) { super('Espera antes de volver a consultar el cierre.'); }
}

export class DeletionLookupError extends Error {
  constructor(readonly code: 'TARGET_INVALID' | 'NETWORK' | 'TIMEOUT' | 'REDIRECT' | 'HTTP_ERROR' | 'NOT_FOUND' | 'INVALID_RESPONSE', readonly status?: number) {
    super('No se pudo consultar el estado del cierre.');
  }
}

// Only throw from a known validation boundary before calling fetch.
export class DeletionBeforeDispatch extends Error {
  constructor(readonly code: 'TARGET_INVALID' | 'ORIGIN_REJECTED' | 'FOLLOW_UP_ONLY') {
    super('La solicitud se detuvo antes del envío.');
  }
}

export class DeletionDispatchUnconfirmed extends Error {
  constructor(readonly code: 'NETWORK' | 'TIMEOUT' | 'RESPONSE', readonly status?: number) {
    super('Consulta de baja no confirmada.');
  }
}

function retryDelay(value: string | null) {
  if (!value) return 30_000;
  const delay = /^\d{1,9}$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(delay) ? Math.max(15_000, delay) : 30_000;
}

function purgeStatus(value: unknown): MediaPurgeStatus {
  if (!value || typeof value !== 'object') throw new Error();
  const { status, attempts, nextAttemptAt } = value as Record<string, unknown>;
  const count = typeof attempts === 'string' && /^\d+$/.test(attempts) ? Number(attempts) : attempts;
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0 ||
    (nextAttemptAt !== null && (typeof nextAttemptAt !== 'string' || !Number.isFinite(Date.parse(nextAttemptAt))))) throw new Error();
  if (status === 'Completed') return 'Completed';
  if (['NotQueued', 'Pending', 'Processing', 'Failed'].some((s) => s === status)) return 'Pending';
  throw new Error();
}

/** Wire adapter for one approved HTTPS origin. All failures leaving it are sanitized. */
export function createDeletionTransport(origin: string, wire: typeof fetch, timeoutMs = 10000): DeletionTransport {
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin) throw new Error('Origen de baja inválido.');
  const request = async <T>(target: DeletionTarget, token: string | undefined, interpret: (response: Response) => Promise<T>) => {
    if (target.origin !== origin || !deletionUuid.test(target.id) || !deletionProof.test(target.proof) ||
      (token !== undefined && !/^\S+$/.test(token))) {
      if (token !== undefined) throw new DeletionBeforeDispatch('TARGET_INVALID');
      throw new DeletionLookupError('TARGET_INVALID');
    }
    const headers: Record<string, string> = { Accept: 'application/json', 'Cache-Control': 'no-store', 'X-Account-Deletion-Proof': target.proof };
    if (token !== undefined) {
      headers.Authorization = `Bearer ${token}`;
      headers['X-Account-Deletion-Id'] = target.id;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        new Promise<never>((_, reject) => { timer = setTimeout(() => { reject(token === undefined ? new DeletionLookupError('TIMEOUT') : new DeletionDispatchUnconfirmed('TIMEOUT')); controller.abort(); }, timeoutMs); }),
        wire(`${origin}/api/v1/users/me${token === undefined ? `/deletion/${target.id}` : ''}`, {
          method: token === undefined ? 'GET' : 'DELETE', headers, credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal,
        }).then((response) => {
          if (response.redirected || (response.url && new URL(response.url).origin !== origin) || (response.status >= 300 && response.status < 400)) throw new DeletionLookupError('REDIRECT', response.status);
          return interpret(response);
        }),
      ]);
    } catch (error) {
      if (error instanceof DeletionRateLimit || (token === undefined && error instanceof DeletionLookupError)) throw error;
      if (token === undefined) throw new DeletionLookupError('NETWORK');
      if (error instanceof DeletionBeforeDispatch || error instanceof DeletionDispatchUnconfirmed) throw error;
      throw new DeletionDispatchUnconfirmed(error instanceof DeletionLookupError ? 'RESPONSE' : 'NETWORK', error instanceof DeletionLookupError ? error.status : undefined);
    }
    finally { if (timer !== undefined) clearTimeout(timer); }
  };
  return {
    submit: (target, token) => request(target, token, async (response) => {
      if (response.status === 204) return 'accepted';
      if (response.status === 401) return 'unauthorized';
      if (response.status === 409 && (await response.json().catch(() => undefined))?.code === 'ACTIVE_ORDER_CONFLICT') return 'conflict';
      throw new DeletionDispatchUnconfirmed('RESPONSE', response.status);
    }),
    status: (target) => request(target, undefined, async (response) => {
      if (response.status === 429) throw new DeletionRateLimit(retryDelay(response.headers.get('Retry-After')));
      if (response.status !== 200) {
        const notFound = response.status === 404 && (await response.json().catch(() => undefined))?.code === 'ACCOUNT_DELETION_NOT_FOUND';
        throw new DeletionLookupError(notFound ? 'NOT_FOUND' : 'HTTP_ERROR', response.status);
      }
      try {
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object') throw new Error();
        const { operationId, status, stage, failureCode, mediaPurgeStatus, mediaPurge } = data as Record<string, unknown>;
        if (operationId !== target.id || !deletionStatuses.some((value) => value === status) || typeof stage !== 'string' ||
          (failureCode !== null && typeof failureCode !== 'string') || (mediaPurgeStatus !== undefined && mediaPurge !== undefined)) throw new Error();
        return { status: status as DeletionStatus, mediaPurgeStatus: purgeStatus(mediaPurge ?? mediaPurgeStatus) };
      } catch { throw new DeletionLookupError('INVALID_RESPONSE', 200); }
    }),
  };
}
