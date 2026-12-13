import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, Check, Copy, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';
import DataTable from '../../../components/shared/DataTable.jsx';
import FilterBar from '../../../components/shared/FilterBar.jsx';
import Pagination from '../../../components/shared/Pagination.jsx';
import EmptyState from '../../../components/shared/states/EmptyState.jsx';
import { primaryButtonClass, secondaryButtonClass } from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { useListParams } from '../../../hooks/useListParams.js';
import { formatDateTime } from '../../../lib/dates.js';
import { useAccessActions, useAccesses, useLink, useLinkActions } from '../api.js';
import AccessDialog from '../components/AccessDialog.jsx';
import GateSetup from '../components/GateSetup.jsx';
import LoginSwitch from '../components/LoginSwitch.jsx';
import { useCopy } from '../hooks.js';
import { ACCESS_KIND_LABELS, accessMessage } from '../labels.js';

const smallButton =
  'inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs whitespace-nowrap ' +
  'hover:border-text-muted focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60';

/** /links/:id/logins: the login IDs of one software, one per business partner or client. */
export default function LinkLoginsPage() {
  const { id } = useParams();
  const canEdit = useCan()('links', 'edit');
  const list = useListParams(['search']);
  const link = useLink(id);
  const accesses = useAccesses(id, { ...list.values, sort: list.sort, page: list.page });
  const { update } = useLinkActions();
  const actions = useAccessActions(id);
  const { copied, copy } = useCopy();
  const [dialog, setDialog] = useState(null); // 'new' | an access
  const [deleting, setDeleting] = useState(null);
  const rows = accesses.data?.data ?? [];

  if (link.isError) return <p className="text-danger">{link.error.message}</p>;
  if (link.isPending) return <p className="text-text-muted">Loading…</p>;
  const software = link.data.data;

  const open = (next) => {
    actions.create.reset();
    actions.update.reset();
    setDialog(next);
  };

  const columns = [
    {
      key: 'name',
      header: 'Partner or client',
      sortKey: 'name',
      render: (row) => (
        <>
          <span className="font-medium">{row.name}</span>
          <span className="block text-xs text-text-muted">{ACCESS_KIND_LABELS[row.kind]}</span>
        </>
      ),
    },
    {
      key: 'loginId',
      header: 'Login ID and password',
      render: (row) => (
        <span className="font-mono text-xs">
          {row.loginId}
          <span className="block text-text-muted">{row.password}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <span className={row.isActive ? 'text-success' : 'text-danger'}>
          {row.isActive ? 'Active' : 'Switched off'}
        </span>
      ),
    },
    {
      key: 'lastOpenedAt',
      header: 'Last opened',
      sortKey: 'lastOpenedAt',
      render: (row) => (
        <>
          {formatDateTime(row.lastOpenedAt, 'Never')}
          {row.openCount > 0 && (
            <Link
              to={`/links/tracking?link=${id}&accessId=${row.id}`}
              className="block text-xs text-brand-text hover:underline"
            >
              Opened {row.openCount} time{row.openCount === 1 ? '' : 's'}
            </Link>
          )}
        </>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      hideHeader: true,
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            className={smallButton}
            title="Copy the link, login ID and password to send"
            onClick={() => copy(row.id, accessMessage(software, row))}
          >
            {copied === row.id ? <Check size={13} /> : <Copy size={13} />} Copy details
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                className={smallButton}
                disabled={actions.update.isPending}
                onClick={() => actions.update.mutate({ id: row.id, isActive: !row.isActive })}
              >
                {row.isActive ? 'Switch off' : 'Switch on'}
              </button>
              <button
                type="button"
                className={smallButton}
                aria-label={`Edit ${row.name}`}
                onClick={() => open(row)}
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                className={`${smallButton} hover:text-danger`}
                aria-label={`Delete ${row.name}`}
                onClick={() => setDeleting(row)}
              >
                <Trash2 size={13} />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <Link
        to="/links"
        className="mb-2 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={14} /> Links
      </Link>
      <PageHeader
        title={`${software.name}: logins`}
        description="One login ID and password for each business partner or client."
      >
        <Link to={`/links/tracking?link=${id}`} className={secondaryButtonClass}>
          <Activity size={16} /> Tracking
        </Link>
        {canEdit && (
          <button type="button" className={primaryButtonClass} onClick={() => open('new')}>
            <Plus size={16} /> New login
          </button>
        )}
      </PageHeader>

      <GateSetup key={software.gateKey} link={software} update={update} canEdit={canEdit} />
      {software.gateKey && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <LoginSwitch link={software} update={update} disabled={!canEdit} />
          <span className="text-sm text-text-muted">
            {software.loginRequired
              ? 'The software opens only with one of the active logins below.'
              : 'The software opens for everyone who has the link.'}
          </span>
        </div>
      )}

      <FilterBar
        search={{
          value: list.values.search,
          onChange: (text) => list.setFilters({ search: text }),
          placeholder: 'Search name or login ID',
          label: 'Search logins',
        }}
      />
      {actions.update.isError && !dialog && (
        <p className="mb-2 text-sm text-danger">{actions.update.error.message}</p>
      )}
      {accesses.isError ? (
        <p className="text-danger">{accesses.error.message}</p>
      ) : accesses.isPending ? (
        <p className="text-text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={list.hasFilters ? 'No login matches' : 'No logins yet'}
          description={
            list.hasFilters
              ? 'Try another word.'
              : 'Add the first partner or client with "New login".'
          }
        />
      ) : (
        <DataTable
          caption="Logins"
          columns={columns}
          rows={rows}
          sort={list.sort}
          onSortChange={list.setSort}
          isRefreshing={accesses.isPlaceholderData}
        />
      )}
      <Pagination
        meta={accesses.data?.meta}
        noun={['login', 'logins']}
        onPageChange={list.setPage}
      />

      {dialog && (
        <AccessDialog
          access={dialog === 'new' ? undefined : dialog}
          save={dialog === 'new' ? actions.create : actions.update}
          onClose={() => setDialog(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete the login of ${deleting?.name ?? ''}?`}
        confirmLabel="Delete"
        isBusy={actions.remove.isPending}
        error={actions.remove.error?.message}
        onConfirm={() => actions.remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        onClose={() => setDeleting(null)}
      >
        They cannot open the software with it any more. Their past visits stay in the tracking.
      </ConfirmDialog>
    </>
  );
}
