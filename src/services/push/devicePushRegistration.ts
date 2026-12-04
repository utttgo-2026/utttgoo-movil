import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { deviceTokenService, type DeviceTokenResponse } from '@/services/api/deviceTokenService';
import { ApiError } from '@/services/api/errors';

type DeviceTokenRecord = { accountId: string; deviceTokenId: string; installationId: string; tokenHash: string; needsSync?: true };
type SecureKV = { get: (key: string) => Promise<string | null>; set: (key: string, value: string) => Promise<void>; remove: (key: string) => Promise<void> };
type DeviceTokenApi = Pick<typeof deviceTokenService, 'register' | 'remove'>;
export interface DevicePushRegistration {
  isSupported(): boolean;
  ensureAndroidChannel(): Promise<void>;
  permission(request: boolean): Promise<'unsupported' | 'granted' | 'denied' | 'required'>;
  nativeToken(): Promise<string | null>;
  register(accountId: string, jwt: string, rawToken: string, appVersion?: string): Promise<PushStatus>;
  unregisterCurrent(jwt: string, api?: DeviceTokenApi): Promise<boolean>;
  forgetAccount(accountId: string): Promise<void>;
  forgetCurrent(): Promise<void>;
  markSignedOut(): Promise<void>;
  currentOwner(): Promise<string | null>;
}
export type PushStatus = 'unsupported' | 'permission-required' | 'permission-denied' | 'registered' | 'error';
export type PushPermissionStatus = 'unsupported' | 'granted' | 'denied' | 'required';
const INSTALLATION_KEY = 'uttgo.push.installation.v1';
const REGISTRATION_KEY = 'uttgo.push.registration.v1';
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
         ...(value.needsSync === true ? { needsSync: true as const } : {}) };
    }
  } catch { /* Invalid local registration will be replaced after a successful server registration. */ }
  return null;
}

export function createDevicePushRegistration(storage: SecureKV = kv, api: DeviceTokenApi = deviceTokenService,
  native = { runtime: isRemotePushRuntime, setChannel: Notifications.setNotificationChannelAsync, getPermissions: Notifications.getPermissionsAsync,
    requestPermissions: Notifications.requestPermissionsAsync, getToken: Notifications.getDevicePushTokenAsync }) {
  let work: Promise<unknown> = Promise.resolve();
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
  const register = (accountId: string, jwt: string, rawToken: string, appVersion = Constants.expoConfig?.version ?? '1.0.0') => serialized(async (): Promise<PushStatus> => {
    try {
      if (!native.runtime()) return 'unsupported';
      if (!/^[a-f\d]{24}$/i.test(accountId)) return 'error';
      const installation = await installationId();
      const tokenHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawToken);
      const previous = parseRecord(await storage.get(REGISTRATION_KEY));
      if (previous?.accountId === accountId && previous.installationId === installation && previous.tokenHash === tokenHash && !previous.needsSync) return 'registered';
      const response: DeviceTokenResponse = await api.register({ token: rawToken, installationId: installation, platform: 'android', appVersion }, jwt);
      const record: DeviceTokenRecord = { accountId, deviceTokenId: response.deviceTokenId, installationId: installation, tokenHash };
      const encoded = JSON.stringify(record);
      await storage.set(REGISTRATION_KEY, encoded);
      if (await storage.get(REGISTRATION_KEY) !== encoded) throw new Error('SecureStore');
      return 'registered';
    } catch { return 'error'; }
  });
  return {
    isSupported: () => native.runtime(),
    async ensureAndroidChannel(): Promise<void> {
      if (!native.runtime()) return;
      try { await native.setChannel('orders', { name: 'Pedidos', importance: AndroidImportance.HIGH }); }
      catch { /* Permission/register attempt will report unavailable without logging native data. */ }
    },
    async permission(request: boolean): Promise<'unsupported' | 'granted' | 'denied' | 'required'> {
      if (!native.runtime()) return 'unsupported';
      try {
        await this.ensureAndroidChannel();
        const existing = await native.getPermissions();
        if (existing.granted) return 'granted';
        if (!request) return 'required';
        return (await native.requestPermissions()).granted ? 'granted' : 'denied';
      } catch { return 'denied'; }
    },
    async nativeToken(): Promise<string | null> {
      if (!native.runtime()) return null;
      try {
        const result = await native.getToken();
        return result.type === 'android' && typeof result.data === 'string' && result.data.length >= 16 && result.data.length <= 4096 ? result.data : null;
      } catch { return null; }
    },
    register,
    async unregisterCurrent(jwt: string, overrideApi = api): Promise<boolean> {
      return serialized(async () => {
        try {
          const current = parseRecord(await storage.get(REGISTRATION_KEY));
          if (!current) return true;
          const pending = JSON.stringify({ ...current, needsSync: true as const });
          await storage.set(REGISTRATION_KEY, pending);
          if (await storage.get(REGISTRATION_KEY) !== pending) return false;
          await overrideApi.remove(current.deviceTokenId, jwt);
          await storage.remove(REGISTRATION_KEY);
          return true;
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) { await storage.remove(REGISTRATION_KEY).catch(() => undefined); return true; }
          return false;
        }
      });
    },
    async forgetAccount(accountId: string): Promise<void> {
      const current = parseRecord(await storage.get(REGISTRATION_KEY));
      if (current?.accountId === accountId) await storage.remove(REGISTRATION_KEY);
    },
    async forgetCurrent(): Promise<void> { await storage.remove(REGISTRATION_KEY); },
    async markSignedOut(): Promise<void> {
      await serialized(async () => {
        const current = parseRecord(await storage.get(REGISTRATION_KEY));
        if (!current) return;
        const next = JSON.stringify({ ...current, needsSync: true });
        await storage.set(REGISTRATION_KEY, next);
        if (await storage.get(REGISTRATION_KEY) !== next) throw new Error('SecureStore');
      });
    },
    async currentOwner(): Promise<string | null> { return parseRecord(await storage.get(REGISTRATION_KEY))?.accountId ?? null; },
  };
}

export const devicePushRegistration = createDevicePushRegistration();
