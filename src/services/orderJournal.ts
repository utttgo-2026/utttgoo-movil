import * as SecureStore from 'expo-secure-store';
import { ApiError } from './api/errors';
import { isOrderStatus, type OrderStatus } from './api/orderContractsPr27';

export type OrderIntent = { key: string } & ({ kind: 'purchase' } | { kind: 'transition'; version: number; target: OrderStatus });
export interface OrderJournal {
  read(account: string, orderId?: string): Promise<OrderIntent | null>;
  reserve(account: string, intent: OrderIntent, orderId?: string): Promise<boolean>;
  resolve(account: string, key: string, orderId?: string): Promise<void>;
  clearAccount?(account: string): Promise<void>;
}

function slot(account: string, orderId?: string) {
  const encode = (value: string) => value.split('').map((char) => char.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  return `uttgo.order.v1.${encode(account)}.${orderId === undefined ? 'purchase' : encode(orderId)}`;
}

/** One serialized compare/write lane for the app. No payload, notes, QR, or bearer in the journal. */
export function createOrderJournal(storage: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void>; remove(key: string): Promise<void> }): OrderJournal {
  let queue: Promise<unknown> = Promise.resolve();
  const run = <T>(operation: () => Promise<T>) => {
    const result = queue.then(operation).catch(() => { throw new ApiError('storage', 'No pudimos comprobar el registro seguro del pedido. Intenta consultar de nuevo antes de realizar cambios.'); });
    queue = result.catch(() => undefined);
    return result;
  };
  const decode = async (key: string, orderId?: string): Promise<OrderIntent | null> => {
    const raw = await storage.get(key);
    if (raw === null) return null;
    const value = JSON.parse(raw) as Partial<{ key: string; kind: string; version: number; target: OrderStatus }>;
    if (typeof value.key !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(value.key)) throw new Error();
    if (orderId === undefined && value.kind === 'purchase') return { key: value.key, kind: 'purchase' };
    if (orderId !== undefined && value.kind === 'transition' && typeof value.version === 'number' && Number.isSafeInteger(value.version) && value.version >= 0 && isOrderStatus(value.target)) return { key: value.key, kind: 'transition', version: value.version, target: value.target };
    throw new Error();
  };
  const indexKey = (account: string) => `${slot(account)}.index`;
  const readIndex = async (account: string): Promise<string[]> => {
    const raw = await storage.get(indexKey(account));
    if (raw === null) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string' && entry.length > 0)) throw new Error();
    return value;
  };
  return {
    read: (account, orderId) => run(() => decode(slot(account, orderId), orderId)),
    reserve: (account, intent, orderId) => run(async () => {
      const key = slot(account, orderId);
      if (await decode(key, orderId)) return false;
      if (orderId !== undefined) {
        const ids = await readIndex(account);
        if (!ids.includes(orderId)) await storage.set(indexKey(account), JSON.stringify([...ids, orderId]));
      }
      await storage.set(key, JSON.stringify(intent));
      return true;
    }),
    resolve: (account, intentKey, orderId) => run(async () => {
      const key = slot(account, orderId);
      if ((await decode(key, orderId))?.key === intentKey) {
        await storage.remove(key);
        if (orderId !== undefined) {
          const ids = (await readIndex(account)).filter((id) => id !== orderId);
          if (ids.length) await storage.set(indexKey(account), JSON.stringify(ids));
          else await storage.remove(indexKey(account));
        }
      }
    }),
    clearAccount: (account) => run(async () => {
      for (const id of await readIndex(account)) await storage.remove(slot(account, id));
      await storage.remove(slot(account));
      await storage.remove(indexKey(account));
    }),
  };
}

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export const orderJournal = createOrderJournal({
  get: (key) => SecureStore.getItemAsync(key, options),
  set: (key, value) => SecureStore.setItemAsync(key, value, options),
  remove: (key) => SecureStore.deleteItemAsync(key, options),
});
