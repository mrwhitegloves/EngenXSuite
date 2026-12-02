import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Link2, Pencil, Power, RefreshCw, Trash2 } from 'lucide-react';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';
import Dialog from '../../../components/shared/Dialog.jsx';
import { secondaryButtonClass } from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { formatDateTime } from '../../../lib/dates.js';
import { fetchInvestorLink, useDataRoomActions, useInvestor } from '../api.js';
import InvestorDialog from '../components/InvestorDialog.jsx';
import LinkDialog from '../components/LinkDialog.jsx';
import { deviceWords, formatDuration } from '../labels.js';
import { LinkStateBadge, LiveDot } from './InvestorsTab.jsx';

const smallButton = `${secondaryButtonClass} !px-3 !py-1.5 text-sm`;

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

/** Seconds on each page of one file, as a row of bars. */
function PageBars({ file }) {
  const count = file.pageCount ?? Math.max(...file.pages.map((page) => page.page));
  const byPage = new Map(file.pages.map((page) => [page.page, page.seconds]));
  const most = Math.max(1, ...file.pages.map((page) => page.seconds));
  return (
    <div
      className="mt-2 flex h-10 items-end gap-0.5"
      aria-label={`Reading time per page of ${file.title}`}
    >
      {Array.from({ length: count }, (_, index) => {
        const seconds = byPage.get(index + 1) ?? 0;
        return (
          <span
            key={index}
            title={`Page ${index + 1}: ${formatDuration(seconds)}`}
            className={`min-w-1 flex-1 rounded-t ${seconds ? 'bg-brand' : 'bg-border'}`}
            style={{ height: `${Math.max(8, (seconds / most) * 100)}%` }}
          />
        );
      })}
    </div>
  );
}

