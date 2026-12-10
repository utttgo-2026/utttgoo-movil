import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppButton, AppHeader, AppInput, AppText, Avatar, Screen, Surface } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { colors, spacing } from '@/theme';
import { businessFields, fieldIssue, formLimits, profileName, profilePhone } from '@/utils/apiValidation';
import { useTextModeration } from '@/hooks/useTextModeration';

type Fields = { name: string; phone: string; description: string };
type Snapshot = { fields: Fields; sellerId?: string };

export function AccountProfileEditor({ business = false }: { business?: boolean }) {
  const { user, role, editOwnProfile, editOwnBusiness, productPhotoSessionRevision } = useAuth();
  if (!user || (business && role !== 'seller')) return <Screen constrained header={<AppHeader title={business ? 'Editar mi negocio' : 'Editar perfil'} backFallback="/buyer/profile" />}>
    <AppText>{business ? 'Necesitas un negocio activo para editar sus datos.' : 'Inicia sesión para editar tu perfil.'}</AppText>
  </Screen>;
  return <ProfileForm key={`${user.id}:${business}:${productPhotoSessionRevision}`} account={user.id} email={user.email} business={business} editOwnProfile={editOwnProfile} editOwnBusiness={editOwnBusiness} />;
}

function ProfileForm({ account, email, business, editOwnProfile, editOwnBusiness }: {
  account: string; email: string; business: boolean;
  editOwnProfile: ReturnType<typeof useAuth>['editOwnProfile']; editOwnBusiness: ReturnType<typeof useAuth>['editOwnBusiness'];
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [fields, setFields] = useState<Fields>({ name: '', phone: '', description: '' });
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false), [needsReload, setNeedsReload] = useState(false);
  const [error, setError] = useState<string>();
  const moderation = useTextModeration(['storeName', 'description']);
  const resetModeration = moderation.reset;
  const epoch = useRef(0), writeLock = useRef(false);
  const apply = (next: Snapshot) => { setSnapshot(next); setFields(next.fields); };
  const load = useCallback(async () => {
    const current = ++epoch.current;
    setLoading(true); setError(undefined); resetModeration();
    try {
      if (business) {
        const result = await editOwnBusiness(account);
        if (current !== epoch.current) return;
        if (!result.success) { setError(result.error); return; }
        const { sellerId, storeName, phone, description } = result.data;
        apply({ sellerId, fields: { name: storeName, phone, description } });
      } else {
        const result = await editOwnProfile(account);
        if (current !== epoch.current) return;
        if (!result.success) { setError(result.error); return; }
        apply({ fields: { name: result.data.fullName, phone: result.data.phone ?? '', description: '' } });
      }
      setNeedsReload(false);
    } catch { if (current === epoch.current) setError('No pudimos consultar tus datos.'); }
    finally { if (current === epoch.current) setLoading(false); }
  }, [account, business, editOwnBusiness, editOwnProfile, resetModeration]);
  useEffect(() => {
    let active = true;
    const requestEpoch = epoch;
    void Promise.resolve().then(() => { if (active) return load(); });
    return () => { active = false; ++requestEpoch.current; };
  }, [load]);

  const save = async () => {
    if (!snapshot || writeLock.current || loading || needsReload || invalid) return;
    const original = snapshot.fields;
    const { name, phone, description } = fields;
    if (name === original.name && phone === original.phone && description === original.description) return;
    const current = epoch.current;
    writeLock.current = true; setSaving(true); setError(undefined);
    try {
      const businessPatch = {
        ...(name !== original.name ? { storeName: name } : {}), ...(phone !== original.phone ? { phone } : {}),
        ...(description !== original.description ? { description } : {}),
      };
      const report = moderation.begin(businessPatch);
      const result = business ? await editOwnBusiness(account, businessPatch, snapshot.sellerId) : await editOwnProfile(account, {
        ...(name !== original.name ? { displayName: name } : {}), ...(phone !== original.phone ? { phone } : {}),
      });
      if (current !== epoch.current) return;
      if (result.success) setSaved(true);
      else { if (business) report(result); setError(result.error); setNeedsReload(result.reason === 'uncertain' || result.reason === 'conflict'); }
    } catch { if (current === epoch.current) { setNeedsReload(true); setError('No pudimos confirmar los cambios. Consulta los datos antes de volver a guardar.'); } }
    finally { writeLock.current = false; if (current === epoch.current) setSaving(false); }
  };
  const done = () => router.canGoBack() ? router.back() : router.replace(business ? '/seller' : '/buyer/profile');
  const changedField = (key: keyof Fields) => !!snapshot && fields[key] !== snapshot.fields[key];
  const changed = (Object.keys(fields) as (keyof Fields)[]).some(changedField);
  const nameError = changedField('name') ? fieldIssue(() => (business ? businessFields.storeName : profileName)(fields.name)) : undefined;
  const phoneError = changedField('phone') ? fieldIssue(() => (business ? businessFields.phone : profilePhone)(fields.phone)) : undefined;
  const descriptionError = business && changedField('description') ? fieldIssue(() => businessFields.description(fields.description)) : undefined;
  const invalid = !!(nameError || phoneError || descriptionError);
  const editable = !loading && !saving && !needsReload;
  const nameLabel = business ? 'Nombre del negocio' : 'Nombre completo';
  const phoneLabel = business ? 'Teléfono del negocio' : 'Teléfono personal';
  return <Screen scroll constrained header={<AppHeader title={business ? 'Editar mi negocio' : 'Editar perfil'} backFallback={business ? '/seller' : '/buyer/profile'} />}>
    <View style={{ gap: spacing.lg, paddingVertical: spacing.lg }}>
      {saved ? <Surface bordered style={{ gap: spacing.md }}>
        <AppText variant="subtitle" accessibilityLiveRegion="polite">Datos actualizados</AppText>
        <AppButton label="Listo" onPress={done} />
      </Surface> : <>
        {loading ? <AppText accessibilityLiveRegion="polite">Consultando tus datos…</AppText> : null}
        {snapshot ? <>
          <View style={{ alignItems: 'center' }}><Avatar name={snapshot.fields.name} size={88} /></View>
           <AppInput ref={business ? moderation.refFor('storeName') : undefined} label={nameLabel} accessibilityLabel={nameLabel} value={fields.name} editable={editable} maxLength={(business ? formLimits.businessName : formLimits.personalName) + 1} error={moderation.issues.storeName ?? nameError} onChangeText={(name) => { if (business) moderation.change('storeName'); setFields((old) => ({ ...old, name })); }} />
           {business ? <AppInput ref={moderation.refFor('description')} label="Descripción" accessibilityLabel="Descripción" multiline value={fields.description} editable={editable} maxLength={formLimits.businessDescription + 1} error={moderation.issues.description ?? descriptionError} onChangeText={(description) => { moderation.change('description'); setFields((old) => ({ ...old, description })); }} /> :
            <AppInput label="Correo institucional" accessibilityLabel="Correo institucional" value={email} editable={false} />}
          <AppInput label={phoneLabel} accessibilityLabel={phoneLabel} keyboardType="phone-pad" value={fields.phone} editable={editable} maxLength={(business ? formLimits.businessPhone : formLimits.personalPhone) + 1} error={phoneError} onChangeText={(phone) => setFields((old) => ({ ...old, phone }))} />
          <AppButton label="Guardar cambios" loading={saving} disabled={!editable || !changed || invalid} onPress={() => void save()} />
        </> : null}
        {error ? <AppText accessibilityRole="alert" color={colors.danger}>{error}</AppText> : null}
        {(!loading && !snapshot) || needsReload ? <AppButton label="Volver a consultar datos" variant="outline" disabled={loading || saving} onPress={() => void load()} /> : null}
      </>}
    </View>
  </Screen>;
}
