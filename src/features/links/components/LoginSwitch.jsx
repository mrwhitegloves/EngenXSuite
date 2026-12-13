import { useState } from 'react';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';

/**
 * Switches the login of one software on or off. Switching it on asks first when nobody could
 * get in (no login ID yet).
 * @param {{ link: object, update: object, disabled?: boolean }} props  update: the link mutation
 */
export default function LoginSwitch({ link, update, disabled = false }) {
  const [asking, setAsking] = useState(false);
  const isOn = link.loginRequired;
  const save = (loginRequired) =>
    update.mutate({ id: link.id, loginRequired }, { onSuccess: () => setAsking(false) });
  const isBusy = update.isPending && update.variables?.id === link.id;

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={`Login needed for ${link.name}`}
        disabled={disabled || isBusy}
        onClick={() => (!isOn && link.loginCount === 0 ? setAsking(true) : save(!isOn))}
        className="inline-flex items-center gap-2 rounded-md text-sm focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60"
      >
        <span
          className={`relative h-5 w-9 rounded-full transition-colors ${isOn ? 'bg-success' : 'bg-text-muted'}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-surface transition-transform ${isOn ? 'translate-x-4' : ''}`}
          />
        </span>
        {isOn ? 'Login on' : 'Login off'}
      </button>
      <ConfirmDialog
        open={asking}
        title={`Switch on the login of ${link.name}?`}
        confirmLabel="Switch on"
        isBusy={isBusy}
        error={update.error?.message}
        onConfirm={() => save(true)}
        onClose={() => setAsking(false)}
      >
        This software has no login ID yet, so nobody can open it until you add one.
      </ConfirmDialog>
    </>
  );
}
