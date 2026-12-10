import type { OrderStatus, OrderSummaryPr27 } from '@/services/api/orderContractsPr27';
import type { OrderPushRoute } from './orderPushNavigation';

export const orderUpdateMessages = {
  Accepted: '¡Tu pedido fue aceptado! El vendedor comenzará a prepararlo.',
  InPreparation: 'Tu pedido está en preparación.',
  Ready: '¡Tu pedido está listo para entregar!',
  Delivered: 'Tu pedido fue entregado.',
  Rejected: 'El vendedor rechazó tu pedido.',
  CancelledByBuyer: 'Tu pedido fue cancelado por el comprador.',
} satisfies Record<Exclude<OrderStatus, 'Pending'>, string>;
export type OrderUpdateStatus = keyof typeof orderUpdateMessages;
type Observation = Pick<OrderSummaryPr27, 'orderId' | 'buyerId' | 'role' | 'status'>;
const progress: readonly OrderStatus[] = ['Pending', 'Accepted', 'InPreparation', 'Ready', 'Delivered'];

export function createBuyerOrderObserver() {
  let scope: { account: string; generation: number } | undefined;
  const known = new Map<string, OrderStatus>();
  return (account: string, generation: number, items: readonly Observation[]) => {
    if (scope?.account !== account || scope.generation !== generation) {
      scope = { account, generation }; known.clear();
    }
    const changes: { orderId: string; status: OrderUpdateStatus }[] = [];
    for (const { buyerId, role, orderId, status } of items) {
      if (role !== 'buyer' || buyerId !== account || !orderId) continue;
      if (status !== 'Pending' && !Object.hasOwn(orderUpdateMessages, status)) continue;
      const old = known.get(orderId);
      if (!old) { known.set(orderId, status); continue; }
      if (status === 'Pending' || old === status || old === 'Delivered' || old === 'Rejected' || old === 'CancelledByBuyer') continue;
      const closedEarly = status === 'Rejected' || status === 'CancelledByBuyer';
      if (closedEarly ? old !== 'Pending' : progress.indexOf(status) <= progress.indexOf(old)) continue;
      known.set(orderId, status);
      changes.push({ orderId, status });
    }
    return changes;
  };
}

export type LocalBuyerOrderIntent = { kind: 'uttgo.local.buyer-order'; account: string; orderId: string };
export function parseLocalBuyerOrder(data: Record<string, unknown>): LocalBuyerOrderIntent | undefined {
  if (data.kind !== 'uttgo.local.buyer-order' || typeof data.account !== 'string' || !data.account ||
      typeof data.orderId !== 'string' || !/^[a-f\d]{24}$/i.test(data.orderId)) return;
  return { kind: data.kind, account: data.account, orderId: data.orderId };
}

export async function openLocalBuyerOrder(intent: LocalBuyerOrderIntent, isCurrentBuyer: () => boolean,
  validate: (id: string, audience: 'buyer') => Promise<boolean>, navigate: (route: OrderPushRoute) => void) {
  if (!isCurrentBuyer()) return false;
  try {
    if (!(await validate(intent.orderId, 'buyer')) || !isCurrentBuyer()) return false;
  } catch { return false; }
  navigate({ pathname: '/buyer/order-tracking', params: { orderId: intent.orderId } });
  return true;
}
