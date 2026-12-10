import { deviceTokenService } from './deviceTokenService';
import type { DevicePushRegistration, PushPermissionStatus, PushStatus } from '@/services/push/devicePushRegistration';
import { devicePushRegistration } from '@/services/push/devicePushRegistration';

/** Thin authenticated adapter; the account owner is always resolved by the server from JWT. */
export function createDevicePushService(registration: DevicePushRegistration, api = deviceTokenService) {
  return {
    unregister: (token: string, accountId?: string) => registration.unregisterCurrent(token, api, accountId),
    forgetAccount: (accountId: string) => registration.forgetAccount(accountId),
    forgetCurrent: () => registration.forgetCurrent(),
    markSignedOut: (accountId?: string) => registration.markSignedOut(accountId),
    permission: (request: boolean): Promise<PushPermissionStatus> => registration.permission(request),
    nativeToken: () => registration.nativeToken(),
    isSupported: () => registration.isSupported(),
    sync: (accountId: string, token: string, fcmToken: string, checkCurrent?: () => void) => registration.register(accountId, token, fcmToken, undefined, checkCurrent),
    statusFromPermission: (permission: PushPermissionStatus): PushStatus => permission === 'granted' ? 'error' : permission === 'required' ? 'permission-required' : permission === 'denied' ? 'permission-denied' : 'unsupported',
  };
}

export const devicePushService = createDevicePushService(devicePushRegistration);
