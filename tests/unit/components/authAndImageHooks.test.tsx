/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { AuthScreen } from '../../../features/auth/components/AuthScreen';
import { useSignIn } from '../../../features/auth/hooks/useSignIn';
import { useUserImageUrl } from '../../../features/settings/hooks/useUserImageUrl';
import { useAnimalImageUrl } from '../../../hooks/queries/useAnimalImageUrl';
import { useWishImageQuery } from '../../../hooks/queries/useWishImageQuery';
import { authService } from '../../../services/auth/FirebaseAuthService';
import { FileService } from '../../../services/api/FileService';
import { createQueryWrapper } from '../../utils/queryWrapper';

const mockTheme = { colors: {}, isDark: false };
const mockLayout = { authMaxWidth: 390, short: false, largeText: false };

jest.mock('react-native', () => {
  const Container = ({ children, testID }: { children: ReactNode; testID?: string }) => <div data-testid={testID}>{children}</div>;
  return {
    ImageBackground: Container,
    Keyboard: { dismiss: jest.fn() },
    KeyboardAvoidingView: ({ children, behavior }: { children: ReactNode; behavior: string }) => <aside data-testid="keyboard" data-behavior={behavior}>{children}</aside>,
    Platform: { OS: 'ios' },
    ScrollView: ({ children, testID }: { children: ReactNode; testID?: string }) => <section data-testid={testID}>{children}</section>,
    TouchableWithoutFeedback: ({ children, onPress }: { children: ReactNode; onPress: () => void }) => <div onClick={onPress}>{children}</div>,
    View: Container,
  };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
jest.mock('../../../assets/wallpaper_login.png', () => 1);
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => mockTheme }));
jest.mock('../../../shared/components/ui/layout/useResponsiveLayout', () => ({ useResponsiveLayout: () => mockLayout }));
jest.mock('../../../services/auth/FirebaseAuthService', () => ({ authService: { signIn: jest.fn(), signInWithApple: jest.fn(), signInWithGoogle: jest.fn() } }));
jest.mock('../../../services/api/FileService', () => ({ FileService: { getCachedDownloadUrl: jest.fn(), getDownloadUrl: jest.fn() } }));

const files = jest.mocked(FileService);
const auth = jest.mocked(authService);

beforeEach(() => {
  jest.resetAllMocks();
  Object.assign(mockLayout, { authMaxWidth: 390, short: false, largeText: false });
  mockTheme.isDark = false;
  jest.requireMock('react-native').Platform.OS = 'ios';
});

it('garde le formulaire accessible au clavier quand la fenêtre est courte ou en texte agrandi', () => {
  const authPage = (scroll?: boolean) => <AuthScreen testID="auth" scroll={scroll} centered>{'Connexion Vasco'}</AuthScreen>;
  const { rerender } = render(authPage(false));
  expect(screen.getByTestId('auth').tagName).toBe('DIV');
  expect(screen.getByTestId('keyboard').getAttribute('data-behavior')).toBe('padding');
  jest.requireMock('react-native').Platform.OS = 'android';
  mockLayout.short = true;
  mockTheme.isDark = true;
  rerender(authPage(false));
  expect(screen.getByTestId('auth').tagName).toBe('SECTION');
  expect(screen.getByTestId('keyboard').getAttribute('data-behavior')).toBe('height');
  fireEvent.click(screen.getByText('Connexion Vasco'));
  expect(jest.requireMock('react-native').Keyboard.dismiss).toHaveBeenCalled();
  mockLayout.short = false;
  mockLayout.largeText = true;
  rerender(authPage(false));
  expect(screen.getByTestId('auth').tagName).toBe('SECTION');
  rerender(authPage());
  expect(screen.getByTestId('auth').tagName).toBe('SECTION');
});

