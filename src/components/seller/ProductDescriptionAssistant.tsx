import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { AppButton, AppInput, AppText, Surface } from '@/components/ui';
import { FilterChip } from '@/components/catalog/FilterChip';
import { useAuth } from '@/context/AuthContext';
import { descriptionError, descriptionRequest, type DescriptionTone } from '@/services/api/productDescriptionService';
import { colors, spacing } from '@/theme';
import { productDescription, productLimits } from '@/utils/sellerValidation';
import { fieldIssue } from '@/utils/apiValidation';
import { isTextRejection, type ModerationFailure } from '@/hooks/useTextModeration';

const tones = {
  friendly: { label: 'Amigable', detail: 'Atractiva y cercana.' },
  neutral: { label: 'Neutral', detail: 'Informativa y directa.' },
  concise: { label: 'Conciso', detail: 'Breve y al punto.' },
} as const;

type AssistantProps = {
  name: string; ingredients: string[]; disabled?: boolean; onUse: (text: string) => void;
  beginModeration?: (input: ReturnType<typeof descriptionRequest>) => (failure: ModerationFailure) => void;
};
export function ProductDescriptionAssistant(props: AssistantProps) {
  const [tone, setTone] = useState<DescriptionTone>('friendly');
  const [retryAt, setRetryAt] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const wait = setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(wait);
  }, [retryAt]);
  return <DescriptionEditor key={JSON.stringify([props.name, props.ingredients, tone])} {...props}
    tone={tone} onTone={setTone} retryAt={retryAt} onRateLimit={(delay) => setRetryAt(Date.now() + Math.min(2147483647, delay))} />;
}

function DescriptionEditor({ name, ingredients, disabled, onUse, beginModeration, tone, onTone, retryAt, onRateLimit }: AssistantProps & {
  tone: DescriptionTone; onTone: (tone: DescriptionTone) => void; retryAt: number; onRateLimit: (delay: number) => void;
}) {
  const { suggestProductDescription } = useAuth();
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const flight = useRef<AbortController | undefined>(undefined);
  const cancel = useCallback(() => { flight.current?.abort(); flight.current = undefined; setBusy(false); }, []);
  useFocusEffect(useCallback(() => () => { cancel(); setDraft(undefined); }, [cancel]));
  useEffect(() => { if (disabled && flight.current) cancel(); }, [disabled, cancel]);
  useEffect(() => () => { flight.current?.abort(); flight.current = undefined; }, []);

  const generate = async () => {
    if (disabled || flight.current || retryAt > Date.now()) return;
    const input = { name, ingredients, tone };
    const validation = fieldIssue(() => descriptionRequest(input));
    if (validation) { setError(validation); return; }
    const report = beginModeration?.(descriptionRequest(input));
    const controller = new AbortController();
    flight.current = controller; setBusy(true); setError(undefined);
    try {
      const result = await suggestProductDescription(input, controller.signal);
      if (flight.current !== controller) return;
      if (result.success) setDraft(result.data.suggestedDescription);
      else {
        if (isTextRejection(result)) {
          setDraft(undefined);
          report?.(result);
          setError(result.rejectedFields?.some(({ field }) => field === 'generatedDescription')
            ? 'No pudimos generar una sugerencia que cumpla las normas de contenido. Puedes volver a intentar.'
            : 'No pudimos generar la descripción por las normas de contenido. Revisa el nombre y los ingredientes.');
        } else setError(descriptionError(result.status, result.kind, result.code));
        if (result.status === 429) onRateLimit(result.retryAfterMs ?? 60000);
      }
    } catch { if (flight.current === controller) setError(descriptionError()); }
    finally { if (flight.current === controller) { flight.current = undefined; setBusy(false); } }
  };
  const issue = draft === undefined ? undefined : fieldIssue(() => productDescription(draft));

  return <Surface bordered style={{ gap: spacing.sm }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
      <AppText variant="label" style={{ flex: 1 }}>Asistente de escritura con IA</AppText>
    </View>
    <AppText variant="caption" color={colors.textMuted}>Crea una descripción atractiva para tu alimento en segundos.</AppText>
    <AppText variant="caption" color={colors.textMuted}>Con Amazon Bedrock</AppText>
    <AppText variant="label">Estilo de escritura</AppText>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {(Object.keys(tones) as DescriptionTone[]).map((key) => <FilterChip key={key} label={tones[key].label} selected={tone === key} onPress={() => { if (!disabled && !busy) onTone(key); }} />)}
    </View>
    <AppText variant="caption" color={colors.textMuted}>{tones[tone].detail}</AppText>
    <AppButton label={draft === undefined ? 'Generar descripción' : 'Regenerar'} icon="sparkles-outline" variant="outline"
      disabled={disabled || busy || !!retryAt} loading={busy} onPress={() => void generate()} />
    {busy ? <><AppText accessibilityLiveRegion="polite">Generando descripción…</AppText><AppButton label="Cancelar generación" variant="ghost" onPress={cancel} /></> : null}
    {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
    {retryAt && !error ? <AppText variant="caption">Has alcanzado el límite de generaciones. Inténtalo más tarde.</AppText> : null}
    {draft !== undefined ? <>
      <AppInput label="Descripción sugerida" accessibilityLabel="Descripción sugerida" value={draft} onChangeText={setDraft} multiline editable={!disabled && !busy}
        error={issue} helper={`${draft.length}/${productLimits.description} caracteres`} />
      <AppText variant="caption" color={colors.textMuted}>Revisa la sugerencia. Elimina cualquier ingrediente, alérgeno o dato que no puedas confirmar antes de publicarla.</AppText>
      <AppButton label="Usar descripción" disabled={disabled || busy || !!issue} onPress={() => { onUse(productDescription(draft)); setDraft(undefined); }} />
      <AppButton label="Descartar" variant="ghost" disabled={busy} onPress={() => setDraft(undefined)} />
    </> : null}
  </Surface>;
}
