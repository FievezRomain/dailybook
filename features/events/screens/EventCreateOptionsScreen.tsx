import { useState } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAnimalsQuery } from '../../../hooks/queries/useAnimalsQuery';
import { useGroupsQuery } from '../../../hooks/queries/useGroupsQuery';
import { useEventMutations } from '../../../hooks/queries/useEventsQuery';
import { useEventWizardStore } from '../../../stores/useEventWizardStore';
import { radii, spacing, typography } from '../../../theme/scales';
import { useAppTheme } from '../../../theme/useAppTheme';
import { Banner, Button, FormSheet, LinearProgress, Select, SelectionModal, Switch } from '../../../shared/components/ui';
import { AppErrorCode } from '../../../types/AppErrorCode';
import { parseApiError } from '../../../utils/errorParser';
import { buildEventCreationPayload, buildEventUpdatePayload, formatEventCreationSummary, getEventFrequency, getEventTextLimitError, getReminderLabel, getSelectedAnimalNames, isAnnualEventReminder, reminderOptions, supportsAnnualEventReminder } from '../eventCreationUtils';
import { getEligibleEventGroups } from '../eventGroupSharing';
import { uploadPendingEventDocuments } from '../eventDocumentUpload';

export interface EventCreateOptionsScreenProps {
  onBack: () => void;
  onCreated: (eventId?: number) => void;
  eventId?: number;
  onClose?: () => void;
}

