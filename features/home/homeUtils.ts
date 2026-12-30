import type { Animal } from '../../models/Animal';
import type { Event } from '../../models/Event';
import type { Objectif } from '../../models/Objectif';
import type { EventCardType } from '../../shared/components/ui';
import { isObjectiveStepDone, objectiveDateKey } from '../objectifs/objectiveUtils';

const eventTypes: Record<string, EventCardType> = { soins: 'care', rdv: 'appointment', balade: 'walk', entrainement: 'training', concours: 'competition', depense: 'expense', autre: 'other' };

export const HOME_HEADER_SCROLL_THRESHOLD = 8;
export const isHomeHeaderScrolled = (offsetY: number) => offsetY > HOME_HEADER_SCROLL_THRESHOLD;

export function toEventCardType(value: string): EventCardType { return eventTypes[value.trim().toLowerCase()] ?? 'other'; }

export function getFirstName(value?: string | null) { return value?.trim().split(/\s+/)[0] || 'à vous'; }

export function getInitials(value?: string | null) { const parts = value?.trim().split(/\s+/).filter(Boolean) ?? []; return (parts.slice(0, 2).map((part) => part[0]).join('') || 'VA').toUpperCase(); }

export function formatHomeDate(date = new Date()) { const value = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date); return value.charAt(0).toUpperCase() + value.slice(1); }

export function getEventDate(event: Event) { const raw = `${event.dateevent}${event.heuredebutevent ? `T${event.heuredebutevent}` : 'T00:00:00'}`; const date = new Date(raw); return Number.isNaN(date.getTime()) ? new Date(event.dateevent) : date; }

function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function homeEventWindow(now: Date) {
  const lastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  return { dateFrom: dateKey(now), dateTo: dateKey(lastDay) };
}

export function splitHomeEvents(events: readonly Event[], now = new Date()) {
  const { dateFrom, dateTo } = homeEventWindow(now);
  const today: { event: Event; time: number }[] = [];
  const upcoming: typeof today = [];
  for (const event of events) {
    if (event.dateevent === dateFrom || (event.dateevent < dateFrom && !isEventCompleted(event))) {
      today.push({ event, time: getEventDate(event).getTime() });
    } else if (event.dateevent > dateFrom && event.dateevent <= dateTo) {
      upcoming.push({ event, time: getEventDate(event).getTime() });
    }
  }
  const byTime = (items: typeof today) => items.sort((left, right) => left.time - right.time).map(({ event }) => event);
  return { today: byTime(today), upcoming: byTime(upcoming) };
}

export function getEventOverdueDays(event: Event, now = new Date()) {
  if (isEventCompleted(event)) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const eventDate = getEventDate(event);
  const eventDay = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());
  return Math.max(0, Math.floor((today.getTime() - eventDay.getTime()) / 86_400_000));
}

export function formatEventOverdueLabel(days: number) { return `En retard de ${days} jour${days > 1 ? 's' : ''}`; }

export function getLinkedAnimals(ids: readonly number[], animals: readonly Animal[]) { return ids.map((id) => animals.find((animal) => animal.id === id)).filter((animal): animal is Animal => Boolean(animal)).map((animal) => ({ id: String(animal.id), name: animal.nom, imageUrl: animal.imageUrl })); }

export function getObjectiveProgress(objective: Objectif) {
  const { sousetapes } = objective;
  if (!sousetapes.length) return 0;
  const complete = sousetapes.filter((step) => isObjectiveStepDone(step.state)).length;
  return complete / sousetapes.length;
}

export function formatObjectiveEnd(dateValue: Date) { const date = new Date(dateValue); return `Fin · ${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)}`; }

export function formatObjectivePeriod(startValue: Objectif['datedebut'], endValue: Objectif['datefin']) {
  const endDate = objectiveDateKey(endValue);
  if (!endDate) return 'Sans échéance';
  const startDate = objectiveDateKey(startValue);
  const formatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const end = formatter.format(new Date(endDate));
  return startDate ? `Du ${formatter.format(new Date(startDate))} au ${end}` : `Fin · ${end}`;
}

export function getDailyTaskProgress(events: readonly Event[]) { const total = events.length; const done = events.filter(isEventCompleted).length; return { total, done, progress: total ? done / total : 0 }; }

export function isEventCompleted(event: Pick<Event, 'is_completed'>) { return event.is_completed === true; }
