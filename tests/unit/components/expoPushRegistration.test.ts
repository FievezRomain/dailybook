import { Platform } from 'react-native';
import { getExpoPushTokenAsync, getPermissionsAsync, requestPermissionsAsync, setNotificationChannelAsync } from 'expo-notifications';
import { ExpoNotificationService } from '../../../services/notifications/ExpoNotificationService';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('expo-constants', () => ({ expoConfig: { extra: { eas: { projectId: 'fixture-project' } } } }));
jest.mock('expo-notifications', () => ({
  getExpoPushTokenAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));

const check = getPermissionsAsync as jest.Mock;
const request = requestPermissionsAsync as jest.Mock;
const readToken = getExpoPushTokenAsync as jest.Mock;
const createChannel = setNotificationChannelAsync as jest.Mock;

const undetermined = { status: 'undetermined', granted: false, canAskAgain: true };
const granted = { status: 'granted', granted: true, canAskAgain: true };
const denied = { status: 'denied', granted: false, canAskAgain: false };

beforeEach(() => {
  jest.resetAllMocks();
  Platform.OS = 'ios';
  check.mockResolvedValue(undetermined);
  request.mockResolvedValue(granted);
  readToken.mockResolvedValue({ data: 'fixture-expo-token' });
});

it('requests permission before reading the iOS token for a new installation', async () => {
  await expect(new ExpoNotificationService().registerForPush()).resolves.toBe('fixture-expo-token');
  expect(request).toHaveBeenCalledTimes(1);
  expect(readToken).toHaveBeenCalledWith({ projectId: 'fixture-project' });
  expect(request.mock.invocationCallOrder[0]).toBeLessThan(readToken.mock.invocationCallOrder[0]!);
  expect(createChannel).not.toHaveBeenCalled();
});

it('initializes the Android channel before checking permission and requesting the token', async () => {
  Platform.OS = 'android';
  await expect(new ExpoNotificationService().registerForPush()).resolves.toBe('fixture-expo-token');
  expect(createChannel).toHaveBeenCalledWith('default', expect.any(Object));
  expect(createChannel.mock.invocationCallOrder[0]).toBeLessThan(check.mock.invocationCallOrder[0]!);
  expect(check.mock.invocationCallOrder[0]).toBeLessThan(request.mock.invocationCallOrder[0]!);
  expect(request.mock.invocationCallOrder[0]).toBeLessThan(readToken.mock.invocationCallOrder[0]!);
});

it('leaves permission untouched during a passive token lookup', async () => {
  await expect(new ExpoNotificationService().getToken()).resolves.toBeUndefined();
  expect(request).not.toHaveBeenCalled();
  expect(readToken).not.toHaveBeenCalled();
});

it('keeps an existing refusal and returns no token', async () => {
  check.mockResolvedValue(denied);
  await expect(new ExpoNotificationService().registerForPush()).resolves.toBeUndefined();
  expect(request).not.toHaveBeenCalled();
  expect(readToken).not.toHaveBeenCalled();
});

it('returns no token when the new permission request is declined', async () => {
  request.mockResolvedValue(denied);
  await expect(new ExpoNotificationService().registerForPush()).resolves.toBeUndefined();
  expect(request).toHaveBeenCalledTimes(1);
  expect(readToken).not.toHaveBeenCalled();
});
