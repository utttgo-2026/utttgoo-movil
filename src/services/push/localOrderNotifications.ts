import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { presentationDemoEnabled } from '@/config/presentationDemo';
import { orderUpdateMessages, type OrderUpdateStatus } from './localOrderUpdates';

export const localOrdersChannel = 'local-order-updates-v1';
export const localOrdersChannelName = 'Actualizaciones de pedidos';

export function createLocalOrderNotifications(native = Notifications, supported = () => Platform.OS === 'android' && !isRunningInExpoGo()) {
  const channel = () => native.setNotificationChannelAsync(localOrdersChannel, {
    name: localOrdersChannelName, importance: AndroidImportance.HIGH,
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
  async function permission(request: boolean) {
    if (!supported()) return 'unsupported';
    try {
      await channel();
      const current = await native.getPermissionsAsync();
      if (current.granted) return 'granted';
      if (!request) return current.canAskAgain ? 'required' : 'denied';
      if (!current.canAskAgain) return 'denied';
      return (await native.requestPermissionsAsync()).granted ? 'granted' : 'denied';
    } catch { return 'unavailable'; }
  }
  async function show(status: OrderUpdateStatus, owner?: { account: string; orderId: string }, current = () => true) {
    if ((!owner && !presentationDemoEnabled()) || !Object.hasOwn(orderUpdateMessages, status)) return false;
    try {
      if (await permission(false) !== 'granted' || !current()) return false;
      await native.scheduleNotificationAsync({
        ...(owner ? { identifier: `uttgo-local:${owner.account}:${owner.orderId}:${status}` } : {}),
        content: {
          title: owner ? 'Actualización de pedido' : 'DEMO · Actualización de pedido',
          body: orderUpdateMessages[status],
          data: owner ? { kind: 'uttgo.local.buyer-order', ...owner } : { kind: 'uttgo.demo.order' },
        },
        trigger: { channelId: localOrdersChannel },
      });
      return true;
    } catch { return false; }
  }
  return { permission, show };
}
export const localOrderNotifications = createLocalOrderNotifications();
