import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppInput, AppText, Screen, Surface } from '@/components';
import { authService } from '@/services/api/authService';
import { ApiError } from '@/services/api/errors';
import { colors, spacing } from '@/theme';
import { fieldIssue, recoveryEmail } from '@/utils/apiValidation';
import { navigateBack } from '@/navigation/buyerRoutes';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const goBack = () => navigateBack(router, '/login');
  const [email, setEmail] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const [retryUntil, setRetryUntil] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const emailIssue = fieldIssue(() => recoveryEmail(email));
  const genericConfirmation = 'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.';
  const retrying = retryUntil > clock;
  useEffect(() => {
    if (!retrying) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [retrying]);
  const submit = async () => {
    if (loading || retrying) return;
    setAttempted(true);
    setError(undefined);
    if (emailIssue) return;
    setLoading(true);
    try {
      await authService.forgotPassword({ email });
      setSent(true);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'RATE_LIMITED') {
        setError('Se han realizado demasiadas solicitudes. Intenta nuevamente más tarde.');
        if (failure.retryAfterMs && failure.retryAfterMs > 0) setRetryUntil(Date.now() + failure.retryAfterMs);
      } else if (failure instanceof ApiError && failure.code === 'AUTH_UNAVAILABLE') {
        setError('El servicio no está disponible temporalmente.');
      } else if (failure instanceof ApiError && failure.kind === 'validation') {
        setError('Revisa el correo introducido.');
      } else {
        setError('No fue posible conectar con el servidor. Verifica tu conexión.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen backgroundColor={colors.background} scroll constrained header={<AppHeader title="Recuperar contraseña" backFallback="/login" />}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={48} color={colors.primary} />
        </View>
        <AppText variant="title" accessibilityRole="header" style={styles.title}>Recupera tu contraseña</AppText>
        <AppText variant="body" color={colors.textMuted} style={styles.subtitle}>Te enviaremos un enlace para crear una nueva contraseña.</AppText>
        {sent ? (
          <Surface style={styles.card} bordered>
            <AppText variant="body" accessibilityRole="alert">{genericConfirmation}</AppText>
            <AppText variant="caption" color={colors.textMuted}>Revisa también la carpeta Spam.</AppText>
          </Surface>
        ) : (
          <Surface style={styles.card} bordered>
            <AppInput testID="recovery-email" label="Correo electrónico" leftIcon="mail-outline" autoCapitalize="none" autoCorrect={false}
              keyboardType="email-address" value={email} onChangeText={(value) => { setEmail(value); setError(undefined); }}
              maxLength={254} editable={!loading} error={attempted ? emailIssue : undefined} placeholder="tu-correo@ejemplo.com" />
            {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
            <AppButton label={retrying ? 'Espera antes de intentar' : 'Enviar enlace'} onPress={() => { void submit(); }} loading={loading} disabled={retrying} />
          </Surface>
        )}
        <View style={styles.backRow}>
          <AppButton label="Volver a iniciar sesión" variant="outline" onPress={goBack} fullWidth={false} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: spacing.xl,
    justifyContent: 'flex-start',
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  title: {
    marginTop: spacing.md,
  },
  subtitle: {
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
});
