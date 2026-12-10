import { acceptInitialNotificationResponse, authorizeForegroundOrder, createOrderEventDeduper, navigateToValidatedOrder } from '../orderPushNavigation';
import type { OrderPushIntent } from '../orderPushPayload';

const buyerIntent: OrderPushIntent = { eventId: 'event-buyer', orderId: '507f1f77bcf86cd799439011', audience: 'buyer', eventType: 'order.status.changed', status: 'Accepted' };
const sellerIntent: OrderPushIntent = { eventId: 'event-seller', orderId: '507f1f77bcf86cd799439012', audience: 'seller', eventType: 'order.created', status: 'Pending' };
const deliveredIntent: OrderPushIntent = { eventId: 'order.status.changed:507f1f77bcf86cd799439013:Delivered', orderId: '507f1f77bcf86cd799439013', audience: 'buyer', eventType: 'order.status.changed', status: 'Delivered' };

test.each([
  [buyerIntent, { pathname: '/buyer/order-tracking', params: { orderId: buyerIntent.orderId } }],
  [deliveredIntent, { pathname: '/buyer/order-tracking', params: { orderId: deliveredIntent.orderId } }],
  [sellerIntent, { pathname: '/seller/order-detail', params: { orderId: sellerIntent.orderId } }],
] as const)('routes %s only after authenticated ownership validation', async (intent, route) => {
  const validate = jest.fn().mockResolvedValue(true), navigate = jest.fn();
  await expect(navigateToValidatedOrder(intent, validate, navigate)).resolves.toBe(true);
  expect(validate).toHaveBeenCalledWith(intent.orderId, intent.audience);
  expect(navigate).toHaveBeenCalledWith(route);
});

test('another account or a failed order read never navigates', async () => {
  const navigate = jest.fn();
  await expect(navigateToValidatedOrder(buyerIntent, jest.fn().mockResolvedValue(false), navigate)).resolves.toBe(false);
  await expect(navigateToValidatedOrder(sellerIntent, jest.fn().mockRejectedValue(new Error('offline')), navigate)).resolves.toBe(false);
  expect(navigate).not.toHaveBeenCalled();
});

test('stable eventId suppresses duplicate delivery/taps and evicts old IDs within a bounded window', () => {
  const dedupe = createOrderEventDeduper(2);
  expect(dedupe.accept('event-1')).toBe(true);
  expect(dedupe.accept('event-1')).toBe(false);
  expect(dedupe.accept('event-2')).toBe(true);
  expect(dedupe.accept('event-3')).toBe(true);
  expect(dedupe.accept('event-1')).toBe(true);
});

test('cold-start response is forwarded to the same payload acceptance path; null is ignored', () => {
  const accept = jest.fn(); const response = { eventId: 'event-cold-start' };
  acceptInitialNotificationResponse(null, accept);
  acceptInitialNotificationResponse(response, accept);
  expect(accept).toHaveBeenCalledTimes(1);
  expect(accept).toHaveBeenCalledWith(response);
});

test('foreground never displays a rejected or stale event, and displays authorized duplicates only once', async () => {
  const deduper = createOrderEventDeduper();
  let current = true;
  const authorize = (validate: () => Promise<boolean>) => authorizeForegroundOrder(buyerIntent, validate, () => current, deduper.accept);
  expect(await authorize(async () => false)).toBe(false);
  expect(await authorize(async () => { current = false; return true; })).toBe(false);
  current = true;
  expect(await Promise.all([authorize(async () => true), authorize(async () => true)])).toEqual([true, false]);
});

test.each([true, false])('slow foreground authorization suppresses remote and only permits deferred display in the same session (%s)', async (stillCurrent) => {
  jest.useFakeTimers();
  try {
    let resolve!: (allowed: boolean) => void;
    let current = true;
    let deferred: Promise<boolean> | undefined;
    const validation = new Promise<boolean>((done) => { resolve = done; });
    const result = authorizeForegroundOrder(buyerIntent, () => validation, () => current, createOrderEventDeduper().accept,
      2000, (work) => { deferred = work; });
    await jest.advanceTimersByTimeAsync(2000);
    await expect(result).resolves.toBe(false);
    current = stillCurrent;
    resolve(true);
    await expect(deferred).resolves.toBe(stillCurrent);
  } finally { jest.useRealTimers(); }
});
