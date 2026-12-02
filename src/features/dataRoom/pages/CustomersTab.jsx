import { useState } from 'react';
import { ArrowDown, ArrowUp, Building2, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import AccountPicker from '../../../components/shared/AccountPicker.jsx';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';
import Dialog from '../../../components/shared/Dialog.jsx';
import EmptyState from '../../../components/shared/states/EmptyState.jsx';
import {
  Field,
  FormError,
  fieldErrorsFrom,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { useCustomers, useDataRoomActions, useRoomSettings } from '../api.js';
import { formatRupees } from '../labels.js';

const iconButton =
  'rounded-md p-1.5 text-text-muted hover:bg-page hover:text-text disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-brand';

const TEXT_FIELDS = [
  'realName',
  'maskedName',
  'industry',
  'region',
  'results',
  'city',
  'plants',
  'contactName',
  'contactDesignation',
  'namedDetails',
];

function CustomerDialog({ customer, save, onClose }) {
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, customer?.[field] ?? ''])),
    accountId: customer?.accountId ?? null,
    accountName: customer?.accountName ?? '',
    rupees: customer?.projectValuePaise != null ? String(customer.projectValuePaise / 100) : '',
  }));
  const [rupeesError, setRupeesError] = useState('');
  const errors = fieldErrorsFrom(save.error);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    const rupees = form.rupees.replace(/[,\s₹]/g, '');
    if (rupees && !/^\d+(\.\d{1,2})?$/.test(rupees)) {
      setRupeesError('Enter the amount in rupees, for example 1500000');
      return;
    }
    setRupeesError('');
    const body = {
      ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, form[field].trim()])),
      accountId: form.accountId,
      projectValuePaise: rupees ? Math.round(Number(rupees) * 100) : null,
    };
    save.mutate(customer ? { id: customer.id, ...body } : body, { onSuccess: onClose });
  };

  const text = (field, label, props = {}) => (
    <Field label={label} error={errors[field]} hint={props.hint}>
      {(fieldProps) =>
        props.rows ? (
          <textarea
            {...fieldProps}
            rows={props.rows}
            value={form[field]}
            onChange={set(field)}
            className={inputClass}
            placeholder={props.placeholder}
          />
        ) : (
          <input
            {...fieldProps}
            value={form[field]}
            onChange={set(field)}
            className={inputClass}
            placeholder={props.placeholder}
          />
        )
      }
    </Field>
  );

  return (
    <Dialog
      open
      wide
      title={customer ? 'Edit customer' : 'New customer'}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="customer-form"
            className={primaryButtonClass}
            disabled={save.isPending}
          >
            Save
          </button>
        </div>
      }
    >
      <form id="customer-form" noValidate onSubmit={submit} className="space-y-5">
        <fieldset className="space-y-4 rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-semibold">Always shown</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {text('maskedName', 'Name while names are hidden', {
              placeholder: 'A leading cement manufacturer, Rajasthan',
            })}
            {text('industry', 'Industry', { placeholder: 'Cement' })}
            {text('region', 'Region', { placeholder: 'North India' })}
          </div>
          {text('results', 'What we did and the result', {
            rows: 3,
            placeholder:
              'Machine monitoring on 40 machines; unplanned downtime down 18% in 6 months.',
            hint: 'Write it without the customer’s name: it is shown in both modes.',
          })}
        </fieldset>

        <fieldset className="space-y-4 rounded-md border border-warning/40 p-4">
          <legend className="px-1 text-sm font-semibold">
            Shown only while customer names are ON
          </legend>
          <AccountPicker
            label="Company in Accounts"
            hint="Its current name is used as the real name."
            selectedName={form.accountId ? form.accountName || 'Chosen company' : ''}
            onSelect={(account) =>
              setForm({ ...form, accountId: account.id, accountName: account.name })
            }
            onClear={() => setForm({ ...form, accountId: null, accountName: '' })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {!form.accountId && text('realName', 'Or type the real name')}
            {text('city', 'City')}
            {text('plants', 'Plants', { placeholder: 'Beawar and Ras plants' })}
            {text('contactName', 'Contact person (name only)')}
            {text('contactDesignation', 'Their designation', { placeholder: 'Plant head' })}
            <Field label="Project value (₹)" error={rupeesError || errors.projectValuePaise}>
              {(props) => (
                <input
                  {...props}
                  inputMode="decimal"
                  value={form.rupees}
                  onChange={set('rupees')}
                  className={inputClass}
                  placeholder="1500000"
                />
              )}
            </Field>
          </div>
          {text('namedDetails', 'More details with the name', { rows: 3 })}
          <p className="text-xs text-text-muted">
            A customer contact’s phone number or email is never shown to investors.
          </p>
        </fieldset>
        <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
      </form>
    </Dialog>
  );
}

