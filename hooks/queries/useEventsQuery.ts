import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import * as EventService from '../../services/api/EventService';
import { CreateEventPayload, UpdateEventPayload, PatchEventPayload } from '../../features/events/types';
import { Event } from '../../models/Event';

export const EVENTS_KEY = ['events'] as const;
const HOME_EVENTS_KEY = [...EVENTS_KEY, 'home'] as const;
const eventDetailKey = (eventId: number) => [...EVENTS_KEY, 'detail', eventId] as const;

export function useEventsQuery() {
  return useQuery({
    queryKey: EVENTS_KEY,
    queryFn: EventService.getEvents,
  });
}

export function useHomeEventsQuery(dateFrom: string, dateTo: string) {
  return useQuery({
    queryKey: [...HOME_EVENTS_KEY, dateFrom, dateTo],
    queryFn: () => EventService.getHomeEvents(dateFrom, dateTo),
  });
}

export function useEventQuery(eventId: number) {
  return useQuery({
    queryKey: eventDetailKey(eventId),
    queryFn: () => EventService.getEvent(eventId),
  });
}

export function useEventMutations({ haptics = true }: { haptics?: boolean } = {}) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: EVENTS_KEY });

  const create = useMutation({
    mutationFn: (body: CreateEventPayload) => EventService.createEvent(body),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: EVENTS_KEY, exact: true });
      const snapshot = queryClient.getQueryData<Event[]>(EVENTS_KEY);
      const optimistic = { ...body, id: -1, syncing: true } as unknown as Event;
      queryClient.setQueryData<Event[]>(EVENTS_KEY, (prev = []) => [optimistic, ...prev]);
      return { snapshot };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.snapshot) queryClient.setQueryData(EVENTS_KEY, ctx.snapshot);
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    },
    onSuccess: async () => {
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await invalidate();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateEventPayload }) =>
      EventService.updateEvent(id, body),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: EVENTS_KEY, exact: true });
      const snapshot = queryClient.getQueryData<Event[]>(EVENTS_KEY);
      queryClient.setQueryData<Event[]>(EVENTS_KEY, (prev = []) =>
        prev.map((item) => (item.id === Number(id) ? { ...item, ...body, syncing: true } as unknown as Event : item)),
      );
      return { snapshot };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.snapshot) queryClient.setQueryData(EVENTS_KEY, ctx.snapshot);
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    },
    onSuccess: async () => {
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await invalidate();
    },
  });

  /** Mise à jour partielle : état, commentaire, note, dépense */
  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: PatchEventPayload }) =>
      EventService.patchEvent(id, body),
    onMutate: async ({ id, body }) => {
      await queryClient.cancelQueries({ queryKey: EVENTS_KEY, exact: true });
      const previous = queryClient.getQueryData<Event[]>(EVENTS_KEY)?.find((item) => item.id === Number(id));
      queryClient.setQueryData<Event[]>(EVENTS_KEY, (prev = []) =>
        prev.map((item) => (item.id === Number(id) ? { ...item, ...body, syncing: true } as unknown as Event : item)),
      );
      return { previous };
    },
    onError: async (_err, _vars, ctx) => {
      const previous = ctx?.previous;
      if (previous) queryClient.setQueryData<Event[]>(EVENTS_KEY, (events) =>
        events?.map((event) => event.id === previous.id ? previous : event),
      );
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    },
    onSuccess: async (event, { id }) => {
      queryClient.setQueryData<Event[]>(EVENTS_KEY, (prev) =>
        prev?.map((item) => (item.id === Number(id) ? {
          ...item,
          ...event,
          ...(item.documents && { documents: item.documents }),
          syncing: false,
        } : item)),
      );
      queryClient.setQueryData(eventDetailKey(Number(id)), event);
      await queryClient.invalidateQueries({ queryKey: HOME_EVENTS_KEY });
      if (haptics) await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    },
  });

  const remove = useMutation({
    mutationFn: (input: string | { id: string; scope: 'occurrence' | 'following' | 'series' }) =>
      typeof input === 'string'
        ? EventService.deleteEvent(input)
        : EventService.deleteEvent(input.id, input.scope),
    onMutate: async (input) => {
      const id = typeof input === 'string' ? input : input.id;
      await queryClient.cancelQueries({ queryKey: EVENTS_KEY, exact: true });
      const snapshot = queryClient.getQueryData<Event[]>(EVENTS_KEY);
      queryClient.setQueryData<Event[]>(EVENTS_KEY, (prev = []) =>
        prev.map((item) => (item.id === Number(id) ? { ...item, syncing: true } : item)),
      );
      return { snapshot };
    },
    onError: async (_err, _vars, ctx) => {
      if (ctx?.snapshot) queryClient.setQueryData(EVENTS_KEY, ctx.snapshot);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    },
    onSuccess: async () => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await invalidate();
    },
  });

  const deleteDocument = useMutation({
    mutationFn: ({ eventId, filename }: { eventId: string; filename: string }) => EventService.deleteEventDocument(eventId, filename),
    onSuccess: invalidate,
  });

  const attachDocument = useMutation({
    mutationFn: ({ eventId, filename }: { eventId: string; filename: string }) => EventService.attachEventDocument(eventId, filename),
    onSuccess: invalidate,
  });

  return { create, update, patch, remove, attachDocument, deleteDocument };
}

export function useAgendaHighlightsQuery(year: number) {
  return useQuery({
    queryKey: [...EVENTS_KEY, 'highlights', year],
    queryFn: () => EventService.getAgendaHighlights(year),
  });
}
