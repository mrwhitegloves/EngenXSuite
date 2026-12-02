import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { formatDateTime } from '../../../lib/dates.js';
import { useOverview, useRoomSettings } from '../api.js';
import { formatDuration } from '../labels.js';

function Kpi({ label, value, hint }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <p className="text-sm text-text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-text-muted">{hint}</p>}
    </div>
  );
}

function Panel({ title, children, empty }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children || <p className="text-sm text-text-muted">{empty}</p>}
    </section>
  );
}

const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : '—');

/** The Overview tab: how all investors stand, at a glance. */
export default function OverviewTab() {
  const overview = useOverview();
  const settings = useRoomSettings();
  if (overview.isError) return <p className="text-danger">{overview.error.message}</p>;
  if (overview.isPending) return <p className="text-text-muted">Loading…</p>;
  const data = overview.data;
  const largestStatus = Math.max(1, ...data.funnel.map((step) => step.count));

  return (
    <div className="space-y-4">
      {settings.data && (
        <p className="flex flex-wrap gap-2 text-sm">
          <span
            className={`rounded-full px-2.5 py-0.5 ${settings.data.open ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}
          >
            Room {settings.data.open ? 'open' : 'closed'}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 ${settings.data.showCustomerNames ? 'bg-warning/10 text-warning' : 'bg-page text-text-muted ring-1 ring-border'}`}
          >
            Customer names {settings.data.showCustomerNames ? 'shown' : 'hidden'}
          </span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Investors invited" value={data.invited} />
        <Kpi
          label="Opened the link"
          value={data.opened}
          hint={percent(data.opened, data.invited)}
        />
        <Kpi
          label="NDA signed"
          value={data.ndaSigned}
          hint={percent(data.ndaSigned, data.invited)}
        />
        <Kpi label="Active in 7 days" value={data.activeThisWeek} />
        <Kpi label="Total reading time" value={formatDuration(data.totalSeconds)} />
        <Kpi
          label="Average per investor"
          value={formatDuration(data.averageSeconds)}
          hint="of those who opened"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Viewing now" empty="Nobody is in the room right now.">
          {data.viewingNow.length > 0 && (
            <ul className="space-y-2">
              {data.viewingNow.map((item) => (
                <li key={item.investorId} className="flex items-center gap-2 text-sm">
                  <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
                  </span>
                  <Link to={`/data-room/investors/${item.investorId}`} className="hover:underline">
                    {item.name}
                  </Link>
                  {item.firm && <span className="text-text-muted">· {item.firm}</span>}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Where investors stand" empty="No investor statuses yet.">
          {data.funnel.length > 0 && (
            <ul className="space-y-2">
              {data.funnel.map((step) => (
                <li
                  key={step.statusId}
                  className="grid grid-cols-[8rem_1fr_2rem] items-center gap-2 text-sm"
                >
                  <span className="truncate">{step.name}</span>
                  <span className="h-2 rounded-full bg-page" aria-hidden="true">
                    <span
                      className="block h-2 rounded-full bg-brand"
                      style={{ width: `${(step.count / largestStatus) * 100}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{step.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Hot investors (last 7 days)" empty="No reading in the last 7 days.">
          {data.hotInvestors.length > 0 && (
            <ol className="space-y-2">
              {data.hotInvestors.map((item) => (
                <li key={item.investorId} className="flex justify-between gap-2 text-sm">
                  <Link
                    to={`/data-room/investors/${item.investorId}`}
                    className="truncate hover:underline"
                  >
                    {item.name}
                    {item.firm && <span className="text-text-muted"> · {item.firm}</span>}
                  </Link>
                  <span className="shrink-0 tabular-nums text-text-muted">
                    {formatDuration(item.seconds)} · {item.visits} visit
                    {item.visits === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Most-read files" empty="No file has been read yet.">
          {data.topFiles.length > 0 && (
            <ol className="space-y-2">
              {data.topFiles.map((file) => (
                <li key={file.fileId} className="flex justify-between gap-2 text-sm">
                  <span className="truncate">{file.title}</span>
                  <span className="shrink-0 tabular-nums text-text-muted">
                    {formatDuration(file.seconds)} · {file.investors} investor
                    {file.investors === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel title="Recent visits" empty="No visits yet. Add an investor and send them their link.">
        {data.recentVisits.length > 0 && (
          <ul className="divide-y divide-border">
            {data.recentVisits.map((visit) => (
              <li
                key={visit.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span className="flex items-center gap-2">
                  <Eye size={14} className="text-text-muted" aria-hidden="true" />
                  <Link to={`/data-room/investors/${visit.investorId}`} className="hover:underline">
                    {visit.name}
                  </Link>
                  {visit.firm && <span className="text-text-muted">· {visit.firm}</span>}
                </span>
                <span className="text-text-muted">
                  {formatDateTime(visit.startedAt)} · {formatDuration(visit.seconds)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
