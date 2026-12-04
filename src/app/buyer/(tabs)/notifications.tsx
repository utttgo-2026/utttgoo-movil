import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppText, Screen } from '@/components';
import { colors, spacing } from '@/theme';
import { RequireSession } from '@/components/navigation/RequireSession';
import { mockNotifications } from '@/data/mock';
import type { AppNotification } from '@/types/models';
import { usesMockCatalog } from '@/config/catalogSource';
import { useAuth } from '@/context/AuthContext';

function NotificationsContent() {
  const router = useRouter();
  const { orderPushStatus, enableOrderPush } = useAuth();

  const handleNotificationPress = (notification: AppNotification) => {
    router.push('/buyer/orders');
  };

  const renderItem = ({ item }: { item: AppNotification }) => (
    <Pressable style={styles.notificationItem} onPress={() => handleNotificationPress(item)}>
      <View style={[styles.iconCircle, { backgroundColor: item.read ? colors.surfaceMuted : colors.primarySoft }]}>
        <Ionicons
          name={item.type === 'order' ? 'receipt-outline' : item.type === 'chat' ? 'chatbubble-outline' : 'information-circle-outline'}
          size={20}
          color={item.read ? colors.textMuted : colors.primary}
        />
      </View>
      <View style={styles.notificationInfo}>
        <AppText variant="body" style={[styles.title, !item.read && styles.titleUnread]}>
          {item.title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} style={[styles.body, !item.read && styles.bodyUnread]}>
          {item.body}
        </AppText>
        <AppText variant="caption" color={colors.textSubtle} style={styles.time}>
          {new Date(item.createdAt).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
        </AppText>
      </View>
      {!item.read && (
        <View style={styles.dot} />
      )}
    </Pressable>
  );

  return (
    <Screen backgroundColor={colors.background} padded={false} edges={['top']}>
      <AppHeader title="Notificaciones" showBack={false} />

      <View style={styles.content}>
        <OrderPushSettings status={orderPushStatus} enable={enableOrderPush} />
        {mockNotifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-outline" size={48} color={colors.textMuted} />
            <AppText variant="subtitle" align="center" color={colors.textMuted}>
              Sin notificaciones
            </AppText>
            <AppText variant="caption" align="center" color={colors.textSubtle}>
              Cuando tengas novedades, aparecerán aquí
            </AppText>
          </View>
        ) : (
          <FlatList
            testID="notifications-list"
            style={{ flex: 1 }}
            data={mockNotifications}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: spacing.xxl }}
          />
        )}
      </View>
    </Screen>
  );
}

function OrderPushSettings({ status, enable }: { status: ReturnType<typeof useAuth>['orderPushStatus']; enable: () => Promise<ReturnType<typeof useAuth>['orderPushStatus']> }) {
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

export default function NotificationsScreen() {
  const auth = useAuth();
  return <RequireSession title="Avisos" inTabs>{usesMockCatalog() ? <NotificationsContent /> :
    <Screen padded={false} edges={['top']}>
      <AppHeader title="Notificaciones" showBack={false} />
      <View style={{ padding: spacing.xl, gap: spacing.md }}>
        <OrderPushSettings status={auth.orderPushStatus} enable={auth.enableOrderPush} />
        <AppText variant="caption">Los avisos de pedidos se reciben en este dispositivo. Al tocar uno, se consultará el pedido con tu sesión actual.</AppText>
      </View>
    </Screen>}</RequireSession>;
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: spacing.md,
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationInfo: {
    flex: 1,
  },
  title: {
    fontWeight: '600',
  },
  titleUnread: {
    color: colors.text,
  },
  body: {
    marginTop: spacing.xs,
  },
  bodyUnread: {
    color: colors.text,
  },
  time: {
    marginTop: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    alignSelf: 'flex-start',
    marginTop: 10,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.huge,
  },
});
