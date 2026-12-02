import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import Dialog from '../../../components/shared/Dialog.jsx';
import {
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { useBranding } from '../../../hooks/useBranding.js';
import { formatDateTime } from '../../../lib/dates.js';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('Copy this:', text);
    return false;
  }
}

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={secondaryButtonClass}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }
      }}
    >
      {done ? <Check size={16} className="text-success" /> : <Copy size={16} />} {label}
    </button>
  );
}

/**
 * An investor's personal link, ready to copy, with a short message to send with it.
 * @param {{ investor: { name: string, expiresAt?: string }, link: string, onClose: () => void,
 *           isNew?: boolean }} props
 */
export default function LinkDialog({ investor, link, onClose, isNew = false }) {
  const { companyName } = useBranding();
  const firstName = investor.name.split(' ')[0];
  const message = `Hi ${firstName},

Thank you for your interest in ${companyName}. Here is your personal link to our data room:
${link}

You will be asked to accept a short confidentiality agreement first. The link is only for you; please do not forward it.${
    investor.expiresAt ? `\nIt works until ${formatDateTime(investor.expiresAt)}.` : ''
  }

Happy to answer any questions.`;

  return (
    <Dialog
      open
      title={isNew ? `Link for ${investor.name} is ready` : `Link for ${investor.name}`}
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button type="button" className={primaryButtonClass} onClick={onClose}>
            Done
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-1 text-sm font-medium">Personal link</p>
          <div className="flex gap-2">
            <input
              readOnly
              value={link}
              className={`${inputClass} font-mono text-xs`}
              aria-label="Personal link"
              onFocus={(event) => event.target.select()}
            />
            <CopyButton text={link} label="Copy" />
          </div>
          <p className="mt-1 text-sm text-text-muted">
            Only this investor should get this link: everything they read is counted under their
            name, and their name is on every page.
          </p>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium">Message to send with it</p>
          <textarea
            readOnly
            rows={9}
            value={message}
            className={`${inputClass} text-sm`}
            aria-label="Message to send"
          />
          <div className="mt-2">
            <CopyButton text={message} label="Copy message" />
          </div>
        </div>
      </div>
    </Dialog>
  );
}
