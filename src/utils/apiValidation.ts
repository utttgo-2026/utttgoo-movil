import { ApiError } from '@/services/api/errors';
import type { AdminUsersQuery, SellerActivationRequest, SellerPatch, UserPatch } from '@/types/api';

export const formLimits = { email: 254, personalName: 100, businessName: 100, businessDescription: 500, personalPhone: 16, businessPhone: 32 } as const;
export const catalogSearchMax = 100;
export const orderNotesMax = 250;
export const validOtp = (value: unknown): value is string => typeof value === 'string' && value.length === 6 && !/[^0-9]/.test(value);

export function catalogSearch(value: string): string {
  return value === '' ? '' : boundedText(value, 0, catalogSearchMax, 'Búsqueda');
}

export function filterPrice(value: string): number | undefined {
  const text = value.trim();
  if (!hasTextControls(value) && !text) return undefined;
  const number = Number(text.replace(',', '.'));
  if (hasTextControls(value) || !/^\d+(?:[.,]\d+)?$/.test(text) || !Number.isFinite(number) || number > 7.922816251426433e28) {
    throw new ApiError('validation', 'Ingresa un precio máximo decimal no negativo.');
  }
  return number;
}

export function fieldIssue(validate: () => unknown): string | undefined {
  try { validate(); } catch (error) {
    if (error instanceof ApiError && error.kind === 'validation') return error.message;
    throw error;
  }
}

export function hasTextControls(value: string, multiline = false): boolean {
  return /[\p{Cc}\p{Cf}\p{Cs}]/u.test(multiline ? value.replace(/[\t\r\n]/g, '') : value);
}

export function boundedText(value: unknown, min: number, max: number, label: string, multiline = false): string {
  if (typeof value !== 'string' || value.length > max || hasTextControls(value, multiline) || value.trim().length < min) {
    throw new ApiError('validation', `${label}: usa de ${min} a ${max} caracteres, sin caracteres de control.`);
  }
  return value.trim();
}

export function institutionalEmail(value: unknown): string {
  if (typeof value !== 'string' || value.length > formLimits.email || hasTextControls(value)) {
    throw new ApiError('validation', 'Utiliza un correo institucional válido @uttt.edu.mx (máximo 254 caracteres).');
  }
  const email = value.trim().toLowerCase();
  if (!/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@uttt\.edu\.mx$/.test(email) ||
      email.split('@')[0].length > 64 || email.startsWith('.') || email.includes('..') || email.includes('.@')) {
    throw new ApiError('validation', 'Utiliza un correo institucional válido @uttt.edu.mx.');
  }
  return email;
}

export function recoveryEmail(value: unknown): string {
  if (typeof value !== 'string' || value.length > formLimits.email || hasTextControls(value)) {
    throw new ApiError('validation', 'Ingresa un correo electrónico válido (máximo 254 caracteres).');
  }
  const email = value.trim().toLowerCase();
  const [local, domain] = email.split('@');
  if (!local || !domain || local.length > 64 || domain.length > 253 ||
      email.split('@').length !== 2 || local.startsWith('.') || local.endsWith('.') ||
      local.includes('..') || domain.startsWith('.') || domain.endsWith('.') ||
      domain.includes('..') || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/i.test(email)) {
    throw new ApiError('validation', 'Ingresa un correo electrónico válido.');
  }
  return email;
}

export function recoveryPassword(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096 || !value.trim()) {
    throw new ApiError('validation', 'Ingresa una contraseña válida.');
  }
  return value;
}

export function registrationName(value: unknown): string {
  if (typeof value !== 'string' || value.length > 400 || /[\p{Cc}\p{Cf}]/u.test(value)) {
    throw new ApiError('validation', 'Ingresa un nombre de 2 a 100 caracteres sin caracteres de control.');
  }
  const name = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if ([...name].length < 2 || [...name].length > 100 || !/^[\p{L}\p{M} .’'\p{Pd}]+$/u.test(name) || !/\p{L}/u.test(name)) {
    throw new ApiError('validation', 'Ingresa un nombre de 2 a 100 caracteres: letras, espacios, apóstrofos, puntos o guiones.');
  }
  return name;
}

export function requiredText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new ApiError('validation', 'Completa los campos con texto válido.');
  }
  return value.trim();
}

export function requirePassword(value: unknown): string {
  // No transformar ni recortar credenciales; el proveedor decide la política efectiva.
  if (typeof value !== 'string' || value.length === 0) {
    throw new ApiError('validation', 'Ingresa tu contraseña.');
  }
  if (value.length > 4096) throw new ApiError('validation', 'La contraseña supera el límite de 4096 caracteres de la solicitud.');
  return value;
}

export const profileName = (value: unknown) => boundedText(value, 1, formLimits.personalName, 'Nombre completo');
export function profilePhone(value: unknown): string {
  const phone = boundedText(value, 10, formLimits.personalPhone, 'Teléfono personal');
  if (!/^\+?[0-9]{10,15}$/.test(phone)) throw new ApiError('validation', 'Ingresa un teléfono de 10 a 15 dígitos, con + opcional y sin espacios.');
  return phone;
}

export const businessFields = {
  storeName: (value: unknown) => boundedText(value, 1, formLimits.businessName, 'Nombre del negocio'),
  description: (value: unknown) => boundedText(value, 1, formLimits.businessDescription, 'Descripción', true),
  phone: (value: unknown) => boundedText(value, 3, formLimits.businessPhone, 'Teléfono de contacto'),
};

export function assertAllowedFields(value: object, allowed: readonly string[]): void {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some((key) => !allowed.includes(key))) {
    throw new ApiError('validation', 'La solicitud contiene campos no permitidos.');
  }
}

export function userPatchBody(patch: UserPatch): { [key: string]: string } {
  assertAllowedFields(patch, ['displayName', 'phone']);
  const body: { [key: string]: string } = {};
  if (patch.displayName !== undefined) {
    body.displayName = profileName(patch.displayName);
  }
  if (patch.phone !== undefined) {
    body.phone = profilePhone(patch.phone);
  }
  if (!Object.keys(body).length) throw new ApiError('validation', 'Indica al menos un campo para actualizar.');
  return body;
}

export function sellerBody(patch: SellerPatch, required = false): { [key: string]: string } {
  const fields: (keyof SellerActivationRequest)[] = ['storeName', 'description', 'phone'];
  assertAllowedFields(patch, fields);
  const body: { [key: string]: string } = {};
  for (const field of fields) {
    if (required || patch[field] !== undefined) body[field] = businessFields[field](patch[field]);
  }
  if (!Object.keys(body).length) throw new ApiError('validation', 'Indica al menos un campo para actualizar.');
  return body;
}

export function sellerProfilePatchBody(patch: SellerPatch) {
  return sellerBody(patch);
}

export function adminUsersQuery(query: AdminUsersQuery): Record<string, number> {
  assertAllowedFields(query, ['page', 'pageSize']);
  const result: Record<string, number> = {};
  for (const key of ['page', 'pageSize'] as const) {
    const value = query[key];
    if (value === undefined) continue;
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new ApiError('validation', 'La página y su tamaño deben ser enteros positivos.');
    }
    result[key] = value;
  }
  return result;
}

export function bearerToken(token: string): string {
  if (typeof token !== 'string' || !token || /\s/.test(token)) {
    throw new ApiError('unauthenticated', 'Se requiere una sesión válida.');
  }
  return token;
}
