/** @jest-environment jsdom */
import { act, renderHook, waitFor } from '@testing-library/react';
import * as Haptics from 'expo-haptics';
import * as AnimalsService from '../../../services/api/AnimalsService';
import * as EventService from '../../../services/api/EventService';
import * as GroupService from '../../../services/api/GroupService';
import * as ObjectifService from '../../../services/api/ObjectifService';
import * as WishService from '../../../services/api/WishService';
import { eventChanges } from '../../../tests/factories/event.factory';
import { createMockAnimal } from '../../../tests/factories/animal.factory';
import { createQueryTestClient, createQueryWrapper } from '../../../tests/utils/queryWrapper';
import { ANIMALS_KEY, useAnimalBodyPicturesQuery, useAnimalHistoryQuery, useAnimalMutations } from '../useAnimalsQuery';
import { EVENTS_KEY, useAgendaHighlightsQuery, useEventMutations } from '../useEventsQuery';
import { GROUPS_KEY, useGroupMutations } from '../useGroupsQuery';
import { OBJECTIFS_KEY, useObjectifMutations } from '../useObjectifsQuery';
import { WISHES_KEY, useWishMutations } from '../useWishesQuery';
import type { AnimalHistoryPayload } from '../../../features/animals/types';
import type { Event } from '../../../models/Event';
import type { Objectif } from '../../../models/Objectif';

jest.mock('../../../services/api/AnimalsService');
jest.mock('../../../services/api/EventService');
jest.mock('../../../services/api/GroupService');
jest.mock('../../../services/api/ObjectifService');
jest.mock('../../../services/api/WishService');
jest.mock('../../../services/api/FileService', () => ({ FileService: {}, fileDownloadKey: jest.fn() }));

const animals = jest.mocked(AnimalsService);
const events = jest.mocked(EventService);
const groups = jest.mocked(GroupService);
const objectives = jest.mocked(ObjectifService);
const wishes = jest.mocked(WishService);
const haptics = jest.mocked(Haptics.notificationAsync);
const offline = new Error('Connexion interrompue');

beforeEach(() => jest.clearAllMocks());

const history: AnimalHistoryPayload = { idAnimal: 8, item: 'poids', value: 24.5 };
const picture = { idanimal: 8, filename: 'evolution.jpg' };
const animal = createMockAnimal({ id: 8, nom: 'Nox' });
const secondAnimal = createMockAnimal({ id: 17 });
const group = { id: 7, name: 'Écurie', active: true };
const eventPayload = { dateevent: '2026-04-04', eventtype: 'balade', animaux: [8], nom: 'Balade' };
const event = { ...eventPayload, id: 5, state: 'pending' } as unknown as Event;
const eventOther = { ...event, id: 6 };
const objective = { status: 'in_progress', id: 14, title: 'Reprise', datedebut: new Date('2026-04-01'), datefin: new Date('2026-04-16'), animaux: [8], sousetapes: [{ id: 38, etape: 'Marcher', state: false, order: 0 }, { id: 39, etape: 'Trottiner', state: false, order: 1 }] } satisfies Objectif;

it('charge les mesures et les photos pour un animal sélectionné uniquement', async () => {
  animals.getAnimalBodyPictures.mockResolvedValue([]);
  animals.getAnimalHistory.mockResolvedValue([{ id: 42, idanimal: 8, value: 24.5, datemodification: '2026-04-04' }]);
  const { result, rerender } = renderHook(({ id, picturesEnabled }) => ({
    pictures: useAnimalBodyPicturesQuery(id, picturesEnabled), history: useAnimalHistoryQuery(id, 'poids'),
  }), { wrapper: createQueryWrapper(), initialProps: { id: '', picturesEnabled: true } });
  expect(result.current.history.fetchStatus).toBe('idle');
  expect(result.current.pictures.fetchStatus).toBe('idle');
  rerender({ id: '8', picturesEnabled: false });
  await waitFor(() => expect(result.current.history.data?.[0]?.value).toBe(24.5));
  expect(animals.getAnimalHistory).toHaveBeenCalledWith('8', 'poids');
  expect(animals.getAnimalBodyPictures).not.toHaveBeenCalled();
  rerender({ id: '8', picturesEnabled: true });
  await waitFor(() => expect(result.current.pictures.isSuccess).toBe(true));
  expect(animals.getAnimalBodyPictures).toHaveBeenCalledWith('8');
});

