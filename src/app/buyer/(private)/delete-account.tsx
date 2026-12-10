import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton, AppHeader, AppInput, AppText, Screen, Surface } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { spacing } from '@/theme';
import { deletionReauthMessage } from '@/services/api/deletionReauthError';
import { fieldIssue, requirePassword } from '@/utils/apiValidation';

export default function DeleteAccountScreen() {
  const { user } = useAuth();
  return <DeletionConfirmation key={user?.id ?? 'anonymous'} />;
}

function DeletionConfirmation() {
  const router = useRouter();
  const { user, role, deletionEnabled, deletionView, reauthenticateDeletion, cancelDeletionReauth, submitDeletion } = useAuth();
  const [reviewed, setReviewed] = useState(false);
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const passwordIssue = fieldIssue(() => requirePassword(password));
  useEffect(() => () => { cancelDeletionReauth?.(); }, [cancelDeletionReauth]);
  const proceed = async (submit: boolean) => {
    if (!reviewed || !deletionEnabled || !user || lock.current || (submit ? !verified : !!passwordIssue)) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (submit) await submitDeletion(user.id);
      else {
        const credentials = password; setPassword('');
        const result = await reauthenticateDeletion(user.id, user.email, credentials);
        setVerified(result === 'verified');
      }
    } catch (failure) {
      setError(submit ? 'No pudimos confirmar la solicitud. Vuelve a verificar tu identidad antes de continuar.' : deletionReauthMessage(failure));
    } finally { if (submit) setVerified(false); lock.current = false; setBusy(false); }
  };
  return <Screen scroll constrained header={<AppHeader title="Eliminar mi cuenta" backFallback="/buyer/account-settings" />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      <AppText variant="subtitle">Antes de eliminar tu cuenta</AppText>
      <AppText>Esta acción es permanente. Una vez eliminada la cuenta, no podrás iniciar sesión ni recuperarla.</AppText>
      <AppText>{role === 'seller' ? 'Resuelve tus pedidos como comprador y vendedor antes de continuar. Tus publicaciones dejarán de estar disponibles.' : 'Resuelve tus pedidos activos antes de continuar.'}</AppText>
      {deletionView?.kind === 'conflict' ? <Surface bordered style={{ gap: spacing.sm }}>
        <AppText accessibilityRole="alert">No se eliminó tu cuenta porque había pedidos activos. Revisa tus pedidos para resolverlos.</AppText>
        <AppButton label="Ver mis pedidos" variant="outline" onPress={() => router.push('/buyer/orders')} />
        {role === 'seller' ? <AppButton label="Ver pedidos recibidos" variant="outline" onPress={() => router.push('/seller/orders')} /> : null}
      </Surface> : null}
      {!deletionEnabled && deletionView?.kind !== 'conflict' ? <Surface bordered style={{ gap: spacing.sm }}>
        <AppText variant="label">La eliminación no está disponible en este momento.</AppText>
        <AppText>Si necesitas ayuda para eliminar tu cuenta, contacta al soporte de UTTT-Go.</AppText>
      </Surface> : null}
      {deletionEnabled && (!reviewed ? <AppButton label="Entiendo y quiero eliminar mi cuenta" variant="outline" onPress={() => setReviewed(true)} /> : verified ? <>
        <AppText accessibilityLiveRegion="polite">Identidad verificada. Confirma la eliminación para enviar la solicitud.</AppText>
        <AppButton label="Confirmar eliminación" loading={busy} disabled={busy} onPress={() => void proceed(true)} />
      </> : <>
        <AppText>Verifica tu identidad para continuar.</AppText>
        <AppInput label="Contraseña" accessibilityLabel="Contraseña" secureTextEntry autoComplete="password" autoCapitalize="none" autoCorrect={false} error={password ? passwordIssue : undefined} value={password} onChangeText={setPassword} editable={!busy} />
        <AppButton label="Verificar identidad" disabled={!!passwordIssue || busy} loading={busy} onPress={() => void proceed(false)} />
      </>)}
      {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
      <AppButton label="Conservar mi cuenta" variant="outline" disabled={busy} onPress={() => router.canGoBack() ? router.back() : router.replace('/buyer/account-settings')} />
    </View>
  </Screen>;
}
