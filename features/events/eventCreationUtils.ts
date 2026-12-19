import type { Animal } from '../../models/Animal';
import type { Event } from '../../models/Event';
import type { EventWizardFormData } from '../../stores/useEventWizardStore';
import { STORAGE_TEXT_LIMITS } from '../../business/validators/storageLimits';
import type { CreateEventPayload, UpdateEventPayload } from './types';
import { getEventDetailsConfig } from './eventDetailsConfig';

export const EVENT_TEXT_LIMITS: Partial<Record<Extract<keyof EventWizardFormData, string>, number>> = {
  nom: STORAGE_TEXT_LIMITS.eventName,
  lieu: STORAGE_TEXT_LIMITS.eventText,
  specialiste: STORAGE_TEXT_LIMITS.eventText,
  categoriedepense: STORAGE_TEXT_LIMITS.eventCategory,
  heuredebutevent: STORAGE_TEXT_LIMITS.eventTime,
  heuredebutbalade: STORAGE_TEXT_LIMITS.eventText,
  heurefinbalade: STORAGE_TEXT_LIMITS.eventText,
  discipline: STORAGE_TEXT_LIMITS.eventText,
  epreuve: STORAGE_TEXT_LIMITS.eventText,
  dossart: STORAGE_TEXT_LIMITS.eventText,
  placement: STORAGE_TEXT_LIMITS.eventText,
  traitement: STORAGE_TEXT_LIMITS.eventText,
  state: STORAGE_TEXT_LIMITS.eventState,
  frequencetype: STORAGE_TEXT_LIMITS.eventState,
  frequencevalue: STORAGE_TEXT_LIMITS.eventState,
};

export function getEventTextLimitError(form: EventWizardFormData) {
  const invalid = Object.entries(EVENT_TEXT_LIMITS).find(([key, maximum]) => {
    const value = form[key as keyof EventWizardFormData];
    return typeof maximum === 'number' && typeof value === 'string' && value.trim().length > maximum;
  });
  return invalid ? `Un champ dépasse la limite autorisée de ${invalid[1]} caractères.` : undefined;
}

export const reminderOptions = [
  { id: '30m', label: '30 minutes avant' },
  { id: '1h', label: '1 heure avant' },
  { id: '1d', label: '1 jour avant' },
] as const;

export const recurrenceOptions = [
  { id: 'none', label: 'Ne pas répéter' },
  { id: 'daily', label: 'Tous les jours' },
  { id: 'weekly', label: 'Toutes les semaines' },
  { id: 'biweekly', label: 'Toutes les 2 semaines' },
  { id: 'monthly', label: 'Tous les mois' },
] as const;

export function supportsEventRecurrence(eventType?: string) {
  return eventType === 'soins' || eventType === 'balade';
}

export function getEventTypeRecurrenceDefaults(eventType: string) {
  return supportsEventRecurrence(eventType)
    ? { frequencetype: 'recurring', frequencevalue: 'daily' }
    : { frequencetype: undefined, frequencevalue: undefined };
}

export function getInitialEventDate(initialEventDate?: string, now = new Date()) {
  if (initialEventDate) return initialEventDate;
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function isRecurringEvent(event: Partial<Event>) {
  if (!supportsEventRecurrence(event.eventtype)) return false;

  const recurrence = event.frequencevalue?.trim().toLocaleLowerCase('fr-FR');
  if (recurrence === 'none') return false;

  return Boolean(
    event.idparent ||
    recurrence ||
    event.frequencetype?.trim().toLocaleLowerCase('fr-FR') === 'recurring',
  );
}

export function getRecurrenceLabel(id?: string) {
  return recurrenceOptions.find((option) => option.id === id)?.label ?? recurrenceOptions[0].label;
}

function getReminderOption(value?: string) {
  const normalized = value?.trim().toLowerCase();
  return reminderOptions.find((option) => option.id === normalized || option.label.toLowerCase() === normalized);
}

export function getReminderLabel(value?: string) {
  if (value === 'JourJ') return 'Le jour même';
  if (value === 'Veille') return 'La veille';
  return getReminderOption(value)?.label ?? value ?? reminderOptions[0].label;
}

export function supportsEventReminder(eventType?: string) {
  return Boolean(eventType && eventType !== 'soins' && eventType !== 'balade');
}

export function getSelectedAnimalNames(ids: readonly number[], animals: readonly Animal[]) {
  return ids.map((id) => animals.find((animal) => animal.id === id)?.nom).filter((name): name is string => Boolean(name));
}

export function isPastEventDate(value: string | undefined, now = new Date()) {
  const eventDate = value?.slice(0, 10);
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return false;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return eventDate < today;
}

export function normalizeSharedGroupIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((group) => {
    const rawId = group && typeof group === 'object' && 'id' in group
      ? (group as { id?: unknown }).id
      : group;
    const id = typeof rawId === 'number' ? rawId : typeof rawId === 'string' && rawId.trim() ? Number(rawId) : NaN;
    return Number.isInteger(id) ? [id] : [];
  });
}

