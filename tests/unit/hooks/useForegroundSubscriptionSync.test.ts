/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import type { AuthUser } from '../../../services/auth/IAuthService';
import type { UserProfile } from '../../../models/User';
import { useForegroundSubscriptionSync } from '../../../hooks/useForegroundSubscriptionSync';

let mockListener: (state: string) => void;
const mockRemove = jest.fn();
const mockInvalidate = jest.fn().mockResolvedValue(undefined);
const mockToken = jest.fn().mockResolvedValue(undefined);
const mockRegisterForPush = jest.fn();
const mockSession = jest.fn();
const mockSetUser = jest.fn();
const mockIdentity: AuthUser = { uid: 'fixture', email: null, displayName: null, photoURL: null, emailVerified: true };
let mockState: { isAuthenticated: boolean; firebaseUser: AuthUser | null; user: UserProfile | null; setUser: typeof mockSetUser };
jest.mock('react-native', () => ({ AppState: { currentState: 'active', addEventListener: (_: string, listener: typeof mockListener) => { mockListener = listener; return { remove: mockRemove }; } } }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mockInvalidate }) }));
jest.mock('../../../stores/useAuthStore', () => ({ useAuthStore: Object.assign((select: (state: typeof mockState) => unknown) => select(mockState), { getState: () => mockState }) }));
jest.mock('../../../services/notifications/ExpoNotificationService', () => ({
  notificationService: { getToken: () => mockToken(), registerForPush: () => mockRegisterForPush() },
}));
jest.mock('../../../services/api/AuthService', () => ({ openSession: (...args: unknown[]) => mockSession(...args) }));
jest.mock('../../../services/logs/LoggerService', () => ({ logger: { breadcrumb: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockRegisterForPush.mockReset().mockResolvedValue(undefined);
  mockState = { isAuthenticated: true, firebaseUser: mockIdentity, user: { id: '1', email: 'fixture@example.invalid', subscription: 'Free' }, setUser: mockSetUser };
  mockSession.mockResolvedValue({ subscription: 'Premium' });
});
const resume = () => act(() => { mockListener('background'); mockListener('active'); });
const renderSync = () => renderHook(() => useForegroundSubscriptionSync(false));

it('registers and synchronizes the device once the foreground session can request permission', async () => {
  mockRegisterForPush.mockResolvedValue('fixture-expo-token');
  const { rerender } = renderHook(({ ready }) => useForegroundSubscriptionSync(ready), {
    initialProps: { ready: false },
  });
  expect(mockRegisterForPush).not.toHaveBeenCalled();

  rerender({ ready: true });

  await waitFor(() => expect(mockSession).toHaveBeenCalledWith(
    expect.objectContaining({ expotoken: 'fixture-expo-token' }),
  ));
  expect(mockRegisterForPush).toHaveBeenCalledTimes(1);
  expect(mockSession).toHaveBeenCalledTimes(1);
});

it('ignores a token returned after the user logs out during registration', async () => {
  let resolveToken: (token: string) => void = () => undefined;
  mockRegisterForPush.mockReturnValue(new Promise(resolve => { resolveToken = resolve; }));
  renderHook(() => useForegroundSubscriptionSync(true));
  expect(mockRegisterForPush).toHaveBeenCalledTimes(1);

  mockState = { ...mockState, firebaseUser: null, isAuthenticated: false };
  await act(async () => resolveToken('fixture-expo-token'));

  expect(mockSession).not.toHaveBeenCalled();
});

it('applies updated access on foreground without a second request', async () => {
  const { unmount } = renderSync();
  resume();
  await waitFor(() => expect(mockSetUser).toHaveBeenCalledWith(expect.objectContaining({ subscription: 'Premium' })));
  expect(mockSession).toHaveBeenCalledTimes(1);
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  act(() => mockListener('active'));
  expect(mockSession).toHaveBeenCalledTimes(1);
  unmount();
  expect(mockRemove).toHaveBeenCalled();
});
it('applies revocation as well as attribution', async () => {
  mockState.user!.subscription = 'Premium';
  mockSession.mockResolvedValue({ subscription: 'Free' });
  renderSync();
  resume();
  await waitFor(() => expect(mockSetUser).toHaveBeenCalledWith(expect.objectContaining({ subscription: 'Free' })));
});
it('refreshes the end date even when the subscription tier is unchanged', async () => {
  mockState.user = { ...mockState.user!, subscription: 'Premium', subscription_date_fin: '2026-11-01' };
  mockSession.mockResolvedValue({ subscription: 'Premium', subscription_date_fin: '2026-12-01' });
  renderSync();
  resume();
  await waitFor(() => expect(mockSetUser).toHaveBeenCalledWith(expect.objectContaining({ subscription_date_fin: '2026-12-01' })));
});
it('keeps the cached profile on network failure', async () => {
  mockSession.mockRejectedValue(new Error('offline'));
  renderSync();
  resume();
  await waitFor(() => expect(mockSession).toHaveBeenCalledTimes(1));
  expect(mockSetUser).not.toHaveBeenCalled();
  expect(mockInvalidate).not.toHaveBeenCalled();
});
it('ignores a late response after logout', async () => {
  let complete: (value: { subscription: string }) => void = () => undefined;
  mockSession.mockReturnValue(new Promise(resolve => { complete = resolve; }));
  renderSync();
  resume();
  await waitFor(() => expect(mockSession).toHaveBeenCalledTimes(1));
  mockState = { ...mockState, firebaseUser: null, isAuthenticated: false };
  await act(async () => complete({ subscription: 'Premium' }));
  expect(mockSetUser).not.toHaveBeenCalled();
});
