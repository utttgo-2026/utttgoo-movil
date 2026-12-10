import { useState } from 'react';
import { Linking, View } from 'react-native';
import { AppButton, AppText } from '@/components/ui';
import type { useAuth } from '@/context/AuthContext';
import { spacing } from '@/theme';

export function OrderPushSettings({ status, enable }: { status: ReturnType<typeof useAuth>['orderPushStatus']; enable: () => Promise<ReturnType<typeof useAuth>['orderPushStatus']> }) {
  const [busy, setBusy] = useState(false);
  const message = status === 'registered' ? 'Avisos de pedidos activados en este dispositivo.' :
    status === 'permission-denied' ? 'Activa las notificaciones para esta app desde los ajustes de Android.' :
    status === 'unsupported' ? 'Los avisos push requieren una versión Android instalada. Expo Go no admite FCM remoto.' :
    status === 'error' ? 'No se pudo registrar este dispositivo. Comprueba la conexión e inténtalo de nuevo.' :
    'Activa los avisos para recibir actualizaciones de tus pedidos.';
  return <View style={{ paddingHorizontal: 20, gap: spacing.sm }}>
    <AppText variant="body">{message}</AppText>
    {status === 'permission-required' || status === 'error' ? <AppButton label="Activar avisos de pedidos" loading={busy} disabled={busy} onPress={() => {
      setBusy(true); void enable().finally(() => setBusy(false));
    }} /> : status === 'permission-denied' ? <AppButton label="Abrir ajustes de notificaciones" variant="outline" onPress={() => { void Linking.openSettings(); }} /> : null}
  </View>;
}
