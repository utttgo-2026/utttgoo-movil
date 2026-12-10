import { act, fireEvent, render } from '@testing-library/react-native';
import RateOrder from '@/app/buyer/(private)/rate-order';
import PublicProfile from '@/app/buyer/seller-reputation';
import MyReviews from '@/app/seller/reviews';
import { reviewService } from '@/services/api/reviewService';

jest.setTimeout(20000);

const id = '507f1f77bcf86cd799439011';
let mockAccount = 'buyer';
let mockStatus = 'Delivered';
let mockEnabled = true;
const mockPublish = jest.fn();
const mockOwn = jest.fn();
jest.mock('@/config/reviews', () => ({ reviewsAvailable: () => mockEnabled }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/navigation/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ sellerId: '507f1f77bcf86cd799439011', orderId: '507f1f77bcf86cd799439011' }), useRouter: () => ({}),
  useFocusEffect: (fn: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(fn, [fn]) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true, user: { id: mockAccount }, role: 'seller', publishReview: mockPublish, ownReviews: mockOwn }) }));
jest.mock('@/hooks/useOrderViews', () => ({ useOrderDetails: () => ({ order: { orderId: '507f1f77bcf86cd799439011', buyerId: 'buyer', sellerId: '507f1f77bcf86cd799439011', status: mockStatus, hasReview: false, productName: 'Tacos', quantity: 1 } }) }));

beforeEach(() => {
  mockAccount = 'buyer'; mockStatus = 'Delivered'; mockEnabled = true; mockPublish.mockReset(); mockOwn.mockReset();
  jest.spyOn(reviewService, 'seller').mockImplementation(async (sellerId) => ({ sellerId, displayName: 'Cocina', isActive: true, ratingCount: 21, ratingAverage: 4.8 }));
  jest.spyOn(reviewService, 'list').mockImplementation(async (_id, page = 1) => ({ page, pageSize: 20, totalCount: 21, averageRating: 4.8,
    ratingBreakdown: { one: 1, two: 0, three: 0, four: 0, five: 20 }, items: [{ reviewId: id, productId: id, rating: 1, comment: `Comentario ${page}`, createdAt: '2026-12-09T00:00:00Z' }] }));
});
afterEach(() => jest.restoreAllMocks());

test('mantiene estrellas y comentario tras un rechazo y confirma al corregir', async () => {
  mockPublish.mockResolvedValueOnce({ success: false, reviewIssue: { comment: 'Corrige este comentario.' } }).mockResolvedValueOnce({ success: true });
  const view = await render(<RateOrder />);
  const button = () => view.getByRole('button', { name: 'Publicar reseña' });
  expect(button()).toBeDisabled();
  await fireEvent.press(view.getByRole('radio', { name: '1 estrella: Muy mala' }));
  await fireEvent.changeText(view.getByLabelText('Comentario (opcional)'), 'Texto de prueba');
  await fireEvent.press(button());
  expect(view.getByText('Corrige este comentario.')).toBeTruthy();
  expect(view.getByLabelText('Comentario (opcional)').props.value).toBe('Texto de prueba');
  expect(view.getByRole('radio', { name: '1 estrella: Muy mala', checked: true })).toBeTruthy();
  await fireEvent.changeText(view.getByLabelText('Comentario (opcional)'), 'No me gustó el sabor.');
  await fireEvent.press(button());
  expect(view.getByText(/Se recibió tu reseña/)).toBeTruthy();
  expect(mockPublish).toHaveBeenLastCalledWith(id, { rating: 1, comment: 'No me gustó el sabor.' }, expect.anything());
});

test('reporta duplicado sin inventar contenido; protege pedidos ajenos o no entregados', async () => {
  mockStatus = 'Ready';
  const view = await render(<RateOrder />);
  expect(view.queryByText('Publicar reseña')).toBeNull();
  mockStatus = 'Delivered'; mockAccount = 'other';
  await view.rerender(<RateOrder />);
  expect(view.queryByText('Publicar reseña')).toBeNull();
  mockAccount = 'buyer'; await view.rerender(<RateOrder />);
  mockPublish.mockResolvedValue({ success: false, reviewIssue: { duplicate: true } });
  await fireEvent.press(view.getByRole('radio', { name: '5 estrellas: Excelente' }));
  await fireEvent.press(view.getByText('Publicar reseña'));
  expect(view.getByText('Ya calificaste este pedido')).toBeTruthy();
});

test('cambio de cuenta aborta publicación y descarta la respuesta tardía', async () => {
  let finish!: (result: object) => void;
  mockPublish.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const view = await render(<RateOrder />);
  await fireEvent.press(view.getByRole('radio', { name: '5 estrellas: Excelente' }));
  await fireEvent.press(view.getByText('Publicar reseña'));
  const signal = mockPublish.mock.calls[0][2] as AbortSignal;
  mockAccount = 'other'; await view.rerender(<RateOrder />);
  expect(signal.aborted).toBe(true);
  await act(async () => finish({ success: true }));
  expect(view.queryByText(/Se recibió tu reseña/)).toBeNull();
});

test('perfil verifica existencia primero, usa promedio global y pagina', async () => {
  const view = await render(<PublicProfile />);
  expect(await view.findByText('Comentario 1')).toBeTruthy();
  expect(view.getByText('4.8 de 5')).toBeTruthy();
  expect(view.getByText('21 reseñas')).toBeTruthy();
  await fireEvent.press(view.getByText('Página siguiente'));
  expect(await view.findByText('Comentario 2')).toBeTruthy();
  expect(reviewService.seller).toHaveBeenCalledWith(id, expect.anything());
  expect(reviewService.list).toHaveBeenLastCalledWith(id, 2, 20, expect.anything());
});

test('Seller usa la consulta privada y representa una métrica nula', async () => {
  mockOwn.mockResolvedValue({ success: true, data: { items: [], page: 1, pageSize: 20, totalCount: 0, averageRating: null, ratingBreakdown: { one: 0, two: 0, three: 0, four: 0, five: 0 } } });
  const view = await render(<MyReviews />);
  expect(await view.findByText('Sin calificaciones todavía')).toBeTruthy();
  expect(mockOwn).toHaveBeenCalledWith(1, expect.anything());
  expect(reviewService.list).not.toHaveBeenCalled();
});

test('rutas directas no consultan con el bloqueo activo', async () => {
  mockEnabled = false;
  await render(<><PublicProfile /><RateOrder /><MyReviews /></>);
  expect(reviewService.seller).not.toHaveBeenCalled();
  expect(mockOwn).not.toHaveBeenCalled();
});
