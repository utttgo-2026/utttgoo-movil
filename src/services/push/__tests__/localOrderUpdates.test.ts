import { createBuyerOrderObserver, openLocalBuyerOrder, parseLocalBuyerOrder } from '../localOrderUpdates';
import { createLocalOrderNotifications, localOrdersChannel } from '../localOrderNotifications';

jest.mock('expo-notifications', () => ({ AndroidImportance: { HIGH: 4 }, AndroidNotificationVisibility: { PRIVATE: 0 } }));

const orderId = '1234567890abcdef12345678';
const order = { orderId, buyerId: 'buyer-a', role: 'buyer' } as const;
const originalDemo = process.env.EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO;
afterEach(() => {
  if (originalDemo === undefined) delete process.env.EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO;
  else process.env.EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO = originalDemo;
});

test('baseline silenciosa y cambios confirmados no repetidos ni regresivos', () => {
  const observe = createBuyerOrderObserver();
  expect(observe('buyer-a', 1, [{ ...order, status: 'Pending' }])).toEqual([]);
  for (const status of ['Accepted', 'InPreparation', 'Ready', 'Delivered'] as const) {
    expect(observe('buyer-a', 1, [{ ...order, status }])).toEqual([{ orderId, status }]);
    expect(observe('buyer-a', 1, [{ ...order, status }])).toEqual([]);
    expect(observe('buyer-a', 1, [{ ...order, status: 'Pending' }])).toEqual([]);
  }
  expect(observe('buyer-a', 1, [{ ...order, status: 'CancelledByBuyer' }])).toEqual([]);
});

test.each(['Rejected', 'CancelledByBuyer'] as const)('reconoce %s desde Pending sin confundir vendedor ni cuenta', (status) => {
  const observe = createBuyerOrderObserver();
  expect(observe('buyer-a', 1, [{ ...order, status: 'Pending' }])).toEqual([]);
  expect(observe('buyer-a', 1, [{ ...order, role: 'seller', status }, { ...order, buyerId: 'buyer-b', status }])).toEqual([]);
  expect(observe('buyer-a', 1, [{ ...order, status }])).toEqual([{ orderId, status }]);
  expect(observe('buyer-b', 2, [{ ...order, buyerId: 'buyer-b', status }])).toEqual([]);
  expect(observe('buyer-a', 3, [{ ...order, status }])).toEqual([]);
});

test('un toque solo navega desde la cuenta vigente y tras validar el pedido', async () => {
  const intent = parseLocalBuyerOrder({ kind: 'uttgo.local.buyer-order', account: 'buyer-a', orderId })!;
  const validate = jest.fn(async () => true), navigate = jest.fn();
  expect(parseLocalBuyerOrder({ kind: 'uttgo.demo.order', account: 'buyer-a', orderId })).toBeUndefined();
  expect(await openLocalBuyerOrder(intent, () => false, validate, navigate)).toBe(false);
  expect(validate).not.toHaveBeenCalled();
  expect(await openLocalBuyerOrder(intent, () => true, async () => false, navigate)).toBe(false);
  let active = true;
  expect(await openLocalBuyerOrder(intent, () => active, async () => { active = false; return true; }, navigate)).toBe(false);
  expect(navigate).not.toHaveBeenCalled();
  expect(await openLocalBuyerOrder(intent, () => true, validate, navigate)).toBe(true);
  expect(validate).toHaveBeenCalledWith(orderId, 'buyer');
  expect(navigate).toHaveBeenCalledWith({ pathname: '/buyer/order-tracking', params: { orderId } });
});

test('crea canal antes del permiso; DEMO solo se habilita explícitamente y no tiene destino', async () => {
  const calls: string[] = [];
  const native = {
    setNotificationChannelAsync: jest.fn(async () => { calls.push('channel'); }),
    getPermissionsAsync: jest.fn(async () => { calls.push('get'); return { granted: false, canAskAgain: true }; }),
    requestPermissionsAsync: jest.fn(async () => { calls.push('ask'); return { granted: true }; }),
    scheduleNotificationAsync: jest.fn(async () => 'scheduled'),
  };
  const local = createLocalOrderNotifications(native as unknown as typeof import('expo-notifications'), () => true);
  delete process.env.EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO;
  expect(await local.show('Ready')).toBe(false);
  expect(await local.permission(true)).toBe('granted');
  expect(calls).toEqual(['channel', 'get', 'ask']);
  expect(native.setNotificationChannelAsync).toHaveBeenCalledWith(localOrdersChannel, expect.objectContaining({ name: 'Actualizaciones de pedidos' }));
  native.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  process.env.EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO = '1';
  expect(await local.show('Ready')).toBe(true);
  expect(native.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({ content: expect.objectContaining({ data: { kind: 'uttgo.demo.order' } }), trigger: { channelId: localOrdersChannel } }));
  expect(await local.show('Ready', { account: 'buyer-a', orderId }, () => false)).toBe(false);
  expect(await local.show('Ready', { account: 'buyer-a', orderId })).toBe(true);
  expect(native.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({ content: expect.objectContaining({ data: { kind: 'uttgo.local.buyer-order', orderId, account: 'buyer-a' } }) }));
  native.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
  expect(await local.permission(true)).toBe('denied');
  expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});
