import { act, renderHook } from '@testing-library/react-native';
import { mapTextIssues, useTextModeration } from '../useTextModeration';
import { backendHttpError } from '@/services/api/errors';
import { descriptionError } from '@/services/api/productDescriptionService';

const code = 'CONTENT_MODERATION_REJECTED';
const envelope = (status: number, code: string, rejectedFields: unknown = []) => ({ status, code, correlationId: 'req-abcdefghijklmnop', message: 'Error de prueba', rejectedFields });
const field = (field: string) => ({ field, message: `Corrige ${field}.` });
const refusal = (...fields: string[]) => backendHttpError(422, envelope(422, code, fields.map(field)));

test('decodifica varios errores y solo asigna campos e índices válidos del payload', () => {
  const fields = ['name', 'description', 'ingredients[1]', 'ingredients[-1]', 'ingredients[20]', 'ingredients[01]', 'generatedDescription', 'phone', 'storeName'].map(field);
  const error = backendHttpError(422, envelope(422, code, [...fields, null, { field: 'name', message: 42 }]));
  expect(error.rejectedFields).toEqual(fields);
  expect(mapTextIssues(error, { name: 'P.E.N.D.E.J.O', description: 'Fixture', ingredients: ['Queso', 'p3nd3j0'] }, () => true)).toEqual({
    name: field('name').message, description: field('description').message, 'ingredients[1]': field('ingredients[1]').message,
  });
  expect(mapTextIssues(error, { storeName: 'Cocina', description: 'Fixture' }, () => true)).toEqual({ storeName: field('storeName').message, description: field('description').message });
});

test('separa imagen no aprobada y ambos 503', () => {
  const image = backendHttpError(422, envelope(422, 'IMAGE_NOT_APPROVED', [field('name')]));
  expect(image.code).toBe('IMAGE_NOT_APPROVED');
  expect(image.rejectedFields).toBeUndefined();
  expect(mapTextIssues(image, { name: 'Tacos de lengua' }, () => true)).toEqual({});
  expect(backendHttpError(503, envelope(503, code)).code).toBeUndefined();
  expect(descriptionError(503, 'http', 'TEXT_MODERATION_UNAVAILABLE')).toMatch(/revisar el contenido/);
  expect(descriptionError(503, 'http', 'AI_DESCRIPTION_UNAVAILABLE')).toMatch(/asistente de IA/);
});

test('conserva errores de otros campos y reubica los ingredientes restantes al eliminar una fila', async () => {
  const view = await renderHook(() => useTextModeration(['name', 'description', 'ingredients']));
  const ingredients = ['Queso', 'Texto 1', 'Texto 2'];
  const report = view.result.current.begin({ name: 'Nombre', description: 'Descripción', ingredients });
  await act(async () => report(refusal('name', 'description', 'ingredients[1]', 'ingredients[2]')));
  await act(async () => view.result.current.change('name'));
  await act(async () => view.result.current.changeIngredients(ingredients, ['Queso', 'Texto 2'], 1));
  expect(view.result.current.issues).toEqual({ description: field('description').message, 'ingredients[1]': field('ingredients[2]').message });
});

test('ignora índices tardíos tras cambiar orden y descarta una respuesta de un formulario reiniciado', async () => {
  const view = await renderHook(() => useTextModeration(['name', 'ingredients']));
  const report = view.result.current.begin({ name: 'Tacos', ingredients: ['Queso', 'Texto'] });
  await act(async () => view.result.current.changeIngredients(['Queso', 'Texto'], ['Texto', 'Queso']));
  await act(async () => report(refusal('name', 'ingredients[1]')));
  expect(view.result.current.issues).toEqual({ name: field('name').message });
  await act(async () => view.result.current.reset());
  await act(async () => report(refusal('name')));
  expect(view.result.current.issues).toEqual({});
});
