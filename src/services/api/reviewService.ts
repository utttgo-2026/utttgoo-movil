import { reviewsOrigin } from '@/config/reviews';
import { ApiError, textModerationRejected, textModerationUnavailable, textReviewUnavailableMessage } from './errors';
import { httpClient, type RequestOptions } from './httpClient';
import { safeCorrelationId } from './requestDiagnostics';

export const reviewCommentLimit = 1000;
export const maxReviewPage = 1000;
export const validReviewId = (value: unknown): value is string => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
export type ReviewInput = { rating: number; comment?: string };
export type Review = { reviewId: string; productId: string; rating: number; comment: string | null; createdAt: string };
export type CreatedReview = Review & { sellerId: string };
export const ratingKeys = ['one', 'two', 'three', 'four', 'five'] as const;
export type ReviewPage = { items: Review[]; page: number; pageSize: number; totalCount: number; averageRating: number | null; ratingBreakdown: Record<typeof ratingKeys[number], number> };
export type PublicSeller = { sellerId: string; displayName: string; ratingAverage: number | null; ratingCount: number | null; isActive: boolean };

const invalid = (): never => { throw new ApiError('invalid_response', 'La respuesta de reseñas no es válida.'); };
const object = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : invalid();
const id = (v: unknown) => validReviewId(v) ? v : invalid();
const number = (v: unknown) => typeof v === 'number' ? v : typeof v === 'string' && /^\d+(\.\d+)?$/.test(v) ? Number(v) : invalid();
const int = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => { const n = number(v); return Number.isSafeInteger(n) && n >= min && n <= max ? n : invalid(); };
const average = (v: unknown) => { if (v === null) return null; const n = number(v); return n >= 1 && n <= 5 ? n : invalid(); };

function review(v: unknown): Review {
  const x = object(v);
  if (typeof x.createdAt !== 'string' || !Number.isFinite(Date.parse(x.createdAt)) || (x.comment !== null && (typeof x.comment !== 'string' || x.comment.length > reviewCommentLimit))) return invalid();
  return { reviewId: id(x.reviewId), productId: id(x.productId), rating: int(x.rating, 1, 5), comment: x.comment, createdAt: x.createdAt };
}

export function reviewBody(input: ReviewInput) {
  const comment = input.comment?.trim();
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5 || (comment?.length ?? 0) > reviewCommentLimit) {
    throw new ApiError('validation', 'Elige de 1 a 5 estrellas y escribe un comentario de hasta 1,000 caracteres.');
  }
  return { rating: input.rating, ...(comment ? { comment } : {}) };
}

export function reviewReady(order: { buyerId: string; status: string; hasReview?: boolean } | undefined, userId?: string) {
  return !!userId && order?.buyerId === userId && order.status === 'Delivered' && order.hasReview === false;
}

export function reviewFailure(error: unknown) {
  if (!(error instanceof ApiError)) return {};
  const code = error.code;
  if (error.status === 409 && code === 'REVIEW_ALREADY_EXISTS') return { duplicate: true };
  if (error.status === 503 && code === textModerationUnavailable) return { message: textReviewUnavailableMessage };
  if (error.status === 404 && code === 'ORDER_NOT_FOUND') return { message: 'El pedido no está disponible para calificar.' };
  if (error.status === 422 && code === textModerationRejected) {
    const comment = error.rejectedFields?.find((v) => v.field === 'comment')?.message;
    return { comment: comment ?? 'Revisa el comentario antes de volver a enviarlo.' };
  }
  return {};
}

async function request(path: string, options: RequestOptions) {
  const expectedOrigin = reviewsOrigin();
  if (!expectedOrigin) throw new ApiError('contract_unavailable', 'Las reseñas aún no están disponibles.');
  const route = path.replace(/\/[a-f\d]{24}(?=\/|$)/i, '/{id}');
  const correlation = (v: unknown) => safeCorrelationId(v) ?? (typeof v === 'string' && /^req-[a-z]{16,64}$/.test(v) ? v : undefined);
  try {
    const response = await httpClient.request(path, { ...options, expectedOrigin });
    if (__DEV__) console.info('[reviews-http]', JSON.stringify({ route, status: response.status, correlationId: correlation(response.headers['x-correlation-id'] ?? response.headers['correlation-id']) }));
    return response;
  } catch (error) {
    if (__DEV__ && error instanceof ApiError && error.status) console.info('[reviews-http]', JSON.stringify({ route, status: error.status, code: error.code,
      correlationId: error.responseCorrelationId ?? correlation((error.data as { correlationId?: unknown } | undefined)?.correlationId) }));
    throw error;
  }
}

async function list(path: string, page: number, pageSize: number, signal?: AbortSignal, token?: string): Promise<ReviewPage> {
  if (!Number.isInteger(page) || page < 1 || page > maxReviewPage || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new ApiError('validation', 'Página de reseñas inválida.');
  const { data } = await request(path, { query: { page, pageSize }, signal, expectedStatuses: [200], ...(token ? { token } : {}) });
  const x = object(data);
  if (int(x.page) !== page || int(x.pageSize) !== pageSize || !Array.isArray(x.items) || x.items.length > pageSize) return invalid();
  const breakdown = object(x.ratingBreakdown);
  const [one, two, three, four, five] = ratingKeys.map((key) => int(breakdown[key]));
  return { items: x.items.map(review), page, pageSize, totalCount: int(x.totalCount), averageRating: average(x.averageRating), ratingBreakdown: { one, two, three, four, five } };
}

export const reviewService = {
  async seller(sellerId: string, signal?: AbortSignal): Promise<PublicSeller> {
    const { data } = await request(`/api/v1/sellers/${id(sellerId)}`, { signal, expectedStatuses: [200] });
    const x = object(data);
    if (id(x.sellerId) !== sellerId || typeof x.displayName !== 'string' || !x.displayName.trim() || typeof x.isActive !== 'boolean') return invalid();
    return { sellerId, displayName: x.displayName, isActive: x.isActive, ratingAverage: average(x.ratingAverage), ratingCount: x.ratingCount === null ? null : int(x.ratingCount) };
  },
  async list(sellerId: string, page = 1, pageSize = 20, signal?: AbortSignal): Promise<ReviewPage> {
    return list(`/api/v1/sellers/${id(sellerId)}/reviews`, page, pageSize, signal);
  },
  async mine(token: string, page = 1, pageSize = 20, signal?: AbortSignal) {
    if (!token?.trim()) throw new ApiError('unauthenticated', 'Inicia sesión para consultar tus reseñas.');
    return list('/api/v1/sellers/me/reviews', page, pageSize, signal, token);
  },
  async create(token: string, orderId: string, input: ReviewInput, signal?: AbortSignal): Promise<CreatedReview> {
    if (!token?.trim()) throw new ApiError('unauthenticated', 'Inicia sesión para calificar.');
    const body = reviewBody(input);
    const { data } = await request(`/api/v1/orders/${id(orderId)}/review`, { method: 'POST', token, body, signal, expectedStatuses: [201] });
    const result = review(data);
    if (result.rating !== body.rating || result.comment !== (body.comment ?? null)) return invalid();
    return { ...result, sellerId: id(object(data).sellerId) };
  },
};
