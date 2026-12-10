import { AppState } from 'react-native';
import type { OrderPushIntent } from './orderPushPayload';

type PushEvent = 'PUSH_TOKEN_REGISTERED' | 'PUSH_TOKEN_REFRESHED' | 'PUSH_REGISTRATION_FAILED' |
  'PUSH_RECEIVED' | 'PUSH_PAYLOAD_VALIDATED' | 'PUSH_PAYLOAD_REJECTED' | 'PUSH_SESSION_MISMATCH' |
  'PUSH_ORDER_AUTHORIZED' | 'PUSH_AUTHORIZATION_TIMEOUT' | 'PUSH_DUPLICATE' | 'PUSH_PRESENTATION_DECISION' |
  'PUSH_NOTIFICATION_OPENED' | 'PUSH_NAVIGATION_SUCCESS' | 'PUSH_NAVIGATION_FAILED';

export function pushDiagnostic(event: PushEvent, intent?: OrderPushIntent, reason?: string, httpStatus?: number) {
  if (!__DEV__) return;
  // Do not pass raw payloads, errors, credentials or user identifiers to the logger.
  const eventId = intent?.eventId;
  const safeEventId = eventId && /^(order\.(?:created|status\.changed):(?:[a-f\d]{24}|UG-[A-F\d]{8})(?::(?:Pending|Accepted|InPreparation|Ready|Delivered|Rejected|CancelledByBuyer))?|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(eventId) ? eventId : undefined;
  console.info('[UTTT_FCM] ' + JSON.stringify({ event, utc: new Date().toISOString(), appState: AppState.currentState,
    eventId: safeEventId, orderId: intent?.orderId, status: intent?.status, reason, httpStatus }));
}
