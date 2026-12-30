import { addMonths, addYears, endOfMonth, endOfYear, format, startOfMonth, startOfYear, subYears } from 'date-fns';
import type { EventStatisticsData, HistoryEntry, PhysiqueStatisticsData } from '../../models/Statistics';
import type { Event } from '../../models/Event';
import type { ChartDatum, HeatmapDatum } from '../../shared/components/ui';
import type { PeriodOption } from '../../shared/components/ui';
import type { StatisticDetailType, StatisticsPeriod, StatisticsQueryPayload } from './types';

export interface StatisticHistoryPoint {
  date: string;
  value: number;
  detail?: string;
}

export const statisticsPeriodOptions: readonly PeriodOption<StatisticsPeriod>[] = [
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
  { value: 'fiveYears', label: '5 ans' },
];

export function buildStatisticsQuery(
  period: StatisticsPeriod,
  animaux: readonly number[],
  now = new Date(),
): StatisticsQueryPayload {
  const range = getStatisticsPeriodRange(period, now);

  return {
    animaux: [...animaux],
    dateDebut: format(range.start, 'yyyy-MM-dd'),
    dateFin: format(range.end, 'yyyy-MM-dd'),
  };
}

export function getStatisticsPeriodRange(period: StatisticsPeriod, anchor = new Date()) {
  if (period === 'month') return { start: startOfMonth(anchor), end: endOfMonth(anchor) };
  if (period === 'year') return { start: startOfYear(anchor), end: endOfYear(anchor) };
  return { start: subYears(startOfYear(anchor), 4), end: endOfYear(anchor) };
}

export function shiftStatisticsPeriodAnchor(period: StatisticsPeriod, anchor: Date, direction: -1 | 1): Date {
  return period === 'month' ? addMonths(anchor, direction) : addYears(anchor, direction * (period === 'fiveYears' ? 5 : 1));
}

export function formatStatisticsPeriodLabel(period: StatisticsPeriod, anchor: Date): string {
  if (period === 'month') return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(anchor);
  if (period === 'year') return String(anchor.getFullYear());
  return `${anchor.getFullYear() - 4} – ${anchor.getFullYear()}`;
}

export function isCurrentStatisticsPeriod(period: StatisticsPeriod, anchor: Date, now = new Date()): boolean {
  const current = getStatisticsPeriodRange(period, now);
  const selected = getStatisticsPeriodRange(period, anchor);
  return selected.end.getTime() >= current.end.getTime();
}

export function getLatestNumericHistory(data?: PhysiqueStatisticsData): HistoryEntry | undefined {
  return [...(data?.history ?? [])]
    .filter((entry) => Number.isFinite(Number(entry.value)))
    .sort((left, right) => right.date.localeCompare(left.date))[0];
}

export function getHistoryTrend(data?: PhysiqueStatisticsData): number {
  const values = [...(data?.history ?? [])]
    .filter((entry) => Number.isFinite(Number(entry.value)))
    .sort((left, right) => left.date.localeCompare(right.date));
  return values.length > 1 ? Number(values.at(-1)?.value) - Number(values[0].value) : 0;
}

export function getEventTotal(data?: EventStatisticsData): number {
  return (data?.statistic ?? []).reduce(
    (total, item) => total + Number(item.exact_value ?? item.value ?? item.count ?? 0),
    0,
  );
}

export function getEventCount(data?: EventStatisticsData): number {
  const events = (data?.statistic ?? []).flatMap((item) => item.events ?? []);
  return events.length || (data?.statistic ?? []).length;
}

export function getPhysicalChartData(data?: PhysiqueStatisticsData): ChartDatum[] {
  return (data?.history ?? [])
    .filter((entry) => Number.isFinite(Number(entry.value)))
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((entry) => ({ label: formatStatisticDate(entry.date), value: Number(entry.value) }));
}

export function getEventHistory(type: StatisticDetailType, data?: EventStatisticsData): StatisticHistoryPoint[] {
  if (type === 'depenses') {
    const events = (data?.statistic ?? []).flatMap((item) => item.events ?? []);
    if (events.length) {
      return events.map((event) => ({
        date: event.dateevent,
        value: 'depense' in event ? Number(event.depense ?? 0) : 0,
        detail: 'categoriedepense' in event ? event.categoriedepense : undefined,
      })).sort((left, right) => right.date.localeCompare(left.date));
    }
  }
  return (data?.statistic ?? []).map((item) => ({
    date: item.date ?? '',
    value: Number(item.exact_value ?? item.value ?? item.count ?? 0),
    detail: item.name,
  })).filter((item) => item.date || item.detail).sort((left, right) => right.date.localeCompare(left.date));
}

export function getEventChartData(type: StatisticDetailType, data?: EventStatisticsData): ChartDatum[] {
  return getEventHistory(type, data).slice().reverse().map((item) => ({
    label: item.date ? formatStatisticDate(item.date) : item.detail ?? '',
    value: item.value,
  }));
}

export function formatStatisticNumber(value: number, unit = ''): string {
  const formatted = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value);
  return `${formatted}${unit ? ` ${unit}` : ''}`;
}

export function formatStatisticDate(value: string): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
    .format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

export function formatStatisticHistoryDate(value: string): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

export function getExpenseCategoryData(data?: EventStatisticsData): ChartDatum[] {
  const totals = new Map<string, number>();
  for (const event of (data?.statistic ?? []).flatMap((item) => item.events ?? [])) {
    const category = getExpenseGroupLabel(event);
    totals.set(category, (totals.get(category) ?? 0) + Number('depense' in event ? event.depense ?? 0 : 0));
  }
  if (!totals.size) for (const item of data?.statistic ?? []) totals.set(item.name?.trim() || 'Autre', Number(item.exact_value ?? item.value ?? 0));
  return [...totals].map(([label, value]) => ({ label, value })).filter((item) => item.value > 0);
}

