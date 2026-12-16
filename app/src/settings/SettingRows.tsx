import { useId, type ReactNode, type Ref } from 'react';

// How every settings page is laid out (#1769): a heading strip per group, one
// row per setting, its name and what it does on the left and its controls on
// the right. No boxes.

export function SettingsGroups({ columns = false, children }: { columns?: boolean; children: ReactNode }) {
  return (
    <div className="set-groups">
      <div className={columns ? 'set-columns' : 'set-stack'}>{children}</div>
    </div>
  );
}

export function SettingsGroup({
  title,
  note,
  id,
  groupRef,
  children
}: {
  title: ReactNode;
  note?: ReactNode;
  id?: string;
  groupRef?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className="set-group" id={id} ref={groupRef} aria-labelledby={titleId}>
      <div className="set-group-head">
        <h2 id={titleId}>{title}</h2>
        {note && <span className="text-muted">{note}</span>}
      </div>
      {children}
    </section>
  );
}

export type RowSave = {
  // Save shows only while there is something to save; its space is kept.
  changed: boolean;
  pending: boolean;
  disabled?: boolean;
  onSave: () => void;
};

export function SettingRow({
  title,
  hint,
  save,
  id,
  rowRef,
  children
}: {
  title: string;
  hint?: ReactNode;
  save?: RowSave | undefined;
  id?: string;
  rowRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}) {
  const titleId = useId();
  return (
    <div
      className="set-row"
      id={id}
      ref={rowRef}
      role="group"
      aria-labelledby={titleId}
      data-changed={save?.changed || undefined}
    >
      <div className="set-row-text">
        <h3 id={titleId}>{title}</h3>
        {hint && <p className="text-muted">{hint}</p>}
      </div>
      <div className="set-row-controls">
        {children}
        {save && <SaveButton {...save} />}
      </div>
    </div>
  );
}

export function SaveButton({ changed, pending, disabled = false, onSave }: RowSave) {
  return (
    <button
      type="button"
      className="button button-primary"
      style={changed || pending ? undefined : { visibility: 'hidden' }}
      onClick={onSave}
      disabled={pending || disabled}
    >
      {pending ? 'Saving…' : 'Save'}
    </button>
  );
}
