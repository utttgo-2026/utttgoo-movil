import { adminUsersQuery, institutionalEmail, sellerBody, sellerProfilePatchBody, userPatchBody } from '../apiValidation';

describe('Validaciones del contrato conocido', () => {
  test('dominio institucional exacto normalizado', () => {
    expect(institutionalEmail(' Student@UTTT.EDU.MX ')).toBe('student@uttt.edu.mx');
  });
  test.each(['a@utt.edu.mx', 'a@sub.uttt.edu.mx', 'a@uttt.edu.mx.evil.test', 'a@@uttt.edu.mx',
    'a b@uttt.edu.mx', 'a..b@uttt.edu.mx', '@uttt.edu.mx', 'a.@uttt.edu.mx', ''])
  ('rechaza %s', (value) => expect(() => institutionalEmail(value)).toThrow());

  test('PATCH envía solo los campos documentados', () => {
    expect(userPatchBody({ displayName: ' Fixture ', phone: '1234567890' }))
      .toEqual({ displayName: 'Fixture', phone: '1234567890' });
    expect(sellerBody({ description: 'Fixture' })).toEqual({ description: 'Fixture' });
  });

  test.each([{}, { displayName: null }, { phone: null }, { phone: 42 }, { email: 'a@uttt.edu.mx' },
    { displayName: 'Fixture', role: 'admin' }, { displayName: '' }])
  ('PATCH usuario rechaza extras/null/tipos/vacío %j', (value) => {
    // Entrada externa deliberadamente inválida: verificar también validación en runtime.
    expect(() => userPatchBody(value as Parameters<typeof userPatchBody>[0])).toThrow();
  });

  test.each([{}, { description: null }, { storeName: 42 }, { phone: '5551234567', status: 'active' }])
  ('PATCH vendedor rechaza %j', (value) => {
    expect(() => sellerBody(value as Parameters<typeof sellerBody>[0])).toThrow();
  });

  test('activación requiere todos los campos', () => {
    expect(() => sellerBody({ storeName: 'Fixture' }, true)).toThrow();
  });

  test('los PATCH respetan los límites y el formato de teléfono de cada contrato', () => {
    const name = 'n'.repeat(100), description = 'd'.repeat(500), longPhone = '1'.repeat(32);
    expect(userPatchBody({ displayName: name, phone: '+123456789012345' })).toEqual({ displayName: name, phone: '+123456789012345' });
    expect(sellerProfilePatchBody({ storeName: name, description, phone: longPhone })).toEqual({ storeName: name, description, phone: longPhone });
    expect(sellerProfilePatchBody({ phone: '123' })).toEqual({ phone: '123' });
    for (const patch of [{ displayName: name + 'n' }, { phone: '123456789' }, { phone: '1'.repeat(16) }, { phone: '123 4567890' }]) {
      expect(() => userPatchBody(patch)).toThrow();
    }
    for (const patch of [{ storeName: name + 'n' }, { description: description + 'd' }, { phone: '12' }, { phone: longPhone + '1' }]) {
      expect(() => sellerProfilePatchBody(patch)).toThrow();
    }
  });

  test('los PATCH rechazan campos de autoridad aunque acompañen un cambio válido', () => {
    for (const field of ['id', 'roles', 'accountStatus', 'avatarMediaAssetId', 'password']) {
      expect(() => userPatchBody({ displayName: 'Fixture', [field]: 'fixture' })).toThrow();
    }
    for (const field of ['sellerId', 'ownerUserId', 'roles', 'status', 'isActive']) {
      expect(() => sellerProfilePatchBody({ storeName: 'Fixture', [field]: 'fixture' })).toThrow();
    }
  });

  test.each([{ page: 0 }, { page: 1.5 }, { pageSize: -1 }, { pageSize: NaN }, { filter: 'invented' }])
  ('admin rechaza parámetros inválidos %j', (value) => {
    expect(() => adminUsersQuery(value as Parameters<typeof adminUsersQuery>[0])).toThrow();
  });
});
