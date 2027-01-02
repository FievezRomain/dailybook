import { buildEventCreationPayload, buildEventUpdatePayload, eventToDuplicateWizardForm, eventToWizardForm, formatEventCreationSummary, formatEventShareMessage, getEventFrequency, getEventTextLimitError, getEventTypeRecurrenceDefaults, getInitialEventDate, getReminderLabel, isPastEventDate, isRecurringEvent, normalizeSharedGroupIds } from '../../../features/events/eventCreationUtils';
import type { Event } from '../../../models/Event';

describe('event creation payload', () => {
  it('uses the selected calendar date or defaults to the local current date', () => {
    expect(getInitialEventDate('2026-10-20', new Date(2026, 9, 11, 23, 30))).toBe('2026-10-20');
    expect(getInitialEventDate(undefined, new Date(2026, 9, 11, 23, 30))).toBe('2026-10-11');
  });

  it('defaults recurring care and walk events to a daily recurrence', () => {
    expect(getEventTypeRecurrenceDefaults('soins')).toEqual({ frequencetype: 'recurring', frequencevalue: 'daily' });
    expect(getEventTypeRecurrenceDefaults('balade')).toEqual({ frequencetype: 'recurring', frequencevalue: 'daily' });
    expect(getEventTypeRecurrenceDefaults('rdv')).toEqual({ frequencetype: undefined, frequencevalue: undefined });
  });

  it('only asks for a scope when the event belongs to a recurring series', () => {
    expect(isRecurringEvent({ eventtype: 'depense', frequencevalue: 'daily' })).toBe(false);
    expect(isRecurringEvent({ eventtype: 'soins', frequencevalue: 'none' })).toBe(false);
    expect(isRecurringEvent({ eventtype: 'soins', frequencevalue: 'daily' })).toBe(true);
    expect(isRecurringEvent({ eventtype: 'balade', idparent: 3 })).toBe(true);
  });

  it('maps wizard data to the backend contract', () => {
    const payload = buildEventCreationPayload({ eventType: 'depense', nom: ' Croquettes ', dateevent: '2026-08-09', heuredebutevent: '14:30', animaux: [1], depense: '24,50', categoriedepense: 'alimentation', notif: 'JourJ', optionnotif: '30m' });
    expect(payload).toMatchObject({ eventtype: 'depense', nom: 'Croquettes', dateevent: '2026-08-09', heuredebutevent: '14:30', animaux: [1], depense: 24.5, categoriedepense: 'alimentation', notif: 'JourJ', optionnotif: '30 minutes avant' });
  });

  it('maps optional type-specific fields without dropping numeric values', () => {
    expect(buildEventCreationPayload({ eventType: 'concours', dateevent: '2026-08-09', discipline: 'Agility', placement: '2e', note: '4,5' })).toMatchObject({ discipline: 'Agility', placement: '2e', note: 4.5 });
  });

  it('updates a non-recurring event as a single occurrence by default', () => {
    expect(buildEventUpdatePayload({ eventType: 'depense', dateevent: '2026-08-09' }, 14).update_scope).toBe('occurrence');
  });

  it('updates the annual reminder independently from the pre-event reminder', () => {
    const form = eventToWizardForm({
      id: 14, eventtype: 'rdv', dateevent: '2026-08-09', optionnotification: '1 heure avant',
    } as Event);

    expect(form).toMatchObject({ notif: 'JourJ', optionnotif: '1h' });
    const annualChange = buildEventUpdatePayload({ ...form, rappelnotification: 'Annee' }, 14);
    expect(annualChange).toMatchObject({ rappelnotification: 'Annee', preserve_reminder: true });
    expect(annualChange).not.toHaveProperty('notif');

    const preEventChange = buildEventUpdatePayload({ ...form, notif: undefined, preEventReminderChanged: true }, 14);
    expect(preEventChange).toMatchObject({ notif: null });
    expect(preEventChange).not.toHaveProperty('rappelnotification');
  });

  it('sends the final persisted document list and excludes pending local files on update', () => {
    expect(buildEventUpdatePayload({
      eventType: 'soins',
      dateevent: '2026-08-09',
      documents: [{ name: 'ordonnance.pdf' }, { name: 'nouvelle.jpg', localUri: 'file:///nouvelle.jpg' }],
    }, 14).documents).toEqual(['ordonnance.pdf']);
    expect(buildEventUpdatePayload({ eventType: 'soins', dateevent: '2026-08-09', documents: [] }, 14).documents).toEqual([]);
  });

  it('normalizes recurrence for care and walk events', () => {
    expect(buildEventCreationPayload({ eventType: 'soins', dateevent: '2026-08-18', datefinsoins: '2026-08-20', frequencevalue: 'daily' })).toMatchObject({ frequencetype: 'recurring', frequencevalue: 'daily', datefinsoins: '2026-08-20' });
    expect(buildEventCreationPayload({ eventType: 'balade', dateevent: '2026-08-18', datefinbalade: '2026-09-18', frequencevalue: 'monthly' })).toMatchObject({ frequencetype: 'recurring', frequencevalue: 'monthly', datefinbalade: '2026-09-18' });
  });

  it('defaults health-history visibility to true and preserves an explicit opt-out', () => {
    expect(buildEventCreationPayload({ eventType: 'soins', dateevent: '2026-08-18' }).todisplay).toBe(true);
    expect(buildEventCreationPayload({ eventType: 'rdv', dateevent: '2026-08-18', todisplay: false }).todisplay).toBe(false);
    expect(buildEventCreationPayload({ eventType: 'balade', dateevent: '2026-08-18' })).not.toHaveProperty('todisplay');
  });

  it('uses a safe fallback name for optional titles', () => {
    expect(buildEventCreationPayload({ eventType: 'rdv', dateevent: '2026-08-09', animaux: [2] }).nom).toBe('Rendez-vous');
  });

  it('creates past events as completed by default', () => {
    expect(isPastEventDate('2026-08-20', new Date(2026, 7, 21))).toBe(true);
    expect(isPastEventDate('2026-08-21', new Date(2026, 7, 21))).toBe(false);
    expect(buildEventCreationPayload({ eventType: 'autre', dateevent: '2000-01-01' }).state).toBe('completed');
    expect(buildEventCreationPayload({ eventType: 'autre', dateevent: '2000-01-01', state: 'pending' }).state).toBe('pending');
  });

  it('formats reminder and summary labels', () => {
    expect(getReminderLabel('1h')).toBe('1 heure avant');
    expect(formatEventCreationSummary({ eventType: 'soins', nom: 'Vaccin', dateevent: '2026-08-09' })).toContain('Vaccin · 9 août');
  });

  it('hydrates an existing event and preserves backend fields when updating it', () => {
    const event = {
      id: 7,
      eventtype: 'soins',
      nom: 'Vaccin annuel',
      dateevent: '2026-08-09',
      animaux: [1, 2],
      traitement: 'Vaccin',
      state: 'completed',
      idparent: 3,
      frequencetype: 'year',
      frequencevalue: '1',
    } as Event;

    const form = eventToWizardForm(event);

    expect(form).toMatchObject({ eventType: 'soins', traitement: 'Vaccin', animaux: [1, 2], state: 'completed', idparent: 3 });
    expect(buildEventUpdatePayload(form, event.id)).toMatchObject({ id: 7, eventtype: 'soins', traitement: 'Vaccin', state: 'completed', idparent: 3, frequencetype: 'year', frequencevalue: '1' });
  });

  it('normalizes shared groups returned by the backend before an update', () => {
    const event = {
      id: 12,
      eventtype: 'autre',
      nom: 'Sortie',
      dateevent: '2026-08-22',
      animaux: [1],
      shared_groups: [{ id: 7, name: 'Équipe' }, '8'],
    } as Event;

    const form = eventToWizardForm(event);

    expect(normalizeSharedGroupIds(event.shared_groups)).toEqual([7, 8]);
    expect(form.shared_groups).toEqual([7, 8]);
    expect(buildEventUpdatePayload(form, event.id).shared_groups).toEqual([7, 8]);
  });

  it('creates an independent editable copy without inherited sharing or completion', () => {
    const event = { id: 8, eventtype: 'autre', nom: 'Vermifuge', dateevent: '2026-08-10', animaux: [2], state: 'completed', idparent: 4, shared_groups: [9] } as Event;
    const copy = eventToDuplicateWizardForm(event);

    expect(copy).toMatchObject({ eventType: 'autre', nom: 'Copie de Vermifuge', state: 'pending', animaux: [2] });
    expect(copy.idparent).toBeUndefined();
    expect(copy.shared_groups).toBeUndefined();
  });

  it('duplique un ancien rendez-vous sans réimporter sa fréquence et garde un titre long valide', () => {
    const nom = 'Rendez-vous vétérinaire'.padEnd(100, 'x');
    const event: Event = {
      id: 8, eventtype: 'rdv', nom, dateevent: '2027-01-03', animaux: [2],
      frequencetype: 'recurring', frequencevalue: 'tlj',
    };
    const copy = eventToDuplicateWizardForm(event);

    expect(getEventFrequency(event.eventtype, event.frequencevalue)).toBe('none');
    expect(copy).toMatchObject({ eventType: 'rdv', nom, state: 'pending', animaux: [2] });
    expect(copy).not.toHaveProperty('frequencevalue');
    expect(getEventTextLimitError(copy)).toBeUndefined();
    expect(buildEventCreationPayload(copy)).not.toHaveProperty('frequencetype');
    expect(buildEventCreationPayload(copy)).not.toHaveProperty('frequencevalue');
  });

  it('préserve une fréquence de soins effective et neutralise le choix historique None', () => {
    const soin: Event = {
      id: 9, eventtype: 'soins', nom: 'Traitement', dateevent: '2027-01-03', datefinsoins: '2027-01-10',
      animaux: [2], frequencevalue: 'weekly',
    };
    expect(buildEventCreationPayload(eventToDuplicateWizardForm(soin))).toMatchObject({ frequencevalue: 'weekly' });
    expect(buildEventCreationPayload({ eventType: 'soins', frequencevalue: 'None' })).not.toHaveProperty('frequencevalue');
  });

  it('formats a concise message for the native share sheet', () => {
    const event = { id: 9, eventtype: 'rdv', nom: 'Dentiste', dateevent: '2026-08-12', heuredebutevent: '14:30', animaux: [1] } as Event;
    expect(formatEventShareMessage(event, ['Vasco'])).toBe('Dentiste · 12 août 2026 à 14:30 — Vasco');
  });
});
