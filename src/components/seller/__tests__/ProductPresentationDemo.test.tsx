import { act, fireEvent, render } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { DescriptionDemo, ModerationDemo } from '../ProductPresentationDemo';
import { suggestDemoDescription } from '@/utils/presentationDemo';

afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test.each([['rechazo', 'Fotografía rechazada'], ['error', 'Error al analizar']])('muestra %s de la moderación como simulación aislada', async (scenario, expected) => {
  jest.useFakeTimers();
  const view = await render(<ModerationDemo />);
  await fireEvent.press(view.getByText(`Simular ${scenario}`));
  expect(view.getByText(/Analizando fotografía/)).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(900); });
  expect(view.getByText(`${expected} (demo)`)).toBeTruthy();
});

test('las plantillas usan solo datos proporcionados y aplican el límite UTF-16 y las validaciones', () => {
  const text = suggestDemoDescription('Enchiladas verdes', 'Comida', 'Cuatro piezas, con pollo');
  expect(text).toContain('Cuatro piezas, con pollo');
  expect(text).not.toMatch(/queso|crema|gluten|MXN/);
  expect(suggestDemoDescription('Enchiladas verdes', 'Comida', 'Cuatro piezas, con pollo', 1)).not.toBe(text);
  expect(() => suggestDemoDescription('Enchiladas', 'Comida', '😀'.repeat(249))).toThrow();
  expect(() => suggestDemoDescription('Enchiladas', 'Comida', '<b>pollo</b>')).toThrow();
  expect(() => suggestDemoDescription('Enchiladas', '', 'pollo')).toThrow();
});

test('no cambia la descripción existente antes de confirmar', async () => {
  const apply = jest.fn();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const view = await render(<DescriptionDemo name="Enchiladas verdes" category="Comida" description="Texto original" disabled={false} onUse={apply} />);
  await fireEvent.changeText(view.getByPlaceholderText('Ej. Cuatro piezas, con pollo'), 'Con pollo');
  await fireEvent.press(view.getByText('Sugerir descripción (demo)'));
  await fireEvent.press(view.getByText('Usar sugerencia'));
  expect(apply).not.toHaveBeenCalled();
  await act(async () => { alert.mock.calls[0][2]?.find((button) => button.text === 'Reemplazar')?.onPress?.(); });
  expect(apply).toHaveBeenCalledWith(expect.stringContaining('Con pollo'));
});
