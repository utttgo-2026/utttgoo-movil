import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { AppButton, AppText, Surface } from '@/components/ui';
import { presentationDemoEnabled } from '@/config/presentationDemo';
import { localOrderNotifications } from '@/services/push/localOrderNotifications';
import { orderUpdateMessages, type OrderUpdateStatus } from '@/services/push/localOrderUpdates';
import { spacing } from '@/theme';

const scenarios: Record<OrderUpdateStatus, string> = {
  Accepted: 'Aceptado', InPreparation: 'En preparación', Ready: 'Listo para entregar',
  Delivered: 'Entregado', Rejected: 'Rechazado', CancelledByBuyer: 'Cancelado por el comprador',
};

export function LocalOrderSettings() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (Platform.OS !== 'android' || !presentationDemoEnabled()) return null;
  const enable = async (scenario?: OrderUpdateStatus) => {
    setBusy(true);
    try {
      const permission = await localOrderNotifications.permission(true);
      if (permission !== 'granted') {
        setMessage(permission === 'denied' ? 'Android no concedió permiso. Revisa los ajustes de notificaciones.' : 'Los avisos locales requieren la APK Android instalada.');
      } else if (scenario) {
        setMessage(await localOrderNotifications.show(scenario) ? 'Aviso DEMO programado en este dispositivo.' : 'No se pudo programar el aviso.');
      } else setMessage('Permiso concedido. Se avisará al consultar cambios en pedidos ya vistos en esta sesión.');
    } finally { setBusy(false); }
  };

  return <Surface bordered style={{ gap: spacing.sm }}>
    <AppText variant="subtitle">DEMO · Avisos locales</AppText>
    <AppText variant="caption">Se detectan cambios al consultar Mis pedidos. Las push en segundo plano requieren Firebase y el backend.</AppText>
    <AppButton label="Permitir avisos locales" variant="outline" disabled={busy} onPress={() => void enable()} />
    <AppButton label="Abrir ajustes de Android" variant="ghost" disabled={busy} onPress={() => { void Linking.openSettings().catch(() => undefined); }} />
    <AppText variant="subtitle">Simular aviso local</AppText>
    <AppText variant="caption">No modifica ningún pedido ni envía push remota.</AppText>
    {(Object.keys(orderUpdateMessages) as OrderUpdateStatus[]).map((scenario) => <AppButton key={scenario} label={scenarios[scenario]} variant="outline" size="sm" disabled={busy} onPress={() => void enable(scenario)} />)}
    {message ? <AppText accessibilityLiveRegion="polite">{message}</AppText> : null}
  </Surface>;
}