const animalHistoryChanges = [
  { name: 'créer une mesure', request: animals.createAnimalHistory, args: ['8', history], key: ['animals', '8', 'history', 'poids'], apply: (m: ReturnType<typeof useAnimalMutations>) => m.createHistory.mutateAsync({ animalId: '8', body: history }) },
  { name: 'modifier une mesure', request: animals.updateAnimalHistory, args: ['8', 'poids', '42', history], key: ['animals', '8', 'history', 'poids'], apply: (m: ReturnType<typeof useAnimalMutations>) => m.updateHistory.mutateAsync({ animalId: '8', historyId: '42', body: history }) },
  { name: 'supprimer une mesure', request: animals.deleteAnimalHistory, args: ['8', 'poids', '42'], key: ['animals', '8', 'history', 'poids'], apply: (m: ReturnType<typeof useAnimalMutations>) => m.deleteHistory.mutateAsync({ animalId: '8', historyId: '42', item: 'poids' }) },
  { name: 'ajouter une photo', request: animals.addAnimalBodyPicture, args: ['8', picture], key: ['animals', '8', 'body-pictures'], apply: (m: ReturnType<typeof useAnimalMutations>) => m.addBodyPicture.mutateAsync({ animalId: '8', body: picture }) },
  { name: 'supprimer une photo', request: animals.deleteAnimalBodyPicture, args: ['6'], key: ['animals', '8', 'body-pictures'], apply: (m: ReturnType<typeof useAnimalMutations>) => m.deleteBodyPicture.mutateAsync({ animalId: '8', pictureId: '6' }) },
];

it.each(animalHistoryChanges)('$name déclenche une actualisation après confirmation seulement', async ({ request, args, apply, key }) => {
  const client = createQueryTestClient();
  client.setQueryData(key, []);
  request.mockRejectedValueOnce(offline).mockResolvedValueOnce(undefined as never);
  haptics.mockRejectedValueOnce(new Error('Haptique indisponible'));
  const { result } = renderHook(useAnimalMutations, { wrapper: createQueryWrapper(client) });

  await act(async () => { await expect(apply(result.current)).rejects.toBe(offline); });
  expect(client.getQueryState(key)?.isInvalidated).toBe(false);
  expect(haptics).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);

  await act(async () => { await apply(result.current); });
  expect(request).toHaveBeenLastCalledWith(...args);
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
});

it.each([false, true])('restaure les animaux après l’échec d’une modification (multipart %s)', async (multipart) => {
  const client = createQueryTestClient();
  client.setQueryData(ANIMALS_KEY, [animal, secondAnimal]);
  const body = multipart ? new FormData() : { id: 8, nom: 'Nox modifié', espece: 'Cheval' };
  animals.updateAnimal.mockImplementationOnce(async () => {
    expect(client.getQueryData(ANIMALS_KEY)).toEqual([{ ...animal, nom: multipart ? 'Nox' : 'Nox modifié', syncing: true }, secondAnimal]);
    throw offline;
  }).mockResolvedValueOnce(animal);
  const { result } = renderHook(useAnimalMutations, { wrapper: createQueryWrapper(client) });
  await act(async () => { await expect(result.current.update.mutateAsync({ id: '8', body })).rejects.toBe(offline); });
  expect(client.getQueryData(ANIMALS_KEY)).toEqual([animal, secondAnimal]);
  await act(async () => { await result.current.update.mutateAsync({ id: '8', body }); });
  expect(animals.updateAnimal).toHaveBeenLastCalledWith('8', body);
  expect(client.getQueryState(ANIMALS_KEY)?.isInvalidated).toBe(true);
});

it('annule une mutation de groupe refusée et conserve les autres groupes', async () => {
  const client = createQueryTestClient();
  const remaining = { id: 9, name: 'Autre écurie', active: true };
  client.setQueryData(GROUPS_KEY, [group, remaining]);
  groups.updateGroup.mockImplementationOnce(async () => {
    expect(client.getQueryData(GROUPS_KEY)).toEqual([{ ...group, name: 'Cercle', syncing: true }, remaining]);
    throw offline;
  }).mockResolvedValueOnce(group);
  groups.deleteGroup.mockRejectedValueOnce(offline);
  haptics.mockRejectedValue(new Error('Haptique indisponible'));
  const { result } = renderHook(useGroupMutations, { wrapper: createQueryWrapper(client) });
  const update = () => result.current.update.mutateAsync({ id: '7', body: { id: 7, name: 'Cercle' } });
  await act(async () => { await expect(update()).rejects.toBe(offline); });
  await act(async () => { await expect(result.current.remove.mutateAsync('7')).rejects.toBe(offline); });
  expect(client.getQueryData(GROUPS_KEY)).toEqual([group, remaining]);
  await act(async () => { await update(); });
  expect(client.getQueryState(GROUPS_KEY)?.isInvalidated).toBe(true);
  haptics.mockResolvedValue(undefined);
});

