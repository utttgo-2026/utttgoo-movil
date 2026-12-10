import { productName, productIngredients } from '@/utils/sellerValidation';
import { ApiError, textModerationUnavailable, textReviewUnavailableMessage, type ApiErrorKind } from './errors';
import { httpClient } from './httpClient';
import { safeCorrelationId } from './requestDiagnostics';
import { VERIFIED_API_ORIGIN } from './config';

export const descriptionTones = ['friendly', 'neutral', 'concise'] as const;
export type DescriptionTone = typeof descriptionTones[number];
export type DescriptionInput = { name: string; ingredients?: string[]; tone?: DescriptionTone };
export type DescriptionSuggestion = { suggestedDescription: string; model: string; generatedAt: string };

export function descriptionRequest(input: DescriptionInput) {
  if (input.tone !== undefined && !descriptionTones.includes(input.tone)) throw new ApiError('validation', 'Selecciona un tono válido.');
  return { name: productName(input.name), ...(input.ingredients !== undefined ? { ingredients: productIngredients(input.ingredients) } : {}),
    ...(input.tone !== undefined ? { tone: input.tone } : {}) };
}

export async function generateProductDescription(token: string, input: DescriptionInput, signal?: AbortSignal): Promise<DescriptionSuggestion> {
  const body = descriptionRequest(input);
  const started = Date.now();
  const origin = VERIFIED_API_ORIGIN;
  const path = '/api/v1/products/generate-description';
  let httpStatus: number | undefined;
  let correlationId: string | undefined;
  const trace = (kind: string, code?: string) => {
    if (__DEV__) console.info('[bedrock-http] ' + JSON.stringify({ utc: new Date().toISOString(), method: 'POST', origin, path,
      durationMs: Date.now() - started, timeoutMs: 12000, kind, httpStatus, code, correlationId,
      nameLength: body.name.length, ingredientsCount: body.ingredients?.length, tone: body.tone }));
  };
  try {
    const { data, status, headers } = await httpClient.request(path, {
      token, method: 'POST', body, timeoutMs: 12000, expectedStatuses: [200], signal, expectedOrigin: origin,
    });
    httpStatus = status;
    correlationId = safeCorrelationId(headers['x-correlation-id'] ?? headers['correlation-id']);
    const value = data as Partial<DescriptionSuggestion> | null;
    if (!value || typeof value.suggestedDescription !== 'string' || !value.suggestedDescription.trim() ||
        typeof value.model !== 'string' || !value.model.trim() || typeof value.generatedAt !== 'string' || !Number.isFinite(Date.parse(value.generatedAt))) {
      throw new ApiError('invalid_response', 'La sugerencia recibida no es válida. Puedes escribir tu descripción.', status);
    }
    trace('success');
    return { suggestedDescription: value.suggestedDescription, model: value.model, generatedAt: value.generatedAt };
  } catch (error) {
    if (error instanceof ApiError) {
      httpStatus = error.status ?? httpStatus;
      const errorBody = error.data as { correlationId?: unknown } | undefined;
      correlationId = error.responseCorrelationId ?? safeCorrelationId(errorBody?.correlationId) ?? correlationId;
      trace(error.kind, error.code);
    } else trace('unexpected');
    throw error;
  }
}

export function descriptionError(status?: number, kind?: ApiErrorKind, code?: string) {
  if (kind === 'timeout') return 'La generación está tardando más de lo esperado. Puedes reintentar o escribirla manualmente.';
  if (kind === 'network') return 'Comprueba tu conexión a internet y vuelve a intentar.';
  if (kind === 'invalid_response') return 'El servidor devolvió una sugerencia inválida. Puedes escribir tu descripción manualmente.';
  if (kind === 'validation' && !status) return 'Revisa los datos del alimento o espera a que termine la generación anterior.';
  if (code === 'SESSION_REPLACED') return 'La sesión se inició en otro dispositivo. Vuelve a iniciar sesión.';
  if (status === 400) return 'Revisa el nombre y los ingredientes del alimento.';
  if (status === 401 || kind === 'unauthenticated') return 'Tu sesión ha expirado. Vuelve a iniciar sesión.';
  if (status === 403) return 'Esta función está disponible para vendedores activos.';
  if (status === 429) return 'Has alcanzado el límite de generaciones. Inténtalo más tarde.';
  if (status === 503 && code === textModerationUnavailable) return textReviewUnavailableMessage;
  if (status === 503) return 'El asistente de IA no está disponible temporalmente. Puedes escribir tu descripción manualmente.';
  return 'No pudimos generar una descripción. Puedes reintentar o escribirla manualmente.';
}
