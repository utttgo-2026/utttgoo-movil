import { getApiBaseUrl } from '@/services/api/config';

export function reviewsOrigin(): string | undefined {
  try {
    const origin = getApiBaseUrl();
    if (origin === 'https://3.129.142.54.nip.io') return origin;
    if (__DEV__ && process.env.EXPO_PUBLIC_LOCAL_REVIEWS === '1' && /^https:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(origin)) return origin;
  } catch { /* An unconfigured API stays disabled. */ }
}

export const reviewsAvailable = () => reviewsOrigin() !== undefined;