it.each([true, false])('applique les événements confirmés et préserve le cache en cas d’erreur (haptique %s)', async (enabled) => {
  const client = createQueryTestClient();
  const dayKey = [...EVENTS_KEY, 'list', { dateFrom: '2026-04-04', dateTo: '2026-04-04' }];
  const otherKey = [...EVENTS_KEY, 'list', { dateFrom: '2026-04-06', dateTo: '2026-04-06' }];
  const longWalk = { ...event, calendar_end: '2026-04-07' };
  const unrelated = { ...eventOther, dateevent: '2026-04-06' };
  client.setQueryData(dayKey, [longWalk]);
  client.setQueryData(otherKey, [unrelated, longWalk]);
  const body = { ...eventPayload, id: 5, nom: 'Nouvelle balade', update_scope: 'following' as const };
  const updated = { ...event, nom: body.nom, calendar_end: '2026-04-05' };
  events.updateEvent.mockRejectedValueOnce(offline).mockResolvedValueOnce(eventChanges(updated));
  events.createEvent.mockRejectedValueOnce(offline);
  const { result } = renderHook(() => useEventMutations({ haptics: enabled }), { wrapper: createQueryWrapper(client) });
  const update = () => result.current.update.mutateAsync({ id: '5', body });

  await act(async () => { await expect(update()).rejects.toBe(offline); });
  await act(async () => { await expect(result.current.create.mutateAsync(eventPayload)).rejects.toBe(offline); });
  expect(client.getQueryData(otherKey)).toEqual([unrelated, longWalk]);
  await act(async () => { await update(); });
  expect(events.updateEvent).toHaveBeenLastCalledWith('5', body);
  expect(client.getQueryData(dayKey)).toEqual([updated]);
  expect(client.getQueryData(otherKey)).toEqual([unrelated]);
  expect(events.getEvents).not.toHaveBeenCalled();
  expect(haptics).toHaveBeenCalledTimes(enabled ? 3 : 0);
});

it('préserve les autres événements, transmet la portée de série et réconcilie la mise à jour partielle', async () => {
  const client = createQueryTestClient();
  const key = [...EVENTS_KEY, 'list', {}];
  client.setQueryData(key, [event, eventOther]);
  const completed = { ...event, state: 'completed', is_completed: true };
  events.patchEvent.mockRejectedValueOnce(offline).mockResolvedValueOnce(eventChanges(completed));
  events.deleteEvent.mockRejectedValueOnce(offline).mockResolvedValueOnce({ event_id: 5, upserted: [], removed_ids: [5] });
  const { result } = renderHook(useEventMutations, { wrapper: createQueryWrapper(client) });
  const patch = () => result.current.patch.mutateAsync({ id: '5', body: { state: 'completed' } });
  const remove = () => result.current.remove.mutateAsync({ id: '5', scope: 'series' });

  await act(async () => { await expect(patch()).rejects.toBe(offline); await expect(remove()).rejects.toBe(offline); });
  expect(client.getQueryData(key)).toEqual([event, eventOther]);
  await act(async () => { await patch(); });
  expect(client.getQueryData(key)).toEqual([eventOther, completed]);
  await act(async () => { await remove(); });
  expect(client.getQueryData(key)).toEqual([eventOther]);
  expect(events.deleteEvent).toHaveBeenLastCalledWith('5', 'series');
});

it('relit uniquement l’événement quand une pièce jointe est ajoutée ou retirée', async () => {
  const client = createQueryTestClient();
  const key = [...EVENTS_KEY, 'list', {}];
  client.setQueryData(key, [event]);
  events.getAgendaHighlights.mockResolvedValue([]);
  events.getEvent.mockResolvedValueOnce({ ...event, documents: [{ name: 'rapport.pdf' }] }).mockResolvedValueOnce(event);
  events.deleteEventDocument.mockResolvedValue(undefined);
  const { result } = renderHook(() => ({ changes: useEventMutations(), highlights: useAgendaHighlightsQuery(2026) }), { wrapper: createQueryWrapper(client) });
  await waitFor(() => expect(result.current.highlights.isSuccess).toBe(true));
  expect(events.getAgendaHighlights).toHaveBeenLastCalledWith(2026);
  await act(async () => { await result.current.changes.refreshEvent(5); });
  expect(client.getQueryData(key)).toEqual([{ ...event, documents: [{ name: 'rapport.pdf' }] }]);
  await act(async () => { await result.current.changes.deleteDocument.mutateAsync({ eventId: '5', filename: 'rapport.pdf' }); });
  expect(events.deleteEventDocument).toHaveBeenCalledWith('5', 'rapport.pdf');
  expect(client.getQueryData(key)).toEqual([event]);
  expect(events.getEvent).toHaveBeenNthCalledWith(2, 5);
  expect(events.getAgendaHighlights).toHaveBeenCalledTimes(1);
});

