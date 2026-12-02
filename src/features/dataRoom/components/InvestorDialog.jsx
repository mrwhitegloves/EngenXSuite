import { useState } from 'react';
import Dialog from '../../../components/shared/Dialog.jsx';
import {
  Field,
  FormError,
  fieldErrorsFrom,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { useInvestorStatuses, useTeamPeople } from '../api.js';

/** "2026-12-31" from a stored moment, in India time; '' when none. */
const dayOf = (value) =>
  value
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value))
    : '';

/** The end of that India day as a moment. */
const endOfDay = (day) => (day ? new Date(`${day}T23:59:59+05:30`).toISOString() : null);

/**
 * Add or edit an investor. A new investor gets their personal link at once (shown after saving).
 * @param {{ investor?: object, onClose: () => void, onSaved: (investor: object) => void,
 *           save: object }} props  save: the create or update mutation
 */
export default function InvestorDialog({ investor, onClose, onSaved, save }) {
  const editing = Boolean(investor);
  const statuses = useInvestorStatuses();
  const people = useTeamPeople();
  const [form, setForm] = useState({
    name: investor?.name ?? '',
    firm: investor?.firm ?? '',
    email: investor?.email ?? '',
    phone_number: investor?.phone_number ?? '',
    statusId: investor?.statusId ?? '',
    ownerUserId: investor?.ownerUserId ?? '',
    notes: investor?.notes ?? '',
    expiresOn: editing ? dayOf(investor.expiresAt) : null, // null: the room's default
  });
  const errors = fieldErrorsFrom(save.error);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      firm: form.firm.trim(),
      email: form.email.trim(),
      phone_number: form.phone_number.trim(),
      notes: form.notes.trim(),
      ownerUserId: form.ownerUserId || null,
      ...(form.statusId ? { statusId: form.statusId } : {}),
      ...(form.expiresOn !== null ? { expiresAt: endOfDay(form.expiresOn) } : {}),
    };
    save.mutate(editing ? { id: investor.id, ...body } : body, {
      onSuccess: ({ data }) => onSaved(data),
    });
  };

  return (
    <Dialog
      open
      wide
      title={editing ? `Edit ${investor.name}` : 'New investor'}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="investor-form"
            className={primaryButtonClass}
            disabled={save.isPending}
          >
            {save.isPending ? 'Saving…' : editing ? 'Save' : 'Add and make link'}
          </button>
        </div>
      }
    >
      <form id="investor-form" noValidate onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Investor's name" error={errors.name}>
            {(props) => (
              <input
                {...props}
                autoFocus
                maxLength={120}
                value={form.name}
                onChange={set('name')}
                className={inputClass}
                placeholder="As it should appear in the watermark"
              />
            )}
          </Field>
          <Field label="Firm or fund" error={errors.firm}>
            {(props) => (
              <input
                {...props}
                maxLength={160}
                value={form.firm}
                onChange={set('firm')}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Email (for our records only)" error={errors.email}>
            {(props) => (
              <input
                {...props}
                type="email"
                value={form.email}
                onChange={set('email')}
                className={inputClass}
              />
            )}
          </Field>
          <Field label="Phone" error={errors.phone_number}>
            {(props) => (
              <input
                {...props}
                type="tel"
                value={form.phone_number}
                onChange={set('phone_number')}
                className={inputClass}
                placeholder="+91…"
              />
            )}
          </Field>
          <Field label="Status" error={errors.statusId}>
            {(props) => (
              <select
                {...props}
                value={form.statusId}
                onChange={set('statusId')}
                className={inputClass}
              >
                {!editing && (
                  <option value="">
                    The default ({statuses.data?.find((s) => s.isDefault)?.name ?? 'first'})
                  </option>
                )}
                {(statuses.data ?? []).map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Looked after by" error={errors.ownerUserId}>
            {(props) => (
              <select
                {...props}
                value={form.ownerUserId}
                onChange={set('ownerUserId')}
                className={inputClass}
              >
                <option value="">Nobody in particular</option>
                {(people.data ?? []).map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Link works until"
            error={errors.expiresAt}
            hint={
              form.expiresOn === null
                ? 'The room’s default (Room settings).'
                : form.expiresOn
                  ? 'The link stops working after this day.'
                  : 'No end date.'
            }
          >
            {(props) => (
              <div className="flex gap-2">
                <input
                  {...props}
                  type="date"
                  value={form.expiresOn ?? ''}
                  onChange={(event) => setForm({ ...form, expiresOn: event.target.value })}
                  className={inputClass}
                />
                {form.expiresOn !== '' && (
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() => setForm({ ...form, expiresOn: '' })}
                  >
                    No end
                  </button>
                )}
              </div>
            )}
          </Field>
        </div>
        <Field label="Notes (only for our team)" error={errors.notes}>
          {(props) => (
            <textarea
              {...props}
              rows={3}
              maxLength={4000}
              value={form.notes}
              onChange={set('notes')}
              className={inputClass}
            />
          )}
        </Field>
        <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
      </form>
    </Dialog>
  );
}
