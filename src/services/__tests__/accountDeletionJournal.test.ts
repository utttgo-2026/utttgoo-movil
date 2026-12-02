import * as Crypto from 'expo-crypto';
import { AccountDeletion, createScopedDeletionStore } from '../accountDeletion';
import { AuthSession } from '../authSession';
import { sessionContract } from '../api/sessionContract';
import { orderJournalFixture } from '../__fixtures__/orderJournal';
import type { DeletionTransport } from '../api/accountDeletionTransport';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, value: string) => jest.requireActual<typeof import('node:crypto')>('node:crypto')
    .createHash('sha256').update(value).digest('hex'),
  randomUUID: jest.fn(() => '12345678-1234-4123-8123-123456789012'),
  getRandomBytesAsync: jest.fn(async () => new Uint8Array(32).fill(21)),
}));

const origin = 'https://isolated.example.test';
const accountA = 'aaa-account';
const accountB = 'bbb-account';
const pendingRecord = (account: string, token: string) => ({ version: 1, phase: 'possible', id: '12345678-1234-4123-8123-123456789012',
  account, origin, fingerprint: hash(token), proof: '19'.repeat(32) } as const);
const hash = (value: string) => jest.requireActual<typeof import('node:crypto')>('node:crypto').createHash('sha256').update(value).digest('hex');

function fixture() {
  const entries = new Map<string, string>();
  const io = {
    read: jest.fn(async (key: string) => entries.get(key) ?? null),
    write: jest.fn(async (key: string, value: string) => { entries.set(key, value); }),
    remove: jest.fn(async (key: string) => { entries.delete(key); }),
  };
  return { entries, io, store: createScopedDeletionStore(io) };
}

function createTestSession(store: ReturnType<typeof createScopedDeletionStore>, accountA: string, accountB: string) {
  const reply = (data: unknown) => ({ data, status: 200, headers: {} });
  const identity = (id: string) => ({ id, email: `${id}@uttt.edu.mx`, displayName: 'Fixture', roles: ['Buyer'], accountStatus: 'Active' });
  const transport: DeletionTransport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn() };
  const session = new AuthSession({
    storage: { read: async () => null, save: async () => undefined, clear: async () => undefined },
    journal: orderJournalFixture(), assertSecureTransport: () => undefined, contract: sessionContract,
    auth: { login: jest.fn(async ({ email }) => { const id = email.startsWith(accountA) ? accountA : accountB;
      return reply({ accessToken: `token-${id}`, expiresIn: 3600, tokenType: 'Bearer', user: identity(id) }); }),
      getMe: jest.fn(async (token) => reply(identity(token.replace('token-', '')))), register: jest.fn() },
    users: { getMe: jest.fn(async (token) => reply({ ...identity(token.replace('token-', '')), phone: null, avatarUrl: null })), updateMe: jest.fn() },
    deletion: { store, origin: () => origin, transport },
  });
  return { session, transport };
}

test('A possible is isolated from B and B→A restores A without replaying DELETE', async () => {
  const { store } = fixture();
  const transport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn().mockResolvedValue({ status: 'Pending', mediaPurgeStatus: 'Pending' }) };
  const flow = new AccountDeletion(store, transport, jest.fn());
  await flow.selectAccount(accountA, origin, () => undefined);
  await flow.submit({ account: accountA, origin, fingerprint: hash('token-A'), token: 'token-A' }, () => undefined);
  const a = await store.forAccount!(accountA, origin);
  const saved = await a.read();
  await flow.selectAccount(accountB, origin, () => undefined);
  expect(flow.restricted).toBe(false);
  expect(flow.canStart(accountB)).toBe(true);
  expect(await store.forAccount!(accountB, origin).then((slot) => slot.read())).toBeNull();
  await flow.selectAccount(accountA, origin, () => undefined);
  expect(flow.restricted).toBe(true);
  expect(await a.read()).toEqual(saved);
  await flow.refresh(() => undefined);
  expect(flow.snapshot()).toMatchObject({ kind: 'Pending' });
  expect(transport.submit).toHaveBeenCalledTimes(1);
});

