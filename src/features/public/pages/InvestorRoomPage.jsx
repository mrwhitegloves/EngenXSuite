import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Building2, FileText, Lock, ShieldCheck, X } from 'lucide-react';
import { FormError, inputClass, primaryButtonClass } from '../../../components/shared/form.jsx';
import { apiRequest } from '../../../lib/apiClient.js';
import { embedUrlOf, formatRupees } from '../../dataRoom/labels.js';

// An investor's own data room (decision 0018), opened from their personal link. No sign-in: the
// code in the address is the key. Order: link check → NDA → the room. Nothing of the room is
// sent by the server before the NDA is signed. Files are view-only and carry the investor's
// name (stamped by the server). The page asks every 20 seconds whether the room changed (for
// example the customer-name switch) and redraws; while it is visible it sends a heartbeat every
// 15 seconds, which is how reading time is counted.

// The PDF library is large: loaded only when a file is opened.
const PdfViewer = lazy(() => import('../../dataRoom/components/PdfViewer.jsx'));

const BEAT_MS = 15_000;
const STATE_MS = 20_000;

const roomPath = (code, path = '') => `/public/room/${code}${path}`;

function Centered({ children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-page p-4 text-text">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-6 text-center">
        {children}
      </div>
    </main>
  );
}

function Closed({ error }) {
  return (
    <Centered>
      <Lock size={28} className="mx-auto mb-3 text-text-muted" aria-hidden="true" />
      <h1 className="text-lg font-semibold">This link cannot be opened</h1>
      <p className="mt-2 text-text-muted">{error?.message ?? 'Please try again later.'}</p>
    </Centered>
  );
}

/** Stops the browser's own print and save shortcuts on this page (the print view is blank too). */
function useNoPrint() {
  useEffect(() => {
    const block = (event) => {
      const key = event.key?.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && (key === 'p' || key === 's')) event.preventDefault();
    };
    const style = document.createElement('style');
    style.textContent = '@media print { body { display: none !important; } }';
    document.head.appendChild(style);
    window.addEventListener('keydown', block);
    return () => {
      window.removeEventListener('keydown', block);
      style.remove();
    };
  }, []);
}

function NdaScreen({ code, room, onSigned }) {
  const [name, setName] = useState(room.investorName);
  const [agree, setAgree] = useState(false);
  const sign = useMutation({
    mutationFn: () =>
      apiRequest(roomPath(code, '/nda'), {
        method: 'POST',
        body: { name: name.trim(), version: room.nda.version, agree },
      }),
    onSuccess: onSigned,
  });
  const fieldError = sign.error?.details?.find?.((item) => item.field === 'name')?.message;

  return (
    <main className="min-h-dvh bg-page px-4 py-8 text-text">
      <div className="mx-auto max-w-2xl rounded-lg border border-border bg-surface">
        <header className="border-b border-border p-5">
          <p className="text-sm text-text-muted">{room.companyName} · Data room</p>
          <h1 className="mt-1 text-xl font-semibold">Before you continue</h1>
          <p className="mt-1 text-sm text-text-muted">
            Welcome, {room.investorName}. Please read and accept the confidentiality agreement.
          </p>
        </header>
        <form
          className="space-y-4 p-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            sign.mutate();
          }}
        >
          <div
            tabIndex={0}
            aria-label="Confidentiality agreement"
            className="max-h-[45dvh] overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-page p-4 text-sm leading-relaxed"
          >
            {room.nda.text}
          </div>
          <div>
            <label htmlFor="nda-name" className="mb-1 block text-sm font-medium">
              Your full name
            </label>
            <input
              id="nda-name"
              autoComplete="name"
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
              aria-invalid={fieldError ? 'true' : undefined}
            />
            {fieldError && <p className="mt-1 text-sm text-danger">{fieldError}</p>}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={agree}
              onChange={(event) => setAgree(event.target.checked)}
            />
            <span>I have read the confidentiality agreement above and I agree to it.</span>
          </label>
          <FormError message={sign.error && !fieldError ? sign.error.message : ''} />
          <button
            type="submit"
            className={`${primaryButtonClass} w-full`}
            disabled={!agree || name.trim().length < 2 || sign.isPending}
          >
            <ShieldCheck size={16} /> {sign.isPending ? 'Saving…' : 'I agree, open the data room'}
          </button>
          <p className="text-center text-xs text-text-muted">
            Your name, the time and your device are recorded with your acceptance.
          </p>
        </form>
      </div>
    </main>
  );
}