it('valide les identifiants avant de contacter Firebase puis remet le formulaire en état après un refus', async () => {
  const { result } = renderHook(useSignIn);
  auth.signIn.mockRejectedValueOnce(new Error('refus')).mockResolvedValueOnce(undefined as never);
  await act(async () => { await expect(result.current.signIn('incorrect', '')).resolves.toBe(false); });
  expect(result.current.errors).toEqual({ email: 'Adresse e-mail invalide', password: 'Mot de passe requis' });
  expect(auth.signIn).not.toHaveBeenCalled();
  await act(async () => { await expect(result.current.signIn('alice@example.test', 'secret')).resolves.toBe(false); });
  expect(result.current.errors).toEqual({ form: 'E-mail ou mot de passe incorrect' });
  expect(result.current.loading).toBe(false);
  await act(async () => { await expect(result.current.signIn('alice@example.test', 'secret')).resolves.toBe(true); });
  expect(auth.signIn).toHaveBeenLastCalledWith('alice@example.test', 'secret');
  expect(result.current.errors).toEqual({});
});

it('écarte une seconde connexion pendant une connexion Google et signale les refus des fournisseurs', async () => {
  const { result } = renderHook(useSignIn);
  let release!: () => void;
  auth.signInWithGoogle.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(undefined as never); }));
  let ongoing!: Promise<boolean>;
  act(() => { ongoing = result.current.signInWithGoogle(); });
  expect(result.current.loading).toBe(true);
  await act(async () => { await expect(result.current.signInWithApple()).resolves.toBe(false); });
  expect(auth.signInWithApple).not.toHaveBeenCalled();
  await act(async () => { release(); await expect(ongoing).resolves.toBe(true); });
  for (const [login, service, message] of [
    [result.current.signInWithGoogle, auth.signInWithGoogle, 'Connexion Google impossible. Réessayez.'],
    [result.current.signInWithApple, auth.signInWithApple, 'Connexion Apple impossible. Réessayez.'],
  ] as const) {
    service.mockRejectedValueOnce(new Error('annulation'));
    await act(async () => { await expect(login()).resolves.toBe(false); });
    expect(result.current.errors.form).toBe(message);
  }
});

it('précharge les photos et conserve le cache lorsque la signature ne peut être actualisée', async () => {
  const cacheUrl = 'https://cache.example.test/photo';
  const renewedUrl = 'https://renewed.example.test/photo';
  files.getCachedDownloadUrl.mockImplementation((_name, kind) => kind === 'user' ? cacheUrl : undefined);
  files.getDownloadUrl.mockImplementation(async (_name, kind) => {
    if (kind === 'user') throw new Error('hors ligne');
    return renewedUrl;
  });
  const initialProps = { name: undefined as string | undefined, id: undefined as string | undefined };
  const { result, rerender } = renderHook(({ name, id }) => ({
    user: useUserImageUrl(name, id), animal: useAnimalImageUrl(name, id),
  }), { initialProps });
  expect(result.current).toEqual({ user: undefined, animal: null });
  rerender({ name: 'portrait.jpg', id: '18' });
  await waitFor(() => expect(result.current.animal).toBe(renewedUrl));
  expect(result.current.user).toBe(cacheUrl);
  expect(files.getDownloadUrl).toHaveBeenCalledWith('portrait.jpg', 'animal', '18');
  expect(files.getDownloadUrl).toHaveBeenCalledWith('portrait.jpg', 'user', '18');
  rerender({ name: 'portrait.jpg', id: undefined });
  expect(result.current).toEqual({ user: undefined, animal: null });
});

it('ne demande la photo d’un souhait que si son fichier existe', async () => {
  files.getDownloadUrl.mockResolvedValue('https://images.example.test/cadeau');
  const { result, rerender } = renderHook((filename?: string) => useWishImageQuery(8, filename), {
    initialProps: undefined as string | undefined, wrapper: createQueryWrapper(),
  });
  expect(result.current.fetchStatus).toBe('idle');
  expect(files.getDownloadUrl).not.toHaveBeenCalled();
  rerender('cadeau.jpg');
  await waitFor(() => expect(result.current.data).toBe('https://images.example.test/cadeau'));
  expect(files.getDownloadUrl).toHaveBeenCalledWith('cadeau.jpg', 'wish', 8);
});
