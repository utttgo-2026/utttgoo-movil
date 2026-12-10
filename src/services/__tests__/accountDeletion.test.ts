import { AccountDeletion, createDeletionStore, newDeletionIdentity, recentDeletionAuth } from '../accountDeletion';
import { ApiError } from '../api/errors';
import { createDeletionTransport, DeletionBeforeDispatch, DeletionRateLimit, type DeletionTransport } from '../api/accountDeletionTransport';
import * as Crypto from 'expo-crypto';
import { AuthSession } from '../authSession';
import { sessionContract } from '../api/sessionContract';
import { orderJournalFixture } from '../__fixtures__/orderJournal';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '12345678-1234-4123-8123-123456789012'),
  getRandomBytesAsync: jest.fn(async (length: number) => Uint8Array.from({ length }, (_, i) => i)),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_algorithm: string, value: string) => jest.requireActual<typeof import('node:crypto')>('node:crypto').createHash('sha256').update(value).digest('hex'),
}));
const origin = 'https://deletion.example.test';
const input = { origin, account: 'fixture-a', fingerprint: 'a'.repeat(64), token: 'synthetic.fixture.token' };
const check = () => undefined;
const id = '12345678-1234-4123-8123-123456789012';

function fixture() {
  let value: string | null = null;
  const io = {
    read: jest.fn(async () => value), write: jest.fn(async (next: string) => { value = next; }),
    remove: jest.fn(async () => { value = null; }),
  };
  const store = createDeletionStore(io);
  const submit = jest.fn<ReturnType<DeletionTransport['submit']>, Parameters<DeletionTransport['submit']>>().mockResolvedValue('uncertain');
  const status = jest.fn<ReturnType<DeletionTransport['status']>, Parameters<DeletionTransport['status']>>().mockResolvedValue({ status: 'Pending', mediaPurgeStatus: 'Pending' });
  const transport = { submit, status };
  const retire = jest.fn(async (_binding: { fingerprint: string }) => undefined);
  const restart = () => new AccountDeletion(store, transport, retire);
  return { io, store, transport, retire, restart, flow: restart() };
}

