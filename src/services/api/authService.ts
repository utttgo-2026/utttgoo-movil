import type { ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest } from '@/types/api';
import { assertAllowedFields, bearerToken, institutionalEmail, recoveryEmail, recoveryPassword, registrationName, requirePassword } from '@/utils/apiValidation';

import { httpClient } from './httpClient';

export function passwordLogin(input: LoginRequest, client = httpClient) {
  assertAllowedFields(input, ['email', 'password']);
  return client.request('/api/v1/auth/login', {
    method: 'POST',
    body: { email: institutionalEmail(input.email), password: requirePassword(input.password) },
    expectedStatuses: [200],
  });
}

export const authService = {
  login: (input: LoginRequest) => passwordLogin(input),
  refresh(refreshToken: string, origin: string) {
    return httpClient.request('/api/v1/auth/refresh', {
      method: 'POST', body: { refreshToken: bearerToken(refreshToken) }, expectedStatuses: [200], expectedOrigin: origin,
    });
  },
  register(input: RegisterRequest) {
    assertAllowedFields(input, ['email', 'password', 'displayName']);
    return httpClient.request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: institutionalEmail(input.email),
        password: requirePassword(input.password),
        displayName: registrationName(input.displayName),
      },
      // Current OpenAPI documents200; retain the previously agreed202 without inferring a session.
      expectedStatuses: [200, 202],
    });
  },
  forgotPassword(input: ForgotPasswordRequest) {
    assertAllowedFields(input, ['email']);
    return httpClient.request('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: { email: recoveryEmail(input.email) },
      expectedStatuses: [200],
    });
  },
  resetPassword(input: ResetPasswordRequest) {
    assertAllowedFields(input, ['accessToken', 'newPassword']);
    const accessToken = bearerToken(input.accessToken);
    return httpClient.request('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { accessToken, newPassword: recoveryPassword(input.newPassword) },
      expectedStatuses: [200],
    });
  },
  getMe(token: string) {
    return httpClient.request('/api/v1/auth/me', { token: bearerToken(token), expectedStatuses: [200] });
  },
  logout(token: string, origin?: string) {
    return httpClient.request('/api/v1/auth/logout', { method: 'POST', token: bearerToken(token), expectedStatuses: [204], expectedOrigin: origin });
  },
};
