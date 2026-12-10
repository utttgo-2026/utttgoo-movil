import type { OrderPushIntent } from './orderPushPayload';

export type OrderPushRoute =
  | { pathname: '/seller/order-detail'; params: { orderId: string } }
  | { pathname: '/buyer/order-tracking'; params: { orderId: string } };

export function createOrderEventDeduper(limit = 128) {
  const events = new Set<string>();
  return {
    accept(eventId: string) {
      if (events.has(eventId)) return false;
      if (events.size >= limit) {
        const oldest = events.values().next().value;
        if (oldest !== undefined) events.delete(oldest);
      }
      events.add(eventId);
      return true;
    },
  };
}

export function acceptInitialNotificationResponse<T>(response: T | null, accept: (response: T) => void) {
  if (response !== null) accept(response);
}

export async function authorizeForegroundOrder(
  intent: OrderPushIntent,
  validate: (orderId: string, audience: OrderPushIntent['audience']) => Promise<boolean>,
  current: () => boolean,
  accept: (eventId: string) => boolean,
  timeoutMs = 2200,
  onDeferred?: (validation: Promise<boolean>) => void,
) {
  if (!current()) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const validation = validate(intent.orderId, intent.audience).catch(() => false);
    const allowed = await Promise.race([
      validation,
      new Promise<'timeout'>((resolve) => { timer = setTimeout(() => resolve('timeout'), timeoutMs); }),
    ]);
    if (allowed === 'timeout') {
      onDeferred?.(validation.then((ok) => ok && current() && accept(intent.eventId)));
      return false;
    }
    return allowed && current() && accept(intent.eventId);
  } catch { return false; }
  finally { if (timer !== undefined) clearTimeout(timer); }
}

export async function navigateToValidatedOrder(
  intent: OrderPushIntent,
  validate: (orderId: string, audience: OrderPushIntent['audience']) => Promise<boolean>,
  navigate: (route: OrderPushRoute) => void,
) {
  let allowed = false;
  try { allowed = await validate(intent.orderId, intent.audience); } catch { return false; }
  if (!allowed) return false;
  navigate(intent.audience === 'seller'
    ? { pathname: '/seller/order-detail', params: { orderId: intent.orderId } }
    : { pathname: '/buyer/order-tracking', params: { orderId: intent.orderId } });
  return true;
}
