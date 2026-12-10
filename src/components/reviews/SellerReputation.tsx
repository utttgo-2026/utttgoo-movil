import { useCallback, useRef, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AppButton, AppHeader, AppText, Screen, Surface } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { errorMessage } from '@/services/api/errors';
import { maxReviewPage, ratingKeys, reviewService, type PublicSeller, type ReviewPage } from '@/services/api/reviewService';
import { colors, spacing } from '@/theme';

export function SellerReputation({ sellerId }: { sellerId?: string }) {
  const { user, productPhotoSessionRevision } = useAuth();
  return <ReputationPanel key={`${sellerId}:${user?.id}:${productPhotoSessionRevision}`} sellerId={sellerId} />;
}

function ReputationPanel({ sellerId }: { sellerId?: string }) {
  const own = sellerId === undefined;
  const { ownReviews } = useAuth();
  const request = useRef<AbortController | undefined>(undefined);
  const [profile, setProfile] = useState<PublicSeller>();
  const [data, setData] = useState<ReviewPage>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(true);
  const load = useCallback(async (page: number) => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(undefined);
    try {
      if (sellerId === undefined) {
        const result = await ownReviews(page, controller.signal);
        if (controller.signal.aborted) return;
        if (result.success) setData(result.data); else { setData(undefined); setError(result.error); }
      } else {
        if (page === 1) {
          const seller = await reviewService.seller(sellerId, controller.signal);
          if (controller.signal.aborted) return;
          setProfile(seller);
        }
        const next = await reviewService.list(sellerId, page, 20, controller.signal);
        if (!controller.signal.aborted) setData(next);
      }
    } catch (cause) {
      if (!controller.signal.aborted) { setError(errorMessage(cause)); setProfile(undefined); setData(undefined); }
    } finally { if (request.current === controller) { request.current = undefined; setBusy(false); } }
  }, [sellerId, ownReviews]);
  useFocusEffect(useCallback(() => {
    void load(1);
    return () => { request.current?.abort(); request.current = undefined; };
  }, [load]));

  return <Screen scroll constrained refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void load(1)} />}
    header={<AppHeader title={own ? 'Mis reseñas' : 'Establecimiento'} backFallback={own ? '/seller' : '/buyer'} />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      {profile ? <><AppText variant="title">{profile.displayName}</AppText>
        {!profile.isActive ? <AppText>Establecimiento inactivo</AppText> : null}</> : null}
      {busy ? <><AppText accessibilityLiveRegion="polite">Consultando reseñas…</AppText>{!data ? <View accessible={false} style={{ height: 96, borderRadius: 12, backgroundColor: colors.surfaceMuted }} /> : null}</> : null}
      {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
      {(profile || own) && data ? <>
        <Surface bordered style={{ gap: spacing.sm }}>
          <AppText variant="subtitle">{data.averageRating === null ? 'Sin calificaciones todavía' : `${data.averageRating.toLocaleString('es-MX', { maximumFractionDigits: 2 })} de 5`}</AppText>
          <AppText>{data.totalCount} {data.totalCount === 1 ? 'reseña' : 'reseñas'}</AppText>
          {[...ratingKeys].reverse().map((key, i) => {
            const count = data.ratingBreakdown[key];
            const width = Math.min(100, data.totalCount ? 100 * count / data.totalCount : 0);
            return <View key={key} accessible accessibilityLabel={`${5 - i} estrellas: ${count}`} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
              <AppText>{5 - i} ★</AppText><View style={{ flex: 1, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.surfaceMuted }}>
                <View style={{ width: `${width}%`, height: 8, backgroundColor: colors.primary }} />
              </View><AppText>{count}</AppText>
            </View>;
          })}
        </Surface>
        <AppText variant="label">Más recientes</AppText>
        {data.items.length === 0 ? <AppText>{data.totalCount === 0 ? 'Aún no hay reseñas.' : 'No hay reseñas en esta página.'}</AppText> : null}
        {data.items.map((item) => <Surface key={item.reviewId} bordered style={{ gap: spacing.sm }}>
          <AppText variant="caption" color={colors.textMuted}>Comprador</AppText>
          <AppText variant="label">{item.rating} de 5 estrellas</AppText>
          <AppText variant="caption" color={colors.textMuted}>{new Date(item.createdAt).toLocaleDateString('es-MX')}</AppText>
          {item.comment ? <AppText>{item.comment}</AppText> : null}
        </Surface>)}
        {data.totalCount > data.pageSize || data.page > 1 ? <>
          <AppText>Página {data.page}</AppText>
          <AppButton label="Página anterior" variant="outline" disabled={busy || data.page <= 1} onPress={() => void load(data.page - 1)} />
          <AppButton label="Página siguiente" variant="outline" disabled={busy || data.page >= maxReviewPage || data.page * data.pageSize >= data.totalCount} onPress={() => void load(data.page + 1)} />
        </> : null}
      </> : null}
      <AppButton label={error ? 'Reintentar' : 'Actualizar reseñas'} variant="outline" disabled={busy} onPress={() => void load(1)} />
    </View>
  </Screen>;
}
