/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { EventDocumentPicker, pickEventImageDocuments, pickEventPdfDocuments } from '../../../features/events/components/EventDocumentPicker';
import { EventQuickEditSheet } from '../../../features/events/components/EventQuickEditSheet';
import { EventCreateDetailsScreen } from '../../../features/events/screens/EventCreateDetailsScreen';
import { EventCreateOptionsScreen } from '../../../features/events/screens/EventCreateOptionsScreen';
import { eventToDuplicateWizardForm, eventToWizardForm } from '../../../features/events/eventCreationUtils';
import type { Event } from '../../../models/Event';
import { useEventWizardStore } from '../../../stores/useEventWizardStore';
import { createMockEvent } from '../../factories/event.factory';

jest.mock('react-native', () => ({
  View: ({ children, accessibilityLabel }: { children?: ReactNode; accessibilityLabel?: string }) =>
    <div aria-label={accessibilityLabel}>{children}</div>,
  Text: 'span',
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({ requestMediaLibraryPermissionsAsync: jest.fn(), launchImageLibraryAsync: jest.fn() }));
const mockUpdateEvent = jest.fn();
jest.mock('../../../hooks/queries/useAnimalsQuery', () => ({ useAnimalsQuery: () => ({ data: [] }) }));
jest.mock('../../../hooks/queries/useGroupsQuery', () => ({ useGroupsQuery: () => ({ data: [] }) }));
jest.mock('../../../hooks/queries/useEventsQuery', () => ({
  useEventMutations: () => ({ update: { mutateAsync: mockUpdateEvent } }),
}));
jest.mock('../../../features/events/eventDocumentUpload', () => ({ uploadPendingEventDocuments: async () => [] }));
jest.mock('expo-haptics', () => ({
  notificationAsync: async () => undefined,
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('../../../shared/components/ui', () => {
  const controls = jest.requireActual<typeof import('../../utils/formControls')>('../../utils/formControls');
  return {
    ...controls,
    FormSheet: ({ footer, ...props }: ComponentProps<typeof controls.FormSheet> & { footer?: ReactNode }) =>
      <><controls.FormSheet {...props} />{footer}</>,
    LinearProgress: () => null,
    Switch: ({ accessibilityLabel, value, onValueChange }: {
      accessibilityLabel: string; value: boolean; onValueChange: (value: boolean) => void;
    }) => <input type="checkbox" aria-label={accessibilityLabel} checked={value} onChange={(event) => onValueChange(event.target.checked)} />,
    TimePicker: () => null,
  };
});
jest.mock('../../../features/events/components/EventDocumentsField', () => ({ EventDocumentsField: () => null }));
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));

beforeEach(() => jest.resetAllMocks());

it('ouvre la sélection des animaux depuis la copie d’un ancien rendez-vous', () => {
  const appointment = createMockEvent({
    nom: 'Vaccin', eventtype: 'rdv', dateevent: '2027-01-03', animaux: [2], frequencevalue: 'tlj',
  });
  const wizard = useEventWizardStore.getState();
  wizard.reset();
  wizard.setFormData(eventToDuplicateWizardForm(appointment));
  const onContinue = jest.fn();
  const { unmount } = render(<EventCreateDetailsScreen onBack={jest.fn()} onContinue={onContinue} />);

  expect(screen.getByDisplayValue('Copie de Vaccin')).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Répétition' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Choisir les animaux' }));
  expect(onContinue).toHaveBeenCalledTimes(1);
  unmount();
  wizard.reset();
});

it('envoie le classement, la note, le compte rendu et le montant normalisés pour un concours', async () => {
  const event = createMockEvent({ eventtype: 'concours', state: ' Terminé ', is_completed: true, placement: '3e', note: 2, depense: 15, commentaire: 'Avant' });
  const onSave = jest.fn().mockResolvedValue(undefined);
  render(<EventQuickEditSheet event={event} onClose={jest.fn()} onSave={onSave} />);

  const save = screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Terminé' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.change(screen.getByLabelText('Dépense'), { target: { value: '-3' } });
  expect(save.disabled).toBe(true);
  expect(screen.getByRole('alert').textContent).toBe('Saisissez un montant positif.');
  fireEvent.change(screen.getByLabelText('Dépense'), { target: { value: '12,50' } });
  fireEvent.change(screen.getByLabelText('Classement'), { target: { value: ' 1er ' } });
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Compte rendu'), { target: { value: ' Nouvelle note ' } });
  fireEvent.click(screen.getByRole('button', { name: 'À faire' }));
  fireEvent.click(save);

  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ state: 'pending', note: 5, placement: '1er', depense: 12.5, commentaire: 'Nouvelle note' }));
});

it('garde la saisie après un refus et permet de vider les champs facultatifs', async () => {
  const event = createMockEvent({ eventtype: 'concours', placement: '3e', note: 2, depense: 15 }) as unknown as Event;
  const onSave = jest.fn().mockRejectedValueOnce(new Error('refus')).mockResolvedValueOnce(undefined);
  render(<EventQuickEditSheet event={event} onClose={jest.fn()} onSave={onSave} />);
  for (const label of ['Note', 'Classement', 'Dépense']) fireEvent.change(screen.getByLabelText(label), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/n’a pas pu être enregistrée/);
  expect((screen.getByLabelText('Classement') as HTMLInputElement).value).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ state: 'pending', note: null, placement: null, depense: null }));
  expect(screen.queryByRole('alert')).toBeNull();
});

