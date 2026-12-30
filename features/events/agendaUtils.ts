import type { Event } from '../../models/Event';
import type { AgendaHighlight } from './types';
import type { VascoColors } from '../../theme/semantic';
import { toEventCardType } from '../home/homeUtils';
import { dateKey, eventCoversDay } from './eventCalendar';

export { dateKey } from './eventCalendar';

const EVENT_TYPE_ALIASES = new Map([
  ['appointment', 'rdv'], ['rendez-vous', 'rdv'], ['rendezvous', 'rdv'],
  ['soin', 'soins'], ['care', 'soins'], ['walk', 'balade'],
  ['training', 'entrainement'], ['entraînement', 'entrainement'], ['competition', 'concours'],
  ['expense', 'depense'], ['dépense', 'depense'], ['other', 'autre'],
]);

export const agendaEventTypeOptions = [
  { id: '__all', label: 'Tous les types' },
  { id: 'balade', label: 'Balade' },
  { id: 'entrainement', label: 'Entraînement' },
  { id: 'concours', label: 'Concours' },
  { id: 'rdv', label: 'Rendez-vous médical' },
  { id: 'soins', label: 'Soins' },
  { id: 'depense', label: 'Dépense' },
  { id: 'autre', label: 'Autre' },
] as const;

export function canonicalEventType(value: string) {
  const normalized = value.trim().toLocaleLowerCase('fr-FR');
  return EVENT_TYPE_ALIASES.get(normalized) ?? normalized;
}

export function filterAgendaEvents(events: readonly Event[], date: string, query: string, selectedTypes: readonly string[], selectedAnimalIds: readonly number[] = []) {
  const normalizedQuery = query.trim().toLocaleLowerCase('fr-FR');
  const filtersActive = Boolean(normalizedQuery || selectedTypes.length || selectedAnimalIds.length);
  const source = filtersActive ? events : eventsForDate(events, date);
  return source
    .filter((event) => !selectedTypes.length || selectedTypes.includes(canonicalEventType(event.eventtype)))
    .filter((event) => !selectedAnimalIds.length || selectedAnimalIds.some((animalId) => event.animaux.includes(animalId)))
    .filter((event) => !normalizedQuery || [event.nom, canonicalEventType(event.eventtype), event.commentaire]
      .some((value) => value?.toLocaleLowerCase('fr-FR').includes(normalizedQuery)))
    .sort((a, b) => a.dateevent.localeCompare(b.dateevent) || (a.heuredebutevent ?? '').localeCompare(b.heuredebutevent ?? ''));
}

export function groupAgendaHighlights(highlights: readonly AgendaHighlight[]) {
  return highlights.reduce<Record<string, AgendaHighlight[]>>((byDate, highlight) => {
    (byDate[highlight.date] ??= []).push(highlight);
    return byDate;
  }, {});
}

export function eventsForDate(events: readonly Event[], date: string) {
  return events.filter((event) => eventCoversDay(event, date))
    .sort((a, b) => (a.heuredebutevent ?? '').localeCompare(b.heuredebutevent ?? ''));
}
export function formatAgendaMonth(date: string) { const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`)); return label.charAt(0).toUpperCase() + label.slice(1); }
export function formatAgendaDay(date: string, full = true) { const label = new Intl.DateTimeFormat('fr-FR', full ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`)); return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1); }
export function formatAgendaEmptyMessage(date: string) { return `Rien de prévu pour le ${formatAgendaDay(date).toLocaleLowerCase('fr-FR')}.`; }
export function buildAgendaMarks(
  events: readonly Event[], colors: VascoColors, { dateFrom, dateTo }: { dateFrom: string; dateTo: string },
) {
  const tone = new Map<ReturnType<typeof toEventCardType>, string>([
    ['care', colors.eventSoins], ['appointment', colors.eventRdv], ['walk', colors.eventBalade],
    ['training', colors.eventEntrainement], ['competition', colors.eventConcours],
    ['expense', colors.eventDepense], ['other', colors.eventAutre],
  ]);
  const marks = new Map<string, { dots: { key: string; color: string }[] }>();
  const cursor = new Date(`${dateFrom}T12:00:00`);
  for (let day = dateKey(cursor); day <= dateTo; day = dateKey(cursor)) {
    const types = new Set(events.filter((event) => eventCoversDay(event, day)).map((event) => toEventCardType(event.eventtype)));
    if (types.size) {
      marks.set(day, { dots: [...types].slice(0, 3).map((key) => ({ key, color: tone.get(key) ?? colors.eventAutre })) });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return Object.fromEntries(marks);
}