test('native RNG supplies a UUID and independent 32 bytes for a 64-character proof', async () => {
  const result = await newDeletionIdentity();
  expect(Crypto.randomUUID).toHaveBeenCalled();
  expect(Crypto.getRandomBytesAsync).toHaveBeenCalledWith(32);
  expect(result).toEqual({ id, proof: Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0')).join('') });
});

test('local auth_time rejects missing, future and stale authentication despite unexpired JWT', () => {
  const jwt = (data: object) => `test.${Buffer.from(JSON.stringify(data)).toString('base64url')}.sig`;
  expect(recentDeletionAuth(jwt({ exp: 2000, auth_time: 100 }), 1000)).toBe(true);
  for (const data of [{ exp: 2000 }, { exp: 2000, auth_time: 99 }, { exp: 2000, auth_time: 1001 }, { exp: 999, auth_time: 900 }]) {
    expect(recentDeletionAuth(jwt(data), 1000)).toBe(false);
  }
});

test('deployment gate has no transport, generation or reservation', () => {
  const { store, retire, io } = fixture();
  const blocked = new AccountDeletion(store, undefined, retire);
  expect(() => blocked.submit(input, check)).toThrow();
  expect(io.write).not.toHaveBeenCalled();
});

test('double tap reserves once; verification failure never dispatches', async () => {
  const { flow, transport, io, store } = fixture();
  io.write.mockImplementationOnce(async () => undefined);
  const work = flow.submit(input, check);
  expect(() => flow.submit(input, check)).toThrow();
  await expect(work).rejects.toThrow();
  expect(transport.submit).not.toHaveBeenCalled();
  expect(await store.read()).toBeNull();
});

test('prepared slot before possible-dispatch is discarded on restart; no DELETE is replayed', async () => {
  const { flow, transport, io, restart, store } = fixture();
  io.write.mockImplementationOnce(async (raw) => { await Promise.resolve(); io.read.mockResolvedValueOnce(raw); })
    .mockRejectedValueOnce(new Error('device locked'));
  await expect(flow.submit(input, check)).rejects.toThrow();
  expect(transport.submit).not.toHaveBeenCalled();
  // Simulate an intact prepared record left by a crash.
  const { proof } = await newDeletionIdentity();
  await store.write({ version: 1, phase: 'prepared', origin, account: input.account, fingerprint: input.fingerprint, id, proof });
  const restored = restart();
  await restored.restore(check);
  expect(restored.restricted).toBe(false);
  expect(await store.read()).toBeNull();
});

test.each(['uncertain', 'unauthorized', 'timeout'] as const)('%s preserves proof across restart without replay', async (outcome) => {
  const { flow, transport, restart, store, retire } = fixture();
  if (outcome === 'timeout') transport.submit.mockRejectedValueOnce(new Error('timeout'));
  else transport.submit.mockResolvedValueOnce(outcome);
  await flow.submit(input, check);
  expect(await store.read()).toMatchObject({ id, phase: 'possible' });
  expect(JSON.stringify(await store.read())).not.toContain(input.token);
  const restored = restart();
  await restored.restore(check);
  await expect(restored.assertOrdinarySession()).rejects.toThrow();
  transport.status.mockRejectedValueOnce(new Error('401 or 404'));
  await restored.refresh(check);
  expect(restored.restricted).toBe(true);
  expect(await store.read()).toMatchObject({ id, phase: 'possible' });
  await restored.refresh(check);
  expect(restored.snapshot()).toMatchObject({ kind: 'Pending' });
  expect(transport.submit).toHaveBeenCalledTimes(1);
  expect(retire).not.toHaveBeenCalled();
});

test('204 leaves restriction through Processing and RequiresIntervention', async () => {
  const { flow, transport } = fixture();
  transport.submit.mockResolvedValueOnce('accepted');
  transport.status.mockResolvedValueOnce({ status: 'Processing', mediaPurgeStatus: 'Pending' });
  await flow.submit(input, check);
  expect(flow.snapshot()).toEqual({ kind: 'Processing', mediaPurgeStatus: 'Pending' });
  transport.status.mockResolvedValueOnce({ status: 'RequiresIntervention', mediaPurgeStatus: 'Pending' });
  await flow.refresh(check);
  expect(flow.snapshot().kind).toBe('RequiresIntervention');
  expect(flow.restricted).toBe(true);
});

test('Completed persists a proof-free cleanup marker; after reboot only local retirement is retried', async () => {
  const { flow, transport, retire, restart, store } = fixture();
  await flow.submit(input, check);
  retire.mockRejectedValueOnce(new Error('secure storage failed'));
  transport.status.mockResolvedValueOnce({ status: 'Completed', mediaPurgeStatus: 'Pending' });
  await flow.refresh(check);
  expect(flow.snapshot().kind).toBe('cleanup');
  expect(await store.read()).not.toHaveProperty('proof');
  const restored = restart();
  await restored.restore(check);
  expect(restored.snapshot()).toEqual({ kind: 'Completed', mediaPurgeStatus: 'Pending' });
  expect(await store.read()).toBeNull();
  expect(transport.status).toHaveBeenCalledTimes(1);
  expect(retire).toHaveBeenLastCalledWith(expect.objectContaining({ account: input.account, fingerprint: input.fingerprint }));
});

test('late completion in an obsolete session cannot retire the active credential', async () => {
  const { flow, transport, retire, store } = fixture();
  let generation = 1;
  const same = () => { if (generation !== 1) throw new Error('account changed'); };
  await flow.submit(input, same);
  transport.status.mockImplementationOnce(async () => {
    generation = 2;
    return { status: 'Completed', mediaPurgeStatus: 'Completed' };
  });
  await expect(flow.refresh(same)).rejects.toThrow('account changed');
  expect(retire).not.toHaveBeenCalled();
  expect(await store.read()).toMatchObject({ phase: 'possible' });
});

test('candidate wire sends proof only in headers, follows no redirects and validates the exact operation', async () => {
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const adapter = createDeletionTransport(origin, wire);
  const target = { origin, id, proof: '0'.repeat(64) };
  wire.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(adapter.submit(target, input.token)).resolves.toBe('accepted');
  expect(wire.mock.calls[0]).toEqual([`${origin}/api/v1/users/me`, expect.objectContaining({ method: 'DELETE', redirect: 'error', headers: expect.objectContaining({ Authorization: `Bearer ${input.token}`, 'X-Account-Deletion-Id': id, 'X-Account-Deletion-Proof': target.proof }) })]);
  wire.mockResolvedValueOnce(Response.json({ operationId: id, status: 'Processing', stage: 'Created', failureCode: null,
    mediaPurge: { status: 'Pending', attempts: 0, nextAttemptAt: null } }));
  await expect(adapter.status(target)).resolves.toMatchObject({ status: 'Processing' });
  const [url, options] = wire.mock.calls[1];
  expect(url).toBe(`${origin}/api/v1/users/me/deletion/${id}`);
  expect(options?.headers).not.toHaveProperty('Authorization');
  wire.mockResolvedValueOnce(Response.json({ operationId: id, status: 'Completed' }));
  await expect(adapter.status(target)).rejects.toThrow();
  wire.mockResolvedValueOnce(Response.json({ code: 'ACTIVE_ORDER_CONFLICT' }, { status: 409 }));
  await expect(adapter.submit(target, input.token)).resolves.toBe('conflict');
  wire.mockResolvedValueOnce(Response.json({}, { status: 503 }));
  await expect(adapter.submit(target, input.token)).rejects.toMatchObject({ code: 'RESPONSE', status: 503 });
});


test.each(['Pending', 'Completed'] as const)('real wire 204 followed by Completed; physical media reported independently as %s', async (purge) => {
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ operationId: id, status: 'Completed', stage: 'Completed', failureCode: null,
      mediaPurgeStatus: { status: purge, attempts: '1', nextAttemptAt: null } }));
  const { store, retire } = fixture();
  const flow = new AccountDeletion(store, createDeletionTransport(origin, wire), retire);
  await flow.submit(input, check);
  expect(flow.snapshot()).toEqual({ kind: 'Completed', mediaPurgeStatus: purge });
  expect(retire).toHaveBeenCalledTimes(1);
  expect(wire.mock.calls.map(([, options]) => options?.method)).toEqual(['DELETE', 'GET']);
  expect(await store.read()).toBeNull();
});

