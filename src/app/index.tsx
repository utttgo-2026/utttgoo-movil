import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText, BrandLogo, Screen } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { colors, radii, spacing } from '@/theme';

export default function SplashScreen() {
  const router = useRouter();
  const { deletionView, isAuthenticated, status } = useAuth();
  const isAndroidRelease = Platform.OS === 'android' && !__DEV__;

  useEffect(() => {
    if (isAndroidRelease && status === 'restoring') return;
    const initialRoute = isAuthenticated && deletionView?.kind === 'conflict'
      ? '/buyer/delete-account'
      : isAndroidRelease && status === 'anonymous' ? '/login' : '/welcome';
    const timer = setTimeout(() => {
      router.replace(initialRoute);
    }, 2500);

    return () => clearTimeout(timer);
  }, [router, isAuthenticated, deletionView?.kind, isAndroidRelease, status]);

  return (
    <Screen backgroundColor={colors.background} padded={false} scroll={false}>
      <View style={styles.container}>
        <BrandLogo size="lg" showTagline />
        <View style={styles.divider} />
      </View>
      <View style={styles.university}>
        <AppText variant="caption" align="center">Universidad Tecnológica de Tula-Tepeji</AppText>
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
  universityTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  universityLine: {
    width: 32,
    height: 2,
    backgroundColor: colors.textMuted,
    borderRadius: radii.pill,
  },
});
