import { isInboxObjectId, type InboxNotice } from '@/services/api/notificationService';

export function mergeInbox(current: InboxNotice[], incoming: InboxNotice[]) {
  const ids = new Set<string>(), events = new Set<string>();
  return [...incoming, ...current].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).filter((item) => {
    const event = item.eventId ?? item.data.eventId;
    if (ids.has(item.notificationId) || (event && events.has(event))) return false;
    ids.add(item.notificationId);
    if (event) events.add(event);
    return true;
  });
}

export function buyerInboxOrder(item: InboxNotice) {
  const status = item.orderStatus ?? item.data.status;
  if (!['order.accepted', 'order.in_preparation', 'order.ready'].includes(item.eventType) &&
      !(item.eventType === 'order.status.changed' && ['Accepted', 'InPreparation', 'Ready'].includes(status))) return undefined;
  const id = item.orderId ?? item.data.orderId;
  return id && isInboxObjectId(id) && (!item.data.orderId || item.data.orderId === id) ? id : undefined;
}

export function inboxDate(value: string, now = new Date()) {
  const date = new Date(value);
  const localDay = (d: Date) => d.toDateString();
  if (localDay(date) === localDay(now)) return 'Hoy';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (localDay(date) === localDay(yesterday)) return 'Ayer';
  return date.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}
