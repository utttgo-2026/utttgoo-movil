import 'react-native-url-polyfill/auto';

export const PASSWORD_RECOVERY_SCHEME = 'uttgo';
export const PASSWORD_RECOVERY_PATH = 'reset-password';

type PasswordRecoveryStatus = 'idle' | 'ready' | 'invalid' | 'expired';

export type PasswordRecoverySnapshot = {
  status: PasswordRecoveryStatus;
};

type ParsedLink =
  | { kind: 'ready'; accessToken: string }
  | { kind: 'expired' }
  | { kind: 'invalid' };

let accessToken: string | undefined;
let snapshot: PasswordRecoverySnapshot = { status: 'idle' };
const listeners = new Set<() => void>();
const seenLinks = new Set<string>();

function publish(next: PasswordRecoverySnapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function routeFromUrl(url: URL): string | undefined {
  const host = url.hostname;
  const path = url.pathname.replace(/^\/+|\/+$/g, '');
  if (url.port || url.username || url.password || host === '' && path === '') return undefined;
  return host && path ? `${host}/${path}` : host || path || undefined;
}

function hasSingleParam(params: URLSearchParams, name: string): string | undefined {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

export function parsePasswordRecoveryLink(rawUrl: string): ParsedLink {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== `${PASSWORD_RECOVERY_SCHEME}:` || routeFromUrl(url) !== PASSWORD_RECOVERY_PATH || url.search) {
      return { kind: 'invalid' };
    }
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    const error = hasSingleParam(params, 'error');
    const errorCode = hasSingleParam(params, 'error_code');
    if (error || errorCode) return { kind: 'expired' };
    const type = hasSingleParam(params, 'type');
    const token = hasSingleParam(params, 'access_token');
    if (type !== 'recovery' || !token || !token.trim()) return { kind: 'invalid' };
    return { kind: 'ready', accessToken: token };
  } catch {
    return { kind: 'invalid' };
  }
}

export function getPasswordRecoverySnapshot(): PasswordRecoverySnapshot {
  return snapshot;
}

export function subscribePasswordRecovery(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function handlePasswordRecoveryLink(rawUrl: string): boolean {
  if (seenLinks.has(rawUrl)) return false;
  seenLinks.add(rawUrl);
  const parsed = parsePasswordRecoveryLink(rawUrl);
  if (parsed.kind === 'ready') {
    accessToken = parsed.accessToken;
    publish({ status: 'ready' });
  } else {
    accessToken = undefined;
    publish({ status: parsed.kind });
  }
  return true;
}

export function getPasswordRecoveryToken(): string | undefined {
  return accessToken;
}

export function clearPasswordRecovery(): void {
  accessToken = undefined;
  publish({ status: 'idle' });
}

export function resetPasswordRecoveryForTests(): void {
  accessToken = undefined;
  snapshot = { status: 'idle' };
  seenLinks.clear();
  listeners.clear();
}
