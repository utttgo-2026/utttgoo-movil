import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, BrandLogo, Screen } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { authDiagnostic } from '@/services/authDiagnostics';
import { colors, radii, spacing } from '@/theme';

export default function SplashScreen() {
  const router = useRouter();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'restoring') return;
    const route = status === 'authenticated' ? '/buyer' : '/login';
    authDiagnostic('NAVIGATION_DECISION', { status, route });
    router.replace(route);
  }, [router, status]);

  return (
    <Screen backgroundColor={colors.background} padded={false} scroll={false}>
      <View style={styles.container}>
        <BrandLogo size="lg" showTagline />
        <View style={styles.divider} />
      </View>
      <View style={styles.university}>
        <AppText variant="caption" color={colors.textMuted} align="center">
          Universidad Tecnológica de Tula-Tepeji
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: 48,
    height: 3,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    marginTop: spacing.xs,
  },
  university: {
    position: 'absolute',
    bottom: spacing.xxl,
    width: '100%',
    alignItems: 'center',
  },
});
