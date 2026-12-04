import { render } from '@testing-library/react-native';

import SplashScreen from '../index';

const mockReplace = jest.fn();
let mockStatus: 'restoring' | 'anonymous' | 'authenticated' | 'blocked' = 'restoring';

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ status: mockStatus }) }));
jest.mock('@/components', () => ({
  AppText: 'Text',
  BrandLogo: 'View',
  Screen: 'View',
}));

describe('bootstrap de la ruta raíz', () => {
  beforeEach(() => {
    mockStatus = 'restoring';
    mockReplace.mockReset();
  });

  test('sesión válida selecciona buyer solo después de completar hydration', async () => {
    const view = await render(<SplashScreen />);
    expect(mockReplace).not.toHaveBeenCalled();

    mockStatus = 'authenticated';
    await view.rerender(<SplashScreen />);

    expect(mockReplace).toHaveBeenCalledWith('/buyer');
  });

  test('sesión anónima o bloqueada termina en login sin delay', async () => {
    const view = await render(<SplashScreen />);
    mockStatus = 'anonymous';
    await view.rerender(<SplashScreen />);
    mockStatus = 'blocked';
    await view.rerender(<SplashScreen />);

    expect(mockReplace).toHaveBeenNthCalledWith(1, '/login');
    expect(mockReplace).toHaveBeenNthCalledWith(2, '/login');
  });
});
