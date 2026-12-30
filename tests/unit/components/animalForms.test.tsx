/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AnimalActionDialogs } from '../../../features/animals/components/AnimalActionDialogs';
import { AnimalMeasurementSheet } from '../../../features/animals/components/AnimalMeasurementSheet';
import { createMockAnimal } from '../../factories/animal.factory';

const mockMutations = {
  createHistory: { isPending: false, mutateAsync: jest.fn() },
  updateHistory: { isPending: false, mutateAsync: jest.fn() },
  update: { isPending: false, mutateAsync: jest.fn() },
  remove: { isPending: false, mutateAsync: jest.fn() },
};

jest.mock('react-native', () => ({ Text: 'span' }));
jest.mock('../../../hooks/queries/useAnimalsQuery', () => ({ useAnimalMutations: () => mockMutations }));
jest.mock('../../../shared/components/ui', () => jest.requireActual('../../utils/formControls'));
jest.mock('../../../theme/useAppTheme', () => ({ useAppTheme: () => ({ colors: {} }) }));

const animal = createMockAnimal({ id: 8, nom: 'Nox' });
const record = { id: 9, idanimal: 8, value: 18, datemodification: '2026-04-04' };

beforeEach(() => {
  Object.values(mockMutations).forEach(({ mutateAsync }) => mutateAsync.mockReset().mockResolvedValue(undefined));
});

it('crée une mesure avec date, type et unité choisis, après validation du nombre', async () => {
  const saved = jest.fn();
  render(<AnimalMeasurementSheet animal={animal} onClose={jest.fn()} onSaved={saved} />);

  const save = screen.getByRole('button', { name: 'Enregistrer la mesure' });
  fireEvent.click(save);
  expect(screen.getByRole('alert').textContent).toBe('Saisissez une valeur positive.');
  fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: 'abc' } });
  fireEvent.click(save);
  fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: '-1' } });
  fireEvent.click(save);
  expect(mockMutations.createHistory.mutateAsync).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Type de mesure' }));
  fireEvent.click(screen.getByRole('button', { name: 'Taille' }));
  fireEvent.click(screen.getByRole('button', { name: 'Valider le type' }));
  fireEvent.click(screen.getByRole('button', { name: 'Date' }));
  fireEvent.change(screen.getByLabelText('Jour'), { target: { value: '2026-05-01' } });
  fireEvent.click(screen.getByRole('button', { name: 'Valider la date' }));
  fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: '43,2' } });
  fireEvent.click(save);

  await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
  expect(mockMutations.createHistory.mutateAsync).toHaveBeenCalledWith({ animalId: '8', body: { idAnimal: 8, item: 'taille', value: 43.2, unity: 'cm', datemodification: '2026-05-01' } });
});

it('conserve la mesure existante en cas d’erreur et permet de réessayer sans changer son type', async () => {
  const saved = jest.fn();
  mockMutations.updateHistory.mutateAsync.mockRejectedValueOnce(new Error('hors ligne'));
  render(<AnimalMeasurementSheet animal={animal} record={record} onClose={jest.fn()} onSaved={saved} />);
  expect((screen.getByRole('button', { name: 'Type de mesure' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Valeur'), { target: { value: '19.5' } });
  const save = screen.getByRole('button', { name: 'Enregistrer la mesure' });
  fireEvent.click(save);
  await screen.findByRole('alert');
  expect(saved).not.toHaveBeenCalled();
  expect((screen.getByLabelText('Valeur') as HTMLInputElement).value).toBe('19.5');
  fireEvent.click(save);

  await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
  expect(mockMutations.updateHistory.mutateAsync).toHaveBeenLastCalledWith({ animalId: '8', historyId: '9', body: { idAnimal: 8, item: 'poids', value: 19.5, unity: 'kg', datemodification: '2026-04-04' } });
});

it.each([['departure', 'départ', 'datedepart'], ['death', 'décès', 'datedeces']] as const)('conserve la date de %s après un refus du serveur', async (action, noun, field) => {
  const done = jest.fn();
  mockMutations.update.mutateAsync.mockRejectedValueOnce(new Error('refus'));
  render(<AnimalActionDialogs action={action} animal={animal} onClose={jest.fn()} onDone={done} />);
  const confirm = screen.getByRole('button', { name: 'Confirmer' }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  expect(mockMutations.update.mutateAsync).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: `Date de ${noun}` }));
  fireEvent.change(screen.getByLabelText('Jour'), { target: { value: '2026-06-15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Valider la date' }));
  fireEvent.click(confirm);
  expect((await screen.findByRole('alert')).textContent).toContain(`Impossible de signaler ce ${noun}`);
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(confirm);

  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(mockMutations.update.mutateAsync).toHaveBeenLastCalledWith({ id: '8', body: expect.objectContaining({ [field]: '2026-06-15', nom: 'Nox' }) });
});

it('demande confirmation pour supprimer un animal et laisse réessayer si la suppression échoue', async () => {
  const done = jest.fn();
  mockMutations.remove.mutateAsync.mockRejectedValueOnce(new Error('refus'));
  render(<AnimalActionDialogs action="delete" animal={animal} onClose={jest.fn()} onDone={done} />);

  const dialog = within(screen.getByRole('dialog', { name: /Supprimer définitivement Nox/ }));
  expect(mockMutations.remove.mutateAsync).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Supprimer' }));
  await dialog.findByText(/Impossible de supprimer cet animal/);
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(mockMutations.remove.mutateAsync).toHaveBeenLastCalledWith('8');
});
