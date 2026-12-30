/** @jest-environment jsdom */
import type { ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { EventDocumentsField } from '../../../features/events/components/EventDocumentsField';
import { NoteCard } from '../../../features/notes/components/NoteCard';
import { NotificationSwipeRow } from '../../../features/notifications/components/NotificationSwipeRow';
import { useNotificationPreferencesMutation } from '../../../hooks/queries/useNotificationPreferencesMutation';
import { updateNotificationPreferences } from '../../../services/api/AuthService';
import { useEventWizardStore } from '../../../stores/useEventWizardStore';
import type { UserProfile } from '../../../models/User';
import { createQueryWrapper } from '../../utils/queryWrapper';

const mockSetUser = jest.fn();
const mockAuth: { user?: UserProfile; setUser: typeof mockSetUser } = { user: undefined, setUser: mockSetUser };

jest.mock('react-native', () => ({
  Text: 'span', View: 'div',
  Pressable: ({ accessibilityLabel, onPress, children }: { accessibilityLabel: string; onPress: () => void; children: ReactNode }) => <button aria-label={accessibilityLabel} onClick={onPress}>{children}</button>,
}));
jest.mock('react-native-gesture-handler', () => ({ Swipeable: ({ children, renderRightActions }: { children: ReactNode; renderRightActions: () => ReactNode }) => <section>{children}{renderRightActions()}</section> }));
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));
jest.mock('../../../stores/useAuthStore', () => ({ useAuthStore: Object.assign((select: (state: typeof mockAuth) => unknown) => select(mockAuth), { getState: () => mockAuth }) }));
jest.mock('../../../services/api/AuthService', () => ({ updateNotificationPreferences: jest.fn() }));
jest.mock('../../../features/events/components/EventDocumentPicker', () => ({ EventDocumentPicker: ({ documents, onChange }: { documents: { name: string }[]; onChange: (items: { name: string }[]) => void }) => <>
  {documents.map((item) => <span key={item.name}>{item.name}</span>)}
  <button onClick={() => onChange([{ name: 'Compte rendu médical.pdf' }])}>Joindre un PDF</button>
</> }));
jest.mock('../../../shared/components/ui', () => ({
  Field: ({ children, label, filled }: { children: ReactNode; label: string; filled: boolean }) => <section aria-label={label} data-filled={filled}>{children}</section>,
  PremiumGate: ({ title, onComparePlans }: { title: string; onComparePlans: () => void }) => <button onClick={onComparePlans}>{title}</button>,
  NoteCard: ({ title, excerpt, pinned, onPress }: { title: string; excerpt: string; pinned: boolean; onPress: () => void }) => <button aria-label={title} aria-pressed={pinned} onClick={onPress}>{excerpt}</button>,
}));

const user = { id: '18', email: 'membre@example.test', subscription: 'free', daily_reminder_enabled: false };

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = user;
  useEventWizardStore.setState({ formData: {} });
});

it('ouvre l’explication Premium depuis les documents médicaux et ajoute la pièce au brouillon quand l’accès est accordé', () => {
  const compare = jest.fn();
  const { rerender } = render(<EventDocumentsField onComparePlans={compare} />);
  fireEvent.click(screen.getByRole('button', { name: 'Documents médicaux Premium' }));
  expect(compare).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Joindre un PDF' })).toBeNull();

  mockAuth.user = { ...user, subscription: 'Premium' };
  rerender(<EventDocumentsField onComparePlans={compare} />);
  const field = screen.getByRole('region', { name: 'Documents médicaux' });
  expect(field.getAttribute('data-filled')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Joindre un PDF' }));
  expect(screen.getByText('Compte rendu médical.pdf')).toBeDefined();
  expect(field.getAttribute('data-filled')).toBe('true');
  expect(useEventWizardStore.getState().formData.documents).toEqual([{ name: 'Compte rendu médical.pdf' }]);
});

it('propose les actions adaptées à l’état lu et transmet le geste de suppression', () => {
  const toggle = jest.fn(), remove = jest.fn();
  const row = (read: boolean) => <NotificationSwipeRow read={read} onToggleRead={toggle} onDelete={remove}><span>Rappel médical</span></NotificationSwipeRow>;
  const { rerender } = render(row(false));
  expect(screen.getByText('Rappel médical')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Marquer comme lue' }));
  rerender(row(true));
  fireEvent.click(screen.getByRole('button', { name: 'Marquer comme non lue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer la notification' }));
  expect(toggle).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
});

it('transmet à la carte la note épinglée et son extrait lisible', () => {
  const open = jest.fn();
  const note = { id: 8, titre: 'Soins', note: '**Panser** le cheval', content_format: 'markdown' as const };
  const { rerender } = render(<NoteCard note={note} onPress={open} />);
  expect(screen.getByRole('button', { name: 'Soins' }).getAttribute('aria-pressed')).toBe('false');
  rerender(<NoteCard note={{ ...note, is_pinned: true }} onPress={open} />);
  const card = screen.getByRole('button', { name: 'Soins' });
  expect(card.getAttribute('aria-pressed')).toBe('true');
  expect(card.textContent).toBe('Panser le cheval');
  fireEvent.click(card);
  expect(open).toHaveBeenCalledTimes(1);
});

it('synchronise le rappel confirmé par l’API sans rétablir un compte déjà déconnecté', async () => {
  const update = jest.mocked(updateNotificationPreferences);
  update.mockResolvedValue({ daily_reminder_enabled: true });
  const { result } = renderHook(useNotificationPreferencesMutation, { wrapper: createQueryWrapper() });

  await act(async () => { await result.current.mutateAsync(true); });
  expect(update.mock.calls[0]?.[0]).toBe(true);
  expect(mockSetUser).toHaveBeenCalledWith({ ...user, daily_reminder_enabled: true });
  mockAuth.user = undefined;
  await act(async () => { await result.current.mutateAsync(true); });
  expect(mockSetUser).toHaveBeenCalledTimes(1);
});
