export type ApiErrorKind =
  | 'configuration'
  | 'insecure_transport'
  | 'validation'
  | 'unauthenticated'
  | 'http'
  | 'timeout'
  | 'network'
  | 'invalid_response'
  | 'contract_unavailable'
  | 'storage'
  | 'cancelled';

export type RejectedTextField = { field: string; message: string };
export const textModerationRejected = 'CONTENT_MODERATION_REJECTED';
export const textModerationUnavailable = 'TEXT_MODERATION_UNAVAILABLE';
export const textReviewUnavailableMessage = 'No pudimos revisar el contenido en este momento. Intenta de nuevo en unos minutos.';

export function isTextReviewUnavailable(error: unknown) {
  return error instanceof ApiError && error.status === 503 && error.code === textModerationUnavailable;
}

export class ApiError extends Error {
  public responseCorrelationId?: string;
  public diagnosticRequest?: import('./requestDiagnostics').SafeCatalogRequest;
  public outcomeUncertain?: boolean;
  public retryAfterMs?: number;
  public rejectedFields?: readonly RejectedTextField[];
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    /** Diagnóstico interno sin suponer un envelope; no mostrar/loguear respuestas sensibles. */
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  public code?: string;
}

export const sessionReplacedMessage = 'Tu sesión se cerró porque se inició sesión en otro dispositivo.';

export function isSessionReplaced(error: unknown): error is ApiError {
  return error instanceof ApiError && error.kind === 'http' && error.status === 401 && error.code === 'SESSION_REPLACED';
}

