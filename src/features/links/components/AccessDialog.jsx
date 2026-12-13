import { useState } from 'react';
import Dialog from '../../../components/shared/Dialog.jsx';
import {
  Field,
  FormError,
  fieldErrorsFrom,
  generatePassword,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { ACCESS_KIND_LABELS } from '../labels.js';

/**
 * Add or edit one login ID of a software.
 * @param {{ access?: object, save: object, onClose: () => void }} props  save: the mutation
 */
export default function AccessDialog({ access, save, onClose }) {
  const [form, setForm] = useState(() => ({
    name: access?.name ?? '',
    kind: access?.kind ?? 'client',
    loginId: access?.loginId ?? '',
    password: access?.password ?? generatePassword(10),
  }));
  const errors = fieldErrorsFrom(save.error);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    const body = { ...form, name: form.name.trim(), loginId: form.loginId.trim() };
    save.mutate(access ? { id: access.id, ...body } : body, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      title={access ? `Edit ${access.name}` : 'New login'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="link-access-form"
            className={primaryButtonClass}
            disabled={save.isPending}
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <form id="link-access-form" noValidate onSubmit={submit} className="space-y-4">
        <Field label="Business partner or client name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              autoFocus
              maxLength={160}
              value={form.name}
              onChange={set('name')}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Type" error={errors.kind}>
          {(props) => (
            <select {...props} value={form.kind} onChange={set('kind')} className={inputClass}>
              {Object.entries(ACCESS_KIND_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="Login ID"
          error={errors.loginId}
          hint="A short name or an email address. Capital letters do not matter."
        >
          {(props) => (
            <input
              {...props}
              maxLength={80}
              autoComplete="off"
              value={form.loginId}
              onChange={set('loginId')}
              className={inputClass}
            />
          )}
        </Field>
        <Field
          label="Password"
          error={errors.password}
          hint={
            access
              ? 'A changed password signs out everyone who uses this login.'
              : 'At least 8 characters.'
          }
        >
          {(props) => (
            <div className="flex gap-2">
              <input
                {...props}
                maxLength={200}
                autoComplete="off"
                value={form.password}
                onChange={set('password')}
                className={`${inputClass} font-mono`}
              />
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => setForm({ ...form, password: generatePassword(10) })}
              >
                New
              </button>
            </div>
          )}
        </Field>
        <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
      </form>
    </Dialog>
  );
}
