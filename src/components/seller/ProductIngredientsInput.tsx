import { View } from 'react-native';
import { AppButton, AppInput, AppText } from '@/components/ui';
import type { useTextModeration } from '@/hooks/useTextModeration';
import { colors, spacing } from '@/theme';
import { productLimits } from '@/utils/sellerValidation';

export function ProductIngredientsInput({ values, onChange, moderation, disabled, error }: {
  values: string[]; onChange: (values: string[]) => void; moderation: ReturnType<typeof useTextModeration>; disabled: boolean; error?: string;
}) {
  const change = (next: string[], removed?: number) => { moderation.changeIngredients(values, next, removed); onChange(next); };
  return <View style={{ gap: spacing.sm }}>
    <AppText variant="label">Ingredientes</AppText>
    {values.map((value, i) => {
      const field = `ingredients[${i}]`;
      return <View key={i} style={{ gap: spacing.xs }}>
        <AppInput ref={moderation.refFor(field)} label={`Ingrediente ${i + 1}`} accessibilityLabel={`Ingrediente ${i + 1}`} value={value} editable={!disabled}
          maxLength={productLimits.ingredient + 1} error={moderation.issues[field]} onChangeText={(text) => change(values.map((item, index) => index === i ? text : item))} />
        <AppButton label={`Quitar ingrediente ${i + 1}`} variant="ghost" size="sm" disabled={disabled} onPress={() => change(values.filter((_, index) => index !== i), i)} />
      </View>;
    })}
    {error ? <AppText variant="caption" accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
    <AppButton label="Agregar ingrediente" variant="outline" size="sm" disabled={disabled || values.length >= productLimits.ingredients} onPress={() => change([...values, ''])} />
  </View>;
}
