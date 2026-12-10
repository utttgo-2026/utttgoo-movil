import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { parseOrderPushPayload, type OrderPushIntent } from '@/services/push/orderPushPayload';
import { acceptInitialNotificationResponse, authorizeForegroundOrder, createOrderEventDeduper, navigateToValidatedOrder } from '@/services/push/orderPushNavigation';
import { pushDiagnostic } from '@/services/push/pushDiagnostics';
import { invalidateInbox } from '@/services/push/inboxEvents';

const behavior = (show: boolean) => ({ shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false });
const isPush = (trigger: Notifications.NotificationRequest['trigger']) => !!trigger && 'type' in trigger && trigger.type === 'push';

export function OrderPushCoordinator() {
  const router = useRouter();
  const { status, isAuthenticated, user, productPhotoSessionRevision, validatePushOrder, syncOrderPushToken } = useAuth();
  const accountId = user?.id;
  const activeRevision = useRef<number | undefined>(undefined);
  useEffect(() => {
    activeRevision.current = isAuthenticated && accountId ? productPhotoSessionRevision : undefined;
    return () => { activeRevision.current = undefined; };
  }, [isAuthenticated, accountId, productPhotoSessionRevision]);
  const pending = useRef<{ key: string; intent: OrderPushIntent; revision?: number } | undefined>(undefined);
  const recent = useRef(createOrderEventDeduper(256));
  const seen = useRef(createOrderEventDeduper(128));
  const processing = useRef(false);
  const loginPrompt = useRef<string | undefined>(undefined);
  const [pendingRevision, setPendingRevision] = useState(0);
  const callbacks = useRef({ syncOrderPushToken, validatePushOrder });
  useEffect(() => { callbacks.current = { syncOrderPushToken, validatePushOrder }; }, [syncOrderPushToken, validatePushOrder]);
  useEffect(() => {
    if (Platform.OS !== 'android' || isRunningInExpoGo()) return;
    let alive = true;
    const delayed = new Map<string, () => void>();
    const approvedLocal = new Map<string, number>();
    const inboxEvents = createOrderEventDeduper(128);
    const notifyInbox = (intent: OrderPushIntent | null) => {
      if (intent?.audience === 'buyer' && ['Accepted', 'InPreparation', 'Ready'].includes(intent.status) && inboxEvents.accept(intent.eventId)) invalidateInbox();
    };
    const received = Notifications.addNotificationReceivedListener(({ request }) => {
      if (isPush(request.trigger)) {
        const intent = parseOrderPushPayload(request.content.data);
        pushDiagnostic('PUSH_RECEIVED', intent ?? undefined, 'js-received-listener');
        notifyInbox(intent);
      }
    });
    const handleNotification: Notifications.NotificationHandler['handleNotification'] = async ({ request }) => {
      const { trigger, identifier, content } = request;
      if (!isPush(trigger)) {
        const revision = approvedLocal.get(identifier);
        approvedLocal.delete(identifier);
        return behavior(revision !== undefined && revision === activeRevision.current);
      }
      const intent = parseOrderPushPayload(content.data);
      if (!intent) { pushDiagnostic('PUSH_PAYLOAD_REJECTED', undefined, 'foreground-schema'); return behavior(false); }
      pushDiagnostic('PUSH_PAYLOAD_VALIDATED', intent);
      const revision = activeRevision.current;
      if (revision === undefined) { pushDiagnostic('PUSH_SESSION_MISMATCH', intent, 'no-active-session'); return behavior(false); }
      const current = () => alive && activeRevision.current === revision && AppState.currentState === 'active';
      const show = await authorizeForegroundOrder(intent, callbacks.current.validatePushOrder, current, (id) => {
        const accepted = recent.current.accept(id);
        pushDiagnostic(accepted ? 'PUSH_ORDER_AUTHORIZED' : 'PUSH_DUPLICATE', intent);
        return accepted;
      }, 2000, (validation) => {
        pushDiagnostic('PUSH_AUTHORIZATION_TIMEOUT', intent, 'remote-banner-suppressed');
        // Only after Expo confirms it applied our suppression may a late, authorized result
        // present a generic replacement. Background FCM is never mirrored by JS.
        delayed.set(identifier, () => {
          void validation.then(async (allowed) => {
            if (!allowed || !current()) return;
            const localId = `uttgo-authorized:${identifier}`;
            approvedLocal.set(localId, revision);
            try {
              await Notifications.scheduleNotificationAsync({ identifier: localId,
                content: { title: 'Actualización de pedido', body: 'Consulta el estado de tu pedido.', data: {
                  eventType: intent.eventType, eventId: intent.eventId, orderId: intent.orderId, status: intent.status,
                } }, trigger: { channelId: 'orders' } });
              pushDiagnostic('PUSH_PRESENTATION_DECISION', intent, 'authorized-foreground-replacement-scheduled');
            } catch (error) { approvedLocal.delete(localId); throw error; }
            setTimeout(() => approvedLocal.delete(localId), 5000);
          }).catch(() => pushDiagnostic('PUSH_PRESENTATION_DECISION', intent, 'local-presentation-failed'));
        });
      });
      pushDiagnostic('PUSH_PRESENTATION_DECISION', intent, show ? 'show-remote' : 'hide-remote');
      return behavior(show);
    };
    Notifications.setNotificationHandler({ handleNotification,
      handleSuccess: (id) => { const work = delayed.get(id); delayed.delete(id); work?.(); },
      handleError: (id) => { delayed.delete(id); pushDiagnostic('PUSH_PRESENTATION_DECISION', undefined, 'expo-handler-error'); },
    });
    const accept = (response: Notifications.NotificationResponse) => {
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const request = response.notification.request;
      const data = request.content.data ?? {};
      const intent = parseOrderPushPayload(data);
      if (!intent) { if (isPush(request.trigger)) pushDiagnostic('PUSH_PAYLOAD_REJECTED', undefined, 'tap-schema'); return; }
      notifyInbox(intent);
      pushDiagnostic('PUSH_NOTIFICATION_OPENED', intent);
      const key = intent.eventId;
      if (!seen.current.accept(key)) { pushDiagnostic('PUSH_DUPLICATE', intent, 'tap'); return; }
      pending.current = { key, intent, revision: activeRevision.current };
      setPendingRevision((revision) => revision + 1);
    };
    const opened = Notifications.addNotificationResponseReceivedListener(accept);
    void Notifications.getLastNotificationResponseAsync?.().then((response) => {
      if (alive) acceptInitialNotificationResponse(response, accept);
    }).catch(() => undefined);
    const rotated = Notifications.addPushTokenListener((token) => {
      // On Android a native token read can emit this event. Do not read it again from the listener.
      if (token.type === 'android' && typeof token.data === 'string') void callbacks.current.syncOrderPushToken(token.data);
    });
    return () => { alive = false; delayed.clear(); approvedLocal.clear(); Notifications.setNotificationHandler(null); received.remove(); opened.remove(); rotated.remove(); };
  }, []);

  useEffect(() => {
    const task = pending.current;
    if (!task || processing.current || status === 'restoring') return;
    if (task.revision !== undefined && task.revision !== activeRevision.current) {
      pushDiagnostic('PUSH_SESSION_MISMATCH', task.intent, 'session-changed-before-tap');
      pending.current = undefined;
      void Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
      return;
    }
    if (!isAuthenticated) {
      if (loginPrompt.current !== task.key) { loginPrompt.current = task.key; router.push('/login'); }
      return;
    }
    processing.current = true;
    const navigate = navigateToValidatedOrder(task.intent, async (id, audience) => {
      const revision = activeRevision.current;
      const allowed = revision !== undefined && await validatePushOrder(id, audience) && activeRevision.current === revision;
      if (allowed) pushDiagnostic('PUSH_ORDER_AUTHORIZED', task.intent, 'tap');
      return allowed;
    }, (route) => router.push(route));
    void navigate.then((ok) => {
      pushDiagnostic(ok ? 'PUSH_NAVIGATION_SUCCESS' : 'PUSH_NAVIGATION_FAILED', task.intent, ok ? 'route-requested' : 'authorization-denied');
    }).catch(() => pushDiagnostic('PUSH_NAVIGATION_FAILED', task.intent, 'router-error')).finally(() => {
      processing.current = false;
      setPendingRevision((revision) => revision + 1);
      if (pending.current?.key !== task.key) return;
      pending.current = undefined;
      loginPrompt.current = undefined;
      void Notifications.clearLastNotificationResponseAsync?.().catch(() => undefined);
    });
  }, [status, isAuthenticated, validatePushOrder, router, pendingRevision]);
  return null;
}
