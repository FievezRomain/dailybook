import httpClient from './httpClient';
import { CreateEventPayload, UpdateEventPayload, PatchEventPayload, type AgendaHighlight } from '../../features/events/types';
import type { Event, EventChanges } from '../../models/Event';
import { FileService } from './FileService';

export type EventListFilters = {
  dateFrom?: string;
  dateTo?: string;
  includeOverdueOpen?: boolean;
  animalId?: number;
  eventTypes?: readonly string[];
};

export async function getEvents(filters: EventListFilters = {}, signal?: AbortSignal): Promise<Event[]> {
  return (await httpClient.get<Event[]>('/events', {
    params: {
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      include_overdue_open: filters.includeOverdueOpen,
      animal_ids: filters.animalId === undefined ? undefined : [filters.animalId],
      event_types: filters.eventTypes,
    },
    paramsSerializer: { indexes: null },
    signal,
  })).data;
}
export async function getAgendaHighlights(year: number): Promise<AgendaHighlight[]> {
  const response = await httpClient.get('/events/highlights', { params: { year } });
  return response.data;
}
export async function deleteEvent(id: string, scope: 'occurrence' | 'following' | 'series' = 'occurrence') {
  return (await httpClient.delete<EventChanges>(`/events/${id}`, { params: { scope, response: 'changes' } })).data;
}

export async function getEvent(eventId: number): Promise<Event> {
  return (await httpClient.get<Event>(`/events/${eventId}`)).data;
}

export async function createEvent(body: CreateEventPayload) {
  return (await httpClient.post<EventChanges>('/events', body, { params: { response: 'changes' } })).data;
}

export async function updateEvent(id: string, body: UpdateEventPayload) {
  return (await httpClient.put<EventChanges>(`/events/${id}`, body, { params: { response: 'changes' } })).data;
}

/** Mise à jour partielle : état, commentaire, note, dépense */
export async function patchEvent(eventId: string, body: PatchEventPayload) {
  return (await httpClient.patch<EventChanges>(`/events/${eventId}`, body, { params: { response: 'changes' } })).data;
}

export async function getEventDocumentUrl(eventId: string, filename: string): Promise<string> {
  return FileService.getDownloadUrl(filename, 'event', eventId);
}

export async function deleteEventDocument(eventId: string, filename: string): Promise<void> {
  await httpClient.delete(`/events/${eventId}/documents/${encodeURIComponent(filename)}`);
}

export async function attachEventDocument(eventId: string, filename: string): Promise<void> {
  await httpClient.post(`/events/${eventId}/documents/${encodeURIComponent(filename)}`);
}