it('met à jour une seule sous-étape et annule ce changement lorsque le serveur le refuse', async () => {
  const client = createQueryTestClient();
  const second = { ...objective, id: 15 };
  client.setQueryData(OBJECTIFS_KEY, [objective, second]);
  const request = { objectiveId: '14', subtaskId: 38, state: true };
  objectives.updateSubtaskState.mockRejectedValueOnce(offline).mockResolvedValueOnce({ id: 38, state: true, objective_status: 'in_progress' });
  const { result } = renderHook(useObjectifMutations, { wrapper: createQueryWrapper(client) });
  await act(async () => { await expect(result.current.updateSubtask.mutateAsync(request)).rejects.toBe(offline); });
  expect(client.getQueryData(OBJECTIFS_KEY)).toEqual([objective, second]);
  await act(async () => { await result.current.updateSubtask.mutateAsync(request); });
  expect(client.getQueryData(OBJECTIFS_KEY)).toEqual([{ ...objective, sousetapes: [{ ...objective.sousetapes[0], state: true }, objective.sousetapes[1]] }, second]);
  expect(objectives.updateSubtaskState).toHaveBeenCalledWith('14', 38, true);
});

it('utilise le résultat serveur après édition d’un objectif et recharge la liste si la réponse est vide', async () => {
  const client = createQueryTestClient();
  const second = { ...objective, id: 15 };
  const update = { id: 14, title: 'Reprise douce', datedebut: '2026-04-01', datefin: '2026-04-16', animaux: [8], sousetapes: objective.sousetapes };
  const saved = { ...objective, title: 'Reprise suivie' };
  client.setQueryData(OBJECTIFS_KEY, [objective, second]);
  objectives.updateObjectif.mockRejectedValueOnce(offline).mockResolvedValueOnce(saved).mockResolvedValueOnce(undefined as never);
  objectives.deleteObjectif.mockRejectedValueOnce(offline);
  const { result } = renderHook(useObjectifMutations, { wrapper: createQueryWrapper(client) });
  const save = () => result.current.update.mutateAsync({ id: '14', body: update });
  await act(async () => { await expect(save()).rejects.toBe(offline); await expect(result.current.remove.mutateAsync('14')).rejects.toBe(offline); });
  expect(client.getQueryData(OBJECTIFS_KEY)).toEqual([objective, second]);
  await act(async () => { await save(); });
  expect(client.getQueryData(OBJECTIFS_KEY)).toEqual([saved, second]);
  await act(async () => { await save(); });
  expect(client.getQueryState(OBJECTIFS_KEY)?.isInvalidated).toBe(true);
});

it.each([true, false])('réconcilie un souhait modifié et restaure le cache après un refus (multipart %s)', async (multipart) => {
  const client = createQueryTestClient();
  const wish = { id: 5, nom: 'Peluche', destinataire: 'Lina', acquis: false };
  const otherWish = { ...wish, id: 6 };
  const body = multipart ? new FormData() : { ...wish, acquis: true };
  client.setQueryData(WISHES_KEY, [wish, otherWish]);
  wishes.updateWish.mockImplementationOnce(async () => {
    expect(client.getQueryData(WISHES_KEY)).toEqual([{ ...wish, acquis: !multipart, syncing: true }, otherWish]);
    throw offline;
  }).mockResolvedValueOnce(wish);
  wishes.createWish.mockRejectedValueOnce(offline);
  wishes.deleteWish.mockRejectedValueOnce(offline);
  const { result } = renderHook(useWishMutations, { wrapper: createQueryWrapper(client) });
  const updateWish = () => result.current.update.mutateAsync({ id: '5', body });
  await act(async () => { await expect(updateWish()).rejects.toBe(offline); await expect(result.current.remove.mutateAsync('5')).rejects.toBe(offline); await expect(result.current.create.mutateAsync(body)).rejects.toBe(offline); });
  expect(client.getQueryData(WISHES_KEY)).toEqual([wish, otherWish]);
  await act(async () => { await updateWish(); });
  expect(wishes.updateWish).toHaveBeenLastCalledWith('5', body);
  expect(client.getQueryState(WISHES_KEY)?.isInvalidated).toBe(true);
});
