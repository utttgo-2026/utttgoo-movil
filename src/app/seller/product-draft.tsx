import React, { useRef, useState } from 'react';
import { Image, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton, AppHeader, AppInput, AppText, Screen, Surface } from '@/components';
import { emptyProductForm, validateProductForm } from '@/utils/productForm';
import { productLimits } from '@/utils/sellerValidation';
import { useCatalogCategories } from '@/hooks/useCatalogCategories';
import { FilterChip } from '@/components/catalog/FilterChip';
import { errorMessage } from '@/services/api/errors';
import { colors, radii, spacing } from '@/theme';
import { productUserMessage } from '@/utils/productPresentation';
import { useAuth } from '@/context/AuthContext';
import type { ProductResponse } from '@/types/api';
import { AwsProductImage } from '@/components/catalog/AwsProductImage';
import { SellerEntry } from '@/components/seller/SellerEntry';
import { MotionFeedback } from '@/components/ui/MotionFeedback';
import { isRealProductMediaEnabled, usesProductMediaDemo } from '@/config/productMedia';
import { pr33Demo, demoCategories } from '@/services/pr33Demo';
import { useProductPhotoFlow } from '@/hooks/useProductPhotoFlow';
import { ProductPhotoPanel } from '@/components/seller/ProductPhotoPanel';
import { ProductDescriptionAssistant } from '@/components/seller/ProductDescriptionAssistant';
import type { Pr33CatalogSimulation } from '@/services/api/catalogPr33Simulation';
import { useTextModeration } from '@/hooks/useTextModeration';
import { ProductIngredientsInput } from '@/components/seller/ProductIngredientsInput';