/** The Customers tab: each customer with the face investors see now, and the other one. */
export default function CustomersTab() {
  const can = useCan();
  const customers = useCustomers();
  const settings = useRoomSettings();
  const actions = useDataRoomActions();
  const [dialog, setDialog] = useState(null); // 'new' | customer
  const [deleting, setDeleting] = useState(null);
  const canEdit = can('data_room', 'edit');
  const showNames = settings.data?.showCustomerNames ?? false;

  if (customers.isError) return <p className="text-danger">{customers.error.message}</p>;
  if (customers.isPending) return <p className="text-text-muted">Loading…</p>;
  const list = customers.data;
  const ids = list.map((customer) => customer.id);
  const move = (id, step) => {
    const from = ids.indexOf(id);
    const to = from + step;
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    [next[from], next[to]] = [next[to], next[from]];
    actions.reorderCustomers.mutate(next);
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-muted">
          Investors now see{' '}
          <strong className={showNames ? 'text-warning' : ''}>
            {showNames ? 'the real names and details' : 'only the hidden names'}
          </strong>
          . The switch is in Room settings.
        </p>
        {can('data_room', 'create') && (
          <button type="button" className={primaryButtonClass} onClick={() => setDialog('new')}>
            <Plus size={16} /> New customer
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No customers in the room yet"
          description="Add the customers you want investors to know about, each with a hidden name and the real one."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((customer, index) => (
            <li
              key={customer.id}
              className={`rounded-lg border border-border bg-surface p-4 ${customer.hidden ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{customer.maskedName}</p>
                  <p className="text-sm text-warning">
                    Real: {customer.displayRealName || '—'}
                    {customer.accountId && (
                      <span className="text-text-muted"> (from Accounts)</span>
                    )}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={`Move ${customer.maskedName} up`}
                      disabled={index === 0}
                      onClick={() => move(customer.id, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={`Move ${customer.maskedName} down`}
                      disabled={index === list.length - 1}
                      onClick={() => move(customer.id, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={customer.hidden ? 'Show to investors' : 'Hide from investors'}
                      onClick={() =>
                        actions.updateCustomer.mutate({ id: customer.id, hidden: !customer.hidden })
                      }
                    >
                      {customer.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={`Edit ${customer.maskedName}`}
                      onClick={() => setDialog(customer)}
                    >
                      <Pencil size={15} />
                    </button>
                    {can('data_room', 'delete') && (
                      <button
                        type="button"
                        className={`${iconButton} hover:text-danger`}
                        aria-label={`Delete ${customer.maskedName}`}
                        onClick={() => setDeleting(customer)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm text-text-muted">
                {[customer.industry, customer.region, customer.city].filter(Boolean).join(' · ')}
                {customer.projectValuePaise != null &&
                  ` · ${formatRupees(customer.projectValuePaise)}`}
              </p>
              {customer.results && <p className="mt-2 text-sm">{customer.results}</p>}
            </li>
          ))}
        </ul>
      )}

      {dialog && (
        <CustomerDialog
          customer={dialog === 'new' ? null : dialog}
          save={dialog === 'new' ? actions.createCustomer : actions.updateCustomer}
          onClose={() => {
            actions.createCustomer.reset();
            actions.updateCustomer.reset();
            setDialog(null);
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.maskedName ?? ''}?`}
        confirmLabel="Delete"
        isBusy={actions.deleteCustomer.isPending}
        error={actions.deleteCustomer.error?.message}
        onConfirm={() =>
          actions.deleteCustomer.mutate(deleting.id, { onSuccess: () => setDeleting(null) })
        }
        onClose={() => setDeleting(null)}
      >
        The customer is removed from the data room. The company in Accounts is not touched.
      </ConfirmDialog>
    </>
  );
}