test('only the contracted 409 leaves a durable conflict receipt without retiring the session', async () => {
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(Response.json({ status: 409, code: 'ACTIVE_ORDER_CONFLICT', message: 'fixture', correlationId: 'fixture' }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ code: 'OTHER_CONFLICT' }, { status: 409 }));
  const { store, retire } = fixture();
  const flow = new AccountDeletion(store, createDeletionTransport(origin, wire), retire);
  await flow.submit(input, check);
  expect(flow.snapshot()).toEqual({ kind: 'conflict', receivedAt: expect.any(Number), account: input.account });
  expect(await store.read()).toMatchObject({ phase: 'conflict', receivedAt: expect.any(Number) });
  const restored = new AccountDeletion(store, createDeletionTransport(origin, wire), retire);
  await restored.restore(check);
  expect(restored.snapshot()).toEqual({ ...flow.snapshot(), restored: true });
  expect(wire).toHaveBeenCalledTimes(1);
  jest.mocked(Crypto.randomUUID).mockReturnValueOnce('12345678-1234-4123-8123-123456789013');
  jest.mocked(Crypto.getRandomBytesAsync).mockResolvedValueOnce(new Uint8Array(32).fill(41));
  await restored.submit(input, check);
  expect(restored.restricted).toBe(true);
  expect(restored.snapshot()).toMatchObject({ kind: 'uncertain', httpStatus: 409 });
  expect(await store.read()).toMatchObject({ phase: 'possible' });
  expect(retire).not.toHaveBeenCalled();
});

