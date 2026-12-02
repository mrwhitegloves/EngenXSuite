import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Link2, Plus, UserRound } from 'lucide-react';
import DataTable from '../../../components/shared/DataTable.jsx';
import DateRangeFilter from '../../../components/shared/DateRangeFilter.jsx';
import FilterBar from '../../../components/shared/FilterBar.jsx';
import Pagination from '../../../components/shared/Pagination.jsx';
import EmptyState from '../../../components/shared/states/EmptyState.jsx';
import { compactInputClass, primaryButtonClass } from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { useListParams } from '../../../hooks/useListParams.js';
import { formatDateTime } from '../../../lib/dates.js';
import {
  fetchInvestorLink,
  useDataRoomActions,
  useInvestorStatuses,
  useInvestors,
} from '../api.js';
import InvestorDialog from '../components/InvestorDialog.jsx';
import LinkDialog from '../components/LinkDialog.jsx';
import { LINK_STATE_LABELS, formatDuration } from '../labels.js';

const FILTERS = ['search', 'statusId', 'opened', 'nda', 'range', 'from', 'to'];

/** A small dot: the investor is in the room right now. */
export function LiveDot() {
  return (
    <span className="relative inline-flex h-2.5 w-2.5" title="Viewing now">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
      <span className="sr-only">Viewing now</span>
    </span>
  );
}

export function LinkStateBadge({ state }) {
  const tone = state === 'ok' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger';
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ${tone}`}>{LINK_STATE_LABELS[state]}</span>
  );
}

/** The Investors tab: every investor, their link and how much they read. */
export default function InvestorsTab() {
  const can = useCan();
  const list = useListParams(FILTERS);
  const { values } = list;
  const investors = useInvestors({ ...values, sort: list.sort, page: list.page });
  const statuses = useInvestorStatuses();
  const actions = useDataRoomActions();
  const [adding, setAdding] = useState(false);
  const [shown, setShown] = useState(null); // { investor, link, isNew }
  const [linkError, setLinkError] = useState('');
  const rows = investors.data?.data ?? [];

  const showLink = async (investor) => {
    setLinkError('');
    try {
      setShown({ investor, link: await fetchInvestorLink(investor.id) });
    } catch (error) {
      setLinkError(error.message);
    }
  };

  const statusName = (id) => statuses.data?.find((status) => status.id === id)?.name ?? 'Status';
  const chips = [
    values.statusId && { key: 'statusId', label: statusName(values.statusId) },
    values.opened && { key: 'opened', label: values.opened === 'yes' ? 'Opened' : 'Not opened' },
    values.nda && { key: 'nda', label: values.nda === 'yes' ? 'NDA signed' : 'NDA not signed' },
    (values.range || values.from) && { key: 'range', label: 'Last seen' },
  ]
    .filter(Boolean)
    .map((chip) => ({
      ...chip,
      onRemove: () =>
        list.setFilters(
          chip.key === 'range' ? { range: '', from: '', to: '' } : { [chip.key]: '' },
        ),
    }));

  const columns = [
    {
      key: 'name',
      header: 'Investor',
      sortKey: 'name',
      render: (row) => (
        <span className="flex items-center gap-2">
          {row.isViewingNow && <LiveDot />}
          <span>
            <Link to={`/data-room/investors/${row.id}`} className="font-medium hover:underline">
              {row.name}
            </Link>
            {row.firm && <span className="block text-xs text-text-muted">{row.firm}</span>}
          </span>
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (row) => row.statusName },
    {
      key: 'nda',
      header: 'NDA',
      render: (row) =>
        row.ndaCurrent ? (
          <span className="text-success">Signed</span>
        ) : row.ndaSignedAt ? (
          <span className="text-warning">Old version</span>
        ) : (
          <span className="text-text-muted">Not yet</span>
        ),
    },
    {
      key: 'reading',
      header: 'Reading time',
      sortKey: 'totalSeconds',
      render: (row) => (
        <span className="tabular-nums">
          {formatDuration(row.totalSeconds)}
          <span className="block text-xs text-text-muted">
            {row.visitCount} visit{row.visitCount === 1 ? '' : 's'}
          </span>
        </span>
      ),
    },
    {
      key: 'lastSeenAt',
      header: 'Last seen',
      sortKey: 'lastSeenAt',
      render: (row) => formatDateTime(row.lastSeenAt, 'Never'),
    },
    { key: 'link', header: 'Link', render: (row) => <LinkStateBadge state={row.linkState} /> },
    {
      key: 'actions',
      header: 'Actions',
      hideHeader: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => showLink(row)}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:border-text-muted focus-visible:outline-2 focus-visible:outline-brand"
        >
          <Link2 size={13} /> Copy link
        </button>
      ),
    },
  ];

  return (
    <>
      <div className="mb-3 flex justify-end">
        {can('data_room', 'create') && (
          <button type="button" className={primaryButtonClass} onClick={() => setAdding(true)}>
            <Plus size={16} /> New investor
          </button>
        )}
      </div>

      <FilterBar
        search={{
          value: values.search,
          onChange: (text) => list.setFilters({ search: text }),
          placeholder: 'Search name, firm or email',
          label: 'Search investors',
        }}
        chips={chips}
        onClearAll={list.hasFilters ? list.clearFilters : undefined}
      >
        <select
          aria-label="Status"
          value={values.statusId}
          onChange={(event) => list.setFilters({ statusId: event.target.value })}
          className={compactInputClass}
        >
          <option value="">Any status</option>
          {(statuses.data ?? []).map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Opened"
          value={values.opened}
          onChange={(event) => list.setFilters({ opened: event.target.value })}
          className={compactInputClass}
        >
          <option value="">Opened or not</option>
          <option value="yes">Opened the link</option>
          <option value="no">Not opened yet</option>
        </select>
        <select
          aria-label="NDA"
          value={values.nda}
          onChange={(event) => list.setFilters({ nda: event.target.value })}
          className={compactInputClass}
        >
          <option value="">NDA: any</option>
          <option value="yes">NDA signed</option>
          <option value="no">NDA not signed</option>
        </select>
        <DateRangeFilter
          label="Last seen"
          value={{ range: values.range, from: values.from, to: values.to }}
          onChange={(value) => list.setFilters(value)}
        />
      </FilterBar>

      {linkError && <p className="mb-2 text-sm text-danger">{linkError}</p>}

      {investors.isError ? (
        <p className="text-danger">{investors.error.message}</p>
      ) : investors.isPending ? (
        <p className="text-text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title={list.hasFilters ? 'No investor matches' : 'No investors yet'}
          description={
            list.hasFilters
              ? 'Try other filters.'
              : 'Add an investor to make their personal link. Fill the Content tab first.'
          }
        />
      ) : (
        <DataTable
          caption="Investors"
          columns={columns}
          rows={rows}
          sort={list.sort}
          onSortChange={list.setSort}
          isRefreshing={investors.isPlaceholderData}
        />
      )}
      <Pagination
        meta={investors.data?.meta}
        noun={['investor', 'investors']}
        onPageChange={list.setPage}
      />

      {adding && (
        <InvestorDialog
          save={actions.createInvestor}
          onClose={() => {
            actions.createInvestor.reset();
            setAdding(false);
          }}
          onSaved={(investor) => {
            setAdding(false);
            setShown({ investor, link: investor.link, isNew: true });
          }}
        />
      )}
      {shown && <LinkDialog {...shown} onClose={() => setShown(null)} />}
    </>
  );
}
