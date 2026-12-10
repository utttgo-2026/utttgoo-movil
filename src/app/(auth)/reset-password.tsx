import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppInput, AppText, Screen, Surface } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/api/authService';
import { ApiError } from '@/services/api/errors';
import { clearPasswordRecovery, getPasswordRecoverySnapshot, getPasswordRecoveryToken } from '@/services/passwordRecovery';
import { fieldIssue, recoveryPassword } from '@/utils/apiValidation';
import { colors, spacing } from '@/theme';

const successDelayMs = 1200;

function resetErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'No fue posible conectar con el servidor. Verifica tu conexión.';
  if (error.code === 'WEAK_PASSWORD') return 'La contraseña no cumple los requisitos de seguridad.';
  if (error.code === 'INVALID_RESET_TOKEN' || error.status === 401) return 'El enlace de recuperación ya no es válido. Solicita uno nuevo.';
  if (error.code === 'RATE_LIMITED' || error.status === 429) return 'Se han realizado demasiadas solicitudes. Intenta nuevamente más tarde.';
  if (error.code === 'AUTH_UNAVAILABLE' || error.status === 503) return 'El servicio no está disponible temporalmente.';
  if (error.kind === 'validation' || error.code === 'VALIDATION_ERROR') return 'Revisa los datos introducidos.';
  if (error.kind === 'timeout' || error.kind === 'network') return 'No fue posible conectar con el servidor. Verifica tu conexión.';
  return 'No fue posible actualizar la contraseña. Intenta nuevamente.';
}

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { logout, isAuthenticated } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string>();
  const [retryUntil, setRetryUntil] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const snapshot = getPasswordRecoverySnapshot();
  const token = getPasswordRecoveryToken();
  const passwordIssue = fieldIssue(() => recoveryPassword(password));
  const confirmationIssue = attempted && password !== confirmation ? 'Las contraseñas no coinciden.' : undefined;
  const unavailable = !token || snapshot.status !== 'ready';
  const retrying = retryUntil > clock;

  useEffect(() => () => { clearPasswordRecovery(); }, []);
  useEffect(() => {
    if (!retrying) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [retrying]);

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => router.replace('/login'), successDelayMs);
    return () => clearTimeout(timer);
  }, [router, success]);

  const requestAnotherLink = () => {
    clearPasswordRecovery();
    router.replace('/forgot-password');
  };

  const submit = async () => {
    if (loading || unavailable || retrying) return;
    setAttempted(true);
    setError(undefined);
    if (passwordIssue || confirmationIssue) return;
    const currentToken = getPasswordRecoveryToken();
    if (!currentToken) {
      setError('El enlace de recuperación ya no es válido. Solicita uno nuevo.');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword({ accessToken: currentToken, newPassword: password });
      clearPasswordRecovery();
      setPassword('');
      setConfirmation('');
      setSuccess(true);
      if (isAuthenticated) void logout();
    } catch (failure) {
      setError(resetErrorMessage(failure));
      if (failure instanceof ApiError && failure.retryAfterMs && failure.retryAfterMs > 0) {
        setRetryUntil(Date.now() + failure.retryAfterMs);
      }
      if (failure instanceof ApiError && (failure.code === 'INVALID_RESET_TOKEN' || failure.status === 401)) clearPasswordRecovery();
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Screen backgroundColor={colors.background} constrained header={<AppHeader title="Contraseña actualizada" showBack={false} />}>
        <View style={styles.content}>
          <AppText variant="title" accessibilityRole="header">Contraseña actualizada</AppText>
          <AppText variant="body" color={colors.textMuted}>Tu contraseña se actualizó. Inicia sesión de nuevo.</AppText>
        </View>
      </Screen>
    );
  }

  if (unavailable) {
    return (
      <Screen backgroundColor={colors.background} constrained header={<AppHeader title="Recuperar contraseña" onBack={requestAnotherLink} />}>
        <View style={styles.content}>
          <AppText variant="title" accessibilityRole="header">Enlace no válido</AppText>
          <AppText variant="body" color={colors.textMuted}>
            El enlace de recuperación ya no es válido o ya fue utilizado. Solicita uno nuevo.
          </AppText>
          <AppButton label="Solicitar otro enlace" onPress={requestAnotherLink} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen backgroundColor={colors.background} scroll constrained header={<AppHeader title="Nueva contraseña" onBack={requestAnotherLink} />}>
      <View style={styles.content}>
        <AppText variant="title" accessibilityRole="header">Crea una nueva contraseña</AppText>
        <AppText variant="body" color={colors.textMuted}>Escribe una contraseña nueva para tu cuenta.</AppText>
        <Surface style={styles.card} bordered>
          <AppInput label="Nueva contraseña" leftIcon="lock-closed-outline" secureTextEntry value={password}
            onChangeText={(value) => { setPassword(value); setError(undefined); }} editable={!loading}
            error={attempted ? passwordIssue : undefined} placeholder="········" />
          <AppInput label="Confirmar contraseña" leftIcon="lock-closed-outline" secureTextEntry value={confirmation}
            onChangeText={(value) => { setConfirmation(value); setError(undefined); }} editable={!loading}
            error={attempted ? confirmationIssue : undefined} placeholder="········" />
          {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
          <AppButton label={retrying ? 'Espera antes de intentar' : 'Actualizar contraseña'} onPress={() => { void submit(); }} loading={loading} disabled={retrying} />
        </Surface>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: spacing.lg, justifyContent: 'flex-start' },
  card: { gap: spacing.md },
});