export function backendHttpError(status: number, data: unknown, retainData = true): ApiError {
  const messages: Record<string, string> = {
    ORDER_NOT_FOUND: 'No se encontró un pedido disponible para tu cuenta.', ORDER_FORBIDDEN: 'No tienes permiso para realizar esta acción en el pedido.',
    ORDER_STATE_CONFLICT: 'El estado del pedido cambió. Actualízalo antes de continuar.', ORDER_VERSION_CONFLICT: 'El pedido se actualizó desde otro dispositivo. Consulta su estado de nuevo.',
    ORDER_UNAVAILABLE: 'No pudimos completar la operación del pedido. Intenta más tarde.',
    DELIVERY_TOKEN_INVALID: 'El código QR no corresponde a este pedido. Comprueba el pedido y solicita el código vigente.',
    DELIVERY_TOKEN_EXPIRED: 'El código QR venció. Pide al comprador que genere uno nuevo.', DELIVERY_TOKEN_ALREADY_USED: 'Este código QR ya se utilizó. Actualiza el pedido para comprobar la entrega.',
    INSUFFICIENT_STOCK: 'No hay suficientes unidades disponibles. Revisa la cantidad.', PRODUCT_NOT_AVAILABLE: 'Este alimento ya no está disponible para pedir.',
    UNAUTHORIZED: httpErrorMessage(401), SELLER_ROLE_REQUIRED: 'AWS requiere permiso Seller para esta operación.',
    SELLER_PROFILE_NOT_FOUND: 'Todavía no tienes un negocio registrado.',
    CATEGORY_NOT_FOUND: 'AWS no encontró la categoría seleccionada.', PRODUCT_NOT_FOUND: 'AWS no encontró el producto.',
    PRODUCT_CONFLICT: 'El producto cambió o está en conflicto. Consulta su estado antes de repetir.',
    IMAGE_NOT_AVAILABLE: 'Las fotografías aún no están disponibles. Publica el alimento sin imagen; la subida se habilitará en la Fase 05.',
    IMAGE_NOT_APPROVED: 'La fotografía no está aprobada o no pertenece a tu cuenta. Revisa su estado antes de asociarla.',
    INVALID_OBJECT: 'El archivo subido no coincide con el tipo o tamaño autorizado. Selecciona otra fotografía.',
    ASSET_NOT_FOUND: 'No se encontró una fotografía accesible para esta cuenta.',
    VALIDATION_ERROR: httpErrorMessage(400), WEAK_PASSWORD: 'La contraseña no cumple los requisitos de seguridad.',
    INVALID_RESET_TOKEN: 'El enlace de recuperación ya no es válido. Solicita uno nuevo.',
    RATE_LIMITED: httpErrorMessage(429), AUTH_UNAVAILABLE: 'El servicio de autenticación no está disponible temporalmente.',
    INVALID_REQUEST: httpErrorMessage(400), FORBIDDEN: httpErrorMessage(403), SELLER_ACCOUNT_NOT_ACTIVE: 'La cuenta de vendedor no está activa.',
    ACCOUNT_NOT_ACTIVE: 'La cuenta no está activa.', NOTIFICATION_NOT_FOUND: 'Este aviso ya no está disponible.',
    NOTIFICATION_UNAVAILABLE: 'El servicio de avisos no está disponible temporalmente.',
    AI_DESCRIPTION_UNAVAILABLE: 'No pudimos generar una descripción. Puedes escribirla manualmente.',
    CONTENT_MODERATION_REJECTED: 'El contenido no cumple las normas de la comunidad. Revisa los campos marcados.',
    TEXT_MODERATION_UNAVAILABLE: textReviewUnavailableMessage,
    REVIEW_ALREADY_EXISTS: 'Ya calificaste este pedido',
    REVIEW_UNAVAILABLE: 'El servicio de reseñas no está disponible temporalmente.',
    MEDIA_SIZE_MISMATCH: 'El tamaño de la fotografía no coincide. Elige otra imagen.',
    MEDIA_MIME_MISMATCH: 'El formato de la fotografía no coincide. Elige otra imagen.',
    MEDIA_CONTENT_INVALID: 'No se pudo leer el contenido de la fotografía. Elige otra imagen.',
    MEDIA_OBJECT_NOT_UPLOADED: 'El archivo aún no está disponible para revisión.',
    CATALOG_UNAVAILABLE: 'El catálogo AWS no está disponible temporalmente.', SELLER_UNAVAILABLE: 'El servicio de vendedores no está disponible temporalmente.',
  };
  let code: string | undefined;
  let rejectedFields: RejectedTextField[] | undefined;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const value = data as Record<string, unknown>;
    if ((value.status === status || value.status === String(status)) && typeof value.correlationId === 'string' && typeof value.message === 'string' &&
        typeof value.code === 'string') {
      if (status === 401 && value.code === 'SESSION_REPLACED') return Object.assign(new ApiError('http', sessionReplacedMessage, 401), { code: value.code });
      if (Object.prototype.hasOwnProperty.call(messages, value.code) &&
          (value.code !== textModerationRejected || status === 422) && (value.code !== textModerationUnavailable || status === 503)) code = value.code;
      if (code === textModerationRejected && Array.isArray(value.rejectedFields)) {
        rejectedFields = value.rejectedFields.slice(0, 64).flatMap((item: unknown) => {
          if (!item || typeof item !== 'object') return [];
          const { field, message } = item as Partial<RejectedTextField>;
          if (typeof field !== 'string' || !field || field.length > 100 || typeof message !== 'string' || !message.trim() || message.length > 500 || /[\p{Cc}\p{Cf}]/u.test(message)) return [];
          return [{ field, message }];
        });
      }
    }
  }
  const error = new ApiError('http', code ? messages[code] : httpErrorMessage(status), status, retainData ? data : undefined);
  error.code = code;
  if (rejectedFields) error.rejectedFields = rejectedFields;
  return error;
}

export function httpErrorMessage(status: number): string {
  switch (status) {
    case 400: return 'La solicitud no cumple las validaciones del servidor.';
    case 401: return 'Acceso no autorizado. Revisa tus credenciales o inicia sesión nuevamente.';
    case 403: return 'No tienes permisos para realizar esta acción.';
    case 404: return 'No se encontró el recurso solicitado.';
    case 409: return 'El recurso cambió o está en conflicto. Consulta su estado antes de repetir.';
    case 422: return 'El servidor no pudo procesar los datos. Revisa los campos de la solicitud.';
    case 429: return 'Se alcanzó el límite de intentos. Espera antes de intentarlo de nuevo.';
    default: return status >= 500
      ? 'El servidor presentó un error. Intenta más tarde.'
      : 'No se pudo completar la solicitud.';
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'No se pudo completar la operación. Intenta nuevamente.';
}
