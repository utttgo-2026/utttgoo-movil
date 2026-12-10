import { ApiError } from '@/services/api/errors';
import type { SellerActivationRequest } from '@/types/api';
import { assertAllowedFields, boundedText, businessFields } from './apiValidation';
import { MAX_PRODUCT_IMAGE_BYTES } from './productImage';

export function sellerText(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string' || value.length > max * 2 || /[\p{Cc}\p{Cf}]/u.test(value)) {
    throw new ApiError('validation', `Usa texto válido de ${min} a ${max} caracteres, sin caracteres de control.`);
  }
  const normalized = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if ([...normalized].length < min || [...normalized].length > max) {
    throw new ApiError('validation', `Usa entre ${min} y ${max} caracteres.`);
  }
  return normalized;
}

export function activationBody(value: SellerActivationRequest): SellerActivationRequest {
  assertAllowedFields(value, ['storeName', 'description', 'phone']);
  return { storeName: businessFields.storeName(value.storeName), description: businessFields.description(value.description),
    phone: businessFields.phone(value.phone) };
}

export interface DraftImage { uri: string; mimeType: string; bytes: number; width: number; height: number }
export function validateDraftImage(image: DraftImage): DraftImage {
  assertAllowedFields(image, ['uri', 'mimeType', 'bytes', 'width', 'height']);
  if (typeof image.uri !== 'string' || !/^(file|content):\/\//.test(image.uri) || image.uri.length > 2048 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType) ||
      !Number.isSafeInteger(image.bytes) || image.bytes <= 0 || image.bytes > MAX_PRODUCT_IMAGE_BYTES ||
      !Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height) || image.width < 1 || image.height < 1 ||
      image.width > 6000 || image.height > 6000) throw new ApiError('validation', 'Imagen inválida: JPEG/PNG/WebP, hasta 4 MB y 6000 px por lado.');
  return { ...image };
}

export const productLimits = { name: 120, description: 500, ingredient: 60, ingredients: 20, stock: 1_000_000, price: 1_000_000, priceInput: 10, stockInput: 7 } as const;
export const ingredientsInputMax = productLimits.ingredients * productLimits.ingredient + (productLimits.ingredients - 1) * 2;

function productText(value: unknown, max: number, label: string, multiline = false) {
  const text = boundedText(value, 1, max, label, multiline);
  if (/<\s*\/?\s*[a-zA-Z!][^>]*>/.test(text)) throw new ApiError('validation', `${label}: usa texto sin etiquetas HTML.`);
  return text;
}
export const productName = (value: unknown) => productText(value, productLimits.name, 'Nombre');
export const productDescription = (value: unknown) => productText(value, productLimits.description, 'Descripción', true);
export function productIngredients(values: unknown): string[] {
  if (!Array.isArray(values) || values.length > productLimits.ingredients) throw new ApiError('validation', 'Usa hasta 20 ingredientes.');
  const items = values.map((value: unknown) => productText(value, productLimits.ingredient, 'Ingrediente'));
  if (new Set(items.map((item) => item.normalize('NFC').toLocaleLowerCase('es-MX'))).size !== items.length) throw new ApiError('validation', 'Evita ingredientes duplicados.');
  return items;
}

export function priceInCents(value: unknown): number {
  if (typeof value !== 'string' || value.length > productLimits.priceInput || !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value) || /\s/.test(value)) throw new ApiError('validation', 'Ingresa un precio MXN con hasta dos decimales, sin separadores de miles.');
  const [units, fraction = ''] = value.split(/[.,]/);
  const cents = Number(units) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents <= 0 || cents > productLimits.price * 100) throw new ApiError('validation', 'El precio debe ser mayor que cero y no superar $1,000,000 MXN.');
  return cents;
}

export function productStock(value: unknown): number {
  const stock = typeof value === 'string' && value.length <= productLimits.stockInput && !/[^0-9]/.test(value) && value.length ? Number(value) : value;
  if (typeof stock !== 'number' || !Number.isSafeInteger(stock) || stock < 0 || stock > productLimits.stock) throw new ApiError('validation', 'Ingresa un stock entero de 0 a 1,000,000.');
  return stock;
}

export interface ProductDraft { name: string; description: string; price: string; categoryId: string;
  availability: 'available' | 'sold-out'; image: DraftImage | null }
/** Local draft only, NOT an AWS request DTO; persistent category IDs must come from its future contract. */
export function validateProductDraft(draft: ProductDraft, categoryIds: readonly string[]) {
  assertAllowedFields(draft, ['name', 'description', 'price', 'categoryId', 'availability', 'image']);
  const name = sellerText(draft.name, 2, 100);
  const description = sellerText(draft.description, 10, 1000);
  const cents = priceInCents(draft.price);
  if (typeof draft.categoryId !== 'string' || !categoryIds.includes(draft.categoryId)) throw new ApiError('validation', 'Falta una categoría válida del catálogo AWS.');
  if (!['available', 'sold-out'].includes(draft.availability)) throw new ApiError('validation', 'Disponibilidad inválida.');
  if (!draft.image) throw new ApiError('validation', 'Falta una imagen validada.');
  return { name, description, cents, categoryId: draft.categoryId, availability: draft.availability, image: validateDraftImage(draft.image) };
}
