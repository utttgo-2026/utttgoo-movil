import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppText, Avatar, Screen } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { colors, layout, spacing } from '@/theme';
import { RequireSession } from '@/components/navigation/RequireSession';

function ProfileContent() {
  const router = useRouter();
  const { user, logout, sessionError, role } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string>();

  const handleEditProfile = () => {
    router.push('/buyer/edit-profile');
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    setLogoutError(undefined);
    const result = await logout();
    setLoggingOut(false);
    if (result.success) {
      router.dismissTo('/welcome');
      if (result.warning) Alert.alert('Sesión cerrada en el teléfono', result.warning);
    }
    else setLogoutError(result.error);
  };

  return (
    <Screen backgroundColor={colors.background} padded={false} scroll edges={['top']}>
      <AppHeader title="Mi perfil" showBack={false} />

      <View style={styles.content}>
        <View style={styles.profileHeader}>
          <Avatar name={user?.fullName || 'Usuario'} uri={user?.avatar ?? undefined} size={88} />
          <View style={styles.profileInfo}>
            <AppText variant="title">{user?.fullName ?? 'Invitado'}</AppText>
            <AppText variant="body" color={colors.textMuted}>{user?.email}</AppText>
            {user?.studentId ? <AppText variant="caption" color={colors.textSubtle}>Matrícula: {user.studentId}</AppText> : null}
          </View>
        </View>

        {logoutError || sessionError ? (
          <AppText variant="caption" color={colors.danger}>{logoutError ?? sessionError}</AppText>
        ) : null}

        <AppButton
          label="Editar perfil"
          variant="outline"
          onPress={handleEditProfile}
          style={styles.editButton}
        />
        <AppButton label={role === 'seller' ? 'Mi negocio' : 'Quiero vender'} variant="outline" onPress={() => router.navigate('/seller')} />
        {role === 'seller' ? <AppButton label="Pedidos recibidos" icon="receipt-outline" variant="outline" onPress={() => router.navigate('/seller/orders')} /> : null}
        <AppButton label="Configuración de cuenta" variant="outline" onPress={() => router.push('/buyer/account-settings')} />

        <AppButton label="Notificaciones" icon="notifications-outline" variant="outline" onPress={() => router.navigate('/buyer/notifications')} />
        <AppButton label="Aviso de Privacidad" icon="shield-checkmark-outline" variant="outline" onPress={() => router.push('/privacy-notice')} />

        <AppButton
          label="Cerrar sesión"
          variant="danger"
          onPress={handleLogout}
          loading={loggingOut}
        />
      </View>
    </Screen>
  );
}

export default function ProfileScreen() {
  return <RequireSession title="Mi perfil" inTabs><ProfileContent /></RequireSession>;
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  profileHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.lg,
  },
  profileInfo: {
    flex: 1,
    minWidth: 160,
  },
  editButton: {
    marginTop: spacing.md,
  },
});
