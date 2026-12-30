import type { Event, EventChanges } from '../../models/Event';

let counter = 1;

export function createMockEvent(overrides: Partial<Event> = {}): Event {
  const id = counter++;
  return {
    id,
    nom: `Sortie_${id}`,
    dateevent: '2025-06-15',
    animaux: [1],
    eventtype: 'balade',
    ...overrides,
  };
}

export const createMockBaladeEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'balade', note: 4, ...o });

export const createMockEntrainementEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'entrainement', discipline: 'Dressage', ...o });

export const createMockConcoursEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'concours', epreuve: 'Complet', placement: '1', ...o });

export const createMockSoinsEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'soins', traitement: 'Vermifuge', ...o });

export const createMockRdvEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'rdv', specialiste: 'Vétérinaire', ...o });

export const createMockDepenseEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'depense', depense: 150, ...o });

export const createMockAutreEvent = (o: Partial<Event> = {}) =>
  createMockEvent({ eventtype: 'autre', ...o });

export function eventChanges(event: Event): EventChanges {
  return { event_id: event.id, upserted: [event], removed_ids: [] };
}

export function resetEventCounter() {
  counter = 1;
}
