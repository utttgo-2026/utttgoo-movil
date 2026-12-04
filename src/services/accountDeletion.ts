import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { deletionProof, deletionUuid, DeletionBeforeDispatch, DeletionDispatchUnconfirmed, DeletionLookupError, DeletionRateLimit, type DeletionStatus, type DeletionTarget, type DeletionTransport, type MediaPurgeStatus } from './api/accountDeletionTransport';

export type DeletionView = { kind: 'idle' | 'blocked' | 'accepted' | 'cleanup' | 'dispatching' } |
  { kind: 'conflict'; receivedAt: number; restored?: true; account?: string } |
  { kind: 'beforeDispatch'; code: DeletionBeforeDispatch['code'] } |
  { kind: 'uncertain'; code?: DeletionDispatchUnconfirmed['code'] | 'UNKNOWN'; httpStatus?: number } |
  { kind: DeletionStatus; mediaPurgeStatus: MediaPurgeStatus } | { kind: 'rateLimited'; until: number } |
  { kind: 'lookupFailed'; stage: 'storage' | 'tracking' | 'get-status' | 'cleanup'; code: DeletionLookupError['code'] |
    'STORE_READ_FAILED' | 'RECORD_MISSING' | 'ACCOUNT_MISMATCH' | 'TRANSPORT_UNAVAILABLE' | 'STORE_WRITE_FAILED' | 'RECOVERY_BLOCKED' | 'UNKNOWN'; httpStatus?: number };
export type DeletionBinding = Omit<DeletionTarget, 'proof'> & { account: string; fingerprint: string };
type RecordV1 = DeletionBinding & ({ version: 1; phase: 'prepared' | 'possible'; proof: string; permitId?: string; serverSeen?: true; beforeDispatch?: DeletionBeforeDispatch['code'] } |
  { version: 1; phase: 'conflict'; proof: string; permitId?: string; receivedAt: number } |
  { version: 1; phase: 'reconciled'; permitId: string } |
  { version: 1; phase: 'cleanup'; mediaPurgeStatus: MediaPurgeStatus });
type PreparedRecord = DeletionBinding & { version: 1; phase: 'prepared'; proof: string; permitId?: string };
export interface DeletionStore {
  read(): Promise<RecordV1 | null>;
  write(record: RecordV1): Promise<void>;
  remove(): Promise<void>;
  archiveConflict?: (record: Extract<RecordV1, { phase: 'conflict' }>) => Promise<void>;
  reserve?: (record: PreparedRecord) => Promise<void>;
  forAccount?: (account: string, origin: string) => Promise<DeletionStore & { legacyUncertain?: boolean }>;
  findPendingAccount?: (fingerprint: string | null, origin: string) => Promise<string | null>;
  legacyUncertain?: boolean;
}

const storageError = () => new Error('No pudimos verificar el almacenamiento seguro de la solicitud.');
export function createDeletionStore(storage: { read(): Promise<string | null>; write(value: string): Promise<void>; remove(): Promise<void> }): DeletionStore {
  return {
    async read() {
      try {
        const raw = await storage.read();
        if (raw === null) return null;
        const r = JSON.parse(raw) as RecordV1;
        if (!r || r.version !== 1 || typeof r.account !== 'string' || !r.account || typeof r.id !== 'string' || !deletionUuid.test(r.id) ||
          typeof r.fingerprint !== 'string' || !deletionProof.test(r.fingerprint) || typeof r.origin !== 'string' ||
          !r.origin.startsWith('https://') || new URL(r.origin).origin !== r.origin) throw new Error();
        if (r.phase === 'cleanup' && ['Pending', 'Completed'].includes(r.mediaPurgeStatus)) return r;
        if (r.phase === 'conflict' && typeof r.proof === 'string' && deletionProof.test(r.proof) &&
            Number.isSafeInteger(r.receivedAt) && r.receivedAt > 0 && r.receivedAt <= 8.64e15 &&
            (r.permitId === undefined || /^[a-zA-Z\d_-]{8,64}$/.test(r.permitId))) return r;
        if (r.phase === 'reconciled' && typeof r.permitId === 'string' && /^[a-zA-Z\d_-]{8,64}$/.test(r.permitId)) return r;
        if ((r.phase === 'prepared' || r.phase === 'possible') && typeof r.proof === 'string' && deletionProof.test(r.proof) &&
            (r.beforeDispatch === undefined || (r.phase === 'possible' && ['TARGET_INVALID', 'ORIGIN_REJECTED', 'FOLLOW_UP_ONLY'].includes(r.beforeDispatch)))) return r;
        throw new Error();
      } catch { throw storageError(); }
    },
    async write(record) {
      try {
        const encoded = JSON.stringify(record);
        await storage.write(encoded);
        if (await storage.read() !== encoded) throw new Error();
      } catch { throw storageError(); }
    },
    async remove() {
      try { await storage.remove(); if (await storage.read() !== null) throw new Error(); }
      catch { throw storageError(); }
    },
  };
}

