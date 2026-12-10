import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { deviceTokenService, type DeviceTokenResponse } from '@/services/api/deviceTokenService';
import { ApiError } from '@/services/api/errors';
import { pushDiagnostic } from './pushDiagnostics';

type DeviceTokenRecord = { accountId: string; deviceTokenId: string; installationId: string; tokenHash: string; appVersion?: string; needsSync?: true };
type SecureKV = { get: (key: string) => Promise<string | null>; set: (key: string, value: string) => Promise<void>; remove: (key: string) => Promise<void> };
type DeviceTokenApi = Pick<typeof deviceTokenService, 'remove'> & {
  register: (...args: Parameters<typeof deviceTokenService.register>) => Promise<DeviceTokenResponse & { httpStatus?: number }>;
};
export interface DevicePushRegistration {
  isSupported(): boolean;
  ensureAndroidChannel(): Promise<void>;
  permission(request: boolean): Promise<'unsupported' | 'granted' | 'denied' | 'required'>;
  nativeToken(): Promise<string | null>;
  register(accountId: string, jwt: string, rawToken: string, appVersion?: string, checkCurrent?: () => void): Promise<PushStatus>;
  unregisterCurrent(jwt: string, api?: DeviceTokenApi, expectedAccount?: string): Promise<boolean>;
  forgetAccount(accountId: string): Promise<void>;
  forgetCurrent(): Promise<void>;
  markSignedOut(expectedAccount?: string): Promise<void>;
  currentOwner(): Promise<string | null>;
}
export type PushStatus = 'unsupported' | 'permission-required' | 'permission-denied' | 'registered' | 'error';
export type PushPermissionStatus = 'unsupported' | 'granted' | 'denied' | 'required';
const INSTALLATION_KEY = 'uttgo.push.installation.v1';
const REGISTRATION_KEY = 'uttgo.push.registration.v1';
const pendingKey = (accountId: string) => `uttgo.push.unlink.v1.${accountId}`;
const isAccountId = (accountId: string) => /^[a-f\d]{24}$/i.test(accountId);
const storageOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const kv: SecureKV = {
  get: (key) => SecureStore.getItemAsync(key, storageOptions),
  set: (key, value) => SecureStore.setItemAsync(key, value, storageOptions),
  remove: (key) => SecureStore.deleteItemAsync(key, storageOptions),
};

export function isRemotePushRuntime(platform = Platform.OS, expoGo = isRunningInExpoGo(), device = Constants.executionEnvironment) {
  return platform === 'android' && !expoGo && device !== ExecutionEnvironment.StoreClient;
}

function parseRecord(raw: string | null): DeviceTokenRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (typeof value.accountId === 'string' && /^[a-f\d]{24}$/i.test(value.accountId) &&
        typeof value.deviceTokenId === 'string' && /^[a-f\d]{24}$/i.test(value.deviceTokenId) &&
        typeof value.installationId === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(value.installationId) &&
        typeof value.tokenHash === 'string' && /^[a-f\d]{64}$/i.test(value.tokenHash)) {
       return { accountId: value.accountId, deviceTokenId: value.deviceTokenId, installationId: value.installationId, tokenHash: value.tokenHash,
         ...(typeof value.appVersion === 'string' ? { appVersion: value.appVersion } : {}),
         ...(value.needsSync === true ? { needsSync: true as const } : {}) };
    }
  } catch { /* Invalid local registration will be replaced after a successful server registration. */ }
  return null;
}

