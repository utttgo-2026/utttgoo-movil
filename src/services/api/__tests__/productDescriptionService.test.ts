import { ApiError, backendHttpError } from '../errors';
import { httpClient } from '../httpClient';
import { VERIFIED_API_ORIGIN } from '../config';
import { descriptionError, descriptionRequest, generateProductDescription } from '../productDescriptionService';

const body = { name: 'Tacos', ingredients: ['Maíz'], tone: 'friendly' as const };
const suggestion = { suggestedDescription: 'Tacos de maíz', model: 'fixture-model', generatedAt: '2026-12-08T11:14:25.6165421Z' };
afterEach(() => jest.restoreAllMocks());

test.each(['friendly', 'neutral', 'concise'] as const)('acepta el tono %s', (tone) => {
  expect(descriptionRequest({ ...body, tone })).toEqual({ ...body, tone });
});

test.each([{ ...body, name: '' }, { ...body, name: 'x'.repeat(121) }, { ...body, ingredients: Array(21).fill('Maíz') },
  { ...body, ingredients: ['x'.repeat(61)] }, { ...body, tone: 'unknown' as typeof body.tone }])('evita enviar un borrador inválido', async (input) => {
  const request = jest.spyOn(httpClient, 'request');
  await expect(generateProductDescription('fixture.jwt', input)).rejects.toMatchObject({ kind: 'validation' });
  expect(request).not.toHaveBeenCalled();
});

test('envía solo los campos acordados y conserva una sugerencia larga editable', async () => {
  const long = { ...suggestion, suggestedDescription: 'a'.repeat(501) };
  const request = jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 200, headers: {}, data: long });
  const { signal } = new AbortController();
  await expect(generateProductDescription('fixture.jwt', body, signal)).resolves.toEqual(long);
  expect(request).toHaveBeenCalledWith('/api/v1/products/generate-description', { token: 'fixture.jwt', method: 'POST', body, signal, timeoutMs: 12000, expectedStatuses: [200], expectedOrigin: VERIFIED_API_ORIGIN });
});

test('rechaza una respuesta sin los tres campos válidos', async () => {
  jest.spyOn(httpClient, 'request').mockResolvedValue({ status: 200, headers: {}, data: { ...suggestion, generatedAt: 'invalid' } });
  await expect(generateProductDescription('fixture.jwt', body)).rejects.toMatchObject({ kind: 'invalid_response' });
});

test.each([[400, 'INVALID_REQUEST'], [400, 'VALIDATION_ERROR'], [401, 'UNAUTHORIZED'], [403, 'SELLER_ROLE_REQUIRED'], [429, 'RATE_LIMITED'], [503, 'AI_DESCRIPTION_UNAVAILABLE']] as const)
('conserva HTTP %s sin repetir ni exponer mensajes crudos (%s)', async (status, code) => {
  const failure = backendHttpError(status, { status, code, correlationId: 'fixture', message: 'private-provider-text' });
  const request = jest.spyOn(httpClient, 'request').mockRejectedValue(failure);
  await expect(generateProductDescription('fixture.jwt', body)).rejects.toBe(failure);
  expect(descriptionError(failure.status)).not.toContain('private-provider-text');
  expect(request).toHaveBeenCalledTimes(1);
});

test.each(['cancelled', 'timeout'] as const)('no repite una generación tras %s', async (kind) => {
  const request = jest.spyOn(httpClient, 'request').mockRejectedValue(new ApiError(kind, 'fixture'));
  await expect(generateProductDescription('fixture.jwt', body)).rejects.toMatchObject({ kind });
  expect(request).toHaveBeenCalledTimes(1);
});
