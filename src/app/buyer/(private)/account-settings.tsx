import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { AppButton, AppHeader, AppText, Screen } from '@/components';
import { spacing } from '@/theme';

export default function AccountSettingsScreen() {
  const router = useRouter();
  return <Screen scroll constrained header={<AppHeader title="Configuración de cuenta" backFallback="/buyer/profile" />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      <AppText>Administra tu perfil y consulta las condiciones de cierre de tu cuenta.</AppText>
      <AppButton label="Eliminar mi cuenta" variant="outline" onPress={() => router.push('/buyer/delete-account')} />
    </View>
  </Screen>;
}