test('proof mismatch/404 and 429 preserve the record; Retry-After prevents immediate GET retries', async () => {
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(Response.json({ error: { code: 'ACCOUNT_DELETION_UNAVAILABLE' } }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ code: 'ACCOUNT_DELETION_NOT_FOUND' }, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '60' } }));
  const { store, retire } = fixture();
  const flow = new AccountDeletion(store, createDeletionTransport(origin, wire), retire);
  const now = jest.spyOn(Date, 'now').mockReturnValue(10_000);
  try {
    await flow.submit(input, check);
    await flow.refresh(check);
    expect(await store.read()).toMatchObject({ phase: 'possible' });
    await flow.refresh(check);
    expect(flow.snapshot()).toEqual({ kind: 'rateLimited', until: 70_000 });
    await flow.refresh(check);
    expect(wire).toHaveBeenCalledTimes(3);
    expect(flow.restricted).toBe(true);
    expect(retire).not.toHaveBeenCalled();
  } finally { now.mockRestore(); }
});

test('origin mismatch and redirects cannot produce trusted status; wire timeout has no retry', async () => {
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const adapter = createDeletionTransport(origin, wire, 10);
  const target = { origin, id, proof: '0'.repeat(64) };
  await expect(adapter.status({ ...target, origin: 'https://other.example.test' })).rejects.toThrow();
  expect(wire).not.toHaveBeenCalled();
  wire.mockResolvedValueOnce(new Response(null, { status: 307, headers: { Location: 'https://other.example.test' } }));
  await expect(adapter.status(target)).rejects.not.toBeInstanceOf(DeletionRateLimit);
  wire.mockReturnValueOnce(new Promise<Response>(() => undefined));
  await expect(adapter.submit(target, input.token)).rejects.toThrow('Consulta de baja no confirmada.');
  expect(wire).toHaveBeenCalledTimes(2);
  expect(wire.mock.calls[1][1]?.signal?.aborted).toBe(true);
});

