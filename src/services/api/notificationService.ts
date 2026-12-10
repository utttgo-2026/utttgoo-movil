import { httpClient } from './httpClient';
import { ApiError } from './errors';
import { safeCorrelationId } from './requestDiagnostics';

export type InboxNotice = { notificationId: string; eventType: string; title: string; body: string; data: Record<string, string>; createdAt: string; readAt: string | null; eventId?: string | null; orderId?: string | null; orderStatus?: string | null; isRead?: boolean };
export type InboxPage = { items: InboxNotice[]; page: number; pageSize: number; totalCount: number; unreadCount?: number };

function invalid(): never { throw new ApiError('invalid_response', 'El servidor devolvió un aviso no válido.'); }
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : invalid();
const text = (value: unknown): string => typeof value === 'string' ? value : invalid();
const date = (value: unknown) => { const str = text(value); return Number.isFinite(Date.parse(str)) ? str : invalid(); };
const integer = (value: unknown, min: number) => {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min ? n : invalid();
};
export const isInboxObjectId = (id: string) => /^[a-f\d]{24}$/i.test(id);
const nullableText = (value: unknown) => value === null ? null : text(value);
const inboxCorrelation = (value: unknown) => safeCorrelationId(value) ?? (typeof value === 'string' && /^req-[a-z]{16,64}$/.test(value) ? value : undefined);

async function inboxRequest(operation: string, path: string, options: Parameters<typeof httpClient.request>[1]) {
  const start = Date.now();
  try {
    const response = await httpClient.request(path, options);
    if (__DEV__) {
      const correlationId = ['x-correlation-id', 'correlation-id', 'x-request-id', 'request-id', 'traceparent']
        .map((name) => inboxCorrelation(response.headers[name])).find(Boolean);
      console.info('[inbox-http]', JSON.stringify({ operation, status: response.status, correlationId, durationMs: Date.now() - start }));
    }
    return response;
  } catch (error) {
    if (__DEV__ && error instanceof ApiError && error.kind !== 'cancelled') {
      const data = error.data as { correlationId?: unknown } | undefined;
      const id = data?.correlationId;
      const correlationId = error.responseCorrelationId ?? inboxCorrelation(id);
      console.info('[inbox-http]', JSON.stringify({ operation, status: error.status, code: error.code, kind: error.kind, correlationId, durationMs: Date.now() - start }));
    }
    throw error;
  }
}

function notice(value: unknown): InboxNotice {
  const row = object(value);
  const notificationId = text(row.notificationId);
  if (!isInboxObjectId(notificationId)) invalid();
  const readAt = row.readAt === null ? null : date(row.readAt);
  if (row.isRead !== undefined && row.isRead !== (readAt !== null)) invalid();
  return { notificationId, eventType: text(row.eventType), title: text(row.title), body: text(row.body),
    data: Object.fromEntries(Object.entries(object(row.data)).map(([key, val]) => [key, text(val)])),
    createdAt: date(row.createdAt), readAt,
    ...(row.eventId !== undefined ? { eventId: nullableText(row.eventId) } : {}),
    ...(row.orderId !== undefined ? { orderId: nullableText(row.orderId) } : {}),
    ...(row.orderStatus !== undefined ? { orderStatus: nullableText(row.orderStatus) } : {}),
    ...(row.isRead !== undefined ? { isRead: readAt !== null } : {}) };
}

export const notificationService = {
  async list(token: string, page: number, unread = false, signal?: AbortSignal): Promise<InboxPage> {
    const result = await inboxRequest('list', '/api/v1/notifications', { token, query: { page: integer(page, 1), pageSize: 20, ...(unread ? { unread: 'true' } : {}) }, expectedStatuses: [200], ...(signal ? { signal } : {}) });
    const data = object(result.data);
    if (!Array.isArray(data.items)) invalid();
    const returnedPage = integer(data.page, 1), pageSize = integer(data.pageSize, 1);
    if (returnedPage !== page || pageSize > 50 || data.items.length > pageSize) invalid();
    return { items: data.items.map(notice), page: returnedPage, pageSize, totalCount: integer(data.totalCount, 0),
      ...(data.unreadCount !== undefined ? { unreadCount: integer(data.unreadCount, 0) } : {}) };
  },
  async markRead(token: string, id: string) {
    if (!isInboxObjectId(id)) throw new ApiError('validation', 'El identificador del aviso no es válido.');
    const response = await inboxRequest('read', `/api/v1/notifications/${id}/read`, { method: 'PATCH', token, expectedStatuses: [200, 204] });
    if (response.data === null) return null;
    const item = notice(response.data);
    if (item.notificationId !== id || item.readAt === null) invalid();
    return item;
  },
  async unreadCount(token: string, signal?: AbortSignal) {
    const { data } = await inboxRequest('unread-count', '/api/v1/notifications/unread-count', { token, expectedStatuses: [200], ...(signal ? { signal } : {}) });
    return integer(object(data).unreadCount, 0);
  },
  async markAllRead(token: string) {
    const { data } = await inboxRequest('read-all', '/api/v1/notifications/read-all', { method: 'POST', token, expectedStatuses: [200, 204] });
    if (data === null) return null;
    const result = object(data);
    return { updatedCount: integer(result.updatedCount, 0), unreadCount: integer(result.unreadCount, 0) };
  },
};
