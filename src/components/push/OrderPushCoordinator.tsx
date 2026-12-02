import { useCallback, useEffect, useRef, useState } from 'react';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { parseOrderPushPayload, type OrderPushIntent } from '@/services/push/orderPushPayload';
import { acceptInitialNotificationResponse, createOrderEventDeduper, navigateToValidatedOrder } from '@/services/push/orderPushNavigation';

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
} catch { /* The installed client may not include the native notification module. */ }

export function OrderPushCoordinator() {
  const router = useRouter();
  const { status, isAuthenticated, validatePushOrder, syncOrderPushToken } = useAuth();
  const pending = useRef<{ key: string; intent: OrderPushIntent } | undefined>(undefined);
  const recent = useRef(createOrderEventDeduper(256));
  const seen = useRef(createOrderEventDeduper(128));
  const processing = useRef(false);
  const loginPrompt = useRef<string | undefined>(undefined);
  const [pendingRevision, setPendingRevision] = useState(0);
  const syncPushOrder = useCallback(async (token: string) => { await syncOrderPushToken(token); }, [syncOrderPushToken]);
  useEffect(() => {
    if (isRunningInExpoGo()) return;
    let alive = true;
    const receive = Notifications.addNotificationReceivedListener((notification) => {
      const intent = parseOrderPushPayload(notification.request.content.data);
      const identifier = intent?.eventId;
      if (intent && identifier && isAuthenticated && recent.current.accept(identifier)) {
        // Validate the owner through the authenticated order endpoint. The handler shows
        // the foreground banner; navigation occurs only after an explicit notification tap.
        void validatePushOrder(intent.orderId, intent.audience);
      }
    });
    const accept = (response: Notifications.NotificationResponse) => {
      const intent = parseOrderPushPayload(response.notification.request.content.data);
      if (!intent) return;
      const key = intent.eventId;
      if (!seen.current.accept(key)) return;
      pending.current = { key, intent };
      setPendingRevision((revision) => revision + 1);
    };
    const opened = Notifications.addNotificationResponseReceivedListener(accept);
    void Notifications.getLastNotificationResponseAsync?.().then((response) => {
      if (alive) acceptInitialNotificationResponse(response, accept);
    }).catch(() => undefined);
    const rotated = Notifications.addPushTokenListener((token) => {
      if (token.type === 'android' && typeof token.data === 'string') void syncPushOrder(token.data);
    });
    return () => { alive = false; receive.remove(); opened.remove(); rotated.remove(); };
  }, [syncPushOrder, isAuthenticated, validatePushOrder]);

  useEffect(() => {
    const task = pending.current;
    if (!task || processing.current || status === 'restoring') return;
    if (!isAuthenticated) {
      if (loginPrompt.current !== task.key) { loginPrompt.current = task.key; router.push('/login'); }
      return;
    }
    processing.current = true;
    void navigateToValidatedOrder(task.intent, validatePushOrder, (route) => router.push(route)).then((allowed) => {
      if (pending.current?.key !== task.key) return;
      pending.current = undefined;
      loginPrompt.current = undefined;
      void Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
    }).finally(() => { processing.current = false; setPendingRevision((revision) => revision + 1); });
  }, [status, isAuthenticated, validatePushOrder, router, pendingRevision]);
  return null;
}
