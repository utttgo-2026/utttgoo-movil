import type { ConfigContext, ExpoConfig } from 'expo/config';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';

/** Explicit internal variant; a public feature flag cannot mark production Beta. */
export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const beta = process.env.EAS_BUILD_PROFILE === 'beta-registration';
  const production = process.env.EAS_BUILD_PROFILE === 'production';
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  const firebase = googleServicesFile && statSync(resolve(googleServicesFile), { throwIfNoEntry: false })?.isFile()
    ? googleServicesFile : undefined;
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
