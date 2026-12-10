import { productDescription, productName } from './sellerValidation';

export const moderationScenarios = {
  approved: 'Fotografía aprobada',
  rejected: 'Fotografía rechazada',
  error: 'Error al analizar',
} as const;
export type ModerationScenario = keyof typeof moderationScenarios;

export function suggestDemoDescription(name: string, category: string, features: string, variant = 0): string {
  const clean = (value: string) => value.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  const title = productName(name);
  const group = clean(productDescription(category));
  const details = clean(productDescription(features));
  if (!group || !details) throw new Error('Completa la categoría y las características.');
  const templates = [
    `Disfruta ${title} de la categoría ${group}. ${details}.`,
    `${title} · ${group}. Características: ${details}.`,
    `En la categoría ${group} encontrarás ${title}. ${details}.`,
  ];
  return productDescription(templates[variant % templates.length]);
}
