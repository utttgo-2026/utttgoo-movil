import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import DeleteAccount from '@/app/buyer/(private)/delete-account';
import { useAuth } from '@/context/AuthContext';
import { AccountDeletionStatus } from '../AccountDeletionStatus';
import { DeletionReauthError } from '@/services/api/deletionReauthError';

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('@/navigation/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: () => false, replace: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

test.each(['buyer', 'seller'] as const)('%s review and reauthentication do not submit without final confirmation', async (role) => {
  const submitDeletion = jest.fn().mockResolvedValue(undefined);
  const reauthenticateDeletion = jest.fn().mockResolvedValue('verified');
  const auth: Partial<ReturnType<typeof useAuth>> = { user: { id: 'a', email: 'fixture@example.test', fullName: 'Fixture', role }, role, deletionEnabled: true,
    deletionView: { kind: 'idle' }, reauthenticateDeletion, submitDeletion };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<DeleteAccount />);
  expect(screen.getByText(/Esta acción es permanente/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Entiendo y quiero eliminar mi cuenta' }));
  expect(screen.getByText('Verifica tu identidad para continuar.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Confirmar eliminación' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'fixture-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Verificar identidad' }));
  expect(reauthenticateDeletion).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Identidad verificada. Confirma la eliminación para enviar la solicitud.')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Contraseña')).toBeNull();
  expect(submitDeletion).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Confirmar eliminación' }));
  expect(submitDeletion).toHaveBeenCalledWith('a');
  expect(submitDeletion).toHaveBeenCalledTimes(1);
});

test('unavailable deletion cannot send a request', async () => {
  const submitDeletion = jest.fn();
  const auth: Partial<ReturnType<typeof useAuth>> = { user: { id: 'a', email: 'fixture@example.test', fullName: 'Fixture', role: 'buyer' },
    isAuthenticated: true, deletionEnabled: false,
    deletionView: { kind: 'idle' }, submitDeletion };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<DeleteAccount />);
  expect(screen.getByText('La eliminación no está disponible en este momento.')).toBeOnTheScreen();
  expect(screen.queryByText(/reconciliación|piloto|diagnóstico/i)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Confirmar eliminación' })).toBeNull();
  expect(submitDeletion).not.toHaveBeenCalled();
});

test('failed reauthentication leaves the final DELETE button disabled', async () => {
  const submitDeletion = jest.fn();
  const auth: Partial<ReturnType<typeof useAuth>> = {
    user: { id: 'a', email: 'fixture@example.test', fullName: 'Fixture', role: 'buyer' },
    deletionEnabled: true, deletionView: { kind: 'idle' },
    reauthenticateDeletion: jest.fn().mockRejectedValue(new DeletionReauthError('credentials', 'login', 401)), submitDeletion,
  };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<DeleteAccount />);
  await fireEvent.press(screen.getByRole('button', { name: 'Entiendo y quiero eliminar mi cuenta' }));
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'fixture-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Verificar identidad' }));
  expect(screen.getByText(/Contraseña incorrecta/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Confirmar eliminación' })).toBeNull();
  expect(screen.queryByText(/HTTP|Etapa:|Código:/)).toBeNull();
  expect(submitDeletion).not.toHaveBeenCalled();
});

test('receipt distinguishes definitive closure from pending physical purge', async () => {
  jest.mocked(useAuth).mockReturnValue({ deletionView: { kind: 'Completed', mediaPurgeStatus: 'Pending' } } as ReturnType<typeof useAuth>);
  const screen = await render(<AccountDeletionStatus />);
  expect(screen.getByText('Cuenta eliminada correctamente.')).toBeOnTheScreen();
  expect(screen.getByText('Tus fotografías aún están pendientes de eliminación.')).toBeOnTheScreen();
});

test('a manual lookup displays progress and a sanitized 404 without treating the operation as absent', async () => {
  let finish!: () => void;
  const lookup = jest.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
  const auth: Partial<ReturnType<typeof useAuth>> = { deletionView: { kind: 'uncertain' }, deletionTrackingAvailable: true, refreshDeletion: lookup };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<AccountDeletionStatus />);
  await fireEvent.press(screen.getByRole('button', { name: 'Volver a consultar' }));
  expect(screen.getByText('Consultando el estado del cierre…')).toBeOnTheScreen();
  expect(lookup).toHaveBeenCalledTimes(1);
  auth.deletionView = { kind: 'lookupFailed', stage: 'get-status', code: 'NOT_FOUND', httpStatus: 404 };
  finish();
  await screen.rerender(<AccountDeletionStatus />);
  expect(await screen.findByText(/Aún no podemos confirmar si tu cuenta fue eliminada/)).toBeOnTheScreen();
  expect(screen.queryByText(/HTTP|NOT_FOUND|Etapa:/)).toBeNull();
});

test('changing accounts hides the pending view without submitting another DELETE', async () => {
  const leaveDeletionTracking = jest.fn();
  const refreshDeletion = jest.fn();
  const auth: Partial<ReturnType<typeof useAuth>> = {
    deletionView: { kind: 'uncertain' }, deletionTrackingAvailable: true, leaveDeletionTracking, refreshDeletion,
  };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<AccountDeletionStatus />);
  await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión con otra cuenta' }));
  expect(leaveDeletionTracking).toHaveBeenCalledTimes(1);
  expect(refreshDeletion).not.toHaveBeenCalled();
});

test.each(['buyer', 'seller'] as const)('active orders: %s can review their orders without another submission', async (role) => {
  const auth: Partial<ReturnType<typeof useAuth>> = { role, deletionEnabled: false, deletionView: { kind: 'conflict', receivedAt: Date.now() } };
  jest.mocked(useAuth).mockReturnValue(auth as ReturnType<typeof useAuth>);
  const screen = await render(<DeleteAccount />);
  expect(screen.getByText(/No se eliminó tu cuenta porque había pedidos activos/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ver mis pedidos' })).toBeOnTheScreen();
  expect(!!screen.queryByRole('button', { name: 'Ver pedidos recibidos' })).toBe(role === 'seller');
  expect(screen.queryByText(/ACTIVE_ORDER_CONFLICT|HTTP|Reconciliar/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Confirmar eliminación' })).toBeNull();
});
