import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as EventService from '../../services/api/EventService';
import type { EventListFilters } from '../../services/api/EventService';
import type { AgendaHighlight, CreateEventPayload, UpdateEventPayload, PatchEventPayload } from '../../features/events/types';
import type { Event, EventChanges } from '../../models/Event';
import { eventPeriod } from '../../features/events/eventCalendar';

export const EVENTS_KEY = ['events'] as const;
const EVENT_LISTS_KEY = [...EVENTS_KEY, 'list'] as const;
const HIGHLIGHTS_KEY = [...EVENTS_KEY, 'highlights'] as const;
const eventDetailKey = (eventId: number) => [...EVENTS_KEY, 'detail', eventId] as const;

export function useEventsQuery(filters: EventListFilters = {}, enabled = true) {
  return useQuery({
    queryKey: [...EVENT_LISTS_KEY, filters],
    queryFn: ({ signal }) => EventService.getEvents(filters, signal),
    staleTime: 30_000,
    enabled,
  });
}

export function useHomeEventsQuery(dateFrom: string, dateTo: string) {
  return useEventsQuery({ dateFrom, dateTo, includeOverdueOpen: true });
}

export function useEventQuery(eventId: number) {
  return useQuery({
    queryKey: eventDetailKey(eventId),
    queryFn: () => EventService.getEvent(eventId),
    staleTime: 30_000,
  });
}

function matchesList(event: Event, filters: EventListFilters) {
  const { start, end } = eventPeriod(event);
  return (!filters.dateTo || start <= filters.dateTo)
    && (!filters.dateFrom || end >= filters.dateFrom || (filters.includeOverdueOpen && !event.is_completed))
    && (!filters.animalId || event.animaux.includes(filters.animalId))
    && (!filters.eventTypes?.length || filters.eventTypes.includes(event.eventtype));
}

async function applyEventChanges(client: QueryClient, changes: EventChanges) {
  const touched = new Set([...changes.removed_ids, ...changes.upserted.map(({ id }) => id)]);
  if (!touched.size) return;

  const refreshes = [];
  for (const [key, list] of client.getQueriesData<Event[]>({ queryKey: EVENT_LISTS_KEY })) {
    const filters = key[2] as EventListFilters;
    const pending = client.getQueryState(key)?.fetchStatus === 'fetching';
    if (!list) {
      if (pending) {
        await client.cancelQueries({ queryKey: key, exact: true });
        refreshes.push(client.invalidateQueries({ queryKey: key, exact: true }));
      }
      continue;
    }
    const retained = list.filter(({ id }) => !touched.has(id));
    const added = changes.upserted.filter((event) => matchesList(event, filters));
    if (retained.length !== list.length || added.length) {
      if (pending) refreshes.push(client.invalidateQueries({ queryKey: key, exact: true }));
      client.setQueryData(key, [...retained, ...added].sort(
        (left, right) => right.dateevent.localeCompare(left.dateevent) || right.id - left.id,
      ));
    }
  }

  await Promise.all(changes.upserted.map((event) =>
    client.cancelQueries({ queryKey: eventDetailKey(event.id), exact: true })));
  for (const event of changes.upserted) client.setQueryData(eventDetailKey(event.id), event);
  for (const id of changes.removed_ids) {
    client.removeQueries({ queryKey: eventDetailKey(id), exact: true });
  }
  for (const [key, highlights] of client.getQueriesData<AgendaHighlight[]>({ queryKey: HIGHLIGHTS_KEY })) {
    if (highlights?.some(({ source_event_id }) => source_event_id && touched.has(source_event_id))
      || changes.upserted.some((event) => event.rappelnotification?.trim().toLowerCase() === 'annee'
        && ((event.eventtype === 'soins' && (event.idparent || event.frequencevalue))
          || Number(event.dateevent.slice(0, 4)) + 1 === key[2]))) {
      refreshes.push(client.invalidateQueries({ queryKey: key, exact: true }));
    }
  }
  await Promise.all(refreshes);
}

export function useEventMutations({ haptics = true }: { haptics?: boolean } = {}) {
  const queryClient = useQueryClient();
  const notify = async (type: Haptics.NotificationFeedbackType) => {
    if (haptics) await Haptics.notificationAsync(type).catch(() => undefined);
  };
  const handlers = {
    onError: () => notify(Haptics.NotificationFeedbackType.Error),
    onSuccess: async (changes: EventChanges) => {
      await applyEventChanges(queryClient, changes);
      await notify(Haptics.NotificationFeedbackType.Success);
    },
  };
  const create = useMutation({ mutationFn: (body: CreateEventPayload) => EventService.createEvent(body), ...handlers });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateEventPayload }) => EventService.updateEvent(id, body),
    ...handlers,
  });
  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: PatchEventPayload }) => EventService.patchEvent(id, body),
    ...handlers,
  });
  const remove = useMutation({
    mutationFn: (input: string | { id: string; scope: 'occurrence' | 'following' | 'series' }) =>
      typeof input === 'string'
        ? EventService.deleteEvent(input)
        : EventService.deleteEvent(input.id, input.scope),
    ...handlers,
  });

  const refreshEvent = async (id: number) => {
    const event = await EventService.getEvent(id);
    await applyEventChanges(queryClient, { event_id: id, upserted: [event], removed_ids: [] });
  };
  const deleteDocument = useMutation({
    mutationFn: ({ eventId, filename }: { eventId: string; filename: string }) =>
      EventService.deleteEventDocument(eventId, filename),
    onSuccess: (_result, { eventId }) => refreshEvent(Number(eventId)),
  });

  return { create, update, patch, remove, deleteDocument, refreshEvent };
}

export function useAgendaHighlightsQuery(year: number) {
  return useQuery({
    queryKey: [...HIGHLIGHTS_KEY, year],
    queryFn: () => EventService.getAgendaHighlights(year),
  });
}
