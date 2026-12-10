import type { OrderStatus } from '@/services/api/orderContractsPr27';

export type OrderPushIntent = { eventId: string; orderId: string; audience: 'buyer' | 'seller'; eventType: 'order.created' | 'order.status.changed'; status: OrderStatus };

export function parseOrderPushPayload(data: unknown): OrderPushIntent | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const value = data as Record<string, unknown>;
  if (typeof value.eventId !== 'string' || value.eventId.length < 1 || value.eventId.length > 128 || /\s|[\u0000-\u001f\u007f]/.test(value.eventId) ||
      typeof value.orderId !== 'string' || !/^[a-f\d]{24}$/i.test(value.orderId)) return null;
  if (value.eventType === 'order.created' && value.status === 'Pending') {
    return { eventId: value.eventId, orderId: value.orderId, audience: 'seller', eventType: 'order.created', status: 'Pending' };
  }
  if (value.eventType !== 'order.status.changed') return null;
  switch (value.status) {
    case 'Accepted': case 'InPreparation': case 'Ready': case 'Delivered': case 'Rejected': case 'CancelledByBuyer':
      return { eventId: value.eventId, orderId: value.orderId, audience: value.status === 'CancelledByBuyer' ? 'seller' : 'buyer',
        eventType: 'order.status.changed', status: value.status };
  }
  return null;
}
