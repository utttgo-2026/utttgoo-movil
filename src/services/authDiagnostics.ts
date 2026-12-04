export type AuthDiagnosticEvent =
  | 'AUTH_BOOT_START'
  | 'SECURESTORE_READ_START'
  | 'SECURESTORE_READ_SUCCESS'
  | 'SESSION_FOUND'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_VALIDATE_START'
  | 'SESSION_VALIDATE_SUCCESS'
  | 'SESSION_VALIDATE_401'
  | 'PROFILE_LOAD_START'
  | 'PROFILE_LOAD_SUCCESS'
  | 'AUTH_HYDRATION_COMPLETE'
  | 'NAVIGATION_DECISION'
  | 'AUTH_BOOT_ERROR';

type AuthDiagnosticDetails = Readonly<Record<string, number | string | boolean | undefined>>;

export function authDiagnostic(event: AuthDiagnosticEvent, details?: AuthDiagnosticDetails): void {
  if (__DEV__) console.debug('[auth]', { event, ...details });
}
