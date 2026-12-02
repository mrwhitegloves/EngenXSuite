import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';
import {
  Field,
  FormError,
  fieldErrorsFrom,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { formatDateTime } from '../../../lib/dates.js';
import { useDataRoomActions, useRoomSettings } from '../api.js';

function Card({ title, description, children }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mb-3 mt-0.5 text-sm text-text-muted">{description}</p>}
      {children}
    </section>
  );
}

/** A switch row: what it is, how it stands, and the button that changes it. */
function SwitchRow({ label, help, on, onLabel, offLabel, disabled, onToggle, tone = 'success' }) {
  const toneClass = on
    ? tone === 'warning'
      ? 'bg-warning/10 text-warning'
      : 'bg-success/10 text-success'
    : 'bg-page text-text-muted ring-1 ring-border';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {label}{' '}
          <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${toneClass}`}>
            {on ? onLabel : offLabel}
          </span>
        </p>
        <p className="text-sm text-text-muted">{help}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={disabled}
        onClick={onToggle}
        className={secondaryButtonClass}
      >
        {on ? 'Switch off' : 'Switch on'}
      </button>
    </div>
  );
}

/** Everything else of the room, saved together with one button. */
function RoomForm({ settings, canEdit }) {
  const actions = useDataRoomActions();
  const save = actions.updateSettings;
  const [form, setForm] = useState(() => ({
    welcomeNote: settings.welcomeNote,
    highlights: settings.highlights,
    videoLinks: settings.videoLinks,
    defaultLinkDays: String(settings.defaultLinkDays),
    watermarkText: settings.watermarkText,
    ndaText: settings.ndaText,
  }));
  const [saved, setSaved] = useState(false);
  const errors = fieldErrorsFrom(save.error);
  const listError = (name) => Object.entries(errors).find(([field]) => field.startsWith(name))?.[1];
  const ndaChanged = form.ndaText.trim() !== settings.ndaText.trim();

  const setRow = (list, index, field, value) =>
    setForm({
      ...form,
      [list]: form[list].map((row, at) => (at === index ? { ...row, [field]: value } : row)),
    });
  const addRow = (list, row) => setForm({ ...form, [list]: [...form[list], row] });
  const dropRow = (list, index) =>
    setForm({ ...form, [list]: form[list].filter((_, at) => at !== index) });

  const submit = (event) => {
    event.preventDefault();
    setSaved(false);
    const clean = (rows, fields) =>
      rows
        .map((row) => Object.fromEntries(fields.map((field) => [field, row[field].trim()])))
        .filter((row) => fields.some((field) => row[field]));
    save.mutate(
      {
        welcomeNote: form.welcomeNote.trim(),
        highlights: clean(form.highlights, ['label', 'value']),
        videoLinks: clean(form.videoLinks, ['title', 'url']),
        defaultLinkDays: Number(form.defaultLinkDays) || 0,
        watermarkText: form.watermarkText.trim(),
        ...(ndaChanged ? { ndaText: form.ndaText.trim() } : {}),
      },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Card title="Welcome" description="Shown at the top of the room, after the NDA.">
        <Field label="Welcome note" error={errors.welcomeNote}>
          {(props) => (
            <textarea
              {...props}
              rows={4}
              maxLength={4000}
              disabled={!canEdit}
              value={form.welcomeNote}
              onChange={(event) => setForm({ ...form, welcomeNote: event.target.value })}
              className={inputClass}
              placeholder="Thank you for looking at us. Start with the pitch deck; the numbers are in Financials."
            />
          )}
        </Field>
      </Card>

      <Card
        title="Key numbers"
        description="Up to 8 number tiles at the top of the room, for example Revenue FY26 = ₹1.2 Cr."
      >
        <div className="space-y-2">
          {form.highlights.map((row, index) => (
            <div key={index} className="flex gap-2">
              <input
                aria-label={`Label ${index + 1}`}
                maxLength={60}
                disabled={!canEdit}
                value={row.label}
                onChange={(event) => setRow('highlights', index, 'label', event.target.value)}
                className={inputClass}
                placeholder="Customers"
              />
              <input
                aria-label={`Value ${index + 1}`}
                maxLength={40}
                disabled={!canEdit}
                value={row.value}
                onChange={(event) => setRow('highlights', index, 'value', event.target.value)}
                className={`${inputClass} max-w-40`}
                placeholder="14"
              />
              {canEdit && (
                <button
                  type="button"
                  className="rounded-md p-2 text-text-muted hover:text-danger"
                  aria-label={`Remove number ${index + 1}`}
                  onClick={() => dropRow('highlights', index)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {listError('highlights') && (
            <p className="text-sm text-danger">{listError('highlights')}</p>
          )}
          {canEdit && form.highlights.length < 8 && (
            <button
              type="button"
              className={`${secondaryButtonClass} !py-1.5 text-sm`}
              onClick={() => addRow('highlights', { label: '', value: '' })}
            >
              <Plus size={15} /> Add a number
            </button>
          )}
        </div>
      </Card>

      <Card
        title="Videos"
        description="Unlisted YouTube or Vimeo links (a product demo). They are shown inside the room."
      >
        <div className="space-y-2">
          {form.videoLinks.map((row, index) => (
            <div key={index} className="flex flex-wrap gap-2 sm:flex-nowrap">
              <input
                aria-label={`Video title ${index + 1}`}
                maxLength={120}
                disabled={!canEdit}
                value={row.title}
                onChange={(event) => setRow('videoLinks', index, 'title', event.target.value)}
                className={inputClass}
                placeholder="Product demo (4 min)"
              />
              <input
                aria-label={`Video address ${index + 1}`}
                type="url"
                disabled={!canEdit}
                value={row.url}
                onChange={(event) => setRow('videoLinks', index, 'url', event.target.value)}
                className={inputClass}
                placeholder="https://youtu.be/…"
              />
              {canEdit && (
                <button
                  type="button"
                  className="rounded-md p-2 text-text-muted hover:text-danger"
                  aria-label={`Remove video ${index + 1}`}
                  onClick={() => dropRow('videoLinks', index)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {listError('videoLinks') && (
            <p className="text-sm text-danger">{listError('videoLinks')}</p>
          )}
          {canEdit && form.videoLinks.length < 5 && (
            <button
              type="button"
              className={`${secondaryButtonClass} !py-1.5 text-sm`}
              onClick={() => addRow('videoLinks', { title: '', url: '' })}
            >
              <Plus size={15} /> Add a video
            </button>
          )}
        </div>
      </Card>

      <Card title="Links and watermark">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="A new link works for (days)"
            error={errors.defaultLinkDays}
            hint="0 = no end date. Each investor's date can be changed."
          >
            {(props) => (
              <input
                {...props}
                type="number"
                min={0}
                max={365}
                disabled={!canEdit}
                value={form.defaultLinkDays}
                onChange={(event) => setForm({ ...form, defaultLinkDays: event.target.value })}
                className={inputClass}
              />
            )}
          </Field>
          <Field
            label="Watermark word"
            error={errors.watermarkText}
            hint="Printed with the investor's name on every page."
          >
            {(props) => (
              <input
                {...props}
                maxLength={60}
                disabled={!canEdit}
                value={form.watermarkText}
                onChange={(event) => setForm({ ...form, watermarkText: event.target.value })}
                className={inputClass}
              />
            )}
          </Field>
        </div>
      </Card>

      <Card
        title={`Confidentiality agreement (NDA), version ${settings.ndaVersion}`}
        description="Every investor must agree to this before they see anything. {company} is replaced with the company name. Have it checked by the company's lawyer."
      >
        <Field
          label="NDA text"
          error={errors.ndaText}
          hint={
            ndaChanged
              ? 'Saving makes a new version: every investor must agree again before they can read on.'
              : undefined
          }
        >
          {(props) => (
            <textarea
              {...props}
              rows={14}
              disabled={!canEdit}
              value={form.ndaText}
              onChange={(event) => setForm({ ...form, ndaText: event.target.value })}
              className={`${inputClass} font-mono text-xs`}
            />
          )}
        </Field>
      </Card>

      {canEdit && (
        <div className="flex items-center gap-3">
          <button type="submit" className={primaryButtonClass} disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save room settings'}
          </button>
          {saved && <span className="text-sm text-success">Saved.</span>}
        </div>
      )}
      <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
    </form>
  );
}

/** The Room settings tab. */
export default function RoomSettingsTab() {
  const can = useCan();
  const settings = useRoomSettings();
  const actions = useDataRoomActions();
  const [confirm, setConfirm] = useState(null); // 'names' | 'open'

  if (settings.isError) return <p className="text-danger">{settings.error.message}</p>;
  if (settings.isPending) return <p className="text-text-muted">Loading…</p>;
  const data = settings.data;
  const canEdit = can('data_room', 'edit');
  const canApprove = can('data_room', 'approve');
  const mutation = confirm === 'names' ? actions.setCustomerNames : actions.updateSettings;

  return (
    <div className="space-y-4">
      <Card title="Switches">
        <div className="space-y-4">
          <SwitchRow
            label="Room open"
            help="Closed: every investor link shows “This data room is closed at the moment”."
            on={data.open}
            onLabel="Open"
            offLabel="Closed"
            disabled={!canEdit}
            onToggle={() => setConfirm('open')}
          />
          <div className="border-t border-border" />
          <SwitchRow
            label="Show customer names to investors"
            help={`ON: real names, cities, plants, contact names and the “named” file versions. OFF: hidden names and the anonymous versions. Open pages change within about 20 seconds.${data.namesChangedAt ? ` Last changed ${formatDateTime(data.namesChangedAt)}.` : ''}${canApprove ? '' : ' Changing it needs the “approve” permission of the data room.'}`}
            on={data.showCustomerNames}
            onLabel="Names shown"
            offLabel="Names hidden"
            tone="warning"
            disabled={!canApprove}
            onToggle={() => setConfirm('names')}
          />
        </div>
      </Card>

      {/* Filled once; a live change elsewhere must not wipe what is being typed here. */}
      <RoomForm key={data.ndaVersion} settings={data} canEdit={canEdit} />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm === 'names'
            ? data.showCustomerNames
              ? 'Hide customer names?'
              : 'Show customer names to investors?'
            : data.open
              ? 'Close the data room?'
              : 'Open the data room?'
        }
        confirmLabel={
          confirm === 'names'
            ? data.showCustomerNames
              ? 'Hide names'
              : 'Show names'
            : data.open
              ? 'Close room'
              : 'Open room'
        }
        isBusy={mutation.isPending}
        error={mutation.error?.message}
        onConfirm={() => {
          const done = { onSuccess: () => setConfirm(null) };
          if (confirm === 'names') actions.setCustomerNames.mutate(!data.showCustomerNames, done);
          else actions.updateSettings.mutate({ open: !data.open }, done);
        }}
        onClose={() => setConfirm(null)}
      >
        {confirm === 'names'
          ? data.showCustomerNames
            ? 'Investors will see only the hidden names and the anonymous file versions, within about 20 seconds.'
            : 'Every investor with a working link will see the real customer names, their details and the named file versions, within about 20 seconds. Check that your customer contracts allow this.'
          : data.open
            ? 'No investor can open the room until you open it again. Their links stay the same.'
            : 'Investors with a working link can read the room again.'}
      </ConfirmDialog>
    </div>
  );
}
