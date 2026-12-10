import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppText, Screen } from '@/components';
import { colors, spacing } from '@/theme';
import { navigateBack } from '@/navigation/buyerRoutes';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const goBack = () => navigateBack(router, '/login');

  return (
    <Screen backgroundColor={colors.background} scroll constrained header={<AppHeader title="Recuperar contraseña" backFallback="/login" />}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="key-outline" size={48} color={colors.primary} />
        </View>
        <AppText variant="title" accessibilityRole="header" style={styles.title}>Recuperación no disponible</AppText>
        <AppText variant="body" color={colors.textMuted} style={styles.subtitle}>
          Por ahora no puedes restablecer tu contraseña desde UTTT-Go. No se ha solicitado ningún correo de recuperación.
        </AppText>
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
});
