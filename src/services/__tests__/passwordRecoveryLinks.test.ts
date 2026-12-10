import {
  clearPasswordRecovery,
  getPasswordRecoverySnapshot,
  getPasswordRecoveryToken,
  handlePasswordRecoveryLink,
  parsePasswordRecoveryLink,
  resetPasswordRecoveryForTests,
} from '../passwordRecovery';

describe('Deep links de recuperación', () => {
  beforeEach(() => resetPasswordRecoveryForTests());
  afterEach(() => clearPasswordRecovery());

  test('acepta el esquema y ruta autorizados con type=recovery', () => {
    expect(parsePasswordRecoveryLink('uttgo://reset-password#access_token=synthetic-token&type=recovery&expires_in=3600')).toEqual({
      kind: 'ready', accessToken: 'synthetic-token',
    });
  });

  test('acepta URL con path absoluto equivalente, pero no recomienda cambiar el redirect canónico', () => {
    expect(parsePasswordRecoveryLink('uttgo:///reset-password#access_token=token&type=recovery')).toEqual({
      kind: 'ready', accessToken: 'token',
    });
  });

  test.each([
    'exp+uttt-go://reset-password#access_token=token&type=recovery',
    'https://example.test/reset-password#access_token=token&type=recovery',
    'uttgo://other#access_token=token&type=recovery',
    'uttgo://reset-password?access_token=token#type=recovery',
    'uttgo://reset-password#access_token=token&type=signup',
    'uttgo://reset-password#type=recovery',
    'uttgo://reset-password#access_token=&type=recovery',
    'not a url',
  ])('rechaza enlace no autorizado o incompleto: %s', (url) => {
    expect(parsePasswordRecoveryLink(url)).toEqual({ kind: 'invalid' });
  });

  test('clasifica un enlace de Supabase expirado sin conservar tokens', () => {
    expect(parsePasswordRecoveryLink('uttgo://reset-password#error=access_denied&error_code=otp_expired')).toEqual({ kind: 'expired' });
    handlePasswordRecoveryLink('uttgo://reset-password#error=access_denied&error_code=otp_expired');
    expect(getPasswordRecoverySnapshot()).toEqual({ status: 'expired' });
    expect(getPasswordRecoveryToken()).toBeUndefined();
  });

  test('rechaza parámetros críticos duplicados y no persiste el refresh token', () => {
    expect(parsePasswordRecoveryLink('uttgo://reset-password#access_token=one&access_token=two&type=recovery')).toEqual({ kind: 'invalid' });
    expect(parsePasswordRecoveryLink('uttgo://reset-password#access_token=token&type=recovery&refresh_token=ignored')).toEqual({
      kind: 'ready', accessToken: 'token',
    });
    handlePasswordRecoveryLink('uttgo://reset-password#access_token=token&type=recovery&refresh_token=ignored');
    expect(getPasswordRecoveryToken()).toBe('token');
  });

  test('procesa el mismo enlace una sola vez y limpia el token en memoria', () => {
    const url = 'uttgo://reset-password#access_token=token&type=recovery';
    expect(handlePasswordRecoveryLink(url)).toBe(true);
    expect(handlePasswordRecoveryLink(url)).toBe(false);
    expect(getPasswordRecoveryToken()).toBe('token');
    clearPasswordRecovery();
    expect(getPasswordRecoverySnapshot()).toEqual({ status: 'idle' });
    expect(getPasswordRecoveryToken()).toBeUndefined();
  });
});