const key = 'uttgo.account-deletion.v1';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const pointerKey = 'uttgo.account-deletion.v2.pending';
let reservationQueue: Promise<unknown> = Promise.resolve();
let pointerQueue: Promise<unknown> = Promise.resolve();
const safeAccount = (account: string) => typeof account === 'string' && !!account && account === account.trim() && !/[\u0000-\u001f\u007f]/.test(account);
type PendingPointer = { account: string; origin: string; fingerprint: string };
const readPointers = async (storage: { read(key: string): Promise<string | null> }): Promise<PendingPointer[]> => {
  const raw = await storage.read(pointerKey);
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  const list: unknown[] = Array.isArray(value) ? value : [value];
  if (!list.every((item) => !!item && typeof item === 'object' && safeAccount((item as PendingPointer).account) &&
    typeof (item as PendingPointer).origin === 'string' && (item as PendingPointer).origin.startsWith('https://') &&
    /^[a-f\d]{64}$/i.test((item as PendingPointer).fingerprint))) throw storageError();
  return list as PendingPointer[];
};
const changePointerIndex = async (storage: { read(key: string): Promise<string | null>; write(key: string, value: string): Promise<void>; remove(key: string): Promise<void> }, change: (current: PendingPointer[]) => PendingPointer[]) => {
  const task = pointerQueue.then(async () => {
    const next = change(await readPointers(storage));
    const encoded = next.length ? JSON.stringify(next) : null;
    if (encoded === null) await storage.remove(pointerKey);
    else await storage.write(pointerKey, encoded);
    if (await storage.read(pointerKey) !== encoded) throw storageError();
  });
  pointerQueue = task.catch(() => undefined);
  return task;
};
export function createScopedDeletionStore(storage: { read(key: string): Promise<string | null>; write(key: string, value: string): Promise<void>; remove(key: string): Promise<void> }): DeletionStore {
const legacyStore = createDeletionStore({
  read: () => storage.read(key),
  write: (value) => storage.write(key, value),
  remove: () => storage.remove(key),
});
const secureRead = (slot: string) => storage.read(slot);
const secureWrite = (slot: string, value: string) => storage.write(slot, value);
const secureRemove = (slot: string) => storage.remove(slot);

/** Legacy slot remains untouched: copy + verify before allowing a scoped operation. */
return {
  ...legacyStore,
  async findPendingAccount(fingerprint, origin) {
    const pointers = await readPointers(storage);
    const active: PendingPointer[] = [];
    for (const pointer of pointers) {
      const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${pointer.origin}\n${pointer.account}`);
      const scoped = createDeletionStore({ read: () => secureRead(`uttgo.account-deletion.v2.${hash}`),
        write: (value) => secureWrite(`uttgo.account-deletion.v2.${hash}`, value), remove: () => secureRemove(`uttgo.account-deletion.v2.${hash}`) });
      const entry = await scoped.read();
      if (entry && ['possible', 'cleanup'].includes(entry.phase) && entry.account === pointer.account &&
        entry.origin === pointer.origin && entry.fingerprint === pointer.fingerprint) active.push(pointer);
    }
    if (active.length !== pointers.length) await changePointerIndex(storage, () => active);
    const matching = fingerprint === null ? active.filter((p) => p.origin === origin) :
      active.filter((p) => p.origin === origin && p.fingerprint === fingerprint);
    if (fingerprint === null && matching.length > 1) throw storageError();
    for (const pointer of matching) {
      const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${origin}\n${pointer.account}`);
      const scoped = createDeletionStore({ read: () => secureRead(`uttgo.account-deletion.v2.${hash}`),
        write: (value) => secureWrite(`uttgo.account-deletion.v2.${hash}`, value),
        remove: () => secureRemove(`uttgo.account-deletion.v2.${hash}`) });
      const entry = await scoped.read();
      if (entry && ['possible', 'cleanup'].includes(entry.phase) && entry.account === pointer.account &&
        entry.origin === origin && entry.fingerprint === pointer.fingerprint) return pointer.account;
    }
    try {
      const legacy = await legacyStore.read();
      return legacy && fingerprint !== null && legacy.fingerprint === fingerprint && legacy.origin === origin && safeAccount(legacy.account) ? legacy.account : null;
    } catch { return null; }
  },
  async forAccount(account, origin) {
    if (!safeAccount(account) || !origin.startsWith('https://') || new URL(origin).origin !== origin) throw storageError();
    const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${origin}\n${account}`);
    if (!/^[a-f\d]{64}$/i.test(digest)) throw storageError();
    const slot = `uttgo.account-deletion.v2.${digest}`;
    const migratedKey = `${slot}.migrated-v1`;
    let legacy: RecordV1 | null = null;
    let ambiguous = false;
    try { legacy = await legacyStore.read(); }
    catch {
      // Attribute a malformed v1 record only if its surviving owner field matches;
      // unknown ownership is retained globally but does not block unrelated accounts.
      try {
        const raw = await storage.read(key);
        const partial = raw ? JSON.parse(raw) as { account?: unknown; origin?: unknown } : null;
        ambiguous = partial?.account === account && partial.origin === origin;
      } catch { ambiguous = false; }
    }
    if (legacy?.account === account && legacy.origin !== origin) ambiguous = true;
    const inherited = legacy?.account === account && legacy.origin === origin ? legacy : null;
    const migrated = inherited !== null;
    const migratedMarker = inherited && JSON.stringify({ id: inherited.id, account, origin });
    const store = createDeletionStore({ read: () => secureRead(slot), write: (value) => secureWrite(slot, value), remove: () => secureRemove(slot) });
    const read = async () => {
      const current = await store.read();
      if (ambiguous) return current;
      if (inherited && !current) {
        await store.write(inherited); // Crash here leaves the legacy record intact for the next boot.
        if (JSON.stringify(await store.read()) !== JSON.stringify(inherited)) throw storageError();
      }
      const verified = await store.read();
      if (inherited && verified?.id === inherited.id && await secureRead(migratedKey) !== migratedMarker) {
        await secureWrite(migratedKey, migratedMarker!);
        if (await secureRead(migratedKey) !== migratedMarker) throw storageError();
      }
      if (inherited && verified && verified.id !== inherited.id && await secureRead(migratedKey) !== migratedMarker) throw storageError();
      return verified;
    };
    const scoped: DeletionStore = {
      legacyUncertain: ambiguous,
      read,
      async write(record) {
        if (record.account !== account || record.origin !== origin || ambiguous) throw storageError();
        await store.write(record);
        if (record.phase === 'possible') {
          await changePointerIndex(storage, (current) => [...current.filter((p) => !(p.account === account && p.origin === origin)),
            { account, origin, fingerprint: record.fingerprint }]);
        } else if (record.phase === 'conflict') {
          await changePointerIndex(storage, (current) => current.filter((p) =>
            !(p.account === account && p.origin === origin && p.fingerprint === record.fingerprint)));
        }
      },
      async remove() {
        const previous = await store.read();
        if (!previous) return;
        if (migrated) {
          await secureWrite(migratedKey, migratedMarker!);
          if (await secureRead(migratedKey) !== migratedMarker) throw storageError();
          await store.write({ version: 1, phase: 'reconciled', account, origin, fingerprint: previous.fingerprint,
            id: previous.id, permitId: 'migrated-v1' });
        } else await store.remove();
        await changePointerIndex(storage, (current) => current.filter((p) =>
          !(p.account === account && p.origin === origin && p.fingerprint === previous.fingerprint)));
      },
      async archiveConflict(record) {
        if (record.account !== account || record.origin !== origin) throw storageError();
        const archive = `${slot}.conflict.${record.id}`;
        const encoded = JSON.stringify(record);
        const existing = await secureRead(archive);
        if (existing !== null && existing !== encoded) throw storageError();
        if (existing === null) await secureWrite(archive, encoded);
        if (await secureRead(archive) !== encoded) throw storageError();
      },
      reserve(record) {
        const reserved = reservationQueue.then(async () => {
          const previous = await read();
          if (previous && previous.phase !== 'conflict' && previous.phase !== 'reconciled') throw storageError();
          if (previous?.id === record.id || previous?.phase === 'conflict' && previous.proof === record.proof) throw storageError();
          if (previous?.phase === 'conflict') await scoped.archiveConflict!(previous);
          await scoped.write(record);
        });
        reservationQueue = reserved.catch(() => undefined);
        return reserved;
      },
    };
    if (!ambiguous) await read();
    return scoped;
  },
};
}

export const deletionStore = createScopedDeletionStore({
  read: (slot) => SecureStore.getItemAsync(slot, options),
  write: (slot, value) => SecureStore.setItemAsync(slot, value, options),
  remove: (slot) => SecureStore.deleteItemAsync(slot, options),
});
export const deletionFingerprint = (jwt: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, jwt);
export async function newDeletionIdentity() {
  const id = Crypto.randomUUID();
  const bytes = await Crypto.getRandomBytesAsync(32);
  if (!deletionUuid.test(id) || bytes.length !== 32) throw new Error('No pudimos preparar la solicitud.');
  return { id, proof: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') };
}

/** Local freshness check only. AWS must verify signature, issuer and auth_time. */
export function deletionAuthFreshness(jwt: string, now = Date.now() / 1000, passwordLoginStartedAt?: number) {
  try {
    const segments = jwt.split('.');
    const payload = segments[1];
    if (segments.length !== 3 || !payload || !/^[\w-]+$/.test(payload) || payload.length % 4 === 1) return 'invalid';
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let carry = 0, bits = 0, escaped = '';
    for (const ch of payload) {
      carry = (carry << 6) | alphabet.indexOf(ch); bits += 6;
      if (bits >= 8) { bits -= 8; escaped += `%${((carry >> bits) & 255).toString(16).padStart(2, '0')}`; }
    }
    const { auth_time, iat, exp } = JSON.parse(decodeURIComponent(escaped));
    const authenticatedAt = typeof auth_time === 'string' && /^\d{1,12}$/.test(auth_time) ? Number(auth_time) : auth_time;
    if (!Number.isSafeInteger(exp) || exp <= now) return 'invalid';
    if (auth_time === undefined) {
      if (passwordLoginStartedAt === undefined || iat === undefined) return 'missing';
      const issuedAt = typeof iat === 'string' && /^\d{1,12}$/.test(iat) ? Number(iat) : iat;
      return Number.isFinite(passwordLoginStartedAt) && Number.isSafeInteger(issuedAt) && issuedAt >= Math.floor(passwordLoginStartedAt) &&
        issuedAt <= now && issuedAt < exp && now - issuedAt <= 900 ? 'recent-password-iat' : 'invalid';
    }
    if (!Number.isSafeInteger(authenticatedAt) || authenticatedAt > now) return 'invalid';
    return now - authenticatedAt <= 900 ? 'recent' : 'stale';
  } catch { return 'invalid'; }
}

export function recentDeletionAuth(jwt: string, now = Date.now() / 1000): boolean {
  return deletionAuthFreshness(jwt, now) === 'recent';
}

export class AccountDeletion {
  private store: DeletionStore;
  private account?: string;
  private boundOrigin?: string;
  private work?: Promise<void>;
  private unresolved = false;
  private nextLookup = 0;
  private view: DeletionView = { kind: 'idle' };
  private readonly listeners = new Set<(view: DeletionView) => void>();

  constructor(private readonly baseStore: DeletionStore, private readonly transport: DeletionTransport | undefined,
    private readonly retire: (binding: DeletionBinding) => Promise<void>) { this.store = baseStore; }
  async selectAccount(account: string, origin: string, check: () => void) {
    if (!this.baseStore.forAccount) return;
    if (this.work) throw storageError();
    const scoped = await this.baseStore.forAccount(account, origin);
    check();
    this.store = scoped;
    this.account = account;
    this.boundOrigin = origin;
    this.unresolved = false;
    this.nextLookup = 0;
    this.publish({ kind: 'idle' });
    await this.restore(check);
  }
  async findPendingAccount(fingerprint: string | null, origin: string) { return this.baseStore.findPendingAccount?.(fingerprint, origin) ?? null; }
  get enabled() { return this.transport !== undefined; }
  canStart(account: string) {
    return this.enabled && !!account && (!this.baseStore.forAccount ||
      this.account === account && !this.store.legacyUncertain) && !this.restricted && this.view.kind !== 'Completed';
  }
  get busy() { return this.work !== undefined; }
  get restricted() { return !['idle', 'conflict', 'Completed'].includes(this.view.kind); }
  snapshot() { return this.view; }
  subscribe(listener: (view: DeletionView) => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; }
  private publish(view: DeletionView) { this.view = view; this.listeners.forEach((listener) => listener(view)); }
  leaveTracking() {
    if (this.work) return;
    // The scoped journal and its proof are unchanged; only this account's view is hidden.
    this.account = undefined;
    this.boundOrigin = undefined;
    this.store = this.baseStore;
    this.unresolved = false;
    this.publish({ kind: 'idle' });
  }
  dismissReceipt() { if (this.view.kind === 'Completed') this.publish({ kind: 'idle' }); }

  async assertOrdinarySession() {
    if (this.work || this.restricted) throw new Error('Primero revisa la solicitud de cierre de cuenta.');
    try {
      const record = await this.store.read();
      if (record && record.phase !== 'reconciled' && record.phase !== 'conflict') { this.unresolved = record.phase !== 'prepared'; this.publish({ kind: 'uncertain' }); }
    } catch { this.publish({ kind: 'blocked' }); }
    if (this.work || this.restricted) throw new Error('Primero revisa la solicitud de cierre de cuenta.');
  }

  private run(work: () => Promise<void>) {
    if (this.work) return this.work;
    const task = Promise.resolve().then(work);
    this.work = task;
    const release = () => { if (this.work === task) this.work = undefined; };
    void task.then(release, release);
    return task;
  }

  restore(check: () => void) { return this.reconcile(check, false); }
  refresh(check: () => void) { return this.reconcile(check, true); }

  private reconcile(check: () => void, query: boolean) {
    return this.run(async () => {
      let record: RecordV1 | null;
      try { record = await this.store.read(); }
      catch { check(); this.publish(query ? { kind: 'lookupFailed', stage: 'storage', code: 'STORE_READ_FAILED' } : { kind: 'blocked' }); return; }
      check();
      if (!record) {
        if (this.restricted) this.publish(this.unresolved
          ? { kind: 'lookupFailed', stage: 'storage', code: 'RECORD_MISSING' } : { kind: 'idle' });
        return;
      }
      if (record.phase === 'reconciled') { this.unresolved = false; if (this.restricted) this.publish({ kind: 'idle' }); return; }
      if (record.phase === 'conflict') {
        this.unresolved = false;
        this.publish({ kind: 'conflict', receivedAt: record.receivedAt, account: record.account, restored: true });
        return;
      }
      this.unresolved = record.phase !== 'prepared';
      if (record.phase === 'prepared') {
        try { await this.store.remove(); check(); this.publish({ kind: 'idle' }); }
        catch { check(); this.publish({ kind: 'blocked' }); }
      } else if (record.phase === 'cleanup') {
        this.publish({ kind: 'cleanup' });
        if (this.transport) await this.finish(record, check);
        else if (query) this.publish({ kind: 'lookupFailed', stage: 'tracking', code: 'TRANSPORT_UNAVAILABLE' });
      } else {
        if (!query || ['idle', 'blocked'].includes(this.view.kind)) this.publish(record.beforeDispatch
          ? { kind: 'beforeDispatch', code: record.beforeDispatch } : { kind: 'uncertain' });
        if (query && this.transport) await this.readStatus(record, this.transport, check);
        else if (query) this.publish({ kind: 'lookupFailed', stage: 'tracking', code: 'TRANSPORT_UNAVAILABLE' });
      }
    });
  }

  submit(input: { account: string; origin: string; fingerprint: string; token: string }, check: () => void, fresh: () => boolean = () => true,
    checkDispatched: () => void = check) {
    const transport = this.transport;
    if (!transport || !this.canStart(input.account)) throw new Error('El envío de solicitudes de cierre no está habilitado.');
    if (this.work || this.restricted) throw new Error('Ya hay una solicitud de cierre en curso.');
    return this.run(async () => {
      check();
      let existing: RecordV1 | null;
      try { existing = await this.store.read(); }
      catch { check(); this.publish({ kind: 'blocked' }); throw storageError(); }
      check();
      if (this.account && (this.account !== input.account || this.boundOrigin !== input.origin)) throw storageError();
      if (existing && existing.phase !== 'conflict' && existing.phase !== 'reconciled') {
        this.unresolved = existing.phase !== 'prepared'; this.publish({ kind: 'uncertain' }); return;
      }
      const { id, proof } = await newDeletionIdentity();
      check();
      if (id === existing?.id || (existing?.phase === 'conflict' && proof === existing.proof)) throw new Error('No se pudo preparar una solicitud nueva.');
      if (existing?.phase === 'conflict') {
        if (this.baseStore.forAccount && !this.store.archiveConflict) throw storageError();
        await this.store.archiveConflict?.(existing);
        check();
      }
      const record = { version: 1, origin: input.origin, account: input.account, fingerprint: input.fingerprint, id, proof } as const;
      const save = async (phase: 'prepared' | 'possible') => {
        try { await this.store.write({ ...record, phase }); }
        catch { check(); this.publish({ kind: 'blocked' }); throw storageError(); }
        check();
      };
      if (this.store.reserve) {
        try { await this.store.reserve({ ...record, phase: 'prepared' }); }
        catch { check(); this.publish({ kind: 'blocked' }); throw storageError(); }
        check();
      } else await save('prepared');
      const discardUnsent = async () => {
        try { await this.store.remove(); check(); }
        catch { check(); this.publish({ kind: 'blocked' }); }
      };
      await save('possible');
      if (!fresh()) {
        await discardUnsent();
        throw new Error('Vuelve a confirmar tu identidad.');
      }
      let result: Awaited<ReturnType<DeletionTransport['submit']>>;
      check();
      // Invoke the transport before changing the root screen. That change unmounts
      // the confirmation form and cancels its reauth revision, not the operation.
      try {
        const response = transport.submit(record, input.token);
        this.unresolved = true; this.publish({ kind: 'dispatching' });
        result = await response;
      }
      catch (error) {
        checkDispatched();
        this.unresolved = true;
        if (error instanceof DeletionBeforeDispatch) {
          // Keep the original journal and spent marker. If this write fails, reboot remains conservative.
          try { await this.store.write({ ...record, phase: 'possible', beforeDispatch: error.code }); }
          catch { /* The existing durable marker is still the recovery authority. */ }
          checkDispatched();
          this.publish({ kind: 'beforeDispatch', code: error.code });
        } else this.publish(error instanceof DeletionDispatchUnconfirmed
          ? { kind: 'uncertain', code: error.code, httpStatus: error.status }
          : { kind: 'uncertain', code: 'UNKNOWN' });
        return;
      }
      checkDispatched();
      if (result === 'conflict') {
        const receivedAt = Date.now();
        try {
          await this.store.write({ ...record, phase: 'conflict', receivedAt });
          checkDispatched(); this.unresolved = false; this.publish({ kind: 'conflict', receivedAt, account: record.account });
        }
        catch { checkDispatched(); this.publish({ kind: 'blocked' }); }
      } else if (result === 'accepted') {
        this.publish({ kind: 'accepted' });
        await this.readStatus({ ...record, phase: 'possible' }, transport, checkDispatched);
      } else this.publish({ kind: 'uncertain', ...(result === 'unauthorized' ? { code: 'RESPONSE', httpStatus: 401 } : {}) });
    });
  }

  private async readStatus(record: Extract<RecordV1, { proof: string }>, transport: DeletionTransport, check: () => void) {
    if (Date.now() < this.nextLookup) { this.publish({ kind: 'rateLimited', until: this.nextLookup }); return; }
    let result: Awaited<ReturnType<DeletionTransport['status']>>;
    try { result = await transport.status(record); }
    catch (error) {
      check();
      this.lookupFailure(error);
      return;
    }
    check();
    await this.acceptStatus(record, result, check);
  }

  private lookupFailure(error: unknown) {
    if (error instanceof DeletionRateLimit) {
      this.nextLookup = Date.now() + error.waitMs;
      this.publish({ kind: 'rateLimited', until: this.nextLookup });
    } else this.publish(error instanceof DeletionLookupError
      ? { kind: 'lookupFailed', stage: 'get-status', code: error.code, httpStatus: error.status }
      : { kind: 'lookupFailed', stage: 'get-status', code: 'UNKNOWN' });
  }

  private async acceptStatus(record: Extract<RecordV1, { proof: string }>, result: Awaited<ReturnType<DeletionTransport['status']>>, check: () => void) {
    if (result.status !== 'Completed') {
      if (record.phase !== 'possible' || !record.serverSeen) {
        try { await this.store.write({ ...record, phase: 'possible', serverSeen: true }); }
        catch { check(); this.publish({ kind: 'lookupFailed', stage: 'storage', code: 'STORE_WRITE_FAILED', httpStatus: 200 }); return; }
        check();
      }
      this.publish({ kind: result.status, mediaPurgeStatus: result.mediaPurgeStatus }); return;
    }
    const terminal = { version: 1, id: record.id, origin: record.origin, account: record.account, fingerprint: record.fingerprint,
      phase: 'cleanup', mediaPurgeStatus: result.mediaPurgeStatus } as const;
    try { await this.store.write(terminal); }
    catch { check(); this.publish({ kind: 'lookupFailed', stage: 'cleanup', code: 'STORE_WRITE_FAILED', httpStatus: 200 }); return; }
    check();
    await this.finish(terminal, check);
  }

  private async finish(record: Extract<RecordV1, { phase: 'cleanup' }>, check: () => void) {
    this.publish({ kind: 'cleanup' });
    try {
      await this.retire(record); check();
      await this.store.remove(); check();
      this.unresolved = false; this.publish({ kind: 'Completed', mediaPurgeStatus: record.mediaPurgeStatus });
    } catch { check(); }
  }
}