export default function ProductDraftScreen() {
  const { user, productPhotoSessionRevision } = useAuth();
  const content = <ProductDraftContent key={JSON.stringify([user?.id, productPhotoSessionRevision])} />;
  return usesProductMediaDemo() ? content : <SellerEntry authorizedChildren={content} />;
}
function ProductDraftContent() {
  const { createProduct, role } = useAuth();
  const demo = usesProductMediaDemo();
  const realEnabled = isRealProductMediaEnabled();
  const photoFlow = useProductPhotoFlow();
  const photo = photoFlow.photo;
  const catalogAttempt = useRef<Pr33CatalogSimulation | null>(null);
  const router = useRouter();
  const nameInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const publishing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<ProductResponse>();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [ingredients, setIngredients] = useState<string[]>([]);
  const moderation = useTextModeration(['name', 'description', 'ingredients']);
  const changeDescription = (value: string) => { moderation.change('description'); setDescription(value); setPreview(undefined); };
  const [stock, setStock] = useState('0');
  const [categoryId, setCategoryId] = useState('');
  const liveCategories = useCatalogCategories(false, !demo);
  const categories = demo ? { items: demoCategories, loading: false, error: undefined, reload: () => undefined } : liveCategories;
  const [preview, setPreview] = useState<{ name: string; description: string; cents: number; stock: number }>();
  const [error, setError] = useState<string>();
  const [uncertain, setUncertain] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const result = validateProductForm({ name, description, price, stock, categoryId, ingredients }, categories.items.map((item) => item.id));
  const fieldErrors = result.errors;
  const body = () => {
    setAttempted(true);
    return result.body;
  };
  const showPreview = () => {
    setError(undefined); setPreview(undefined);
    try {
      const value = body();
      if (!value) return;
      setPreview({ name: value.name, description: value.description, cents: Math.round(value.price * 100), stock: value.stock });
    }
    catch (cause) { setError(errorMessage(cause)); }
  };
  const publish = async () => {
    if (publishing.current || published || uncertain || photoFlow.busy || (photo && ((!demo && !realEnabled) || !photoFlow.approvedMediaAssetId))) return;
    publishing.current = true; setBusy(true); setError(undefined);
    try {
      const input = body();
      if (!input) return;
      const report = moderation.begin(input);
      if (demo && !catalogAttempt.current) catalogAttempt.current = pr33Demo.catalog();
      const result = demo ? { success: true as const, data: await pr33Demo.create(input, photo ? photoFlow.flow : undefined, catalogAttempt.current ?? undefined) } : photo && photoFlow.approvedMediaAssetId
        ? await createProduct({ ...input, mediaAssetId: photoFlow.approvedMediaAssetId }, photoFlow.scope) : await createProduct(input);
      if (result.success) setPublished(result.data);
      else { report(result); setError(result.error); if (result.reason === 'uncertain') setUncertain(true); }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { publishing.current = false; setBusy(false); }
  };
  const createAnother = () => {
    setName(emptyProductForm.name); setDescription(emptyProductForm.description); setPrice(emptyProductForm.price);
    setIngredients([]); setStock(emptyProductForm.stock); setCategoryId(emptyProductForm.categoryId); moderation.reset();
    setPreview(undefined); setError(undefined); setAttempted(false); setPublished(undefined); photoFlow.reset(); catalogAttempt.current = null;
    requestAnimationFrame(() => nameInput.current?.focus());
  };
  return <Screen scroll constrained header={<AppHeader title="Agregar alimento" backFallback="/seller/products" />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      {demo ? <AppText variant="caption">Demostración · Los alimentos no se publicarán.</AppText> : null}
      {published ? <MotionFeedback trigger={published.id}><Surface bordered style={{ gap: spacing.md }}>
        <AppText variant="subtitle" color={colors.success} accessibilityLiveRegion="polite">{demo ? 'Alimento guardado solo en demostración' : '¡Alimento publicado!'}</AppText>
        <AppButton label="Crear otro alimento" onPress={createAnother} />
        <AppButton label="Ver mis alimentos" variant="outline" onPress={() => router.dismissTo('/seller/products')} />
      </Surface></MotionFeedback> : null}
      {!published ? <>
      <ProductPhotoPanel photo={photoFlow} disabled={busy} />
       <AppInput ref={(input) => { nameInput.current = input; moderation.refFor('name')(input); }} label="Nombre" accessibilityLabel="Nombre del alimento" value={name} onChangeText={(value) => { moderation.change('name'); setName(value); setPreview(undefined); }} editable={!busy && !published} maxLength={productLimits.name + 1} error={moderation.issues.name ?? (name || attempted ? fieldErrors.name : undefined)} helper={`${name.length}/${productLimits.name}`} placeholder="Nombre del alimento" />
        <AppInput ref={moderation.refFor('description')} label="Descripción" accessibilityLabel="Descripción del alimento" value={description} onChangeText={changeDescription} editable={!busy && !published} maxLength={productLimits.description + 1} error={moderation.issues.description ?? (description || attempted ? fieldErrors.description : undefined)} helper={`${description.length}/${productLimits.description}`} multiline placeholder="Descripción del alimento" />
       <AppInput label="Precio MXN" accessibilityLabel="Precio MXN" keyboardType="decimal-pad" value={price} onChangeText={setPrice} editable={!busy && !published} maxLength={productLimits.priceInput + 1} error={price || attempted ? fieldErrors.price : undefined} placeholder="0.00" />
       <ProductIngredientsInput values={ingredients} onChange={setIngredients} moderation={moderation} disabled={busy} error={fieldErrors.ingredients} />
       {!demo ? <ProductDescriptionAssistant name={name} ingredients={ingredients} disabled={busy} onUse={changeDescription} beginModeration={moderation.begin} /> : null}
      <AppInput label="Stock" accessibilityLabel="Stock" keyboardType="number-pad" value={stock} onChangeText={setStock} editable={!busy && !published} maxLength={productLimits.stockInput + 1} error={fieldErrors.stock} />
      <AppText variant="label">Categoría</AppText>
      {categories.loading ? <AppText>Cargando categorías…</AppText> : null}
      {categories.error ? <AppText accessibilityRole="alert">{productUserMessage(categories.error)}</AppText> : null}
      {!categories.loading && !categories.error && !categories.items.length ? <AppText>No hay categorías disponibles. Intenta de nuevo más tarde.</AppText> : null}
      <AppButton label="Consultar categorías" variant="outline" loading={categories.loading} onPress={categories.reload} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {categories.items.map((item) => <FilterChip key={item.id} label={item.name} selected={item.id === categoryId} onPress={() => { if (!busy && !published) setCategoryId(item.id); }} />)}
      </View>
      {attempted && fieldErrors.categoryId ? <AppText accessibilityRole="alert">{fieldErrors.categoryId}</AppText> : null}
      {error || uncertain ? <AppText accessibilityRole="alert" color={colors.danger}>{uncertain ? 'No pudimos confirmar la publicación. Conservamos tus datos y fotografía. Revisa tus alimentos antes de volver a publicar; si no aparece, contacta a soporte.' : productUserMessage(error!)}</AppText> : null}
      <AppButton label="Vista previa" variant="outline" onPress={showPreview} />
      {preview ? <Surface bordered style={{ gap: spacing.sm }}>
        <AppText variant="subtitle">Así se verá tu alimento</AppText>
        {photo ? <Image source={{ uri: photo.uri }} accessibilityLabel="Fotografía del alimento en vista previa" resizeMode="cover" style={{ width: '100%', aspectRatio: 1.6, borderRadius: radii.lg }} /> : <AwsProductImage uri={null} name={preview.name} />}
        <AppText>{preview.name}</AppText><AppText>{preview.description}</AppText>
        <AppText>${(preview.cents / 100).toFixed(2)} MXN · Stock {preview.stock}</AppText>
        <AppText variant="caption" color={colors.textMuted}>Vista previa · Todavía no publicado</AppText>
      </Surface> : null}
      {error && !published ? <AppButton label="Revisar mis alimentos" variant="outline" disabled={busy} onPress={() => router.push('/seller/products')} /> : null}
      {!demo && role !== 'seller' ? <AppText>Necesitas una cuenta de vendedor activa. Revisa tu negocio o vuelve a iniciar sesión.</AppText> : null}
      {busy ? <AppText accessibilityLiveRegion="polite">Publicando alimento…</AppText> : null}
      <AppButton label="Publicar alimento" loading={busy} disabled={(!demo && role !== 'seller') || !!published || uncertain || (!!photo && ((!demo && !realEnabled) || !photoFlow.approvedMediaAssetId)) || photoFlow.busy || !result.body || categories.loading} onPress={() => void publish()} />
      </> : null}
    </View>
  </Screen>;
}