test('a definitive 409 receipt is archived before another account can write, then A can retry with a new UUID', async () => {
  const { store, entries } = fixture();
  const transport = { submit: jest.fn().mockResolvedValueOnce('conflict').mockResolvedValue('uncertain'), status: jest.fn() };
  const flow = new AccountDeletion(store, transport, jest.fn());
  await flow.selectAccount(accountA, origin, () => undefined);
  await flow.submit({ account: accountA, origin, fingerprint: hash('A'), token: 'A' }, () => undefined);
  const conflict = await store.forAccount!(accountA, origin).then((slot) => slot.read());
  expect(conflict).toMatchObject({ phase: 'conflict', account: accountA });
  await flow.selectAccount(accountB, origin, () => undefined);
  await flow.submit({ account: accountB, origin, fingerprint: hash('B'), token: 'B' }, () => undefined);
  expect(await store.forAccount!(accountA, origin).then((slot) => slot.read())).toEqual(conflict);
  await flow.selectAccount(accountA, origin, () => undefined);
  jest.mocked(Crypto.randomUUID).mockReturnValueOnce('12345678-1234-4123-8123-123456789013');
  jest.mocked(Crypto.getRandomBytesAsync).mockResolvedValueOnce(new Uint8Array(32).fill(41));
  await flow.submit({ account: accountA, origin, fingerprint: hash('A'), token: 'A' }, () => undefined);
  expect(await store.forAccount!(accountA, origin).then((slot) => slot.read())).toMatchObject({ phase: 'possible', account: accountA });
  expect([...entries.keys()].some((key) => key.includes('.conflict.') && entries.get(key) === JSON.stringify(conflict))).toBe(true);
  expect(transport.submit).toHaveBeenCalledTimes(3);
});

test('verifiable v1 owner migrates by copy, survives a failed write and never exposes A to B', async () => {
  const { store, entries, io } = fixture();
  const old = pendingRecord(accountA, 'token-A');
  entries.set('uttgo.account-deletion.v1', JSON.stringify(old));
  expect(await store.forAccount!(accountB, origin).then((slot) => slot.read())).toBeNull();
  io.write.mockImplementationOnce(async (key, value) => { if (key.includes('.v2.')) throw new Error('native crash'); entries.set(key, value); });
  await expect(store.forAccount!(accountA, origin)).rejects.toThrow();
  expect(entries.get('uttgo.account-deletion.v1')).toBe(JSON.stringify(old));
  const restarted = createScopedDeletionStore(io);
  const slot = await restarted.forAccount!(accountA, origin);
  expect(await slot.read()).toEqual(old);
  await slot.remove();
  expect(entries.get('uttgo.account-deletion.v1')).toBe(JSON.stringify(old));
  expect(await (await createScopedDeletionStore(io).forAccount!(accountA, origin)).read()).toMatchObject({ phase: 'reconciled' });
  const flow = new AccountDeletion(createScopedDeletionStore(io), { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn() }, jest.fn());
  await flow.selectAccount(accountA, origin, () => undefined);
  jest.mocked(Crypto.randomUUID).mockReturnValueOnce('12345678-1234-4123-8123-123456789013');
  await flow.submit({ account: accountA, origin, fingerprint: hash('new-token'), token: 'new-token' }, () => undefined);
  expect(await (await createScopedDeletionStore(io).forAccount!(accountA, origin)).read()).toMatchObject({ phase: 'possible', account: accountA });
});

test('a crash after copying v1 but before verifying the copy resumes without overwriting the original', async () => {
  const { io, entries, store } = fixture();
  const old = pendingRecord(accountA, 'token-A');
  entries.set('uttgo.account-deletion.v1', JSON.stringify(old));
  let interrupt = true;
  io.read.mockImplementation(async (key) => {
    if (interrupt && key.startsWith('uttgo.account-deletion.v2.') && entries.has(key)) { interrupt = false; return null; }
    return entries.get(key) ?? null;
  });
  await expect(store.forAccount!(accountA, origin)).rejects.toThrow();
  expect(entries.get('uttgo.account-deletion.v1')).toBe(JSON.stringify(old));
  const resumed = createScopedDeletionStore(io);
  expect(await (await resumed.forAccount!(accountA, origin)).read()).toEqual(old);
  expect(await (await resumed.forAccount!(accountB, origin)).read()).toBeNull();
});

