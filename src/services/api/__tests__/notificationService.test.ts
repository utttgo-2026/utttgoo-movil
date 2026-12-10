import { httpClient } from '../httpClient';
import { notificationService } from '../notificationService';

const item = { notificationId: '507f1f77bcf86cd799439013', eventType: 'order.status.changed', title: 'Pedido listo', body: 'Listo para recoger',
  data: { orderId: '507f1f77bcf86cd799439011', status: 'Ready' }, createdAt: '2026-11-01T01:00:00Z', readAt: null };
afterEach(() => jest.restoreAllMocks());

test('lists the authenticated inbox using the API pagination contract', async () => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 200, headers: {}, data: { items: [item], page: '2', pageSize: 20, totalCount: '21' } });
  await expect(notificationService.list('session-fixture', 2)).resolves.toEqual({ items: [item], page: 2, pageSize: 20, totalCount: 21 });
  expect(request).toHaveBeenCalledWith('/api/v1/notifications', { token: 'session-fixture', query: { page: 2, pageSize: 20 }, expectedStatuses: [200] });
});

test('marks a notification read only on a matching server acknowledgment', async () => {
  const read = { ...item, readAt: item.createdAt };
  const request = jest.spyOn(httpClient, 'request').mockResolvedValueOnce({ status: 200, headers: {}, data: read })
    .mockResolvedValueOnce({ status: 200, headers: {}, data: { ...read, notificationId: 'another-notice' } });
  await expect(notificationService.markRead('session-fixture', item.notificationId)).resolves.toEqual(read);
  await expect(notificationService.markRead('session-fixture', item.notificationId)).rejects.toMatchObject({ kind: 'invalid_response' });
  expect(request).toHaveBeenCalledWith(`/api/v1/notifications/${item.notificationId}/read`, { token: 'session-fixture', method: 'PATCH', expectedStatuses: [200, 204] });
});

test('usa unread=true y conserva el contador global sin derivarlo de la página', async () => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 200, headers: {}, data: { items: [item], page: 2, pageSize: 20, totalCount: 21, unreadCount: 32 } });
  await expect(notificationService.list('session-fixture', 2, true)).resolves.toMatchObject({ unreadCount: 32 });
  expect(request).toHaveBeenCalledWith('/api/v1/notifications', { token: 'session-fixture', query: { page: 2, pageSize: 20, unread: 'true' }, expectedStatuses: [200] });
});

test('contador y lectura global usan los DTO aprobados y no envían cuerpo', async () => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValueOnce({ status: 200, headers: {}, data: { unreadCount: 31 } })
    .mockResolvedValueOnce({ status: 200, headers: {}, data: { unreadCount: 0, updatedCount: 31 } });
  await expect(notificationService.unreadCount('session-fixture')).resolves.toBe(31);
  await expect(notificationService.markAllRead('session-fixture')).resolves.toEqual({ unreadCount: 0, updatedCount: 31 });
  expect(request).toHaveBeenLastCalledWith('/api/v1/notifications/read-all', { token: 'session-fixture', method: 'POST', expectedStatuses: [200, 204] });
});

test.each([200, 204])('acepta ambas escrituras sin cuerpo de respuesta (HTTP %i)', async (status) => {
  jest.spyOn(httpClient as unknown as { baseUrl(): string }, 'baseUrl').mockReturnValue('https://example.test');
  const readBody = jest.fn().mockResolvedValue('');
  const fetch = jest.spyOn(global, 'fetch').mockResolvedValue({ status, ok: true, text: readBody, headers: new Headers() } as unknown as Response);
  await expect(notificationService.markRead('session-fixture', item.notificationId)).resolves.toBeNull();
  await expect(notificationService.markAllRead('session-fixture')).resolves.toBeNull();
  expect(fetch).toHaveBeenNthCalledWith(1, `https://example.test/api/v1/notifications/${item.notificationId}/read`, expect.objectContaining({ method: 'PATCH', body: undefined }));
  expect(fetch).toHaveBeenNthCalledWith(2, 'https://example.test/api/v1/notifications/read-all', expect.objectContaining({ method: 'POST', body: undefined }));
  expect(readBody).toHaveBeenCalledTimes(status === 204 ? 0 : 2);
});

test('distingue los campos de la bandeja de los campos del payload push', async () => {
  const row = { ...item, eventType: 'order.ready', eventId: 'event-1', orderId: item.data.orderId, orderStatus: 'Ready', isRead: false,
    data: { ...item.data, eventType: 'order.status.changed' } };
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 200, headers: {}, data: { items: [row], page: 1, pageSize: 20, totalCount: 1, unreadCount: 1 } });
  await expect(notificationService.list('session-fixture', 1)).resolves.toMatchObject({ items: [row], unreadCount: 1 });
  request.mockClear();
  await expect(notificationService.markRead('session-fixture', 'UG-12345678')).rejects.toMatchObject({ kind: 'validation' });
  expect(request).not.toHaveBeenCalled();
});