test.each([['Buyer'], ['Seller'], ['Buyer', 'Seller']].map((roles) => ({ roles })))('AuthSession reauthenticates $roles and blocks restoration until definitive cleanup', async ({ roles }) => {
  const { transport, store } = fixture();
  const now = Math.floor(Date.now() / 1000);
  const fresh = `test.${Buffer.from(JSON.stringify({ auth_time: now, exp: now + 600 })).toString('base64url')}.sig`;
  const withoutAuthTime = `test.${Buffer.from(JSON.stringify({ exp: now + 600 })).toString('base64url')}.sig`;
  const identity = { id: input.account, email: 'fixture@uttt.edu.mx', displayName: 'Fixture', roles, accountStatus: 'Active' };
  const response = <T>(data: T) => ({ status: 200, headers: {}, data });
  let active: string | null = input.token;
  let different = true;
  const makeLogin = (accessToken: string) => response({ accessToken, expiresIn: 600, tokenType: 'Bearer', user: identity });
  const passwordLogin = jest.fn().mockResolvedValue(makeLogin(fresh));
  const getMe = jest.fn(async (token: string) => response(token === fresh && different ? { ...identity, id: 'fixture-b' } : identity));
  const read = jest.fn(async () => active);
  const storage = { read, save: jest.fn(), clear: jest.fn(), retireMatching: jest.fn(async (fingerprint: string, digest: (token: string) => Promise<string>) => {
    if (active && await digest(active) === fingerprint) active = null;
  }) };
  const launch = () => new AuthSession({
    storage, journal: orderJournalFixture(), assertSecureTransport: () => undefined, contract: sessionContract,
    auth: { login: passwordLogin, register: jest.fn(), getMe },
    users: { getMe: jest.fn().mockResolvedValue(response({ ...identity, phone: null, avatarUrl: null })), updateMe: jest.fn() },
    deletion: { store, transport, origin: () => origin },
  });
  const session = launch();
  expect(await session.restore()).toMatchObject({ id: input.account });
  const verify = () => session.reauthenticateDeletion(input.account, identity.email, ' fixture-password ');
  getMe.mockRejectedValueOnce(new ApiError('http', 'fixture', 401));
  await expect(verify()).rejects.toMatchObject({ reason: 'session', stage: 'current-auth-me', status: 401 });
  expect(passwordLogin).not.toHaveBeenCalled();
  passwordLogin.mockRejectedValueOnce(new ApiError('http', 'fixture', 401, { code: 'INVALID_CREDENTIALS', message: 'fixture-private' }));
  await expect(verify()).rejects.toMatchObject({ reason: 'credentials', stage: 'login', status: 401, message: expect.not.stringContaining('fixture-private') });
  passwordLogin.mockResolvedValueOnce(makeLogin(withoutAuthTime));
  await expect(verify()).rejects.toMatchObject({ reason: 'authTimeMissing', stage: 'jwt-auth-time' });
  expect(passwordLogin).toHaveBeenLastCalledWith({ email: identity.email, password: ' fixture-password ' });
  expect(getMe).not.toHaveBeenCalledWith(withoutAuthTime);
  await expect(verify()).rejects.toMatchObject({ reason: 'identity', stage: 'identity-match' });
  expect(storage.save).not.toHaveBeenCalled();
  expect(storage.clear).not.toHaveBeenCalled();
  const issuedDuringLogin = (offset = 0) => `test.${Buffer.from(JSON.stringify({ iat: Math.floor(Date.now() / 1000) + offset, exp: now + 600 })).toString('base64url')}.sig`;
  passwordLogin.mockImplementationOnce(async () => makeLogin(issuedDuringLogin(-1)));
  await expect(verify()).rejects.toMatchObject({ stage: 'jwt-auth-time', reason: 'freshness' });
  different = false;
  passwordLogin.mockImplementationOnce(async () => makeLogin(issuedDuringLogin()));
  await expect(verify()).resolves.toBe('verified');
  // A restored, different token cannot reuse the credential from explicit reauthentication.
  active = 'synthetic.refreshed.token';
  await session.restore();
  await expect(session.submitDeletion(input.account)).rejects.toThrow();
  expect(await store.read()).toBeNull();

  const clock = jest.spyOn(Date, 'now');
  try {
    passwordLogin.mockImplementationOnce(async () => makeLogin(issuedDuringLogin()));
    await expect(verify()).resolves.toBe('verified');
    clock.mockReturnValue((now + 601) * 1000);
    await expect(session.submitDeletion(input.account)).rejects.toThrow('Vuelve a confirmar tu identidad');
    expect(await store.read()).toBeNull();
  } finally { clock.mockRestore(); }

  let reauthenticatedToken = '';
  const verifyWithIat = async () => {
    passwordLogin.mockImplementationOnce(async () => {
      reauthenticatedToken = issuedDuringLogin();
      return makeLogin(reauthenticatedToken);
    });
    await expect(verify()).resolves.toBe('verified');
    expect(getMe).toHaveBeenCalledWith(reauthenticatedToken);
  };
  await verifyWithIat();
  getMe.mockRejectedValueOnce(new ApiError('http', 'fixture', 401));
  await expect(session.submitDeletion(input.account)).rejects.toMatchObject({ status: 401 });
  await expect(session.submitDeletion(input.account)).rejects.toThrow();
  expect(await store.read()).toBeNull();
  await verifyWithIat();
  expect(transport.submit).not.toHaveBeenCalled();
  await session.submitDeletion(input.account);
  expect(transport.submit).toHaveBeenCalledWith(expect.objectContaining({ id, account: input.account }), reauthenticatedToken);
  await expect(session.editOwnProfile(input.account)).rejects.toThrow();
  await expect(session.login(identity.email, 'fixture-password')).rejects.toThrow();
  const restarted = launch();
  read.mockClear();
  expect(await restarted.restore()).toBeNull();
  expect(read).not.toHaveBeenCalled();
  transport.status.mockResolvedValueOnce({ status: 'Completed', mediaPurgeStatus: 'Pending' });
  await restarted.refreshDeletion();
  expect(active).toBeNull();
  expect(await launch().restore()).toBeNull();
  expect(transport.submit).toHaveBeenCalledTimes(1);
});


