import { deviceTokenService } from '../deviceTokenService';
import { httpClient } from '../httpClient';

const installationId = '12345678-1234-4123-8123-123456789012';
const response = { deviceTokenId: '507f1f77bcf86cd799439011', installationId, platform: 'android', active: true, updatedAt: '2026-11-30T00:00:00Z' };

afterEach(() => jest.restoreAllMocks());

test.each([201, 200])('FCM token create/update accepts backend HTTP %s with authenticated native-token DTO', async (status) => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status, headers: {}, data: response });
  await expect(deviceTokenService.register({ token: 'native-fcm-token-fixture-123', installationId, platform: 'android', appVersion: '1.0.0' }, 'synthetic.jwt'))
    .resolves.toEqual({ ...response, httpStatus: status });
  expect(request).toHaveBeenCalledWith('/api/v1/notifications/device-tokens', {
    method: 'POST', token: 'synthetic.jwt',
    body: { token: 'native-fcm-token-fixture-123', installationId, platform: 'android', appVersion: '1.0.0' },
    expectedStatuses: [200, 201],
  });
});

test('logout DELETE is scoped to the one locally stored deviceTokenId and requires 204', async () => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 204, headers: {}, data: null });
  await deviceTokenService.remove(response.deviceTokenId, 'synthetic.jwt');
  expect(request).toHaveBeenCalledWith(`/api/v1/notifications/device-tokens/${response.deviceTokenId}`, {
    method: 'DELETE', token: 'synthetic.jwt', expectedStatuses: [204],
  });
});
