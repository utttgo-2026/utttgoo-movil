import { authService } from '../authService';
import { httpClient } from '../httpClient';
import { recoveryEmail, recoveryPassword } from '@/utils/apiValidation';

describe('Recuperación de contraseña: contrato ENVER', () => {
  const request = jest.spyOn(httpClient, 'request');

  beforeEach(() => {
    request.mockResolvedValue({ status: 200, headers: {}, data: { message: 'fixture' } });
  });

  afterEach(() => request.mockReset());
  afterAll(() => request.mockRestore());

  test('forgot-password normaliza el correo, no agrega Bearer y usa el cuerpo exacto', async () => {
    await authService.forgotPassword({ email: '  User@Example.COM ' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: { email: 'user@example.com' },
      expectedStatuses: [200],
    });
  });

  test('reset-password usa solo accessToken y newPassword, sin token de sesión', async () => {
    await authService.resetPassword({ accessToken: 'synthetic.recovery.token', newPassword: 'New password 123!' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { accessToken: 'synthetic.recovery.token', newPassword: 'New password 123!' },
      expectedStatuses: [200],
    });
  });

  test('rechaza campos adicionales en ambos cuerpos', () => {
    expect(() => authService.forgotPassword({ email: 'user@example.com', extra: 'no' } as never)).toThrow();
    expect(() => authService.resetPassword({ accessToken: 'token', newPassword: 'password', refreshToken: 'no' } as never)).toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  test.each(['', 'not-an-email', 'user@@example.com', `${'a'.repeat(255)}@example.com`])('rechaza correo inválido: %s', (email) => {
    expect(() => recoveryEmail(email)).toThrow();
  });

  test.each(['', '   '])('rechaza contraseña vacía o solo espacios: %s', (password) => {
    expect(() => recoveryPassword(password)).toThrow();
  });

  test('permite correo no institucional y conserva exactamente la contraseña', () => {
    expect(recoveryEmail(' User@Example.com ')).toBe('user@example.com');
    const password = '  contraseña válida  ';
    expect(recoveryPassword(password)).toBe(password);
  });
});
