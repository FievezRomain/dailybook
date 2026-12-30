import type { Event } from '../../models/Event';
import type { AgendaHighlight } from './types';
import type { VascoColors } from '../../theme/semantic';
import { toEventCardType } from '../home/homeUtils';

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
  const globalFilterActive = Boolean(normalizedQuery || selectedTypes.length || selectedAnimalIds.length);
  const source = globalFilterActive ? events : eventsForDate(events, date);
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

export function dateKey(date: Date) { const year = date.getFullYear(); const month = String(date.getMonth() + 1).padStart(2, '0'); const day = String(date.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; }
export function eventsForDate(events: readonly Event[], date: string) { return events.filter((event) => event.dateevent.slice(0, 10) === date).sort((a, b) => (a.heuredebutevent ?? '').localeCompare(b.heuredebutevent ?? '')); }
export function formatAgendaMonth(date: string) { const label = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00`)); return label.charAt(0).toUpperCase() + label.slice(1); }
export function formatAgendaDay(date: string, full = true) { const label = new Intl.DateTimeFormat('fr-FR', full ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`)); return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1); }
export function formatAgendaEmptyMessage(date: string) { return `Rien de prévu pour le ${formatAgendaDay(date).toLocaleLowerCase('fr-FR')}.`; }
export function buildAgendaMarks(events: readonly Event[], colors: VascoColors) {
  const tone = new Map<ReturnType<typeof toEventCardType>, string>([
    ['care', colors.eventSoins], ['appointment', colors.eventRdv], ['walk', colors.eventBalade],
    ['training', colors.eventEntrainement], ['competition', colors.eventConcours],
    ['expense', colors.eventDepense], ['other', colors.eventAutre],
  ]);
  const byDate = new Map<string, { dots: { key: string; color: string }[] }>();
  for (const event of events) {
    const key = event.dateevent.slice(0, 10);
    const type = toEventCardType(event.eventtype);
    const mark = byDate.get(key) ?? { dots: [] };
    if (mark.dots.length < 3 && !mark.dots.some((dot) => dot.key === type)) {
      mark.dots.push({ key: type, color: tone.get(type) ?? colors.eventAutre });
    }
    byDate.set(key, mark);
  }
  return Object.fromEntries(byDate);
}
