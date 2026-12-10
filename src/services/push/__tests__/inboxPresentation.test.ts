import { buyerInboxOrder, mergeInbox } from '../inboxPresentation';
import type { InboxNotice } from '@/services/api/notificationService';

const orderId = '507f1f77bcf86cd799439011';
const item: InboxNotice = { notificationId: '507f1f77bcf86cd799439012', eventType: 'order.ready', title: 'Listo', body: 'Recoge tu pedido',
  data: { eventType: 'order.status.changed', status: 'Ready', orderId }, eventId: 'event-1', orderId, orderStatus: 'Ready',
  createdAt: '2026-12-08T01:00:00Z', readAt: null };

test('usa el ID interno, no el folio ni un ID contradictorio', () => {
  expect(buyerInboxOrder(item)).toBe(orderId);
  expect(buyerInboxOrder({ ...item, orderId: 'UG-12345678' })).toBeUndefined();
  expect(buyerInboxOrder({ ...item, data: { orderId: '507f1f77bcf86cd799439014' } })).toBeUndefined();
  expect(buyerInboxOrder({ ...item, eventType: 'order.created' })).toBeUndefined();
});

test('une páginas sin duplicar IDs o eventos y conserva el orden más reciente primero', () => {
  const copy = { ...item, notificationId: '507f1f77bcf86cd799439013' };
  const newer = { ...item, notificationId: '507f1f77bcf86cd799439014', eventId: 'event-2', createdAt: '2026-12-09T01:00:00Z' };
  expect(mergeInbox([item, newer], [copy, copy])).toEqual([newer, copy]);
});
