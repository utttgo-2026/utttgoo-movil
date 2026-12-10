import { createProductBody } from '@/services/api/productService';
import { ApiError } from '@/services/api/errors';
import { fieldIssue, hasTextControls } from './apiValidation';
import { ingredientsInputMax, priceInCents, productDescription, productIngredients, productName, productStock } from './sellerValidation';
import type { CreateProductRequest } from '@/types/api';

export interface ProductForm { name: string; description: string; ingredients: string; price: string; stock: string; categoryId: string }
export type ProductFormErrors = Partial<Record<keyof ProductForm, string>>;
export const emptyProductForm: ProductForm = { name: '', description: '', ingredients: '', price: '', stock: '0', categoryId: '' };

function parseIngredients(text: string) {
  if (text.length > ingredientsInputMax || hasTextControls(text)) throw new ApiError('validation', 'Revisa la longitud y los caracteres de los ingredientes.');
  return productIngredients(text.trim() ? text.split(',').map((item) => item.trim()) : []);
}

export function validateProductForm(form: Omit<ProductForm, 'ingredients'> & { ingredients: string | string[] }, categoryIds: readonly string[]): { errors: ProductFormErrors; body?: CreateProductRequest } {
  const ingredients = form.ingredients;
  const parse = () => typeof ingredients === 'string' ? parseIngredients(ingredients) : productIngredients(ingredients);
  const errors: ProductFormErrors = {
    name: fieldIssue(() => productName(form.name)),
    description: fieldIssue(() => productDescription(form.description)),
    ingredients: fieldIssue(parse),
    price: fieldIssue(() => priceInCents(form.price)),
    stock: fieldIssue(() => productStock(form.stock)),
    categoryId: categoryIds.includes(form.categoryId) ? undefined : 'Selecciona una categoría disponible de AWS.',
  };
  if (Object.values(errors).some(Boolean)) return { errors };
  return { errors, body: createProductBody({ name: form.name, description: form.description, price: priceInCents(form.price) / 100,
    stock: productStock(form.stock), categoryId: form.categoryId, ingredients: parse() }, categoryIds) };
}
