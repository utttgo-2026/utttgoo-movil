import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { BuyerInboxProvider, useBuyerInbox } from '../BuyerInboxContext';
import { invalidateInbox } from '@/services/push/inboxEvents';

const mockCount = jest.fn();
let mockAccount = 'buyer-a';
jest.mock('../AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true, user: { id: mockAccount }, notificationUnreadCount: mockCount }) }));

beforeEach(() => { mockAccount = 'buyer-a'; mockCount.mockReset(); });
afterEach(() => jest.restoreAllMocks());

test('no deja que una respuesta tardía de otra cuenta reemplace el contador', async () => {
  let finish!: (value: { success: true; data: number }) => void;
  mockCount.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; })).mockResolvedValue({ success: true, data: 2 });
  const view = await renderHook(useBuyerInbox, { wrapper: BuyerInboxProvider });
  mockAccount = 'buyer-b';
  await view.rerender(undefined);
  expect(mockCount.mock.calls[0][0].aborted).toBe(true);
  await waitFor(() => expect(view.result.current.count).toBe(2));
  await act(async () => finish({ success: true, data: 99 }));
  expect(view.result.current.count).toBe(2);
});

test('agrupa invalidaciones push y sincroniza también al volver a primer plano', async () => {
  jest.useFakeTimers();
  try {
    let appChanged!: (s: 'active' | 'background') => void;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, callback) => { appChanged = callback; return { remove: jest.fn() }; });
    mockCount.mockResolvedValueOnce({ success: true, data: 1 }).mockResolvedValueOnce({ success: true, data: 2 })
      .mockResolvedValueOnce({ success: true, data: 3 }).mockResolvedValueOnce({ success: true, data: 4 });
    const view = await renderHook(useBuyerInbox, { wrapper: BuyerInboxProvider });
    await act(async () => { invalidateInbox(); invalidateInbox(); await jest.advanceTimersByTimeAsync(1000); });
    expect(mockCount).toHaveBeenCalledTimes(2);
    expect(view.result.current.count).toBe(2);
    await act(async () => { appChanged('background'); appChanged('active'); await jest.advanceTimersByTimeAsync(250); });
    expect(view.result.current.count).toBe(3);
    await act(async () => { await jest.advanceTimersByTimeAsync(4000); });
    expect(view.result.current.count).toBe(4);
    expect(view.result.current.revision).toBe(3);
    await act(async () => { await jest.advanceTimersByTimeAsync(15000); });
    expect(mockCount).toHaveBeenCalledTimes(4);
    await view.unmount();
  } finally { jest.useRealTimers(); }
});
