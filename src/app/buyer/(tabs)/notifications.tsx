import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, SectionList, StyleSheet, View } from 'react-native';

import { AppButton, AppHeader, AppText, Screen } from '@/components';
import { colors, spacing } from '@/theme';
import { RequireSession } from '@/components/navigation/RequireSession';
import { mockNotifications } from '@/data/mock';
import type { AppNotification } from '@/types/models';
import { usesMockCatalog } from '@/config/catalogSource';
import { useAuth } from '@/context/AuthContext';
import { OrderPushSettings } from '@/components/push/OrderPushSettings';
import type { InboxNotice, InboxPage } from '@/services/api/notificationService';
import { useBuyerInbox } from '@/context/BuyerInboxContext';
import { buyerInboxOrder, inboxDate, mergeInbox } from '@/services/push/inboxPresentation';
import { FilterChip } from '@/components/catalog/FilterChip';

function NotificationsContent() {
  const router = useRouter();
  const { orderPushStatus, enableOrderPush } = useAuth();

  const handleNotificationPress = () => {
    router.push('/buyer/orders');
  };

  const renderItem = ({ item }: { item: AppNotification }) => (
    <Pressable style={styles.notificationItem} onPress={handleNotificationPress}>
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

function NotificationInbox() {
  const { listNotifications, markNotificationRead, markAllNotificationsRead, validatePushOrder, orderPushStatus, enableOrderPush } = useAuth();
  const { count, revision: syncRevision, applyCount, refreshCount } = useBuyerInbox();
  const router = useRouter();
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState<InboxPage>();
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string>();
  const [offline, setOffline] = useState(false);
  const [selected, setSelected] = useState<string>();
  const active = useRef(false);
  const request = useRef<AbortController | undefined>(undefined);
  const openRevision = useRef(0);
  const opening = useRef(false);
  const queuedRefresh = useRef(false);
  const rateLimitUntil = useRef(0);
  const load = useCallback(async function loadPage(number: number, reconcileCount = false) {
    if (!active.current || request.current || opening.current) return;
    if (Date.now() < rateLimitUntil.current) { setError('Hay demasiadas solicitudes. Espera antes de reintentar.'); setLoading(false); return; }
    const controller = new AbortController();
    request.current = controller;
    if (number === 1) setLoading(true); else setMore(true);
    setError(undefined);
    try {
      const result = await listNotifications(number, unread, controller.signal);
      if (!active.current || controller.signal.aborted) return;
      if (result.success) {
        setOffline(false);
        const data = result.data;
        setPage((prev) => ({ ...data, items: mergeInbox(number > 1 ? prev?.items ?? [] : [], data.items) }));
        if (data.unreadCount !== undefined) applyCount(data.unreadCount);
        else if (!reconcileCount) refreshCount();
      } else {
        if (result.status === 429) rateLimitUntil.current = Date.now() + (result.retryAfterMs ?? 60000);
        setOffline(result.kind === 'network' || result.kind === 'timeout');
        setError(inboxError(result.status, result.kind));
        if (result.status === 401 || result.status === 403) setPage(undefined);
      }
    } catch { if (active.current && !controller.signal.aborted) setError('No se pudieron cargar tus avisos.'); }
    finally {
      if (request.current === controller) {
        request.current = undefined;
        if (active.current) {
          setLoading(false); setMore(false);
          if (queuedRefresh.current) { queuedRefresh.current = false; void loadPage(1); }
        }
      }
    }
  }, [listNotifications, unread, applyCount, refreshCount]);
  useFocusEffect(useCallback(() => {
    active.current = true;
    void load(1);
    return () => { active.current = false; request.current?.abort(); request.current = undefined; queuedRefresh.current = false; ++openRevision.current; opening.current = false; setSelected(undefined); };
  }, [load]));
  const lastSync = useRef(syncRevision);
  useEffect(() => {
    if (lastSync.current === syncRevision) return;
    lastSync.current = syncRevision;
    if (!active.current) return;
    if (request.current || opening.current) queuedRefresh.current = true;
    else void load(1);
  }, [syncRevision, load]);

  const abortList = useCallback(() => { request.current?.abort(); request.current = undefined; setLoading(false); setMore(false); }, []);
  const selectFilter = (next: boolean) => {
    if (next === unread || opening.current) return;
    abortList(); setPage(undefined); setLoading(true); setUnread(next);
  };

  const open = useCallback(async (notice: InboxNotice) => {
    if (opening.current || !active.current) return;
    opening.current = true;
    const revision = ++openRevision.current;
    const current = () => active.current && revision === openRevision.current;
    setSelected(notice.notificationId); setError(undefined);
    try {
      if (isUnread(notice) && Date.now() >= rateLimitUntil.current) {
        abortList();
        const result = await markNotificationRead(notice.notificationId);
        if (!current()) return;
        if (result.success) {
          setPage((prev) => prev && { ...prev, items: unread ? prev.items.filter((item) => item.notificationId !== notice.notificationId) : prev.items.map((item) => item.notificationId === notice.notificationId ? (result.data ?? { ...item, isRead: true }) : item) });
          refreshCount();
          if (unread || !result.data) queuedRefresh.current = true;
        } else {
          if (result.status === 429) rateLimitUntil.current = Date.now() + (result.retryAfterMs ?? 60000);
          setError(inboxError(result.status, result.kind, true));
        }
      }
      const orderId = buyerInboxOrder(notice);
      if (!orderId) return;
      const allowed = await validatePushOrder(orderId, 'buyer');
      if (!current()) return;
      if (!allowed) { setError('No se pudo abrir el pedido con tu sesión actual.'); return; }
      router.push({ pathname: '/buyer/order-tracking', params: { orderId } });
    } catch {
      if (current()) setError('No se pudo abrir el aviso. Intenta nuevamente.');
    } finally {
      if (current()) {
        opening.current = false; setSelected(undefined);
        if (queuedRefresh.current) { queuedRefresh.current = false; void load(1); }
      }
    }
  }, [abortList, markNotificationRead, validatePushOrder, router, unread, load, refreshCount]);

  const markAll = async () => {
    if (opening.current || !active.current || count === undefined || count === 0) return;
    if (Date.now() < rateLimitUntil.current) { setError('Espera antes de volver a marcar los avisos.'); return; }
    opening.current = true; setSelected('all'); setError(undefined); abortList();
    const version = ++openRevision.current;
    const current = () => active.current && openRevision.current === version;
    let success = false;
    try {
      const result = await markAllNotificationsRead();
      if (!current()) return;
      if (result.success) {
        if (result.data) applyCount(result.data.unreadCount);
        setPage((prev) => prev && { ...prev, items: unread ? [] : prev.items.map((item) => ({ ...item, isRead: true })) });
        success = true;
      }
      else {
        if (result.status === 429) rateLimitUntil.current = Date.now() + (result.retryAfterMs ?? 60000);
        setError(result.status === 404 ? 'Marcar todo como leído todavía no está disponible en el servidor.' : inboxError(result.status, result.kind, true));
      }
    } catch { if (current()) setError('No se pudieron marcar tus avisos.'); }
    finally {
      if (current()) {
        opening.current = false; setSelected(undefined);
        if (success || queuedRefresh.current) { queuedRefresh.current = false; void load(1, success).then(() => { if (success) refreshCount(); }); }
      }
    }
  };

  const grouped = new Map<string, InboxNotice[]>();
  for (const item of page?.items ?? []) {
    const date = inboxDate(item.createdAt);
    const items = grouped.get(date) ?? [];
    items.push(item); grouped.set(date, items);
  }
  return <Screen padded={false} edges={['top']}>
    <AppHeader title="Avisos" showBack={false} />
    <SectionList testID={page?.items.length ? 'notifications-list' : undefined} sections={Array.from(grouped, ([title, data]) => ({ title, data }))}
      keyExtractor={(item) => item.notificationId} stickySectionHeadersEnabled={false} style={{ flex: 1 }}
      contentContainerStyle={{ padding: spacing.xl, gap: spacing.sm }} refreshing={loading} onRefresh={() => void load(1)}
      onEndReached={() => { if (!loading && !more && !error && page && page.page * page.pageSize < page.totalCount) void load(page.page + 1); }}
      ListHeaderComponent={<View style={{ gap: spacing.md }}>
        <AppText variant="subtitle">Consulta las novedades de tus pedidos</AppText>
        {count !== undefined ? <AppText variant="caption">{count} sin leer</AppText> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <FilterChip label="Todos" selected={!unread} onPress={() => selectFilter(false)} />
          <FilterChip label="Sin leer" selected={unread} onPress={() => selectFilter(true)} />
        </View>
        {count !== undefined ? <AppButton label="Marcar todo como leído" variant="outline" disabled={count === 0 || !!selected} loading={selected === 'all'} onPress={() => void markAll()} /> : null}
        <AppText variant="label">Preferencias de notificaciones</AppText>
        <OrderPushSettings status={orderPushStatus} enable={enableOrderPush} />
        <AppText variant="caption">Al tocar un aviso real, se verifica el acceso al pedido con tu sesión actual.</AppText>
        {offline && page ? <AppText variant="caption">Mostrando la última consulta disponible en esta sesión.</AppText> : null}
        {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
        {!loading && error ? <AppButton label="Reintentar" onPress={() => void load(1)} /> : null}
      </View>}
      ListEmptyComponent={loading ? <View accessibilityLabel="Cargando avisos" accessibilityState={{ busy: true }} style={{ gap: spacing.md }}>
        {[0, 1, 2].map((key) => <View key={key} style={{ height: 72, borderRadius: 12, backgroundColor: colors.surfaceMuted }} />)}
      </View> : page ? <AppText>{unread ? '¡Estás al día! No tienes avisos pendientes de leer.' : 'Todavía no tienes avisos. Aquí aparecerán las novedades de tus pedidos.'}</AppText> : undefined}
      ListFooterComponent={more ? <AppText accessibilityLiveRegion="polite">Cargando más avisos…</AppText> : undefined}
      renderSectionHeader={({ section }) => <AppText variant="label" style={{ marginTop: spacing.md }}>{section.title}</AppText>}
      renderItem={({ item }) => <NoticeCard item={item} disabled={!!selected} onOpen={() => void open(item)} />}
    />
  </Screen>;
}

function inboxError(status?: number, kind?: string, write = false) {
  if (status === 400) return 'La solicitud de avisos no es válida.';
  if (status === 401) return 'Vuelve a iniciar sesión para consultar tus avisos.';
  if (status === 403) return 'El historial requiere una cuenta activa.';
  if (status === 404) return 'Este aviso ya no está disponible.';
  if (status === 429) return 'Hay demasiadas solicitudes. Espera antes de reintentar.';
  if (status === 503) return 'El servicio de avisos no está disponible temporalmente.';
  if (kind === 'network' || kind === 'timeout') return 'No se pudo conectar. Revisa tu conexión e intenta de nuevo.';
  return write ? 'No se pudo marcar el aviso como leído.' : 'No se pudieron cargar tus avisos.';
}

const isUnread = (item: InboxNotice) => item.isRead !== true && item.readAt === null;

function NoticeCard({ item, onOpen, disabled }: { item: InboxNotice; onOpen: () => void; disabled: boolean }) {
  const status = item.orderStatus ?? item.data.status;
  const accepted = item.eventType === 'order.accepted' || status === 'Accepted';
  const preparing = item.eventType === 'order.in_preparation' || status === 'InPreparation';
  const ready = item.eventType === 'order.ready' || status === 'Ready';
  const name = accepted ? 'checkmark-circle-outline' : preparing ? 'restaurant-outline' : ready ? 'bag-check-outline' : 'notifications-outline';
  const order = buyerInboxOrder(item);
  const unread = isUnread(item);
  return <Pressable accessibilityRole="button" disabled={disabled} style={[styles.notificationItem, { padding: spacing.md,
    borderWidth: 1, borderRadius: 12, backgroundColor: unread ? colors.surfaceBlue : colors.surface }]} onPress={onOpen}>
    <Ionicons name={name} color={accepted || ready ? colors.success : preparing ? colors.warning : colors.textMuted} size={24} />
    <View style={{ flex: 1, gap: spacing.xs }}>
      <AppText variant="bodyStrong">{item.title}</AppText>
      <AppText variant="caption" color={colors.textMuted}>{item.body}</AppText>
      <AppText variant="caption" color={colors.textMuted}>{new Date(item.createdAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</AppText>
      {order ? <AppText variant="label" color={colors.primary}>Ver pedido</AppText> : unread ? <AppText variant="caption">Marcar como leído</AppText> : null}
    </View>
    {unread ? <View accessibilityLabel="Sin leer" style={styles.dot} /> : null}
  </Pressable>;
}

export default function NotificationsScreen() {
  const { user, productPhotoSessionRevision } = useAuth();
  return <RequireSession title="Avisos" inTabs>{usesMockCatalog() ? <NotificationsContent /> :
    <NotificationInbox key={`${user?.id ?? 'anonymous'}:${productPhotoSessionRevision}`} />}</RequireSession>;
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