function OptionRow({ title, description, value, onChange }: { title: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useAppTheme();
  return <View style={{ minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceVariant }}><View style={{ flex: 1, gap: spacing.xs }}><Text style={{ color: colors.textPrimary, fontFamily: typography.fonts.semiBold, fontSize: typography.sizes.lg, lineHeight: 24 }}>{title}</Text><Text style={{ color: colors.textSecondary, fontFamily: typography.fonts.regular, fontSize: typography.sizes.control, lineHeight: 20 }}>{description}</Text></View><Switch value={value} onValueChange={onChange} accessibilityLabel={title} /></View>;
}

export function EventCreateOptionsScreen({ onBack, onCreated, eventId, onClose = onBack }: EventCreateOptionsScreenProps) {
  const { colors } = useAppTheme();
  const form = useEventWizardStore((state) => state.formData);
  const setField = useEventWizardStore((state) => state.setField);
  const setFormData = useEventWizardStore((state) => state.setFormData);
  const animals = useAnimalsQuery().data ?? [];
  const groupsQuery = useGroupsQuery();
  const mutations = useEventMutations({ haptics: false });
  const [reminderOpen, setReminderOpen] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [savedEventId, setSavedEventId] = useState<number>();
  const reminderEnabled = Boolean(form.notif);
  const selectedReminder = form.optionnotif ?? '30m';
  const names = getSelectedAnimalNames(form.animaux ?? [], animals);
  const editing = eventId !== undefined;
  const editScope = form.updateScope as 'occurrence' | 'following' | 'series' | undefined;
  const canEditAnnualReminder = supportsAnnualEventReminder(form.eventType) && (!editScope || editScope === 'series');
  const annualReminderEnabled = isAnnualEventReminder(form.rappelnotification);
  const hasRecurringCare = form.eventType === 'soins' && getEventFrequency(form.eventType, form.frequencevalue) !== 'none';
  const selectedAnimalIds = form.animaux ?? [];
  const eligibleGroups = getEligibleEventGroups(groupsQuery.data ?? [], selectedAnimalIds);
  const selectedGroupIds = (form.shared_groups ?? []).map(String);
  const documents = form.documents ?? [];
  const markDocumentUploaded = (document: (typeof documents)[number], filename: string) => {
    const current = useEventWizardStore.getState().formData.documents ?? [];
    setField('documents', current.map((item) => item === document ? { name: filename } : item));
  };

  const save = async () => {
    if (saving) return;
    const textLimitError = getEventTextLimitError(form, editing);
    if (textLimitError) {
      setErrorMessage(textLimitError);
      return;
    }
    setErrorMessage(undefined);
    setSaving(true);
    let eventPersisted = savedEventId !== undefined;
    try {
      if (eventId !== undefined) {
        await mutations.update.mutateAsync({ id: String(eventId), body: buildEventUpdatePayload(form, eventId) });
        eventPersisted = true;
        const uploaded = await uploadPendingEventDocuments(eventId, documents, markDocumentUploaded);
        if (uploaded.length) await mutations.refreshEvent(eventId);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        onCreated(eventId);
      } else {
        let savedId = savedEventId;
        if (savedId === undefined) {
          const created = await mutations.create.mutateAsync(buildEventCreationPayload(form));
          savedId = created.event_id;
          setSavedEventId(savedId);
          eventPersisted = true;
        }
        const uploaded = await uploadPendingEventDocuments(savedId, documents, markDocumentUploaded);
        if (uploaded.length) await mutations.refreshEvent(savedId);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        onCreated(savedId);
      }
    } catch (error) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      const parsed = parseApiError(error);
      setErrorMessage(eventPersisted && documents.some((document) => document.localUri)
        ? 'L’événement est enregistré, mais au moins une modification de document n’a pas pu aboutir. Réessayez : l’opération déjà terminée ne sera pas répétée.'
        : parsed.isNetworkError || parsed.code === AppErrorCode.NOT_FOUND
          ? 'Vérifiez votre connexion puis réessayez. Vos informations sont conservées.'
          : 'Un problème est survenu de notre côté. Réessayez dans quelques instants. Vos informations sont conservées.');
    } finally {
      setSaving(false);
    }
  };

  return <>
    <FormSheet
      title="Rappels et partage"
      onBack={onBack}
      onClose={onClose}
      dirty
      footer={<View style={{ paddingHorizontal: spacing.md }}><Button label={editing ? 'Enregistrer les modifications' : 'Enregistrer l’événement'} onPress={() => void save()} loading={saving} size="large" fullWidth /></View>}
      testID={editing ? 'event-edit-options' : 'event-create-options'}
    >
      <LinearProgress current={editScope === 'series' ? 3 : editScope ? 2 : 4} total={editScope === 'series' ? 3 : editScope ? 2 : 4} label={editScope === 'series' ? 'Étape 3 sur 3' : editScope ? 'Étape 2 sur 2' : 'Étape 4 sur 4'} />
      {errorMessage ? <Banner tone="error" title="Enregistrement impossible" message={errorMessage} blocking /> : null}
      {editScope ? null : <View style={{ marginTop: spacing.lg }}><OptionRow title="Rappel" description="Recevoir une notification avant l’événement" value={reminderEnabled} onChange={(value) => setFormData({
        notif: value ? 'JourJ' : undefined, optionnotif: form.optionnotif ?? '30m', preEventReminderChanged: true,
      })} /></View>}
      {!editScope && reminderEnabled ? <Select label="Quand ?" placeholder="Choisir un délai" value={getReminderLabel(selectedReminder)} helperText="Modifiable à tout moment" onPress={() => setReminderOpen(true)} /> : null}
      {canEditAnnualReminder ? <OptionRow title="Me rappeler dans un an" description={hasRecurringCare ? 'Un seul rappel, un an après la première occurrence.' : 'Recevoir une notification un an après la date de l’événement.'} value={annualReminderEnabled} onChange={(value) => setField('rappelnotification', value ? 'Annee' : null)} /> : null}
      {editScope === 'occurrence' || editScope === 'following' ? null : eligibleGroups.length ? <Select label="Partager avec des groupes" placeholder="Choisir les groupes" value={eligibleGroups.filter((group) => selectedGroupIds.includes(String(group.id))).map((group) => group.name).join(', ')} helperText="Tous les animaux de l’événement doivent être acceptés dans le groupe" onPress={() => setGroupsOpen(true)} /> : <Banner tone="info" title="Aucun groupe compatible" message="Le partage devient disponible lorsqu’un groupe actif contient tous les animaux associés à l’événement." />}
      <View accessibilityRole="summary" accessibilityLabel="Résumé de l’événement" style={{ minHeight: 154, gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.backgroundPaper }}><Text style={{ color: colors.textPrimary, fontFamily: typography.fonts.semiBold, fontSize: typography.sizes.lg, lineHeight: 24 }}>Résumé</Text><Text style={{ color: colors.textPrimary, fontFamily: typography.fonts.regular, fontSize: typography.sizes.control, lineHeight: 20 }}>{formatEventCreationSummary(form)}</Text><Text style={{ color: colors.textSecondary, fontFamily: typography.fonts.regular, fontSize: typography.sizes.control, lineHeight: 20 }}>{names.join(' et ')}{reminderEnabled ? ` · Rappel ${getReminderLabel(selectedReminder).toLocaleLowerCase('fr-FR')}` : ' · Sans rappel'}</Text></View>
    </FormSheet>
    <SelectionModal open={groupsOpen} title="Partager avec des groupes" options={eligibleGroups.map((group) => ({ id: String(group.id), label: group.name }))} selectedIds={selectedGroupIds} mode="multi" onChange={(ids) => setField('shared_groups', ids.map(Number))} onConfirm={() => setGroupsOpen(false)} onClose={() => setGroupsOpen(false)} />
    <SelectionModal open={reminderOpen} title="Quand recevoir le rappel ?" options={reminderOptions} selectedIds={[selectedReminder]} onChange={(ids) => setFormData({ optionnotif: ids[0], preEventReminderChanged: true })} onConfirm={() => setReminderOpen(false)} onClose={() => setReminderOpen(false)} />
  </>;
}
