import type { Event, EventPeriod } from '../../models/Event';

export function eventPeriod(event: Event): EventPeriod {
  return {
    start: event.dateevent.slice(0, 10),
    end: (event.calendar_end ?? event.dateevent).slice(0, 10),
  };
}

export function eventCoversDay(event: Event, date: string) {
  const { start, end } = eventPeriod(event);
  return start <= date && date <= end;
}

export function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function calendarWindow(month: string) {
  const [year, value] = month.split('-').map(Number);
  const first = new Date(year, value - 1, 1, 12);
  const last = new Date(year, value, 0, 12);
  first.setDate(first.getDate() - (first.getDay() + 6) % 7);
  last.setDate(last.getDate() + (7 - last.getDay()) % 7);
  return { dateFrom: dateKey(first), dateTo: dateKey(last) };
}
