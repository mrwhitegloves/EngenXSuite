import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  Field,
  FormError,
  fieldErrorsFrom,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { formatDateTime } from '../../../lib/dates.js';
import { useCopy } from '../hooks.js';
import { keyFromName } from '../labels.js';

/** The connection between a link and the software's own code: the key and the line of code. */
export default function GateSetup({ link, update, canEdit }) {
  const [key, setKey] = useState(() => link.gateKey ?? keyFromName(link.name));
  const { copied, copy } = useCopy();
  const errors = fieldErrorsFrom(update.error);
  const codeLine = `<script src="${link.gateScriptUrl}"></script>`;

  return (
    <details
      open={!link.gateSeenAt}
      className="mb-4 rounded-lg border border-border bg-surface px-4 py-3"
    >
      <summary className="cursor-pointer font-medium focus-visible:outline-2 focus-visible:outline-brand">
        {link.gateSeenAt ? (
          <>
            Connected to the software{' '}
            <span className="font-normal text-text-muted">
              (last seen {formatDateTime(link.gateSeenAt)})
            </span>
          </>
        ) : (
          <span className="text-warning">The software has not contacted the CRM yet</span>
        )}
      </summary>
      <div className="mt-3 space-y-3">
        {link.gateScriptUrl && (
          <div>
            <p className="mb-1 text-sm text-text-muted">
              This one line must be the first thing in the &lt;head&gt; of the software. The login
              and the tracking work once the software is published with it.
            </p>
            <div className="flex items-start gap-2">
              <code className="min-w-0 flex-1 rounded-md bg-page px-3 py-2 text-xs break-all">
                {codeLine}
              </code>
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => copy('code', codeLine)}
              >
                {copied === 'code' ? <Check size={16} /> : <Copy size={16} />} Copy
              </button>
            </div>
          </div>
        )}
        {canEdit && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              update.mutate({ id: link.id, gateKey: key.trim() });
            }}
          >
            <div className="w-full max-w-sm">
              <Field
                label="Key"
                error={errors.gateKey}
                hint="Must be the same as in the software's code. Change it only together with the code."
              >
                {(props) => (
                  <input
                    {...props}
                    maxLength={60}
                    value={key}
                    onChange={(event) => setKey(event.target.value)}
                    className={inputClass}
                  />
                )}
              </Field>
            </div>
            <button
              type="submit"
              className={primaryButtonClass}
              disabled={update.isPending || key.trim() === (link.gateKey ?? '')}
            >
              Save key
            </button>
          </form>
        )}
        <FormError
          message={update.error && !Object.keys(errors).length ? update.error.message : ''}
        />
      </div>
    </details>
  );
}