function CustomerCard({ customer }) {
  const details = [customer.industry, customer.region, customer.named && customer.city].filter(
    Boolean,
  );
  return (
    <li className="rounded-lg border border-border bg-surface p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Building2 size={16} className="shrink-0 text-text-muted" aria-hidden="true" />
        {customer.name}
      </p>
      {details.length > 0 && <p className="mt-1 text-sm text-text-muted">{details.join(' · ')}</p>}
      {customer.results && <p className="mt-2 text-sm">{customer.results}</p>}
      {customer.named && (
        <dl className="mt-2 space-y-0.5 text-sm text-text-muted">
          {customer.plants && <div>Plants: {customer.plants}</div>}
          {customer.contactName && (
            <div>
              Contact: {customer.contactName}
              {customer.contactDesignation && `, ${customer.contactDesignation}`}
            </div>
          )}
          {customer.projectValuePaise != null && (
            <div>Project value: {formatRupees(customer.projectValuePaise)}</div>
          )}
          {customer.namedDetails && (
            <div className="whitespace-pre-wrap text-text">{customer.namedDetails}</div>
          )}
        </dl>
      )}
    </li>
  );
}

function Room({ code, content, visitId }) {
  const [open, setOpen] = useState(null); // a file
  const reading = useRef({ fileId: null, page: null });
  const visibleSince = useRef(null); // when the page last became visible
  const pending = useRef(0); // visible milliseconds not yet sent

  // The heartbeat: visible time only, with the file and page on screen.
  useEffect(() => {
    if (!visitId) return undefined;
    visibleSince.current = document.visibilityState === 'visible' ? Date.now() : null;
    const collect = () => {
      if (visibleSince.current) {
        pending.current += Date.now() - visibleSince.current;
        visibleSince.current = document.visibilityState === 'visible' ? Date.now() : null;
      }
    };
    const send = () => {
      collect();
      const seconds = Math.min(60, Math.round(pending.current / 1000));
      if (seconds <= 0) return;
      pending.current = 0;
      const { fileId, page } = reading.current;
      apiRequest(roomPath(code, '/beat'), {
        method: 'POST',
        body: { visitId, seconds, ...(fileId && page ? { fileId, page } : {}) },
      }).catch(() => {});
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') visibleSince.current = Date.now();
      else send();
    };
    const timer = setInterval(send, BEAT_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      send();
    };
  }, [code, visitId]);

  const openFile = (file) => {
    reading.current = { fileId: file.id, page: 1 };
    setOpen(file);
  };
  const closeFile = () => {
    reading.current = { fileId: null, page: null };
    setOpen(null);
  };
  const onPageChange = useCallback((page) => {
    reading.current = { ...reading.current, page };
  }, []);

  // A file that the names switch just took away is no longer shown.
  const shownFile =
    open && content.sections.some((section) => section.files.some((file) => file.id === open.id))
      ? open
      : null;

  const videos = content.videoLinks.map((video) => ({ ...video, embed: embedUrlOf(video.url) }));

  return (
    <div
      className="min-h-dvh bg-page text-text select-none"
      onContextMenu={(event) => event.preventDefault()}
    >
      <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <p className="font-semibold">{content.companyName} · Data room</p>
            <p className="text-xs text-text-muted">
              {content.watermarkText}: prepared for {content.investorName}
              {content.firm && ` (${content.firm})`}
            </p>
          </div>
          <nav aria-label="Sections" className="flex flex-wrap gap-1 text-sm">
            {content.sections.map((section) => (
              <a
                key={section.id}
                href={`#section-${section.id}`}
                className="rounded-md px-2 py-1 text-text-muted hover:bg-page hover:text-text"
              >
                {section.title}
              </a>
            ))}
            {content.customers.length > 0 && (
              <a
                href="#customers"
                className="rounded-md px-2 py-1 text-text-muted hover:bg-page hover:text-text"
              >
                Customers
              </a>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        {content.welcomeNote && (
          <p className="whitespace-pre-wrap rounded-lg border border-border bg-surface p-5 leading-relaxed">
            {content.welcomeNote}
          </p>
        )}

        {content.highlights.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {content.highlights.map((item, index) => (
              <div key={index} className="rounded-lg border border-border bg-surface p-4">
                <p className="text-2xl font-semibold text-brand-text">{item.value}</p>
                <p className="mt-1 text-sm text-text-muted">{item.label}</p>
              </div>
            ))}
          </div>
        )}

        {videos.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            {videos.map((video, index) => (
              <figure
                key={index}
                className="overflow-hidden rounded-lg border border-border bg-surface"
              >
                {video.embed ? (
                  <iframe
                    src={video.embed}
                    title={video.title}
                    className="aspect-video w-full"
                    allow="fullscreen; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-4 text-brand-text underline"
                  >
                    Watch: {video.title}
                  </a>
                )}
                <figcaption className="px-4 py-2 text-sm">{video.title}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {content.sections.length === 0 && content.customers.length === 0 && (
          <p className="rounded-lg border border-dashed border-border bg-surface p-8 text-center text-text-muted">
            The documents are being prepared. Please check again soon.
          </p>
        )}

        {content.sections.map((section) => (
          <section key={section.id} id={`section-${section.id}`} className="scroll-mt-24">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            {section.description && (
              <p className="mt-1 text-sm text-text-muted">{section.description}</p>
            )}
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {section.files.map((file) => (
                <li key={file.id}>
                  <button
                    type="button"
                    onClick={() => openFile(file)}
                    className="flex h-full w-full items-start gap-3 rounded-lg border border-border bg-surface p-4 text-left hover:border-text-muted focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <FileText
                      size={22}
                      className="mt-0.5 shrink-0 text-brand-text"
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">{file.title}</span>
                      {file.description && (
                        <span className="mt-0.5 block text-sm text-text-muted">
                          {file.description}
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-text-muted">
                        {file.pageCount} page{file.pageCount === 1 ? '' : 's'} · view only
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {content.customers.length > 0 && (
          <section id="customers" className="scroll-mt-24">
            <h2 className="text-lg font-semibold">Customers</h2>
            {!content.showCustomerNames && (
              <p className="mt-1 text-sm text-text-muted">
                Customer names are kept confidential at this stage.
              </p>
            )}
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {content.customers.map((customer) => (
                <CustomerCard key={customer.id} customer={customer} />
              ))}
            </ul>
          </section>
        )}

        <p className="pb-6 text-center text-xs text-text-muted">
          Confidential. Shared with {content.investorName} under the accepted agreement. Please do
          not copy or forward.
        </p>
      </main>

      {shownFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={shownFile.title}
          className="fixed inset-0 z-30 flex flex-col bg-page"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2">
            <p className="truncate font-medium">{shownFile.title}</p>
            <button
              type="button"
              onClick={closeFile}
              aria-label="Close the file"
              className="rounded-md p-1.5 text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-brand"
            >
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pt-3">
            <Suspense
              fallback={<p className="p-6 text-center text-text-muted">Opening the file…</p>}
            >
              <PdfViewer
                key={shownFile.id}
                title={shownFile.title}
                onPageChange={onPageChange}
                load={async () => {
                  const response = await fetch(`/api${roomPath(code, `/files/${shownFile.id}`)}`);
                  if (!response.ok) throw new Error('not available');
                  return response.arrayBuffer();
                }}
              />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InvestorRoomPage() {
  const { code } = useParams();
  const queryClient = useQueryClient();
  const [visitId, setVisitId] = useState(null);
  useNoPrint();

  const room = useQuery({
    queryKey: ['investor-room', code],
    queryFn: ({ signal }) => apiRequest(roomPath(code), { signal }),
    select: (payload) => payload.data,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const signed = room.data?.ndaSigned === true;

  const content = useQuery({
    queryKey: ['investor-room', code, 'content'],
    queryFn: ({ signal }) => apiRequest(roomPath(code, '/content'), { signal }),
    select: (payload) => payload.data,
    enabled: signed,
    retry: false,
  });

  // Has the room changed (names switch, new file), been closed, or does the NDA need signing again?
  const state = useQuery({
    queryKey: ['investor-room', code, 'state'],
    queryFn: ({ signal }) => apiRequest(roomPath(code, '/state'), { signal }),
    select: (payload) => payload.data,
    enabled: signed,
    retry: false,
    refetchInterval: (query) => (query.state.error ? false : STATE_MS),
    refetchIntervalInBackground: false,
  });

  const version = state.data?.version;
  const shownVersion = content.data?.version;
  const refetchContent = content.refetch;
  useEffect(() => {
    if (version && shownVersion && version !== shownVersion) refetchContent();
  }, [version, shownVersion, refetchContent]);
  const ndaStillSigned = state.data?.ndaSigned;
  const refetchRoom = room.refetch;
  useEffect(() => {
    // A newer NDA: ask the room again, which brings back the NDA screen.
    if (signed && ndaStillSigned === false) refetchRoom();
  }, [signed, ndaStillSigned, refetchRoom]);

  // One visit per opening of the room.
  const started = useRef(false);
  useEffect(() => {
    if (!signed || started.current) return;
    started.current = true;
    apiRequest(roomPath(code, '/visit'), { method: 'POST' })
      .then((payload) => setVisitId(payload.data.visitId))
      .catch(() => {});
  }, [signed, code]);

  const companyName = room.data?.companyName;
  useEffect(() => {
    if (companyName) document.title = `${companyName} · Data room`;
  }, [companyName]);
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const failure = room.error ?? state.error ?? content.error;
  if (failure && [404, 410, 400].includes(failure.status)) return <Closed error={failure} />;
  if (room.isPending) {
    return (
      <Centered>
        <p className="text-text-muted" role="status">
          Opening the data room…
        </p>
      </Centered>
    );
  }
  if (room.isError) return <Closed error={room.error} />;
  if (!signed) {
    return (
      <NdaScreen
        code={code}
        room={room.data}
        onSigned={() => queryClient.invalidateQueries({ queryKey: ['investor-room', code] })}
      />
    );
  }
  if (content.isError) return <Closed error={content.error} />;
  if (content.isPending) {
    return (
      <Centered>
        <p className="text-text-muted" role="status">
          Opening the data room…
        </p>
      </Centered>
    );
  }
  return <Room code={code} content={content.data} visitId={visitId} />;
}
