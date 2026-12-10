import { fireEvent, render } from '@testing-library/react-native';

import ForgotPasswordScreen from '@/app/(auth)/forgot-password';
import LoginScreen from '@/app/(auth)/login';
import RegisterScreen from '@/app/(auth)/register';
import PrivacyNoticeScreen from '@/app/privacy-notice';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ status: 'anonymous', login: mockLogin, register: mockRegister }) }));

const mockLogin = jest.fn();
const mockRegister = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn();
const mockReplace = jest.fn();
const mockRouter = { push: mockPush, back: mockBack, canGoBack: mockCanGoBack, replace: mockReplace };

jest.mock('expo-router', () => ({
  useFocusEffect: () => undefined,
  usePathname: () => '/privacy-notice',
  useRouter: () => mockRouter,
}));

beforeEach(() => { jest.clearAllMocks(); mockCanGoBack.mockReturnValue(true); });

test.each([LoginScreen, RegisterScreen])('%p enlaza al aviso antes de autenticarse o enviar el registro', async (Entry) => {
  const view = await render(<Entry />);
  await fireEvent.press(view.getByRole('button', { name: 'Aviso de Privacidad' }));
  expect(mockPush).toHaveBeenCalledWith('/privacy-notice');
  expect(view.queryByText(/Al continuar aceptas/)).toBeNull();
  expect(mockLogin).not.toHaveBeenCalled();
  expect(mockRegister).not.toHaveBeenCalled();
});

test.each([true, false])('aviso público sin documento ficticio, con historial=%s', async (hasHistory) => {
  mockCanGoBack.mockReturnValue(hasHistory);
  const view = await render(<PrivacyNoticeScreen />);
  expect(view.getByText('Aviso de Privacidad')).toBeOnTheScreen();
  expect(view.getByRole('header', { name: 'Documento no disponible' })).toBeOnTheScreen();
  expect(view.queryByRole('link')).toBeNull();
  expect(view.queryByText(/Última actualización/)).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Volver' }));
  if (hasHistory) {
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  } else expect(mockReplace).toHaveBeenCalledWith('/welcome');
});

test('Login abre el estado de recuperación bloqueado; no solicita correo ni simula el envío', async () => {
  const login = await render(<LoginScreen />);
  await fireEvent.press(login.getByRole('button', { name: '¿Olvidaste tu contraseña?' }));
  expect(mockPush).toHaveBeenCalledWith('/forgot-password');
  await login.unmount();

  const recovery = await render(<ForgotPasswordScreen />);
  expect(recovery.getByRole('header', { name: 'Recuperación no disponible' })).toBeOnTheScreen();
  expect(recovery.queryByPlaceholderText('matricula@uttt.edu.mx')).toBeNull();
  expect(recovery.queryByRole('button', { name: 'Enviar enlace' })).toBeNull();
  await fireEvent.press(recovery.getByRole('button', { name: 'Volver a iniciar sesión' }));
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(mockLogin).not.toHaveBeenCalled();
});