/** One investor: their link, NDA record, visits and what they read. */
export default function InvestorDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const investor = useInvestor(id);
  const actions = useDataRoomActions();
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(null);
  const [confirm, setConfirm] = useState(null); // 'renew' | 'off' | 'delete'
  const [showNda, setShowNda] = useState(false);
  const [error, setError] = useState('');

  if (investor.isError) {
    return (
      <p className="text-danger">
        {investor.error.message}{' '}
        <Link to="/data-room/investors" className="underline">
          Back to investors
        </Link>
      </p>
    );
  }
  if (investor.isPending) return <p className="text-text-muted">Loading…</p>;
  const data = investor.data;
  const canEdit = can('data_room', 'edit');

  const copyLink = async () => {
    setError('');
    try {
      setShown({ investor: data, link: await fetchInvestorLink(data.id) });
    } catch (failure) {
      setError(failure.message);
    }
  };

  const confirmAction = {
    renew: {
      title: 'Make a new link?',
      label: 'Make new link',
      text: 'The old link stops working at once. Send the new link to the investor.',
      run: () =>
        actions.renewLink.mutate(data.id, {
          onSuccess: ({ data: renewed }) => {
            setConfirm(null);
            setShown({ investor: renewed, link: renewed.link, isNew: true });
          },
        }),
      mutation: actions.renewLink,
    },
    off: {
      title: data.revokedAt ? 'Switch the link on again?' : 'Switch the link off?',
      label: data.revokedAt ? 'Switch on' : 'Switch off',
      text: data.revokedAt
        ? 'The investor can open the room again with the same link.'
        : 'The investor sees "This link has been switched off" at once, also on a page that is open now. You can switch it on again later.',
      run: () =>
        actions.setLinkOff.mutate(
          { id: data.id, off: !data.revokedAt },
          { onSuccess: () => setConfirm(null) },
        ),
      mutation: actions.setLinkOff,
    },
    delete: {
      title: `Delete ${data.name}?`,
      label: 'Delete',
      text: 'The investor, their link, NDA record and all their reading are removed. This cannot be undone.',
      run: () =>
        actions.deleteInvestor.mutate(data.id, {
          onSuccess: () => navigate('/data-room/investors', { replace: true }),
        }),
      mutation: actions.deleteInvestor,
    },
  }[confirm ?? 'renew'];

  return (
    <>
      <Link
        to="/data-room/investors"
        className="mb-2 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={14} /> Investors
      </Link>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            {data.name} {data.isViewingNow && <LiveDot />}
          </span>
        }
        description={[data.firm, data.statusName].filter(Boolean).join(' · ')}
      >
        <button type="button" className={smallButton} onClick={copyLink}>
          <Link2 size={15} /> Copy link
        </button>
        {canEdit && (
          <button type="button" className={smallButton} onClick={() => setEditing(true)}>
            <Pencil size={15} /> Edit
          </button>
        )}
      </PageHeader>
      {error && <p className="mb-3 text-sm text-danger">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="space-y-4 rounded-lg border border-border bg-surface p-4 lg:col-span-1">
          <h2 className="font-semibold">Link and NDA</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Fact label="Link">
              <LinkStateBadge state={data.linkState} />
            </Fact>
            <Fact label="Works until">{formatDateTime(data.expiresAt, 'No end date')}</Fact>
            <Fact label="Link made">{formatDateTime(data.linkCreatedAt)}</Fact>
            <Fact label="First opened">{formatDateTime(data.firstOpenedAt, 'Not yet')}</Fact>
            <Fact label="NDA">
              {data.nda ? (
                <button
                  type="button"
                  className="text-left text-brand-text hover:underline"
                  onClick={() => setShowNda(true)}
                >
                  Signed {formatDateTime(data.nda.acceptedAt)}
                  {!data.ndaCurrent && (
                    <span className="block text-warning">Older version: will sign again</span>
                  )}
                </button>
              ) : (
                'Not signed yet'
              )}
            </Fact>
            <Fact label="Looked after by">{data.ownerName ?? '—'}</Fact>
            <Fact label="Email">{data.email || '—'}</Fact>
            <Fact label="Phone">{data.phone_number || '—'}</Fact>
          </dl>
          {data.notes && (
            <p className="whitespace-pre-wrap rounded-md bg-page p-3 text-sm">{data.notes}</p>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <button type="button" className={smallButton} onClick={() => setConfirm('renew')}>
                <RefreshCw size={15} /> New link
              </button>
              <button type="button" className={smallButton} onClick={() => setConfirm('off')}>
                <Power size={15} /> {data.revokedAt ? 'Switch link on' : 'Switch link off'}
              </button>
              {can('data_room', 'delete') && (
                <button
                  type="button"
                  className={`${smallButton} hover:!border-danger hover:text-danger`}
                  onClick={() => setConfirm('delete')}
                >
                  <Trash2 size={15} /> Delete
                </button>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4 lg:col-span-2">
          <div className="grid grid-cols-3 gap-3">
            {[
              ['Reading time', formatDuration(data.totalSeconds)],
              ['Visits', data.visitCount],
              ['Last seen', formatDateTime(data.lastSeenAt, 'Never')],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border bg-surface p-3">
                <p className="text-xs text-text-muted">{label}</p>
                <p className="mt-1 font-semibold tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">What they read</h2>
            {data.files.length === 0 ? (
              <p className="text-sm text-text-muted">No file opened yet.</p>
            ) : (
              <ul className="space-y-4">
                {data.files.map((file) => (
                  <li key={file.fileId}>
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-medium">{file.title}</span>
                      <span className="text-text-muted tabular-nums">
                        {formatDuration(file.seconds)} · {file.pagesRead}
                        {file.pageCount ? ` of ${file.pageCount}` : ''} pages · last{' '}
                        {formatDateTime(file.lastSeenAt)}
                      </span>
                    </div>
                    <PageBars file={file} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-3 font-semibold">Visits</h2>
            {data.visits.length === 0 ? (
              <p className="text-sm text-text-muted">No visit yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {data.visits.map((visit) => (
                  <li key={visit.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>{formatDateTime(visit.startedAt)}</span>
                    <span className="text-text-muted">
                      {formatDuration(visit.seconds)} · {deviceWords(visit.userAgent)}
                      {visit.ip ? ` · ${visit.ip}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-text-muted">
              A new device or address may mean the link was passed on. Switch it off or make a new
              one if in doubt.
            </p>
          </div>
        </section>
      </div>

      {editing && (
        <InvestorDialog
          investor={data}
          save={actions.updateInvestor}
          onClose={() => {
            actions.updateInvestor.reset();
            setEditing(false);
          }}
          onSaved={() => setEditing(false)}
        />
      )}
      {shown && <LinkDialog {...shown} onClose={() => setShown(null)} />}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirmAction.title}
        confirmLabel={confirmAction.label}
        isBusy={confirmAction.mutation.isPending}
        error={confirmAction.mutation.error?.message}
        onConfirm={confirmAction.run}
        onClose={() => setConfirm(null)}
      >
        {confirmAction.text}
      </ConfirmDialog>
      {data.nda && (
        <Dialog open={showNda} wide title="Signed NDA" onClose={() => setShowNda(false)}>
          <dl className="mb-3 grid gap-3 sm:grid-cols-2">
            <Fact label="Signed as">{data.nda.name}</Fact>
            <Fact label="When">{formatDateTime(data.nda.acceptedAt)}</Fact>
            <Fact label="Version">{data.nda.version}</Fact>
            <Fact label="Device">
              {deviceWords(data.nda.userAgent)}
              {data.nda.ip ? ` · ${data.nda.ip}` : ''}
            </Fact>
          </dl>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-page p-3 font-sans text-sm">
            {data.nda.text}
          </pre>
        </Dialog>
      )}
    </>
  );
}
