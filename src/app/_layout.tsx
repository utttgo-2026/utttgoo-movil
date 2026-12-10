import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { Stack, useNavigationContainerRef, usePathname, useRootNavigationState, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AccountDeletionStatus } from '@/components/account/AccountDeletionStatus';
import { OrderPushCoordinator } from '@/components/push/OrderPushCoordinator';
import { CartProvider, useCart } from '@/context/CartContext';
import { NavigationDiagnostics } from '@/components/navigation/NavigationDiagnostics';
import { colors } from '@/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { usePasswordRecoveryLink } from '@/hooks/usePasswordRecoveryLink';
import { stackMotionOptions } from '@/navigation/motion';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export { NavigationErrorBoundary as ErrorBoundary } from '@/components/navigation/NavigationErrorBoundary';

export default function RootLayout() {
  const reduced = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <AppRoutes reduced={reduced} />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppRoutes({ reduced }: { reduced: boolean }) {
  usePasswordRecoveryLink();
  const { deletionView, deletionRestricted, dismissDeletionReceipt, leaveDeletionTracking, invalidationRevision, user } = useAuth();
  const [openLogin, setOpenLogin] = useState(false);
  const [handledInvalidation, setHandledInvalidation] = useState(0);
  const completed = deletionView?.kind === 'Completed';
  return <CartProvider key={completed ? 'closed' : 'active'}>
    <ClearAccountCart account={user?.id} />
    <StatusBar style="dark" />
    {!deletionRestricted && !completed ? <OrderPushCoordinator /> : null}
    {deletionRestricted || completed ? <AccountDeletionStatus onCloseCompleted={() => { setOpenLogin(true); dismissDeletionReceipt(); }}
      onSwitchAccount={() => { setOpenLogin(true); leaveDeletionTracking(); }} /> : <>
      <NavigationDiagnostics />
      <Stack screenOptions={({ route }) => ({ ...stackMotionOptions(reduced, route.name), headerShown: false,
        contentStyle: { backgroundColor: colors.background } })} />
      {openLogin ? <OpenLoginAfterClosure onArrival={() => setOpenLogin(false)} /> : null}
      {handledInvalidation < invalidationRevision ? <ResetAfterInvalidation onReset={() => setHandledInvalidation(invalidationRevision)} /> : null}
    </>}
  </CartProvider>;
}

function ClearAccountCart({ account }: { account?: string }) {
  const { clearCart } = useCart();
  const previous = useRef(account);
  useEffect(() => {
    if (previous.current !== undefined && previous.current !== account) clearCart();
    previous.current = account;
  }, [account, clearCart]);
  return null;
}

function ResetAfterInvalidation({ onReset }: { onReset: () => void }) {
  const navigation = useNavigationContainerRef();
  const root = useRootNavigationState();
  const dispatched = useRef(false);
  useEffect(() => {
    if (!root?.routeNames.includes('(auth)/login') || dispatched.current || !navigation.isReady()) return;
    dispatched.current = true;
    onReset();
    navigation.dispatch({ type: 'RESET', target: root.key, payload: { index: 0, routes: [{ name: '(auth)/login' }] } });
  }, [navigation, root, onReset]);
  return null;
}

function OpenLoginAfterClosure({ onArrival }: { onArrival: () => void }) {
  const router = useRouter();
  const ready = useRootNavigationState()?.key;
  const pathname = usePathname();
  const dispatched = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (pathname === '/login') onArrival();
    else if (!dispatched.current) { dispatched.current = true; router.push('/login'); }
  }, [ready, pathname, router, onArrival]);
  return null;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
