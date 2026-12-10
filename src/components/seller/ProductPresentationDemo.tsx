import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { AppButton, AppInput, AppText, Surface } from '@/components/ui';
import { colors, spacing } from '@/theme';
import { moderationScenarios, suggestDemoDescription, type ModerationScenario } from '@/utils/presentationDemo';

export function ModerationDemo({ disabled }: { disabled?: boolean }) {
  const [attempt, setAttempt] = useState<{ scenario: ModerationScenario }>();
  const [outcome, setOutcome] = useState<ModerationScenario>();
  useEffect(() => {
    if (!attempt) return;
    const timer = setTimeout(() => setOutcome(attempt.scenario), 900);
    return () => clearTimeout(timer);
  }, [attempt]);
  return <Surface bordered style={{ gap: spacing.sm }}>
    <AppText variant="subtitle">Simulación de moderación</AppText>
    <AppText variant="caption">Elige un escenario. No se analiza ni se sube una imagen y el resultado no autoriza su publicación.</AppText>
    <AppButton variant="outline" size="sm" label="Simular aprobación" disabled={disabled} onPress={() => { setOutcome(undefined); setAttempt({ scenario: 'approved' }); }} />
    <AppButton variant="outline" size="sm" label="Simular rechazo" disabled={disabled} onPress={() => { setOutcome(undefined); setAttempt({ scenario: 'rejected' }); }} />
    <AppButton variant="outline" size="sm" label="Simular error" disabled={disabled} onPress={() => { setOutcome(undefined); setAttempt({ scenario: 'error' }); }} />
    {attempt && !outcome ? <ActivityIndicator /> : null}
    {attempt ? <AppText accessibilityLiveRegion="polite" color={outcome === 'approved' ? colors.success : outcome ? colors.danger : colors.textMuted}>
      {outcome ? moderationScenarios[outcome] : 'Analizando fotografía…'} (demo)
    </AppText> : null}
  </Surface>;
}

export function DescriptionDemo({ name, category, description, disabled, onUse }: {
  name: string; category?: string; description: string; disabled: boolean; onUse: (description: string) => void;
}) {
  const [features, setFeatures] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState('');
  const [variant, setVariant] = useState(0);
  const generate = () => {
    setError('');
    try {
      if (!name.trim() || !category || !features.trim()) throw new Error('Completa el nombre, selecciona la categoría y escribe las características.');
      setSuggestion(suggestDemoDescription(name, category, features, variant));
      setVariant((value) => value + 1);
    } catch (cause) { setSuggestion(''); setError(cause instanceof Error ? cause.message : 'No se pudo crear la sugerencia.'); }
  };
  const accept = () => {
    const apply = () => { onUse(suggestion); setSuggestion(''); };
    if (description.trim() && description !== suggestion) {
      Alert.alert('¿Reemplazar la descripción?', 'Se reemplazará el texto actual. Podrás editar la sugerencia.', [
        { text: 'Conservar texto', style: 'cancel' }, { text: 'Reemplazar', onPress: apply },
      ]);
    } else apply();
  };
  return <Surface bordered style={{ gap: spacing.sm }}>
    <AppText variant="caption">Descripción generada mediante plantillas — demostración</AppText>
    <AppInput label="Características para la sugerencia" value={features} multiline maxLength={320} editable={!disabled}
      onChangeText={(value) => { setFeatures(value); setSuggestion(''); setError(''); }} placeholder="Ej. Cuatro piezas, con pollo" />
    <AppButton label="Sugerir descripción (demo)" variant="outline" onPress={generate} disabled={disabled} />
    {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
    {suggestion ? <Surface bordered style={{ gap: spacing.sm }}>
      <AppText variant="subtitle">Sugerencia</AppText>
      <AppText accessibilityLiveRegion="polite">{suggestion}</AppText>
      <AppButton label="Usar sugerencia" onPress={accept} disabled={disabled} />
      <AppButton label="Descartar" variant="ghost" onPress={() => setSuggestion('')} disabled={disabled} />
      <AppButton label="Volver a generar" variant="outline" onPress={generate} disabled={disabled} />
    </Surface> : null}
  </Surface>;
}
