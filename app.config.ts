import type { ConfigContext, ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const beta = process.env.EAS_BUILD_PROFILE === 'beta-registration';
  const production = process.env.EAS_BUILD_PROFILE === 'production';
  // Native Debug reads its own source set; Expo can use the same local client metadata.
  const localDebugClient = './android/app/src/debug/google-services.json';
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (!beta && !production ? localDebugClient : undefined);
  const firebase = googleServicesFile && existsSync(resolve(googleServicesFile)) ? googleServicesFile : undefined;
  return {
    ...config,
    name: beta ? 'UTTT-Go Beta Registro' : (config.name ?? 'UTTT-Go'),
    slug: config.slug ?? 'uttt-go',
    extra: { ...config.extra, internalBetaRegistration: beta },
    android: { ...(config.android ?? {}), ...(firebase ? { googleServicesFile: firebase } : {}), ...(beta ? { package: 'mx.edu.utt.uttgo.beta' } : {}), ...(production ? {
      blockedPermissions: [...new Set([...(config.android?.blockedPermissions ?? []),
        'android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'])],
    } : {}) },
    ios: beta ? { ...config.ios, bundleIdentifier: 'mx.edu.utt.uttgo.beta' } : config.ios,
  };
}