test('Completed retires only A scoped journal while B possible remains recoverable', async () => {
  const { store } = fixture();
  const retire = jest.fn(async () => undefined);
  const transport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn().mockResolvedValue({ status: 'Completed', mediaPurgeStatus: 'Pending' }) };
  const a = new AccountDeletion(store, transport, retire);
  const b = new AccountDeletion(store, transport, retire);
  await a.selectAccount(accountA, origin, () => undefined);
  await b.selectAccount(accountB, origin, () => undefined);
  await a.submit({ account: accountA, origin, fingerprint: hash('A'), token: 'A' }, () => undefined);
  await b.submit({ account: accountB, origin, fingerprint: hash('B'), token: 'B' }, () => undefined);
  await a.refresh(() => undefined);
  expect(a.snapshot()).toMatchObject({ kind: 'Completed' });
  expect(retire).toHaveBeenCalledWith(expect.objectContaining({ account: accountA }));
  expect(retire).not.toHaveBeenCalledWith(expect.objectContaining({ account: accountB }));
  expect(await (await store.forAccount!(accountA, origin)).read()).toBeNull();
  expect(await (await store.forAccount!(accountB, origin)).read()).toMatchObject({ phase: 'possible', account: accountB });
  expect(transport.submit).toHaveBeenCalledTimes(2);
});

test('unattributable v1 is preserved and blocks DELETE without blocking another account login', async () => {
  const { store, entries } = fixture();
  entries.set('uttgo.account-deletion.v1', JSON.stringify({ ...pendingRecord(accountA, 'token-A'), account: null }));
  const { session, transport } = createTestSession(store, accountA, accountB);
  await expect(session.login(`${accountB}@uttt.edu.mx`, 'synthetic-password')).resolves.toMatchObject({ id: accountB });
  expect(session.deletion!.canStart(accountB)).toBe(true);
  expect(session.deletion!.restricted).toBe(false);
  expect(session.deletion!.canStart(accountB)).toBe(true);
  await session.deletion!.submit({ account: accountB, origin, fingerprint: hash('token-B'), token: 'token-B' }, () => undefined);
  expect(transport.submit).toHaveBeenCalledTimes(1);
  expect(entries.has('uttgo.account-deletion.v1')).toBe(true);
});

test('malformed legacy journal whose surviving owner matches blocks only that account deletion', async () => {
  const { store, entries } = fixture();
  entries.set('uttgo.account-deletion.v1', JSON.stringify({ ...pendingRecord(accountA, 'old-token'), id: 'bad-id' }));
  const { session, transport } = createTestSession(store, accountA, accountB);
  await expect(session.login(`${accountA}@uttt.edu.mx`, 'synthetic-password')).resolves.toMatchObject({ id: accountA });
  expect(session.deletion!.canStart(accountA)).toBe(false);
  expect(transport.submit).not.toHaveBeenCalled();
  expect(entries.has('uttgo.account-deletion.v1')).toBe(true);
});

test('an active scoped request cannot be switched to another account while a GET is in flight', async () => {
  const { store } = fixture();
  let finish!: (value: { status: 'Completed'; mediaPurgeStatus: 'Pending' }) => void;
  let began!: () => void;
  const started = new Promise<void>((resolve) => { began = resolve; });
  const transport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn(() => new Promise<{ status: 'Completed'; mediaPurgeStatus: 'Pending' }>((resolve) => { finish = resolve; began(); })) };
  const retire = jest.fn();
  const flow = new AccountDeletion(store, transport, retire);
  await flow.selectAccount(accountA, origin, () => undefined);
  await flow.submit({ account: accountA, origin, fingerprint: hash('A'), token: 'A' }, () => undefined);
  const lookup = flow.refresh(() => undefined);
  await started;
  await expect(flow.selectAccount(accountB, origin, () => undefined)).rejects.toThrow();
  expect(flow.restricted).toBe(true);
  finish({ status: 'Completed', mediaPurgeStatus: 'Pending' });
  await lookup;
  expect(retire).toHaveBeenCalledWith(expect.objectContaining({ account: accountA }));
  await flow.selectAccount(accountB, origin, () => undefined);
  expect(flow.snapshot()).toEqual({ kind: 'idle' });
});

