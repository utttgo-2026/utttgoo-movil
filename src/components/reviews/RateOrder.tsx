import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppButton, AppHeader, AppInput, AppText, Screen, Surface } from '@/components/ui';
import { reviewsAvailable } from '@/config/reviews';
import { useAuth } from '@/context/AuthContext';
import { useOrderDetails } from '@/hooks/useOrderViews';
import { reviewCommentLimit, reviewReady, reviewService, validReviewId } from '@/services/api/reviewService';
import { colors, spacing } from '@/theme';
import { orderReference } from '@/utils/orderPresentation';

const labels = ['Muy mala', 'Mala', 'Regular', 'Buena', 'Excelente'];

export function RateOrder() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const auth = useAuth();
  return <Screen scroll constrained header={<AppHeader title="Calificar pedido" backFallback="/buyer/orders" />}>
    {!reviewsAvailable() ? <AppText>Las reseñas aún no están disponibles.</AppText> : auth.isAuthenticated && auth.user && validReviewId(orderId)
      ? <ReviewForm key={`${auth.user.id}:${auth.productPhotoSessionRevision}:${orderId}`} orderId={orderId} account={auth.user.id} />
      : <AppText>Abre un pedido propio entregado desde Mis pedidos.</AppText>}
  </Screen>;
}

function ReviewForm({ orderId, account }: { orderId: string; account: string }) {
  const { publishReview } = useAuth();
  const { order, busy: checking, error: orderError, refresh } = useOrderDetails(orderId, false, false);
  const eligible = reviewReady(order, account);
  const sellerId = eligible ? order?.sellerId : undefined;
  const [seller, setSeller] = useState<{ id: string; name?: string; error?: boolean }>();
  const [sellerRefresh, setSellerRefresh] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [receipt, setReceipt] = useState<'saved' | 'duplicate'>();
  const [busy, setBusy] = useState(false);
  const submission = useRef<AbortController | undefined>(undefined);
  useFocusEffect(useCallback(() => () => { submission.current?.abort(); submission.current = undefined; setBusy(false); }, []));
  useFocusEffect(useCallback(() => {
    void sellerRefresh;
    if (!sellerId) return;
    const controller = new AbortController();
    void reviewService.seller(sellerId, controller.signal).then((value) => {
      if (!controller.signal.aborted) setSeller({ id: sellerId, name: value.displayName });
    }).catch(() => { if (!controller.signal.aborted) setSeller({ id: sellerId, error: true }); });
    return () => controller.abort();
  }, [sellerId, sellerRefresh]));

  const submit = async () => {
    if (!eligible || checking || submission.current || receipt || !rating || comment.length > reviewCommentLimit) return;
    const controller = new AbortController(); submission.current = controller;
    setBusy(true); setError(undefined); setFieldError(undefined);
    try {
      const result = await publishReview(orderId, { rating, comment }, controller.signal);
      if (controller.signal.aborted) return;
      if (result.success) setReceipt('saved');
      else if (result.reviewIssue?.duplicate) setReceipt('duplicate');
      else if (result.reviewIssue?.comment) setFieldError(result.reviewIssue.comment);
      else if (result.kind === 'network' || result.kind === 'timeout' || result.kind === 'invalid_response') setError('No pudimos confirmar el resultado. Revisa tu pedido antes de volver a intentar.');
      else if (result.status === 401) setError('Tu sesión venció. Vuelve a iniciar sesión.');
      else setError(result.reviewIssue?.message ?? result.error);
    } catch { if (!controller.signal.aborted) setError('No pudimos confirmar la reseña.'); }
    finally { if (submission.current === controller) { submission.current = undefined; setBusy(false); } }
  };

  const info = seller?.id === sellerId ? seller : undefined;
  return <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
    {receipt ? <Surface bordered><AppText accessibilityRole="alert">{receipt === 'duplicate' ? 'Ya calificaste este pedido' : 'Se recibió tu reseña. Gracias por compartir tu experiencia.'}</AppText></Surface> : <>
      {checking ? <AppText accessibilityLiveRegion="polite">Consultando pedido…</AppText> : null}
      {orderError ? <><AppText accessibilityRole="alert">{orderError}</AppText><AppButton label="Reintentar consulta" onPress={refresh} disabled={checking} /></> : null}
      {!checking && !orderError && !eligible ? <AppText>{order?.buyerId === account && order.status === 'Delivered' && order.hasReview === true ? 'Ya calificaste este pedido' : 'Solo puedes calificar tus pedidos entregados sin reseña.'}</AppText> : null}
      {eligible && order ? <>
        <Surface bordered style={{ gap: spacing.sm }}>
          <AppText variant="subtitle">{order.productName} × {order.quantity}</AppText>
          <AppText>Pedido {orderReference(order.orderId)} · Entregado</AppText>
          <AppText>{info?.name ?? (info?.error ? 'No se pudo consultar el establecimiento.' : 'Consultando establecimiento…')}</AppText>
          {info?.error ? <AppButton label="Reconsultar establecimiento" variant="outline" onPress={() => { setSeller(undefined); setSellerRefresh((n) => n + 1); }} /> : null}
        </Surface>
        <Surface bordered style={{ gap: spacing.sm }}>
          <AppText variant="label">¿Cómo fue tu experiencia?</AppText>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{labels.map((label, i) => <Pressable key={label}
            accessibilityRole="radio" accessibilityLabel={`${i + 1} ${i ? 'estrellas' : 'estrella'}: ${label}`} accessibilityState={{ checked: rating === i + 1, disabled: busy }}
            disabled={busy} onPress={() => setRating(i + 1)} style={{ padding: spacing.sm, minWidth: 44, minHeight: 44 }}>
            <Ionicons name={rating > i ? 'star' : 'star-outline'} size={27} color={rating > i ? colors.warning : colors.textMuted} />
          </Pressable>)}</View>
          <AppText accessibilityLiveRegion="polite">{labels[rating - 1] ?? 'Selecciona una calificación'}</AppText>
        </Surface>
        <AppInput label="Comentario (opcional)" accessibilityLabel="Comentario (opcional)" value={comment} multiline editable={!busy} maxLength={reviewCommentLimit}
          onChangeText={(value) => { setComment(value); setFieldError(undefined); }} error={fieldError} />
        <AppText variant="caption">{comment.length}/1,000 caracteres</AppText>
        {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
        <AppButton label="Publicar reseña" onPress={() => void submit()} loading={busy} disabled={busy || checking || !rating || comment.length > reviewCommentLimit} />
      </> : null}
    </>}
  </View>;
}
