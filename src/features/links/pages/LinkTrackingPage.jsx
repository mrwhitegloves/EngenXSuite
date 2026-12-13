import { Link, useSearchParams } from 'react-router-dom';
import { Activity, ArrowLeft } from 'lucide-react';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import DataTable from '../../../components/shared/DataTable.jsx';
import DateRangeFilter, { dateRangeParams } from '../../../components/shared/DateRangeFilter.jsx';
import FilterBar from '../../../components/shared/FilterBar.jsx';
import Pagination from '../../../components/shared/Pagination.jsx';
import EmptyState from '../../../components/shared/states/EmptyState.jsx';
import { compactInputClass } from '../../../components/shared/form.jsx';
import { useListParams } from '../../../hooks/useListParams.js';
import { formatDateTime } from '../../../lib/dates.js';
import { deviceWords } from '../../dataRoom/labels.js';
import { useAllLinks, useVisits } from '../api.js';
import { placeWords } from '../labels.js';

const FILTERS = ['search', 'result', 'accessId', 'range', 'from', 'to'];

const COLUMNS = [
  {
    key: 'who',
    header: 'Who',
    render: (row) => (
      <>
        <span className="font-medium">
          {row.name || (row.result === 'failed' ? 'Unknown login ID' : 'Opened without login')}
        </span>
        {row.loginId && (
          <span className="block font-mono text-xs text-text-muted">{row.loginId}</span>
        )}
      </>
    ),
  },
  {
    key: 'result',
    header: 'What',
    render: (row) => (
      <span className={row.result === 'failed' ? 'text-danger' : 'text-success'}>
        {row.result === 'failed' ? 'Wrong password' : 'Opened'}
        {row.times > 1 && <span className="text-text-muted"> ×{row.times}</span>}
      </span>
    ),
  },
  { key: 'when', header: 'When', render: (row) => formatDateTime(row.lastAt) },
  {
    key: 'place',
    header: 'Where (from the IP address)',
    render: (row) => (
      <>
        {placeWords(row.place) || <span className="text-text-muted">Not known</span>}
        {row.place?.network && (
          <span className="block text-xs text-text-muted">{row.place.network}</span>
        )}
      </>
    ),
  },
  {
    key: 'ip',
    header: 'IP address',
    render: (row) => <span className="font-mono text-xs">{row.ip || '—'}</span>,
  },
  { key: 'device', header: 'Device', render: (row) => deviceWords(row.userAgent) },
];

/** The visits of ONE software. Remounted for each software, so nothing is ever mixed. */
function Visits({ linkId }) {
  const list = useListParams(FILTERS);
  const { values } = list;
  const { search, result, accessId } = values;
  const visits = useVisits(linkId, {
    search,
    result,
    accessId,
    ...dateRangeParams(values),
    page: list.page,
  });
  const rows = visits.data?.data ?? [];
  const chips = accessId
    ? [
        {
          key: 'accessId',
          label: `Only ${rows[0]?.name || 'one login'}`,
          onRemove: () => list.setFilters({ accessId: '' }),
        },
      ]
    : [];

  return (
    <>
      <FilterBar
        search={{
          value: search,
          onChange: (text) => list.setFilters({ search: text }),
          placeholder: 'Search name, IP address or city',
          label: 'Search visits',
        }}
        chips={chips}
        onClearAll={list.hasFilters ? list.clearFilters : undefined}
      >
        <select
          aria-label="What"
          value={result}
          onChange={(event) => list.setFilters({ result: event.target.value })}
          className={compactInputClass}
        >
          <option value="">Opened and wrong passwords</option>
          <option value="opened">Opened only</option>
          <option value="failed">Wrong passwords only</option>
        </select>
        <DateRangeFilter
          label="When"
          value={{ range: values.range, from: values.from, to: values.to }}
          onChange={(value) => list.setFilters(value)}
        />
      </FilterBar>
      {visits.isError ? (
        <p className="text-danger">{visits.error.message}</p>
      ) : visits.isPending ? (
        <p className="text-text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={list.hasFilters ? 'No visit matches' : 'Nobody has opened this software yet'}
          description={
            list.hasFilters
              ? 'Try other filters.'
              : 'Visits appear here once the software is published with its line of code.'
          }
        />
      ) : (
        <DataTable
          caption="Visits"
          columns={COLUMNS}
          rows={rows}
          isRefreshing={visits.isPlaceholderData}
        />
      )}
      <Pagination meta={visits.data?.meta} noun={['visit', 'visits']} onPageChange={list.setPage} />
    </>
  );
}

/** /links/tracking?link=<id>: who opened which software, one software at a time. */
export default function LinkTrackingPage() {
  const [params, setParams] = useSearchParams();
  const links = useAllLinks();
  const software = (links.data?.data ?? []).filter((link) => link.gateKey);
  const current = software.find((link) => link.id === params.get('link')) ?? software[0];

  return (
    <>
      <Link
        to="/links"
        className="mb-2 inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
      >
        <ArrowLeft size={14} /> Links
      </Link>
      <PageHeader
        title="Link tracking"
        description="Who opened each software, when and from where. The place comes from the internet provider, so the city can be off."
      />
      {links.isError ? (
        <p className="text-danger">{links.error.message}</p>
      ) : links.isPending ? (
        <p className="text-text-muted">Loading…</p>
      ) : !current ? (
        <EmptyState
          icon={Activity}
          title="No software is connected yet"
          description='Open "Logins" on a link and give it a key.'
        />
      ) : (
        <>
          <nav aria-label="Software" className="mb-4 flex flex-wrap gap-2">
            {software.map((link) => (
              <button
                key={link.id}
                type="button"
                aria-current={link.id === current.id ? 'page' : undefined}
                // Another software starts without the filters of this one.
                onClick={() => setParams({ link: link.id })}
                className={`rounded-full border px-3 py-1 text-sm focus-visible:outline-2 focus-visible:outline-brand ${
                  link.id === current.id
                    ? 'border-brand bg-brand text-on-brand'
                    : 'border-border bg-surface hover:border-text-muted'
                }`}
              >
                {link.name}
              </button>
            ))}
          </nav>
          <Visits key={current.id} linkId={current.id} />
        </>
      )}
    </>
  );
}
