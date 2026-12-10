import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import Draft from '@/app/seller/product-draft';

const assetId = '507f1f77bcf86cd799439011';
const mockOperation = jest.fn();
const mockCreate = jest.fn();
const mockSeller = jest.fn();
const mockPhoto = jest.fn();
let mockAccount = 'seller-fixture';
let mockRevision = 1;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { id: mockAccount }, productPhotoSessionRevision: mockRevision, role: 'seller', consultSeller: mockSeller, productPhotoOperation: mockOperation, createProduct: mockCreate }) }));
jest.mock('@/services/productPhoto', () => ({ selectProductPhoto: () => mockPhoto() }));
jest.mock('@/services/api/categoryService', () => ({ categoryService: { getAll: async () => [{ id: 'category-fixture', name: 'Comida preparada', sortOrder: 1 }] } }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('@/navigation/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), useFocusEffect: (fn: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(fn, [fn]) }));

async function fill(view: Awaited<ReturnType<typeof render>>) {
  await waitFor(() => expect(view.getByText('Comida preparada')).toBeTruthy());
  await act(async () => {
    await fireEvent.changeText(view.getByLabelText('Nombre del alimento'), 'Tacos de piña');
    await fireEvent.changeText(view.getByLabelText('Descripción del alimento'), 'Con maíz y limón');
    await fireEvent.changeText(view.getByLabelText('Precio MXN'), '25');
    await fireEvent.press(view.getByText('Comida preparada'));
  });
  await fireEvent.press(view.getByRole('button', { name: 'Elegir de galería' }));
  expect(await view.findByLabelText('Vista previa de fotografía')).toBeTruthy();
}
describe('Pantalla de circuito real con sesión simulada, nunca AWS', () => {
  const previousReal = process.env.EXPO_PUBLIC_MEDIA_REAL;
  const previousDemo = process.env.EXPO_PUBLIC_MEDIA_DEMO;
  beforeEach(() => {
    jest.clearAllMocks();
    // clearAllMocks does not discard unconsumed mockResolvedValueOnce responses.
    mockOperation.mockReset();
    mockCreate.mockReset();
    mockAccount = 'seller-fixture'; mockRevision = 1;
    process.env.EXPO_PUBLIC_MEDIA_REAL = 'controlled'; process.env.EXPO_PUBLIC_MEDIA_DEMO = '';
    mockSeller.mockResolvedValue({ success: true, kind: 'active', status: 200, roleSynced: true, received: false, uncertain: false, seller: { sellerId: 'fixture' } });
    mockPhoto.mockResolvedValue({ uri: 'file:///fixture.jpg', mimeType: 'image/jpeg', size: 4, width: 100, height: 100 });
    mockCreate.mockResolvedValue({ success: true, data: { id: 'product-fixture', status: 'Active' } });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    if (previousReal === undefined) delete process.env.EXPO_PUBLIC_MEDIA_REAL; else process.env.EXPO_PUBLIC_MEDIA_REAL = previousReal;
    if (previousDemo === undefined) delete process.env.EXPO_PUBLIC_MEDIA_DEMO; else process.env.EXPO_PUBLIC_MEDIA_DEMO = previousDemo;
  });
  test('subida y Approved habilitan producto con mediaAssetId; fallo comercial conserva formulario', async () => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    mockCreate.mockResolvedValueOnce({ success: false, error: 'CATALOG_UNAVAILABLE fixture' });
    const view = await render(<Draft />); await fill(view);
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    expect(view.getByText('Sube la fotografía antes de publicar.')).toBeTruthy();
    expect(view.queryByText(/La publicación con imagen permanece bloqueada/)).toBeNull();
    expect(mockOperation).not.toHaveBeenCalled();
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await waitFor(() => expect(view.getByRole('button', { name: 'Publicar alimento' })).not.toBeDisabled());
    expect(view.getByText('Fotografía aprobada')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Publicar alimento' }));
    const scope = mockOperation.mock.calls[0][1];
    expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ mediaAssetId: assetId, name: 'Tacos de piña' }), scope);
    expect(mockOperation.mock.calls[1][1]).toBe(scope);
    expect(view.getByLabelText('Nombre del alimento').props.value).toBe('Tacos de piña');
    expect(view.getByText('No pudimos cargar tus alimentos. Intenta más tarde.')).toBeTruthy();
    expect(view.queryByText(/CATALOG_UNAVAILABLE|media-gate|PRUEBA REAL|S3|Approved|EXPO_PUBLIC/)).toBeNull();
    expect(mockOperation.mock.calls.map((args) => args[0])).toEqual(['upload', 'confirm']);
  });
  test('POST incierto conserva Approved y bloquea botón sin permitir doble envío', async () => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    mockCreate.mockResolvedValueOnce({ success: false, error: 'CATALOG_UNAVAILABLE', reason: 'uncertain' });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await waitFor(() => expect(view.getByRole('button', { name: 'Publicar alimento' })).not.toBeDisabled());
    await fireEvent.press(view.getByRole('button', { name: 'Publicar alimento' }));
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    expect(view.getByLabelText('Nombre del alimento').props.value).toBe('Tacos de piña');
    expect(view.getByText('Fotografía aprobada')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Publicar alimento' }));
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(view.getByRole('button', { name: 'Revisar mis alimentos' })).toBeTruthy();
  });
  test('timeout de confirmación exige consultar antes de ofrecer confirmación manual', async () => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: false, error: 'Confirmación sin respuesta' })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await waitFor(() => expect(view.getByText('No se pudo completar la revisión. Consulta la fotografía de nuevo o elige otra imagen.')).toBeTruthy());
    expect(view.queryByRole('button', { name: 'Reintentar revisión' })).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Consultar fotografía' }));
    await fireEvent.press(await view.findByRole('button', { name: 'Reintentar revisión' }));
    await waitFor(() => expect(view.getByRole('button', { name: 'Publicar alimento' })).not.toBeDisabled());
    expect(mockOperation.mock.calls.map((args) => args[0])).toEqual(['upload', 'confirm', 'status', 'confirm']);
  });
  test.each(['Rejected', 'ProcessingFailed'])('%s no crea un producto ni borra los datos comerciales', async (status) => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status } });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await waitFor(() => expect(view.getByText(status === 'Rejected' ? 'Fotografía rechazada. Selecciona otra imagen de tu alimento.' : 'No se pudo completar la revisión. Puedes consultar de nuevo o elegir otra imagen.')).toBeTruthy());
    expect(view.queryByText(status)).toBeNull();
    expect(view.getByRole('button', { name: 'Cambiar desde galería' })).not.toBeDisabled();
    expect(view.getByRole('button', { name: 'Quitar fotografía' })).not.toBeDisabled();
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled(); expect(mockCreate).not.toHaveBeenCalled();
    expect(view.getByLabelText('Nombre del alimento').props.value).toBe('Tacos de piña');
  });
  test('PendingModeration limita polling a tres lecturas y conserva opción de consulta explícita', async () => {
    jest.useFakeTimers();
    try {
      mockOperation.mockResolvedValue({ success: true, data: { mediaAssetId: assetId, status: 'PendingModeration' } });
      const view = await render(<Draft />); await fill(view);
      await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
      await waitFor(() => expect(mockOperation.mock.calls.map(([op]) => op)).toEqual(['upload', 'confirm']));
      await act(async () => { await jest.advanceTimersByTimeAsync(6500); });
      expect(mockOperation.mock.calls.map((args) => args[0])).toEqual(['upload', 'confirm', 'status', 'status', 'status']);
      expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
      expect(view.getByText('Fotografía en revisión…')).toBeTruthy();
      expect(view.queryByText(/PendingUpload|PendingModeration|Approved|Rekognition|AWS|media-gate/)).toBeNull();
      expect(view.getByRole('button', { name: 'Consultar fotografía' })).not.toBeDisabled();
      await act(async () => { await jest.advanceTimersByTimeAsync(30000); });
      expect(mockOperation).toHaveBeenCalledTimes(5); expect(mockCreate).not.toHaveBeenCalled();
    } finally { jest.useRealTimers(); }
  });
  test('cancelar la consulta libera el formulario y conserva el asset para consultar sin otro PUT', async () => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockImplementationOnce((_op, _scope, _photo, _onStart, signal: AbortSignal) => new Promise((resolve) => {
        signal.addEventListener('abort', () => resolve({ success: false, error: 'Cancelado' }), { once: true });
      }))
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await fireEvent.press(view.getByRole('button', { name: 'Cancelar consulta' }));
    await waitFor(() => expect(view.getByRole('button', { name: 'Consultar fotografía' })).not.toBeDisabled());
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    await fireEvent.press(view.getByRole('button', { name: 'Consultar fotografía' }));
    await waitFor(() => expect(view.getByRole('button', { name: 'Publicar alimento' })).not.toBeDisabled());
    expect(mockOperation.mock.calls.map(([operation]) => operation)).toEqual(['upload', 'confirm', 'status']);
    expect(mockCreate).not.toHaveBeenCalled();
  });
  test('controlled deshabilitado explica bloqueo y permite quitar foto sin invocar Media', async () => {
    delete process.env.EXPO_PUBLIC_MEDIA_REAL;
    const view = await render(<Draft />); await fill(view);
    expect(view.getByText('No puedes subir fotografías en este momento. Puedes publicar sin fotografía.')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Subir fotografía' })).toBeNull();
    expect(mockOperation).not.toHaveBeenCalled();
    await fireEvent.press(view.getByRole('button', { name: 'Quitar fotografía' }));
    await fireEvent.press(view.getByRole('button', { name: 'Publicar alimento' }));
    expect(mockCreate).toHaveBeenCalledWith(expect.not.objectContaining({ mediaAssetId: expect.anything() }));
  });
  test.each(['invalid', '507f1f77bcf86cd799439012'])('Approved con identificador %s que no corresponde no habilita publicación', async (wrongId) => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: wrongId, status: 'Approved' } });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    expect(await view.findByText('No se pudo completar la revisión. Consulta la fotografía de nuevo o elige otra imagen.')).toBeTruthy();
    expect(view.queryByText('Fotografía aprobada')).toBeNull();
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    expect(mockCreate).not.toHaveBeenCalled();
  });
  test('subida visible sin diagnóstico y recibo confirmado sin IDs; crear otro reinicia fotografía', async () => {
    let finish!: (result: object) => void;
    mockOperation.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    expect(await view.findByText('Preparando fotografía…')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    expect(view.queryByText(/AWS|S3|Approved|media-gate|controlled|EXPO_PUBLIC|upload-url|HTTP/)).toBeNull();
    await act(async () => { finish({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } }); });
    expect(view.getByText('Fotografía aprobada')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Consultar fotografía' })).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Publicar alimento' }));
    expect(view.getByText('¡Alimento publicado!')).toBeTruthy();
    expect(view.queryByText(/product-fixture|Active|507f1f77|AWS/)).toBeNull();
    expect(view.getByRole('button', { name: 'Ver mis alimentos' })).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Crear otro alimento' }));
    expect(view.queryByLabelText('Vista previa de fotografía')).toBeNull();
    expect(view.getByLabelText('Nombre del alimento').props.value).toBe('');
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });
  test('la APK permite subir sin flag de desarrollo, pero no publicar antes de Approved', async () => {
    jest.replaceProperty(globalThis as typeof globalThis & { __DEV__: boolean }, '__DEV__', false);
    const view = await render(<Draft />); await fill(view);
    expect(view.getByRole('button', { name: 'Subir fotografía' })).not.toBeDisabled();
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeDisabled();
    expect(mockOperation).not.toHaveBeenCalled();
  });
  test('422 de texto y 503 de revisión conservan foto aprobada y habilitan publicar tras corregir', async () => {
    mockOperation.mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'Approved' } });
    mockCreate.mockResolvedValueOnce({ success: false, status: 422, code: 'CONTENT_MODERATION_REJECTED', error: 'Revisa los campos marcados.',
      rejectedFields: [{ field: 'name', message: 'Corrige el nombre.' }, { field: 'ingredients[1]', message: 'Corrige el segundo ingrediente.' }] })
      .mockResolvedValueOnce({ success: false, status: 503, code: 'TEXT_MODERATION_UNAVAILABLE', error: 'No pudimos revisar el contenido en este momento.' });
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByText('Agregar ingrediente'));
    await fireEvent.changeText(view.getByLabelText('Ingrediente 1'), 'Queso');
    await fireEvent.press(view.getByText('Agregar ingrediente'));
    await fireEvent.changeText(view.getByLabelText('Ingrediente 2'), 'p3nd3j0');
    await fireEvent.press(view.getByText('Subir fotografía'));
    await fireEvent.press(view.getByText('Publicar alimento'));
    expect(view.getByText('Corrige el nombre.')).toBeTruthy();
    expect(view.getByText('Corrige el segundo ingrediente.')).toBeTruthy();
    expect(view.getByLabelText('Descripción del alimento').props.value).toBe('Con maíz y limón');
    expect(view.getByText('Fotografía aprobada')).toBeTruthy();
    await fireEvent.changeText(view.getByLabelText('Nombre del alimento'), 'Tacos de lengua');
    expect(view.queryByText('Corrige el nombre.')).toBeNull();
    expect(view.getByText('Corrige el segundo ingrediente.')).toBeTruthy();
    await fireEvent.changeText(view.getByLabelText('Ingrediente 2'), 'Chile');
    await fireEvent.press(view.getByText('Publicar alimento'));
    expect(view.getByText('No pudimos revisar el contenido en este momento.')).toBeTruthy();
    expect(view.getByText('Fotografía aprobada')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Publicar alimento' })).toBeEnabled();
    expect(mockCreate.mock.calls[1][0]).toMatchObject({ ingredients: ['Queso', 'Chile'], mediaAssetId: assetId });
    expect(mockCreate.mock.calls[1][1]).toBe(mockCreate.mock.calls[0][1]);
  });
  test('falla antes del PUT y luego queda incierto: conserva campos y solo consulta el intento', async () => {
    mockOperation.mockResolvedValueOnce({ success: false, error: 'network' })
      .mockResolvedValueOnce({ success: false, error: 'network', reason: 'uncertain' })
      .mockResolvedValueOnce({ success: false, error: 'network' })
      .mockResolvedValueOnce({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } });
    const view = await render(<Draft />); await fill(view);
    const button = (name: string) => view.getByRole('button', { name });
    await fireEvent.press(button('Subir fotografía'));
    expect(await view.findByText(/No se inició el envío/)).toBeTruthy();
    expect(mockOperation).toHaveBeenCalledTimes(1);
    await fireEvent.press(button('Subir fotografía'));
    expect(await view.findByText(/No pudimos confirmar si se subió/)).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Subir fotografía' })).toBeNull();
    await fireEvent.press(button('Consultar fotografía'));
    expect(await view.findByText(/No se pudo completar la revisión/)).toBeTruthy();
    await fireEvent.press(button('Consultar fotografía'));
    expect(await view.findByText(/La subida sigue sin confirmarse/)).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Reintentar revisión' })).toBeNull();
    expect(button('Publicar alimento')).toBeDisabled();
    expect(view.getByLabelText('Nombre del alimento').props.value).toBe('Tacos de piña');
    expect(view.getByLabelText('Descripción del alimento').props.value).toBe('Con maíz y limón');
    expect(view.getByLabelText('Precio MXN').props.value).toBe('25');
    expect(view.getByLabelText('Vista previa de fotografía')).toBeTruthy();
    expect(mockOperation.mock.calls.map(([op]) => op)).toEqual(['upload', 'upload', 'status', 'status']);
    for (const [, scope] of mockOperation.mock.calls) expect(scope).toBe(mockOperation.mock.calls[0][1]);
  });
  test('un cambio de sesión descarta el borrador anterior y no confirma un PUT tardío', async () => {
    let finish!: (result: object) => void;
    mockOperation.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const view = await render(<Draft />); await fill(view);
    await fireEvent.press(view.getByRole('button', { name: 'Subir fotografía' }));
    await waitFor(() => expect(mockOperation.mock.calls.map(([op]) => op)).toEqual(['upload']));
    mockAccount = 'otra-cuenta'; ++mockRevision;
    await view.rerender(<Draft />);
    await act(async () => { finish({ success: true, data: { mediaAssetId: assetId, status: 'PendingUpload' } }); });
    await waitFor(() => expect(view.getByLabelText('Nombre del alimento').props.value).toBe(''));
    expect(view.queryByLabelText('Vista previa de fotografía')).toBeNull();
    expect(mockOperation.mock.calls.map(([op]) => op)).toEqual(['upload']);
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