export function buildEventCreationPayload(form: EventWizardFormData): CreateEventPayload {
  const eventtype = form.eventType ?? 'autre';
  const fallbackName = getEventDetailsConfig(eventtype).title;
  const payload: CreateEventPayload = {
    nom: form.nom?.trim() || fallbackName,
    dateevent: form.dateevent ?? '',
    animaux: form.animaux ?? [],
    eventtype,
    state: form.state ?? (isPastEventDate(form.dateevent) ? 'completed' : 'pending'),
    ...(eventtype === 'soins' || eventtype === 'rdv' ? { todisplay: form.todisplay ?? true } : {}),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  const stringFields = ['lieu', 'heuredebutevent', 'commentaire', 'traitement', 'datefinsoins', 'specialiste', 'discipline', 'epreuve', 'dossart', 'placement', 'categoriedepense', 'heuredebutbalade', 'datefinbalade', 'heurefinbalade', 'rappelnotification'] as const;
  stringFields.forEach((key) => { const value = form[key]; if (typeof value === 'string' && value.trim()) Object.assign(payload, { [key]: value.trim() }); });
  if (form.depense !== undefined && form.depense !== '') { const amount = Number(String(form.depense).replace(',', '.')); if (Number.isFinite(amount)) payload.depense = amount; }
  if (form.note !== undefined && form.note !== '') { const note = Number(String(form.note).replace(',', '.')); if (Number.isFinite(note)) payload.note = note; }
  if (form.notif && supportsEventReminder(eventtype)) {
    const option = getReminderOption(form.optionnotif);
    const previousDay = form.notif === 'Veille' || form.optionnotif === 'Veille';
    payload.notif = !option && previousDay ? 'Veille' : 'JourJ';
    if (option) payload.optionnotif = option.id;
  }
  if ((eventtype === 'soins' || eventtype === 'balade') && form.frequencevalue && form.frequencevalue !== 'none') {
    const supportedFrequencies = ['daily', 'weekly', 'biweekly', 'monthly', 'tlj', 'tls', 'tl2s', 'tlm'];
    payload.frequencetype = supportedFrequencies.includes(form.frequencevalue) ? 'recurring' : form.frequencetype;
    payload.frequencevalue = form.frequencevalue;
  }
  const sharedGroupIds = normalizeSharedGroupIds(form.shared_groups);
  if (sharedGroupIds.length) payload.shared_groups = sharedGroupIds;
  const documents = (form.documents ?? []).filter((document) => !document.localUri).map((document) => document.name);
  if (documents.length) payload.documents = documents;
  if (typeof form.idparent === 'number') payload.idparent = form.idparent;
  return payload;
}

export function buildEventUpdatePayload(form: EventWizardFormData, eventId: number): UpdateEventPayload {
  const payload = buildEventCreationPayload(form);
  if (!form.reminderChanged) {
    delete payload.notif;
    delete payload.optionnotif;
  } else if (!payload.notif && supportsEventReminder(payload.eventtype)) {
    payload.notif = null;
  }
  const documents = (form.documents ?? []).filter((document) => !document.localUri).map((document) => document.name);
  return {
    ...payload, documents, state: form.state ?? 'pending', id: eventId,
    update_scope: (form.updateScope ?? 'occurrence') as UpdateEventPayload['update_scope'],
    preserve_reminder: !form.reminderChanged,
  };
}

export function eventToWizardForm(event: Event): EventWizardFormData {
  const source = event as Event & Record<string, unknown>;
  const fields = ['nom', 'dateevent', 'animaux', 'lieu', 'heuredebutevent', 'commentaire', 'notif', 'optionnotif', 'shared_groups', 'documents', 'traitement', 'datefinsoins', 'specialiste', 'discipline', 'note', 'epreuve', 'dossart', 'placement', 'depense', 'categoriedepense', 'heuredebutbalade', 'datefinbalade', 'heurefinbalade', 'state', 'todisplay', 'idparent', 'frequencetype', 'frequencevalue', 'rappelnotification'] as const;
  const form: EventWizardFormData = { eventType: event.eventtype };
  fields.forEach((key) => { if (source[key] !== undefined && source[key] !== null) Object.assign(form, { [key]: source[key] }); });
  const storedReminder = event.optionnotification ?? form.optionnotif ?? form.notif;
  const option = getReminderOption(storedReminder);
  if (option || storedReminder === 'JourJ' || storedReminder === 'Veille') {
    form.notif = storedReminder === 'Veille' ? 'Veille' : 'JourJ';
    form.optionnotif = option?.id ?? storedReminder;
  }
  form.reminderChanged = false;
  form.shared_groups = normalizeSharedGroupIds(event.shared_groups);
  form.documents = (event.documents ?? []).map((document) => ({ name: document.name }));
  return form;
}

export function eventToDuplicateWizardForm(event: Event): EventWizardFormData {
  const { state: _state, idparent: _idparent, shared_groups: _sharedGroups, ...copy } = eventToWizardForm(event);
  return { ...copy, nom: event.nom ? `Copie de ${event.nom}` : undefined, state: 'pending' };
}

export function formatEventShareMessage(event: Event, animalNames: readonly string[]) {
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${event.dateevent}T12:00:00`));
  const time = event.heuredebutevent ? ` à ${event.heuredebutevent}` : '';
  const animals = animalNames.length ? ` — ${animalNames.join(' et ')}` : '';
  return `${event.nom || event.eventtype} · ${date}${time}${animals}`;
}

export function formatEventCreationSummary(form: EventWizardFormData) {
  if (!form.dateevent) return form.nom ?? getEventDetailsConfig(form.eventType).title;
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(new Date(`${form.dateevent}T12:00:00`));
  return `${form.nom?.trim() || getEventDetailsConfig(form.eventType).title} · ${date}${form.heuredebutevent ? ` à ${form.heuredebutevent}` : ''}`;
}