test('PR #80: la reautenticación adopta el JWT validado y vincula el diario a la sesión sustituta', async () => {
  const { transport, store } = fixture();
  const now = Math.floor(Date.now() / 1000);
  const replacement = `test.${Buffer.from(JSON.stringify({ auth_time: now, exp: now + 600 })).toString('base64url')}.sig`;
  const identity = { id: input.account, email: 'fixture@uttt.edu.mx', displayName: 'Fixture', roles: ['Buyer'], accountStatus: 'Active' };
  const response = (data: unknown) => ({ status: 200, data, headers: {} });
  let active: string | null = input.token;
  const storage = {
    read: async () => active, save: jest.fn(async (token: string) => { active = token; }), clear: jest.fn(),
    retireMatching: jest.fn(async (fingerprint: string, digest: (token: string) => Promise<string>) => {
      if (active && await digest(active) === fingerprint) active = null;
    }),
  };
  const session = new AuthSession({ storage, journal: orderJournalFixture(), assertSecureTransport: () => undefined,
    contract: sessionContract, auth: { register: jest.fn(), getMe: jest.fn(async () => response(identity)),
      login: jest.fn(async () => response({ accessToken: replacement, expiresIn: 600, tokenType: 'Bearer', user: identity, sessionId: 'pr80-fixture' })) },
    users: { getMe: jest.fn(async () => response({ ...identity, phone: null, avatarUrl: null })), updateMe: jest.fn() },
    deletion: { store, transport, origin: () => origin },
  });
  await session.restore();
  await expect(session.reauthenticateDeletion(input.account, identity.email, 'fixture-password')).resolves.toBe('verified');
  expect(storage.save).toHaveBeenCalledWith(replacement);
  await session.submitDeletion(input.account);
  expect(transport.submit).toHaveBeenCalledWith(expect.objectContaining({ account: input.account }), replacement);
  transport.status.mockResolvedValueOnce({ status: 'Completed', mediaPurgeStatus: 'Pending' });
  await session.refreshDeletion();
  expect(active).toBeNull();
  expect(storage.clear).not.toHaveBeenCalled();
});

test('follow-up reuses the persisted proof without a JWT and distinguishes lookup failure from subsequent completion', async () => {
  const { store, transport, retire } = fixture();
  await new AccountDeletion(store, transport, retire).submit(input, check);
  const saved = await store.read();
  if (saved?.phase !== 'possible') throw new Error('Expected saved operation fixture');
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ operationId: saved.id, status: 'Pending', stage: 'Queued', failureCode: null,
      mediaPurgeStatus: { status: 'Pending', attempts: 0, nextAttemptAt: null } }))
    .mockResolvedValueOnce(Response.json({ operationId: saved.id, status: 'Completed', stage: 'Completed', failureCode: null,
      mediaPurgeStatus: { status: 'Pending', attempts: 0, nextAttemptAt: null } }));
  const recovered = new AccountDeletion(store, createDeletionTransport(origin, wire), retire);
  await recovered.restore(check);
  expect(() => recovered.submit(input, check)).toThrow();
  await recovered.refresh(check);
  expect(recovered.snapshot()).toEqual({ kind: 'lookupFailed', stage: 'get-status', code: 'HTTP_ERROR', httpStatus: 401 });
  expect(await store.read()).toEqual(saved);
  expect(retire).not.toHaveBeenCalled();
  await recovered.refresh(check);
  expect(recovered.snapshot()).toMatchObject({ kind: 'Pending' });
  await recovered.refresh(check);
  expect(recovered.snapshot()).toEqual({ kind: 'Completed', mediaPurgeStatus: 'Pending' });
  expect(retire).toHaveBeenCalledTimes(1);
  expect(wire).toHaveBeenCalledTimes(3);
  for (const [url, options] of wire.mock.calls) {
    expect(url).toBe(`${origin}/api/v1/users/me/deletion/${saved.id}`);
    expect(options?.method).toBe('GET');
    expect(options?.headers).toHaveProperty('X-Account-Deletion-Proof', saved.proof);
    expect(options?.headers).not.toHaveProperty('Authorization');
  }
});

