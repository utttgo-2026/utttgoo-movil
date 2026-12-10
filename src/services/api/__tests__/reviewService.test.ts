import { backendHttpError } from '../errors';
import { httpClient } from '../httpClient';
import { reviewBody, reviewFailure, reviewReady, reviewService } from '../reviewService';
let mockOrigin: string | undefined;
jest.mock('@/config/reviews', () => ({ ...jest.requireActual('@/config/reviews'), reviewsOrigin: () => mockOrigin }));

const id = '507f1f77bcf86cd799439011';
const item = { reviewId: id, productId: id, rating: 1, comment: null, createdAt: '2026-12-09T00:00:00Z' };
beforeEach(() => { mockOrigin = 'https://localhost:8443'; });
afterEach(() => jest.restoreAllMocks());
const response = (data: unknown, status = 200) => ({ data, status, headers: {} });

test('no manda solicitudes si el origen no está configurado', async () => {
  const request = jest.spyOn(httpClient, 'request');
  mockOrigin = undefined;
  await expect(reviewService.create('fixture', id, { rating: 4 })).rejects.toMatchObject({ kind: 'contract_unavailable' });
  await expect(reviewService.seller(id)).rejects.toMatchObject({ kind: 'contract_unavailable' });
  await expect(reviewService.list(id)).rejects.toMatchObject({ kind: 'contract_unavailable' });
  expect(request).not.toHaveBeenCalled();
});

test('valida estrellas, texto opcional y pedido propio entregado', () => {
  expect(reviewBody({ rating: 1, comment: '  ' })).toEqual({ rating: 1 });
  expect(reviewBody({ rating: 5, comment: 'x'.repeat(1000) }).comment).toHaveLength(1000);
  expect(() => reviewBody({ rating: 5, comment: 'x'.repeat(1001) })).toThrow();
  expect(() => reviewBody({ rating: 1.5 })).toThrow();
  expect(reviewReady({ buyerId: 'buyer', status: 'Delivered', hasReview: false }, 'buyer')).toBe(true);
  expect(reviewReady({ buyerId: 'buyer', status: 'Delivered', hasReview: true }, 'buyer')).toBe(false);
  expect(reviewReady({ buyerId: 'buyer', status: 'Delivered' }, 'buyer')).toBe(false);
  expect(reviewReady({ buyerId: 'buyer', status: 'Ready' }, 'buyer')).toBe(false);
  expect(reviewReady({ buyerId: 'buyer', status: 'Delivered' }, 'other')).toBe(false);
});

test('mapea la página sin inferir métricas ni retener PII', async () => {
  const signal = new AbortController().signal;
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue(response({ items: [{ ...item, buyerId: 'private' }], page: '2', pageSize: 20, totalCount: 21, averageRating: '4.81', ratingBreakdown: { one: 1, two: 0, three: 0, four: 0, five: 20 } }));
  await expect(reviewService.list(id, 2, 20, signal)).resolves.toMatchObject({ items: [item], totalCount: 21, averageRating: 4.81 });
  expect((await reviewService.list(id, 2)).items[0]).not.toHaveProperty('buyerId');
  expect(request).toHaveBeenCalledWith(`/api/v1/sellers/${id}/reviews`, { query: { page: 2, pageSize: 20 }, signal, expectedStatuses: [200], expectedOrigin: 'https://localhost:8443' });
  await expect(reviewService.list(id, 0)).rejects.toMatchObject({ kind: 'validation' });
});

test('publica una crítica negativa legítima con Bearer y valida el 201', async () => {
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue(response({ ...item, sellerId: id }, 201));
  await expect(reviewService.create('fixture', id, { rating: 1 })).resolves.toEqual({ ...item, sellerId: id });
  expect(request).toHaveBeenCalledWith(`/api/v1/orders/${id}/review`, expect.objectContaining({ method: 'POST', token: 'fixture', body: { rating: 1 }, expectedStatuses: [201] }));
  await expect(reviewService.create('', id, { rating: 1 })).rejects.toMatchObject({ kind: 'unauthenticated' });
  await expect(reviewService.create('fixture', id, { rating: 2 })).rejects.toMatchObject({ kind: 'invalid_response' });
});

test('distingue duplicado, moderación, indisponibilidad y otros HTTP', () => {
  const error = (status: number, code: string, fields?: unknown) => backendHttpError(status, { status, code, correlationId: 'req-fixture', message: 'fixture', rejectedFields: fields });
  expect(reviewFailure(error(409, 'REVIEW_ALREADY_EXISTS'))).toEqual({ duplicate: true });
  expect(reviewFailure(error(422, 'CONTENT_MODERATION_REJECTED', [{ field: 'comment', message: 'Corrige el comentario.' }]))).toEqual({ comment: 'Corrige el comentario.' });
  expect(reviewFailure(error(503, 'TEXT_MODERATION_UNAVAILABLE')).message).toMatch(/revisar/);
  expect(reviewFailure(error(422, 'IMAGE_NOT_APPROVED'))).toEqual({});
  expect(reviewFailure(error(401, 'UNAUTHORIZED'))).toEqual({});
});

test('Mis reseñas usa Bearer sin sellerId y conserva métricas nulas', async () => {
  const page = { items: [], page: 1, pageSize: 20, totalCount: 0, averageRating: null, ratingBreakdown: { one: 0, two: 0, three: 0, four: 0, five: 0 } };
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue(response(page));
  await expect(reviewService.mine('seller-fixture')).resolves.toEqual(page);
  expect(request).toHaveBeenCalledWith('/api/v1/sellers/me/reviews', expect.objectContaining({ token: 'seller-fixture', query: { page: 1, pageSize: 20 } }));
});
