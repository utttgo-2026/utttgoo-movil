import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { AppButton, AppHeader, AppText, Screen, Surface } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { spacing } from '@/theme';

const messages = {
  idle: '', conflict: '',
  blocked: 'No pudimos comprobar tu solicitud. Vuelve a consultar su estado.',
  uncertain: 'No pudimos confirmar el resultado. Puedes consultar el estado sin enviar otra solicitud.',
  dispatching: 'Enviando tu solicitud…',
  beforeDispatch: 'No se envió tu solicitud. Contacta al soporte de UTTT-Go para recibir ayuda.',
  accepted: 'Recibimos tu solicitud. Estamos esperando la confirmación de la eliminación.',
  cleanup: 'Tu cuenta se eliminó. Estamos cerrando la sesión en este dispositivo.',
  rateLimited: 'Espera un momento antes de volver a consultar.',
  lookupFailed: 'No se pudo consultar el estado del cierre. El resultado de la solicitud sigue sin confirmarse.',
  Pending: 'Tu solicitud de eliminación está pendiente.', Processing: 'La eliminación está en proceso.',
  RequiresIntervention: 'Necesitamos asistencia para completar la eliminación. Contacta al soporte de UTTT-Go.',
  Completed: 'Cuenta eliminada correctamente.',
};

export function AccountDeletionStatus({ onCloseCompleted, onSwitchAccount }: { onCloseCompleted?: () => void; onSwitchAccount?: () => void }) {
  const { deletionView, deletionTrackingAvailable, refreshDeletion, dismissDeletionReceipt, leaveDeletionTracking } = useAuth();
  const [busy, setBusy] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const lock = useRef(false);
  const [foreground, setForeground] = useState(() => AppState.currentState === 'active');
  const [rateLimitReady, setRateLimitReady] = useState(0);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);
  const refresh = useCallback(async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setInterrupted(false);
    try { await refreshDeletion(); }
    catch { setInterrupted(true); }
    finally { lock.current = false; setBusy(false); }
  }, [refreshDeletion]);
  useEffect(() => {
    if (!deletionTrackingAvailable || !foreground || busy || !['Pending', 'Processing', 'accepted'].includes(deletionView.kind)) return;
    const timer = setTimeout(() => { void refresh(); }, 15_000);
    return () => clearTimeout(timer);
  }, [busy, deletionTrackingAvailable, deletionView, foreground, refresh]);
  const limitUntil = deletionView.kind === 'rateLimited' ? deletionView.until : 0;
  useEffect(() => {
    if (!limitUntil) return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const remaining = limitUntil - Date.now();
      if (remaining <= 0) setRateLimitReady(limitUntil);
      else timer = setTimeout(update, Math.min(remaining, 2_147_483_647));
    };
    timer = setTimeout(update, 0);
    return () => clearTimeout(timer);
  }, [limitUntil]);
  return <Screen scroll constrained header={<AppHeader title="Cierre de cuenta" showBack={false} />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      <Surface bordered style={{ gap: spacing.sm }}>
        <AppText accessibilityLiveRegion="polite">{busy ? 'Consultando el estado del cierre…' : interrupted ? 'Se interrumpió la consulta. El resultado sigue sin confirmarse.' : messages[deletionView.kind]}</AppText>
        {!busy && deletionView.kind === 'lookupFailed' && !interrupted ? <AppText>{deletionView.code === 'NOT_FOUND'
          ? 'No encontramos tu solicitud en esta consulta. Aún no podemos confirmar si tu cuenta fue eliminada.'
          : deletionView.code === 'TIMEOUT' || deletionView.code === 'NETWORK' ? 'No se obtuvo respuesta de la red. Intenta consultar de nuevo.'
          : 'Si el problema persiste, contacta al soporte de UTTT-Go.'}</AppText> : null}
        {deletionView.kind === 'Completed' ? <AppText>{deletionView.mediaPurgeStatus === 'Pending' ?
          'Tus fotografías aún están pendientes de eliminación.' : 'Tus fotografías también se eliminaron.'}</AppText> : null}
      </Surface>
      {deletionView.kind === 'Completed' ? <AppButton label="Ir a iniciar sesión" onPress={onCloseCompleted ?? dismissDeletionReceipt} /> :
        <AppButton label={deletionView.kind === 'cleanup' ? 'Finalizar cierre de sesión' : 'Volver a consultar'} loading={busy}
          disabled={busy || deletionView.kind === 'dispatching' || (!!limitUntil && rateLimitReady !== limitUntil)}
          onPress={() => void refresh()} />}
      {deletionView.kind !== 'Completed' ? <AppButton label="Iniciar sesión con otra cuenta" variant="outline"
        disabled={busy || deletionView.kind === 'dispatching' || deletionView.kind === 'cleanup'}
        onPress={onSwitchAccount ?? leaveDeletionTracking} /> : null}
    </View>
  </Screen>;
}