test('a known wire guard stops before fetch and leaves the reservation intact after restart', async () => {
  const { store, retire } = fixture();
  const fetcher = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
  const transport = createDeletionTransport(origin, (url, init) => {
    if (init?.method === 'DELETE') throw new DeletionBeforeDispatch('ORIGIN_REJECTED');
    return fetcher(url, init);
  });
  const account = input;
  const flow = new AccountDeletion(store, transport, retire);
  const first = flow.submit(account, check);
  expect(() => flow.submit(account, check)).toThrow();
  await first;
  expect(fetcher).not.toHaveBeenCalled();
  expect(flow.snapshot()).toEqual({ kind: 'beforeDispatch', code: 'ORIGIN_REJECTED' });
  expect(await store.read()).toMatchObject({ phase: 'possible', beforeDispatch: 'ORIGIN_REJECTED' });
  const recovered = new AccountDeletion(store, transport, retire);
  await recovered.restore(check);
  expect(recovered.snapshot()).toEqual(flow.snapshot());
  expect(recovered.restricted).toBe(true);
  expect(() => recovered.submit(input, check)).toThrow();
});

test('a rejected fetch after invoking the wire stays uncertain and never replays on restart', async () => {
  const { store, retire } = fixture();
  const wire = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>().mockRejectedValue(new Error('fixture-private'));
  const transport = createDeletionTransport(origin, wire);
  const flow = new AccountDeletion(store, transport, retire);
  await flow.submit(input, check);
  expect(flow.snapshot()).toEqual({ kind: 'uncertain', code: 'NETWORK', httpStatus: undefined });
  expect(await store.read()).toMatchObject({ phase: 'possible' });
  const recovered = new AccountDeletion(store, transport, retire);
  await recovered.restore(check);
  expect(recovered.snapshot()).toEqual({ kind: 'uncertain' });
  expect(wire).toHaveBeenCalledTimes(1);
  expect(retire).not.toHaveBeenCalled();
});

test('switching screens can cancel the form but cannot discard a response from the already invoked transport', async () => {
  const { flow, transport } = fixture();
  let formClosed = false;
  flow.subscribe((view) => { if (view.kind === 'dispatching') formClosed = true; });
  transport.submit.mockResolvedValueOnce('accepted');
  await flow.submit(input, () => { if (formClosed) throw new Error('form closed'); }, () => true, check);
  expect(transport.submit).toHaveBeenCalledTimes(1);
  expect(flow.snapshot()).toMatchObject({ kind: 'Pending' });
});

test.each(['conflict', 'reconciled', 'possible'] as const)('legacy %s preserves pending proof but never blocks on a terminal record', async (phase) => {
  const { store, flow, transport } = fixture();
  const legacy = { version: 1, account: 'previous', origin, id: '12345678-1234-4123-8123-123456789011', fingerprint: '1'.repeat(64),
    permitId: 'legacy-fixture', proof: 'ab'.repeat(32), receivedAt: Date.now() } as const;
  await store.write({ ...legacy, phase });
  await flow.restore(check);
  expect(transport.submit).not.toHaveBeenCalled();
  if (phase === 'possible') {
    expect(flow.restricted).toBe(true);
    expect(() => flow.submit(input, check)).toThrow();
    expect(await store.read()).toMatchObject({ id: legacy.id, proof: legacy.proof });
  } else {
    expect(flow.canStart(input.account)).toBe(true);
    await flow.submit(input, check);
    expect(await store.read()).toMatchObject({ account: input.account, id, phase: 'possible' });
  }
});