it('ne présente et ne transmet que les champs du type d’événement', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  render(<EventQuickEditSheet event={createMockEvent({ eventtype: 'soins', state: 'pending' }) as unknown as Event} onClose={jest.fn()} onSave={onSave} />);
  expect(screen.queryByLabelText('Note')).toBeNull();
  expect(screen.queryByLabelText('Classement')).toBeNull();
  fireEvent.change(screen.getByLabelText('Dépense'), { target: { value: 'invalide' } });
  expect((screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Dépense'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ state: 'pending', depense: 0 }));
});

it('enregistre un compte rendu de 5 000 caractères', async () => {
  const onSave = jest.fn().mockResolvedValue(undefined);
  render(<EventQuickEditSheet event={createMockEvent({ eventtype: 'rdv' })} onClose={jest.fn()} onSave={onSave} />);
  const comment = 'é'.repeat(5000);
  fireEvent.change(screen.getByLabelText('Compte rendu'), { target: { value: comment + 'x' } });
  expect((screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Compte rendu'), { target: { value: comment } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ commentaire: comment })));
});

it('permet d’annuler le rappel annuel depuis la modification de toute la série', async () => {
  const wizard = useEventWizardStore.getState();
  wizard.reset();
  wizard.setFormData({ ...eventToWizardForm(createMockEvent({
    id: 42, eventtype: 'soins', idparent: 3, rappelnotification: 'Annee', frequencevalue: 'daily',
  })), updateScope: 'series' });
  mockUpdateEvent.mockResolvedValue(undefined);
  const onCreated = jest.fn();
  const { unmount } = render(<EventCreateOptionsScreen eventId={42} onBack={jest.fn()} onCreated={onCreated} />);
  const control = screen.getByRole('checkbox', { name: 'Me rappeler dans un an' }) as HTMLInputElement;
  expect(control.checked).toBe(true);
  expect(screen.getByText('Un seul rappel, un an après la première occurrence.')).toBeDefined();
  fireEvent.click(control);
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith(42));
  expect(mockUpdateEvent).toHaveBeenCalledWith({ id: '42', body: expect.objectContaining({
    rappelnotification: null, update_scope: 'series', preserve_reminder: true,
  }) });
  unmount();
  wizard.reset();
});

it('annule silencieusement le sélecteur PDF et remonte une erreur en cas de panne', async () => {
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({ canceled: true, assets: null }).mockRejectedValueOnce(new Error('indisponible'));
  await expect(pickEventPdfDocuments()).resolves.toEqual({ documents: [] });
  await expect(pickEventPdfDocuments()).rejects.toThrow('Impossible d’ouvrir le sélecteur de fichiers');
});

it('déduit les formats image et conserve les métadonnées fournies par le sélecteur', async () => {
  const assets = ['HEIC', 'heif', 'avif', 'webp', 'png', 'jpeg'].map((extension, index) => ({
    uri: `file:///photo-${index}`, fileName: `photo.${extension}`, width: 10, height: 10,
  }));
  jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true } as ImagePicker.MediaLibraryPermissionResponse);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [...assets, { uri: 'file:///temp', width: 10, height: 10, mimeType: 'image/gif', fileSize: 24 }] });

  const result = await pickEventImageDocuments();
  expect(result.documents.map(({ mimeType }) => mimeType)).toEqual(['image/heic', 'image/heif', 'image/avif', 'image/webp', 'image/png', 'image/jpeg', 'image/gif']);
  expect(result.documents.at(-1)).toMatchObject({ name: expect.stringMatching(/^document-medical-\d+-6\.jpg$/), size: 24, localUri: 'file:///temp' });
});

it('distingue l’annulation de la photothèque et l’échec du sélecteur natif', async () => {
  jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true } as ImagePicker.MediaLibraryPermissionResponse);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: true, assets: null }).mockRejectedValueOnce('pont indisponible');
  await expect(pickEventImageDocuments()).resolves.toEqual({ documents: [] });
  await expect(pickEventImageDocuments()).rejects.toThrow('Impossible d’ouvrir la photothèque');
});

it('ajoute un PDF aux pièces existantes puis retire précisément le document choisi', async () => {
  const existing = { name: 'Photo.png', mimeType: 'image/png' };
  const newFile = { name: 'Bilan.pdf', localUri: 'file:///bilan.pdf', mimeType: 'application/pdf', size: 36 };
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: false, assets: [{ uri: newFile.localUri, name: newFile.name, size: newFile.size, lastModified: 1 }] });
  const onChange = jest.fn();
  const { rerender } = render(<EventDocumentPicker documents={[existing]} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Choisir des PDF' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([existing, newFile]));
  rerender(<EventDocumentPicker documents={[existing, newFile]} onChange={onChange} />);
  expect(screen.getByText('Bilan.pdf Prêt à être envoyé')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Retirer Photo.png' }));
  expect(onChange).toHaveBeenLastCalledWith([newFile]);
  rerender(<EventDocumentPicker documents={[newFile]} onChange={onChange} disabled />);
  expect(screen.queryByRole('button', { name: 'Retirer Bilan.pdf' })).toBeNull();
  expect((screen.getByRole('button', { name: 'Choisir des PDF' }) as HTMLButtonElement).disabled).toBe(true);
});

it('signale le refus de permission puis permet de sélectionner une image après autorisation', async () => {
  jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValueOnce({ granted: false } as ImagePicker.MediaLibraryPermissionResponse).mockResolvedValueOnce({ granted: true } as ImagePicker.MediaLibraryPermissionResponse);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///photo.png', fileName: 'photo.png', width: 10, height: 10 }] });
  const onChange = jest.fn();
  render(<EventDocumentPicker documents={[]} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Choisir des images' }));
  expect((await screen.findByRole('alert')).textContent).toContain('Autorisez Vasco');
  expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Fermer le message' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choisir des images' }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ name: 'photo.png', mimeType: 'image/png' })]));
  expect(screen.queryByRole('alert')).toBeNull();
});