export function getExpenseGroupLabel(event: Event): string {
  const category = 'categoriedepense' in event ? event.categoriedepense?.trim() : undefined;
  return canonicalExpenseGroupLabel(category || event.eventtype);
}

function canonicalExpenseGroupLabel(value: string): string {
  const normalized = value.trim().toLocaleLowerCase('fr-FR');
  return expenseGroupLabels.get(normalized) ?? `${normalized.charAt(0).toLocaleUpperCase('fr-FR')}${normalized.slice(1)}`;
}

const expenseGroupLabels = new Map([
  ['concours', 'Concours'], ['rdv', 'Rendez-vous'], ['rendez-vous', 'Rendez-vous'],
  ['entrainement', 'Entraînement'], ['entraînement', 'Entraînement'], ['balade', 'Balade'],
  ['soins', 'Soins'], ['soin', 'Soins'], ['depense', 'Dépense'], ['dépense', 'Dépense'], ['autre', 'Autre'],
]);

function groupStatisticEvents(data: EventStatisticsData | undefined, key: (event: Event) => string) {
  const groups = new Map<string, Event[]>();
  for (const event of getStatisticEvents(data)) {
    const label = key(event);
    const group = groups.get(label);
    if (group) group.push(event);
    else groups.set(label, [event]);
  }
  return groups;
}

export function groupExpenseEvents(data?: EventStatisticsData): Array<[string, Event[]]> {
  const groups = groupStatisticEvents(data, getExpenseGroupLabel);
  return getExpenseCategoryData(data).flatMap(({ label }) => {
    const events = groups.get(label);
    return events ? [[label, events]] : [];
  });
}

export function getExpenseGroupTotal(events: readonly Event[]): number {
  return events.reduce((total, event) => total + Number(event.depense ?? 0), 0);
}

export function getActivityHeatmapData(data: EventStatisticsData | undefined, period: StatisticsPeriod, range?: Pick<StatisticsQueryPayload, 'dateDebut' | 'dateFin'>): HeatmapDatum[] {
  const events = getStatisticEvents(data);
  const eventDates = events.length
    ? events.map((event) => event.dateevent.slice(0, 10))
    : (data?.statistic ?? []).flatMap((item) => item.date ? [item.date.slice(0, 10)] : []);
  const startValue = range?.dateDebut ?? eventDates.slice().sort()[0];
  const endValue = range?.dateFin ?? eventDates.slice().sort().at(-1);
  if (!startValue || !endValue) return [];
  const start = new Date(`${startValue}T12:00:00`);
  const end = new Date(`${endValue}T12:00:00`);
  const monthly = period === 'fiveYears';
  const ratings = new Map<string, number[]>();
  const addRating = (date: string, value: unknown) => {
    const rating = Number(value);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) return;
    const key = monthly ? date.slice(0, 7) : date.slice(0, 10);
    const current = ratings.get(key);
    if (current) current.push(rating);
    else ratings.set(key, [rating]);
  };
  if (events.length) {
    for (const event of events) addRating(event.dateevent, 'note' in event ? event.note : undefined);
  } else {
    for (const item of data?.statistic ?? []) if (item.date) addRating(item.date, item.exact_value);
  }
  const heatmapValue = (key: string) => {
    const values = ratings.get(key) ?? [];
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
  };
  const heatmapDatum = (row: string, column: string, key: string): HeatmapDatum => {
    const value = heatmapValue(key);
    const rounded = Math.round(value * 10) / 10;
    return {
      row,
      column,
      value,
      periodKey: key,
      maxValue: 5,
      valueLabel: value ? `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(rounded)} étoile${rounded > 1 ? 's' : ''}` : 'Aucune note',
    };
  };
  if (monthly) {
    const rows: HeatmapDatum[] = [];
    for (let year = start.getFullYear(); year <= end.getFullYear(); year += 1) {
      for (let month = 0; month < 12; month += 1) {
        const point = new Date(year, month, 1, 12);
        if (point < new Date(start.getFullYear(), start.getMonth(), 1, 12) || point > new Date(end.getFullYear(), end.getMonth(), 1, 12)) continue;
        const key = `${year}-${String(month + 1).padStart(2, '0')}`;
        rows.push(heatmapDatum(String(year), new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(point).replace('.', ''), key));
      }
    }
    return rows;
  }
  const rows: HeatmapDatum[] = [];
  const weekdays = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const firstDayOffset = (start.getDay() + 6) % 7;
  for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    const key = format(cursor, 'yyyy-MM-dd');
    const monthRow = period === 'month'
      ? `Sem. ${Math.floor((cursor.getDate() + firstDayOffset - 1) / 7) + 1}`
      : new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' }).format(cursor).replace('.', '');
    const column = period === 'month'
      ? weekdays[(cursor.getDay() + 6) % 7]
      : String(cursor.getDate());
    rows.push(heatmapDatum(monthRow, column, key));
  }
  return rows;
}

export function getStatisticEvents(data?: EventStatisticsData) {
  const unique = new Map<number, Event>();
  for (const event of (data?.statistic ?? []).flatMap((item) => item.events ?? [])) unique.set(event.id, event);
  return [...unique.values()].sort((left, right) => right.dateevent.localeCompare(left.dateevent));
}

export function groupStatisticEventsByDate(data?: EventStatisticsData): Array<[string, Event[]]> {
  const groups = groupStatisticEvents(data, (event) => event.dateevent.slice(0, 10));
  return [...groups].sort(([left], [right]) => right.localeCompare(left));
}
