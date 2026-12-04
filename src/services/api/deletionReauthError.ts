import { ApiError } from './errors';

const messages = {
  permit: 'No puedes iniciar una solicitud de eliminación en este momento.',
  credentials: 'Contraseña incorrecta. Compruébala e intenta de nuevo.',
  input: 'No se pudo validar el correo o la contraseña para iniciar sesión.',
  session: 'La sesión actual ya no está autorizada. Vuelve a iniciar sesión antes de verificar tu identidad.',
  newSession: 'No se pudo verificar tu identidad. Vuelve a iniciar sesión e intenta de nuevo.',
  identity: 'No pudimos confirmar que la sesión corresponde al mismo perfil activo.',
  authTimeMissing: 'No pudimos verificar tu identidad. Si vuelve a ocurrir, contacta a soporte.',
  authTimeStale: 'La verificación de identidad venció. Vuelve a introducir tu contraseña.',
  freshness: 'No pudimos verificar tu identidad. Si vuelve a ocurrir, contacta a soporte.',
  network: 'No pudimos conectar con el servicio para verificar tu identidad.',
  timeout: 'La verificación de identidad tardó demasiado. Intenta de nuevo.',
  rateLimit: 'Se alcanzó el límite de intentos. Espera antes de volver a verificar.',
  unavailable: 'El servicio de autenticación no está disponible temporalmente.',
  suspended: 'El servidor indica que la cuenta está suspendida.',
  configuration: 'No se pudo establecer una conexión segura. Intenta de nuevo más tarde.',
  cancelled: 'Cambió la sesión o se canceló la verificación.',
  response: 'No pudimos confirmar tu identidad. Intenta de nuevo más tarde.',
  unknown: 'No pudimos verificar tu identidad. Intenta nuevamente o contacta a soporte.',
} as const;

type ReauthPhase = 'permit' | 'current' | 'login' | 'new';
export type ReauthStage = 'permit' | 'current-auth-me' | 'current-users-me' | 'login' | 'login-response' | 'jwt-auth-time' | 'new-auth-me' | 'new-users-me' | 'identity-match' | 'final-check';

export class DeletionReauthError extends Error {
  constructor(readonly reason: keyof typeof messages, readonly stage?: ReauthStage, readonly status?: number) {
    super(messages[reason]);
  }
}

function classify(error: unknown, phase: ReauthPhase): DeletionReauthError {
  if (error instanceof DeletionReauthError) return error;
  if (phase === 'permit') return new DeletionReauthError('permit');
  if (!(error instanceof ApiError)) return new DeletionReauthError('unknown');
  const { kind, status } = error;
  if (kind === 'network' || kind === 'timeout' || kind === 'cancelled') return new DeletionReauthError(kind);
  if (kind === 'configuration' || kind === 'insecure_transport' || kind === 'contract_unavailable') return new DeletionReauthError('configuration');
  if (status === 429) return new DeletionReauthError('rateLimit');
  if (status !== undefined && status >= 500) return new DeletionReauthError('unavailable');
  if (status === 401) {
    if (phase !== 'login') return new DeletionReauthError(phase === 'current' ? 'session' : 'newSession');
    // Never expose the envelope or accept an arbitrary server message as UI copy.
    const data = error.data as { code?: unknown } | null | undefined;
    return new DeletionReauthError(data?.code === 'INVALID_CREDENTIALS' ? 'credentials' : 'response');
  }
  if (status === 403 && (error.data as { code?: unknown } | null | undefined)?.code === 'ACCOUNT_SUSPENDED') return new DeletionReauthError('suspended');
  if (phase === 'login' && (kind === 'validation' || status === 400 || status === 422)) return new DeletionReauthError('input');
  return new DeletionReauthError(phase === 'login' ? 'response' : 'identity');
}

export function deletionReauthError(error: unknown, phase: ReauthPhase, stage: ReauthStage) {
  const status = error instanceof ApiError ? error.status : undefined;
  return new DeletionReauthError(classify(error, phase).reason, stage,
    typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599 ? status : undefined);
}

export function deletionReauthMessage(error: unknown) {
  return error instanceof DeletionReauthError ? messages[error.reason] : messages.unknown;
}

export function deletionReauthDiagnostic(error: unknown) {
  if (!(error instanceof DeletionReauthError)) return 'Etapa: desconocida · Código: unknown';
  return `Etapa: ${error.stage ?? 'desconocida'}${error.status === undefined ? '' : ` · HTTP ${error.status}`} · Código: ${error.reason}`;
}