export function createDevicePushRegistration(storage: SecureKV = kv, api: DeviceTokenApi = deviceTokenService,
  native = { runtime: isRemotePushRuntime, setChannel: Notifications.setNotificationChannelAsync, getPermissions: Notifications.getPermissionsAsync,
    requestPermissions: Notifications.requestPermissionsAsync, getToken: Notifications.getDevicePushTokenAsync }) {
  let work: Promise<unknown> = Promise.resolve();
  let confirmedRecord: string | undefined;
  let channelSetup: Promise<void> | undefined;
  const serialized = <T,>(fn: () => Promise<T>) => {
    const task = work.then(fn);
    work = task.catch(() => undefined);
    return task;
  };
  const installationId = async () => {
    const existing = await storage.get(INSTALLATION_KEY);
    if (existing && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(existing)) return existing;
    const generated = Crypto.randomUUID();
    if (!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(generated)) throw new Error('SecureStore');
    await storage.set(INSTALLATION_KEY, generated);
    if (await storage.get(INSTALLATION_KEY) !== generated) throw new Error('SecureStore');
    return generated;
  };
  const persistUnlink = async (record: DeviceTokenRecord) => {
    const key = pendingKey(record.accountId);
    const value = JSON.stringify({ ...record, needsSync: true });
    await storage.set(key, value);
    if (await storage.get(key) !== value) throw new Error('SecureStore');
    return value;
  };
  const removePending = async (record: DeviceTokenRecord, jwt: string, transport: DeviceTokenApi, current: DeviceTokenRecord | null) => {
    if (current && current.accountId !== record.accountId && current.deviceTokenId === record.deviceTokenId) {
      throw new Error('Registration ID belongs to another active account');
    }
    const response = await transport.remove(record.deviceTokenId, jwt);
    if (response.status !== 204) throw new Error('Unlink not confirmed');
    if (current?.accountId === record.accountId && current.deviceTokenId === record.deviceTokenId && current.installationId === record.installationId) {
      await storage.remove(REGISTRATION_KEY);
    }
    await storage.remove(pendingKey(record.accountId));
  };
  const register = (accountId: string, jwt: string, rawToken: string, appVersion = Constants.expoConfig?.version ?? '1.0.0', checkCurrent = () => {}) => serialized(async (): Promise<PushStatus> => {
    try {
      checkCurrent();
      if (!native.runtime()) return 'unsupported';
      if (!isAccountId(accountId) || !isNativeFcmToken(rawToken)) return 'error';
      const installation = await installationId();
      const tokenHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawToken);
      const stored = await storage.get(REGISTRATION_KEY);
      const previous = parseRecord(stored);
      const pending = parseRecord(await storage.get(pendingKey(accountId)));
      checkCurrent();
      if (pending) {
        if (pending.accountId !== accountId || pending.installationId !== installation) return 'error';
        await removePending(pending, jwt, api, previous);
        checkCurrent();
      }
      if (previous && previous.accountId !== accountId && previous.installationId === installation) {
        // No authorization to delete A with B's JWT. Keep A's retry record before replacing the active slot.
        await persistUnlink(previous);
      }
      checkCurrent();
      if (!pending && stored === confirmedRecord && previous?.accountId === accountId && previous.installationId === installation &&
          previous.tokenHash === tokenHash && previous.appVersion === appVersion && !previous.needsSync) return 'registered';
      confirmedRecord = undefined;
      const request = { token: rawToken, installationId: installation, platform: 'android' as const, appVersion };
      const response = await api.register(request, jwt).catch(async (error: unknown) => {
        // Retry just once on explicit service unavailability. Never replay authorization failures or 429.
        if (!(error instanceof ApiError) || error.status !== 503) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, 1200));
        checkCurrent();
        return api.register(request, jwt);
      });
      const record: DeviceTokenRecord = { accountId, deviceTokenId: response.deviceTokenId, installationId: installation, tokenHash, appVersion };
      const encoded = JSON.stringify(record);
      await storage.set(REGISTRATION_KEY, encoded);
      if (await storage.get(REGISTRATION_KEY) !== encoded) throw new Error('SecureStore');
      checkCurrent();
      confirmedRecord = encoded;
      pushDiagnostic(previous?.accountId === accountId && previous.tokenHash !== tokenHash ? 'PUSH_TOKEN_REFRESHED' : 'PUSH_TOKEN_REGISTERED',
        undefined, 'authenticated-response-and-local-persistence', response.httpStatus);
      return 'registered';
    } catch (error) {
      pushDiagnostic('PUSH_REGISTRATION_FAILED', undefined, error instanceof ApiError ? error.kind : 'registration-or-storage', error instanceof ApiError ? error.status : undefined);
      return 'error';
    }
  });
  return {
    isSupported: () => native.runtime(),
    async ensureAndroidChannel(): Promise<void> {
      if (!native.runtime()) return;
      // Login, foreground resume and native token callbacks can arrive together.
      // Keep channel setup out of the repeated path; retry only if it failed.
      channelSetup ??= Promise.resolve().then(async () => {
        const channel = await native.setChannel('orders', { name: 'Pedidos', importance: AndroidImportance.HIGH, enableVibrate: true });
        if (!channel) channelSetup = undefined;
      }).catch(() => { channelSetup = undefined; });
      await channelSetup;
    },
    async permission(request: boolean): Promise<'unsupported' | 'granted' | 'denied' | 'required'> {
      if (!native.runtime()) return 'unsupported';
      try {
        await this.ensureAndroidChannel();
        const existing = await native.getPermissions();
        if (existing.granted) return 'granted';
        if (existing.canAskAgain === false) return 'denied';
        if (!request) return 'required';
        return (await native.requestPermissions()).granted ? 'granted' : 'denied';
      } catch { return 'denied'; }
    },
    async nativeToken(): Promise<string | null> {
      if (!native.runtime()) return null;
      try {
        const result = await native.getToken();
        if (result.type === 'android' && isNativeFcmToken(result.data)) return result.data;
        pushDiagnostic('PUSH_REGISTRATION_FAILED', undefined, 'invalid-native-token');
        return null;
      } catch { pushDiagnostic('PUSH_REGISTRATION_FAILED', undefined, 'native-token-unavailable'); return null; }
    },
    register,
    async unregisterCurrent(jwt: string, overrideApi = api, expectedAccount?: string): Promise<boolean> {
      return serialized(async () => {
        try {
          const current = parseRecord(await storage.get(REGISTRATION_KEY));
          const account = expectedAccount ?? current?.accountId;
          if (!account) return true;
          if (!isAccountId(account)) return !current;
          const record = current?.accountId === account ? current : parseRecord(await storage.get(pendingKey(account)));
          if (!record) return !current;
          if (record.accountId !== account || record.installationId !== await storage.get(INSTALLATION_KEY)) return false;
          const pending = await persistUnlink(record);
          if (record === current) await storage.set(REGISTRATION_KEY, pending);
          await removePending(record, jwt, overrideApi, current);
          return true;
        } catch { return false; }
      });
    },
    async forgetAccount(accountId: string): Promise<void> {
      await serialized(async () => {
        const current = parseRecord(await storage.get(REGISTRATION_KEY));
        if (current?.accountId === accountId) await storage.remove(REGISTRATION_KEY);
        if (isAccountId(accountId)) await storage.remove(pendingKey(accountId));
      });
    },
    async forgetCurrent(): Promise<void> { await storage.remove(REGISTRATION_KEY); },
    async markSignedOut(expectedAccount?: string): Promise<void> {
      await serialized(async () => {
        const current = parseRecord(await storage.get(REGISTRATION_KEY));
        if (!current || (expectedAccount !== undefined && current.accountId !== expectedAccount) ||
            current.installationId !== await storage.get(INSTALLATION_KEY)) return;
        const next = await persistUnlink(current);
        await storage.set(REGISTRATION_KEY, next);
        if (await storage.get(REGISTRATION_KEY) !== next) throw new Error('SecureStore');
      });
    },
    async currentOwner(): Promise<string | null> { return parseRecord(await storage.get(REGISTRATION_KEY))?.accountId ?? null; },
  };
}

function isNativeFcmToken(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 16 && value.length <= 4096 && !/\s|[\u0000-\u001f\u007f]/.test(value) &&
    !/^(?:Exponent|Expo)PushToken\[/i.test(value);
}

export const devicePushRegistration = createDevicePushRegistration();
