import { StyleSheet } from 'react-native';

import { AppHeader, AppText, Screen, Surface } from '@/components';
import { colors, spacing } from '@/theme';

// This route is public. Publish the approved document and its real revision date here when provided.
export default function PrivacyNoticeScreen() {
  return (
    <Screen scroll constrained header={<AppHeader title="Aviso de Privacidad" backFallback="/welcome" />}>
      <Surface bordered style={styles.status}>
        <AppText variant="subtitle" accessibilityRole="header">Documento no disponible</AppText>
        <AppText color={colors.textMuted}>El Aviso de Privacidad oficial de UTTT-Go aún no está disponible en la app.</AppText>
      </Surface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { marginTop: spacing.lg, gap: spacing.sm },
});
