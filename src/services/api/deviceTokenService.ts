import { httpClient } from './httpClient';
import { ApiError } from './errors';
import { bearerToken } from '@/utils/apiValidation';

export interface RegisterDeviceTokenRequest { token: string; installationId: string; platform: 'android'; appVersion: string }

export interface DeviceTokenResponse {
  deviceTokenId: string;
  installationId: string;
  platform: 'android';
  active: true;
  updatedAt: string;
}

function decode(data: unknown, installationId: string): DeviceTokenResponse {
  if (!data || typeof data !== 'object') throw new ApiError('invalid_response', 'Respuesta de registro de notificaciones inválida.');
  const value = data as Record<string, unknown>;
  if (typeof value.deviceTokenId !== 'string' || !/^[a-f\d]{24}$/i.test(value.deviceTokenId) ||
      value.installationId !== installationId || value.platform !== 'android' || value.active !== true ||
      typeof value.updatedAt !== 'string' || !Number.isFinite(Date.parse(value.updatedAt))) {
    throw new ApiError('invalid_response', 'Respuesta de registro de notificaciones inválida.');
  }
  return { deviceTokenId: value.deviceTokenId, installationId, platform: 'android', active: true, updatedAt: value.updatedAt };
}

export const deviceTokenService = {
  async register(input: RegisterDeviceTokenRequest, jwt: string) {
    const { token, installationId, appVersion } = input;
    if (typeof token !== 'string' || token.length < 16 || token.length > 4096 ||
        !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(installationId) ||
        !appVersion || appVersion.length > 32) throw new ApiError('validation', 'No se pudo preparar el registro de notificaciones.');
    const response = await httpClient.request('/api/v1/notifications/device-tokens', {
      method: 'POST', token: bearerToken(jwt), body: { token, installationId, platform: 'android', appVersion }, expectedStatuses: [200, 201],
    });
    return { ...decode(response.data, installationId), httpStatus: response.status };
  },
  remove(deviceTokenId: string, jwt: string) {
    if (!/^[a-f\d]{24}$/i.test(deviceTokenId)) throw new ApiError('validation', 'No se pudo preparar la desvinculación del dispositivo.');
    return httpClient.request(`/api/v1/notifications/device-tokens/${deviceTokenId}`, {
      method: 'DELETE', token: bearerToken(jwt), expectedStatuses: [204],
    });
  },
};
