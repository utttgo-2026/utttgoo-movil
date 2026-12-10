import { act, fireEvent, render } from '@testing-library/react-native';
import { ProductDescriptionAssistant } from '../ProductDescriptionAssistant';

const mockSuggest = jest.fn();
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ suggestProductDescription: mockSuggest }) }));
jest.mock('expo-router', () => ({ useFocusEffect: (fn: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(fn, [fn]) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
const suggestion = (value: string) => ({ success: true, data: { suggestedDescription: value, model: 'fixture', generatedAt: '2026-12-08T12:00:00Z' } });
beforeEach(() => mockSuggest.mockReset());

test('solo aplica texto tras edición y aceptación explícita', async () => {
  const onUse = jest.fn();
  mockSuggest.mockResolvedValue(suggestion('x'.repeat(501)));
  const view = await render(<ProductDescriptionAssistant name="Tacos" ingredients={['Maíz']} onUse={onUse} />);
  await fireEvent.press(view.getByRole('button', { name: 'Generar descripción' }));
  expect(mockSuggest.mock.calls[0][0]).toEqual({ name: 'Tacos', ingredients: ['Maíz'], tone: 'friendly' });
  expect(view.getByLabelText('Descripción sugerida').props.value).toHaveLength(501);
  expect(view.getByRole('button', { name: 'Usar descripción' })).toBeDisabled();
  expect(onUse).not.toHaveBeenCalled();
  await fireEvent.changeText(view.getByLabelText('Descripción sugerida'), 'Tacos de maíz');
  await fireEvent.press(view.getByRole('button', { name: 'Usar descripción' }));
  expect(onUse).toHaveBeenCalledWith('Tacos de maíz');
});

test('bloquea el doble envío y no acepta una respuesta tardía tras cancelar', async () => {
  let finish!: (value: ReturnType<typeof suggestion>) => void;
  mockSuggest.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const onUse = jest.fn();
  const view = await render(<ProductDescriptionAssistant name="Tacos" ingredients={[]} onUse={onUse} />);
  const generate = view.getByRole('button', { name: 'Generar descripción' });
  await fireEvent.press(generate);
  await fireEvent.press(generate);
  expect(mockSuggest).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getByRole('button', { name: 'Cancelar generación' }));
  expect(mockSuggest.mock.calls[0][1].aborted).toBe(true);
  await act(async () => finish(suggestion('Respuesta tardía')));
  expect(view.queryByLabelText('Descripción sugerida')).toBeNull();
  expect(onUse).not.toHaveBeenCalled();
});

test.each([['Neutral', 'neutral'], ['Conciso', 'concise']])('envía el tono %s y descarta sin sustituir la descripción', async (label, tone) => {
  const onUse = jest.fn();
  mockSuggest.mockResolvedValue(suggestion('Tacos de maíz'));
  const view = await render(<ProductDescriptionAssistant name="Tacos" ingredients={['Maíz']} onUse={onUse} />);
  await fireEvent.press(view.getByRole('button', { name: label }));
  await fireEvent.press(view.getByRole('button', { name: 'Generar descripción' }));
  expect(mockSuggest.mock.calls[0][0].tone).toBe(tone);
  await fireEvent.press(view.getByRole('button', { name: 'Descartar' }));
  expect(view.queryByLabelText('Descripción sugerida')).toBeNull();
  expect(onUse).not.toHaveBeenCalled();
});

test('un rechazo de salida oculta la sugerencia y permite regenerar sin cambiar la descripción original', async () => {
  const onUse = jest.fn();
  mockSuggest.mockResolvedValueOnce(suggestion('Sugerencia anterior')).mockResolvedValueOnce({
    success: false, status: 422, code: 'CONTENT_MODERATION_REJECTED', rejectedFields: [{ field: 'generatedDescription', message: 'Salida rechazada' }],
  }).mockResolvedValueOnce(suggestion('Pollo al horno'));
  const view = await render(<ProductDescriptionAssistant name="Pollo al horno" ingredients={['Pollo']} onUse={onUse} />);
  await fireEvent.press(view.getByText('Generar descripción'));
  await fireEvent.press(view.getByText('Regenerar'));
  expect(view.queryByLabelText('Descripción sugerida')).toBeNull();
  expect(view.getByText(/No pudimos generar una sugerencia que cumpla/)).toBeTruthy();
  expect(onUse).not.toHaveBeenCalled();
  await fireEvent.press(view.getByText('Generar descripción'));
  expect(view.getByLabelText('Descripción sugerida').props.value).toBe('Pollo al horno');
});