test('two coordinators for the same account cannot both reserve or send DELETE', async () => {
  const { store } = fixture();
  const transport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn() };
  const one = new AccountDeletion(store, transport, jest.fn());
  const two = new AccountDeletion(store, transport, jest.fn());
  await one.selectAccount(accountA, origin, () => undefined);
  await two.selectAccount(accountA, origin, () => undefined);
  const intent = { account: accountA, origin, fingerprint: hash('token-A'), token: 'token-A' };
  const results = await Promise.allSettled([one.submit(intent, () => undefined), two.submit(intent, () => undefined)]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(transport.submit).toHaveBeenCalledTimes(1);
  expect(await store.forAccount!(accountA, origin).then((slot) => slot.read())).toMatchObject({ phase: 'possible' });
});

test('AuthSession switches to B while A is possible, and late A status cannot affect B', async () => {
  const { store } = fixture();
  let token = 'token-A';
  const reply = (data: unknown) => ({ data, status: 200, headers: {} });
  const identity = (name: string) => ({ id: name, email: `${name}@uttt.edu.mx`, displayName: name, roles: ['Buyer'], accountStatus: 'Active' });
  const transport = { submit: jest.fn().mockResolvedValue('uncertain'), status: jest.fn() };
  const session = new AuthSession({
    storage: { read: async () => token, save: async (value) => { token = value; }, clear: async () => { token = ''; } },
    journal: orderJournalFixture(), contract: sessionContract, assertSecureTransport: () => undefined,
    auth: { login: jest.fn(async ({ email }) => reply({ accessToken: email.includes('bbb') ? 'token-B' : 'token-A', expiresIn: 3600,
      tokenType: 'Bearer', user: { id: email.includes('bbb') ? accountB : accountA, roles: ['Buyer'], accountStatus: 'Active' } })),
      register: jest.fn(), getMe: jest.fn(async (value) => reply(identity(value === 'token-B' ? accountB : accountA))) },
    users: { getMe: jest.fn(async (value) => reply({ ...identity(value === 'token-B' ? accountB : accountA), phone: null, avatarUrl: null })), updateMe: jest.fn() },
    deletion: { store, origin: () => origin, transport },
  });
  expect(await session.restore()).toMatchObject({ id: accountA });
  await session.deletion!.submit({ account: accountA, origin, fingerprint: hash(token), token }, () => undefined);
  await expect(session.login(`${accountB}@uttt.edu.mx`, 'synthetic-password').catch((error: Error) => { throw new Error(`first B: ${error.message}`); })).resolves.toMatchObject({ id: accountB });
  expect(session.deletion!.snapshot()).toEqual({ kind: 'idle' });
  expect(await session.deletion!.findPendingAccount(hash('token-A'), origin)).toBe(accountA);
  const aResult = await session.login(`${accountA}@uttt.edu.mx`, 'synthetic-password')
    .then(() => 'accepted', (error: { kind?: string }) => error.kind);
  expect(aResult).toBe('validation');
  expect(session.deletion!.restricted).toBe(true);
  await expect(session.login(`${accountB}@uttt.edu.mx`, 'synthetic-password').catch((error: Error) => { throw new Error(`second B: ${error.message}`); })).resolves.toMatchObject({ id: accountB });
  expect(session.deletion!.snapshot()).toEqual({ kind: 'idle' });
  const returned = new AuthSession({
    storage: { read: async () => 'token-A', save: async () => undefined, clear: async () => undefined },
    journal: orderJournalFixture(), contract: sessionContract, assertSecureTransport: () => undefined,
    auth: { login: jest.fn(), register: jest.fn(), getMe: jest.fn(async () => reply(identity(accountA))) },
    users: { getMe: jest.fn(async () => reply({ ...identity(accountA), phone: null, avatarUrl: null })), updateMe: jest.fn() },
    deletion: { store, origin: () => origin, transport },
  });
  expect(await returned.restore()).toBeNull();
  expect(returned.deletion!.restricted).toBe(true);
  const withoutJwt = new AuthSession({
    storage: { read: async () => null, save: async () => undefined, clear: async () => undefined },
    journal: orderJournalFixture(), contract: sessionContract, assertSecureTransport: () => undefined,
    auth: { login: jest.fn(), register: jest.fn(), getMe: jest.fn() },
    users: { getMe: jest.fn(), updateMe: jest.fn() },
    deletion: { store, origin: () => origin, transport },
  });
  expect(await withoutJwt.restore()).toBeNull();
  expect(withoutJwt.deletion!.restricted).toBe(true);
  expect(transport.submit).toHaveBeenCalledTimes(1);
});
