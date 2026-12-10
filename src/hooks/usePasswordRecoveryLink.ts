import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { useRootNavigationState, useRouter } from 'expo-router';

import { handlePasswordRecoveryLink } from '@/services/passwordRecovery';

export function usePasswordRecoveryLink() {
  const router = useRouter();
  const navigationState = useRootNavigationState();

  useEffect(() => {
    if (!navigationState?.key) return;
    let active = true;
    const open = (url: string | null) => {
      if (!active || !url || !handlePasswordRecoveryLink(url)) return;
      router.replace('/reset-password');
    };
    void Linking.getInitialURL().then(open);
    const subscription = Linking.addEventListener('url', ({ url }) => open(url));
    return () => {
      active = false;
      subscription.remove();
    };
  }, [navigationState?.key, router]);
}
