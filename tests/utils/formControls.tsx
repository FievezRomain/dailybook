import type { ReactNode } from 'react';

export const FormSheet = ({ children, footerLabel, footerDisabled, footerLoading, onFooterPress, onClose, title }: {
  children?: ReactNode; footerLabel: string; footerDisabled?: boolean; footerLoading?: boolean; onFooterPress: () => void; onClose: () => void; title: string;
}) => <section aria-label={title} aria-busy={footerLoading}>
  {children}
  <button type="button" onClick={onClose}>Fermer</button>
  <button type="button" disabled={footerDisabled || footerLoading} onClick={onFooterPress}>{footerLabel}</button>
</section>;

export const TextField = ({ label, value, errorMessage, onChangeText }: { label: string; value?: string; errorMessage?: string; onChangeText: (value: string) => void }) => <>
  <label>{label}<input value={value ?? ''} onChange={(event) => onChangeText(event.currentTarget.value)} /></label>
  {errorMessage ? <p role="alert">{errorMessage}</p> : null}
</>;
export const TextArea = TextField;

export const Select = ({ label, value, disabled, onPress, errorMessage }: { label: string; value?: string; disabled?: boolean; onPress: () => void; errorMessage?: string }) => <>
  <button type="button" aria-label={label} disabled={disabled} onClick={onPress}>{value}</button>
  {errorMessage ? <p role="alert">{errorMessage}</p> : null}
</>;
export const DateTimeField = Select;

export const SelectionModal = ({ open, options, onChange, onConfirm, onClose }: { open: boolean; options: { id: string; label: string }[]; onChange: (ids: string[]) => void; onConfirm: () => void; onClose: () => void }) => open ? <div role="dialog">
  {options.map(({ id, label }) => <button key={id} onClick={() => onChange([id])}>{label}</button>)}
  <button onClick={onConfirm}>Valider le type</button>
  <button onClick={onClose}>Fermer le sélecteur</button>
</div> : null;

export const CalendarPicker = ({ open, selectedStart, onSelectDay, onConfirm, onClose }: { open: boolean; selectedStart?: string; onSelectDay: (date: string) => void; onConfirm: () => void; onClose: () => void }) => open ? <div role="dialog">
  <input type="date" aria-label="Jour" value={selectedStart ?? ''} onChange={(event) => onSelectDay(event.currentTarget.value)} />
  <button onClick={onConfirm}>Valider la date</button>
  <button onClick={onClose}>Fermer le calendrier</button>
</div> : null;

export const PeriodSelector = ({ options, value, onChange }: { options: { label: string; value: string }[]; value: string; onChange: (value: string) => void }) => <div role="group">
  {options.map((option) => <button key={option.value} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>)}
</div>;

export const StarRatingField = ({ label, value, onChange }: { label: string; value?: number; onChange: (value?: number) => void }) => <label>{label}<input value={value ?? ''} type="number" onChange={(event) => onChange(event.currentTarget.value ? Number(event.currentTarget.value) : undefined)} /></label>;

export const Banner = ({ message, onDismiss }: { message: string; onDismiss?: () => void }) => <div role="alert">{message}{onDismiss ? <button onClick={onDismiss}>Fermer le message</button> : null}</div>;

export const Button = ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) => <button onClick={onPress} disabled={disabled}>{label}</button>;
export const FileItem = ({ name, metadata, onRemove }: { name: string; metadata?: string; onRemove?: () => void }) => <div>{name} {metadata}{onRemove ? <button onClick={onRemove}>Retirer {name}</button> : null}</div>;

export const Dialog = ({ open, title, description, confirmLabel, onConfirm, onError, onClose }: { open: boolean; title: string; description: string; confirmLabel: string; onConfirm: () => Promise<void>; onError: (error: unknown) => void; onClose: () => void }) => open ? <div role="dialog" aria-label={title}>
  <p>{description}</p>
  <button onClick={() => void onConfirm().catch(onError)}>{confirmLabel}</button>
  <button onClick={onClose}>Annuler</button>
</div> : null;
