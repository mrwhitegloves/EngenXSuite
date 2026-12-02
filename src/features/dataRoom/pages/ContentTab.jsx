import { Suspense, lazy, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';
import ConfirmDialog from '../../../components/shared/ConfirmDialog.jsx';
import Dialog from '../../../components/shared/Dialog.jsx';
import EmptyState from '../../../components/shared/states/EmptyState.jsx';
import {
  Field,
  FormError,
  compactInputClass,
  fieldErrorsFrom,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../../components/shared/form.jsx';
import { useCan } from '../../../hooks/useCan.js';
import { fetchPreview, useDataRoomActions, useSections } from '../api.js';
import { CUSTOMER_NAME_LABELS, CUSTOMER_NAME_SHORT, formatSize } from '../labels.js';

// The PDF library is large: loaded only when a file is opened.
const PdfViewer = lazy(() => import('../components/PdfViewer.jsx'));

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = 'application/pdf,image/png,image/jpeg';
const iconButton =
  'rounded-md p-1.5 text-text-muted hover:bg-page hover:text-text disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-brand';

/** Move one id up (-1) or down (+1) in a list of ids. */
const moved = (ids, id, step) => {
  const from = ids.indexOf(id);
  const to = from + step;
  if (to < 0 || to >= ids.length) return null;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

function SectionDialog({ section, save, onClose }) {
  const [form, setForm] = useState({
    title: section?.title ?? '',
    description: section?.description ?? '',
  });
  const errors = fieldErrorsFrom(save.error);
  const submit = (event) => {
    event.preventDefault();
    const body = { title: form.title.trim(), description: form.description.trim() };
    save.mutate(section ? { id: section.id, ...body } : body, { onSuccess: onClose });
  };
  return (
    <Dialog
      open
      title={section ? 'Edit section' : 'New section'}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="section-form"
            className={primaryButtonClass}
            disabled={save.isPending}
          >
            Save
          </button>
        </div>
      }
    >
      <form id="section-form" noValidate onSubmit={submit} className="space-y-4">
        <Field
          label="Title"
          error={errors.title}
          hint="For example: Company overview, Team, Traction, Financials."
        >
          {(props) => (
            <input
              {...props}
              autoFocus
              maxLength={120}
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Short note for investors (optional)" error={errors.description}>
          {(props) => (
            <textarea
              {...props}
              rows={3}
              maxLength={1000}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              className={inputClass}
            />
          )}
        </Field>
        <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
      </form>
    </Dialog>
  );
}

function FileDialog({ file, sections, save, onClose }) {
  const [form, setForm] = useState({
    title: file.title,
    description: file.description,
    sectionId: file.sectionId,
    customerNames: file.customerNames,
  });
  const errors = fieldErrorsFrom(save.error);
  const set = (field) => (event) => setForm({ ...form, [field]: event.target.value });
  const submit = (event) => {
    event.preventDefault();
    save.mutate(
      { id: file.id, ...form, title: form.title.trim(), description: form.description.trim() },
      { onSuccess: onClose },
    );
  };
  return (
    <Dialog
      open
      title="Edit file"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="file-form"
            className={primaryButtonClass}
            disabled={save.isPending}
          >
            Save
          </button>
        </div>
      }
    >
      <form id="file-form" noValidate onSubmit={submit} className="space-y-4">
        <Field label="Title" error={errors.title}>
          {(props) => (
            <input
              {...props}
              maxLength={160}
              value={form.title}
              onChange={set('title')}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Short note for investors (optional)" error={errors.description}>
          {(props) => (
            <textarea
              {...props}
              rows={2}
              maxLength={1000}
              value={form.description}
              onChange={set('description')}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Section" error={errors.sectionId}>
          {(props) => (
            <select
              {...props}
              value={form.sectionId}
              onChange={set('sectionId')}
              className={inputClass}
            >
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Customer names in this file" error={errors.customerNames}>
          {(props) => (
            <select
              {...props}
              value={form.customerNames}
              onChange={set('customerNames')}
              className={inputClass}
            >
              {Object.entries(CUSTOMER_NAME_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <FormError message={save.error && !Object.keys(errors).length ? save.error.message : ''} />
      </form>
    </Dialog>
  );
}

/** Upload one file into a section: choose the file and say whether it holds customer names. */
function UploadBox({ section, upload }) {
  const input = useRef(null);
  const [customerNames, setCustomerNames] = useState('none');
  const [error, setError] = useState('');

  const choose = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError('The file is too large. The limit is 25 MB.');
      return;
    }
    setError('');
    upload.mutate(
      { file, sectionId: section.id, customerNames },
      { onError: (failure) => setError(failure.message) },
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
      <select
        aria-label={`Customer names in the next file of ${section.title}`}
        value={customerNames}
        onChange={(event) => setCustomerNames(event.target.value)}
        className={`${compactInputClass} text-sm`}
      >
        {Object.entries(CUSTOMER_NAME_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={`${secondaryButtonClass} !py-1.5 text-sm`}
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
      >
        <Upload size={15} />{' '}
        {upload.isPending && upload.variables?.sectionId === section.id
          ? 'Uploading…'
          : 'Upload file'}
      </button>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={choose} />
      <span className="text-xs text-text-muted">
        PDF, PNG or JPG, up to 25 MB. Save Excel or Word as PDF first.
      </span>
      {error && <p className="w-full text-sm text-danger">{error}</p>}
    </div>
  );
}

/** The Content tab: sections in order, each with its files. */
export default function ContentTab() {
  const can = useCan();
  const sections = useSections();
  const actions = useDataRoomActions();
  const [sectionDialog, setSectionDialog] = useState(null); // 'new' | section
  const [editingFile, setEditingFile] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const [deleting, setDeleting] = useState(null); // { kind, item }
  const canCreate = can('data_room', 'create');
  const canEdit = can('data_room', 'edit');
  const canDelete = can('data_room', 'delete');

  if (sections.isError) return <p className="text-danger">{sections.error.message}</p>;
  if (sections.isPending) return <p className="text-text-muted">Loading…</p>;
  const list = sections.data;
  const sectionIds = list.map((section) => section.id);

  const deleteMutation = deleting?.kind === 'file' ? actions.deleteFile : actions.deleteSection;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-muted">
          Investors see the sections and files in this order. Hidden ones and empty sections are not
          shown to them.
        </p>
        {canCreate && (
          <button
            type="button"
            className={primaryButtonClass}
            onClick={() => setSectionDialog('new')}
          >
            <FolderPlus size={16} /> New section
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="The room is empty"
          description="Start with sections such as Company overview, Team, Product, Market, Traction, Financials and Fundraise, then upload the files into them."
        />
      ) : (
        <div className="space-y-4">
          {list.map((section) => {
            const fileIds = section.files.map((file) => file.id);
            return (
              <section
                key={section.id}
                className={`rounded-lg border border-border bg-surface ${section.hidden ? 'opacity-60' : ''}`}
              >
                <header className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                  <div>
                    <h2 className="font-semibold">
                      {section.title}
                      {section.hidden && (
                        <span className="ml-2 text-xs font-normal text-text-muted">(hidden)</span>
                      )}
                    </h2>
                    {section.description && (
                      <p className="text-sm text-text-muted">{section.description}</p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex gap-0.5">
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Move ${section.title} up`}
                        disabled={!moved(sectionIds, section.id, -1)}
                        onClick={() =>
                          actions.reorderSections.mutate(moved(sectionIds, section.id, -1))
                        }
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Move ${section.title} down`}
                        disabled={!moved(sectionIds, section.id, 1)}
                        onClick={() =>
                          actions.reorderSections.mutate(moved(sectionIds, section.id, 1))
                        }
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={
                          section.hidden ? `Show ${section.title}` : `Hide ${section.title}`
                        }
                        title={section.hidden ? 'Show to investors' : 'Hide from investors'}
                        onClick={() =>
                          actions.updateSection.mutate({ id: section.id, hidden: !section.hidden })
                        }
                      >
                        {section.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                      <button
                        type="button"
                        className={iconButton}
                        aria-label={`Edit ${section.title}`}
                        onClick={() => setSectionDialog(section)}
                      >
                        <Pencil size={15} />
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          className={`${iconButton} hover:text-danger`}
                          aria-label={`Delete ${section.title}`}
                          onClick={() => setDeleting({ kind: 'section', item: section })}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </header>

                {section.files.length > 0 && (
                  <ul className="divide-y divide-border border-t border-border">
                    {section.files.map((file) => (
                      <li
                        key={file.id}
                        className={`flex flex-wrap items-center gap-3 px-4 py-2 ${file.hidden ? 'opacity-60' : ''}`}
                      >
                        <FileText
                          size={18}
                          className="shrink-0 text-text-muted"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            className="text-left font-medium hover:underline"
                            onClick={() => setPreviewing(file)}
                          >
                            {file.title}
                          </button>
                          <p className="text-xs text-text-muted">
                            {file.pageCount} page{file.pageCount === 1 ? '' : 's'} ·{' '}
                            {formatSize(file.size)}
                            {file.hidden && ' · hidden'}
                            {CUSTOMER_NAME_SHORT[file.customerNames] && (
                              <span
                                className={`ml-2 rounded-full px-2 py-0.5 ${file.customerNames === 'named' ? 'bg-warning/10 text-warning' : 'bg-info/10 text-info'}`}
                              >
                                {CUSTOMER_NAME_SHORT[file.customerNames]}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex gap-0.5">
                          <button
                            type="button"
                            className={iconButton}
                            aria-label={`Preview ${file.title}`}
                            title="Preview with watermark"
                            onClick={() => setPreviewing(file)}
                          >
                            <Eye size={15} />
                          </button>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                className={iconButton}
                                aria-label={`Move ${file.title} up`}
                                disabled={!moved(fileIds, file.id, -1)}
                                onClick={() =>
                                  actions.reorderFiles.mutate({
                                    sectionId: section.id,
                                    ids: moved(fileIds, file.id, -1),
                                  })
                                }
                              >
                                <ArrowUp size={15} />
                              </button>
                              <button
                                type="button"
                                className={iconButton}
                                aria-label={`Move ${file.title} down`}
                                disabled={!moved(fileIds, file.id, 1)}
                                onClick={() =>
                                  actions.reorderFiles.mutate({
                                    sectionId: section.id,
                                    ids: moved(fileIds, file.id, 1),
                                  })
                                }
                              >
                                <ArrowDown size={15} />
                              </button>
                              <button
                                type="button"
                                className={iconButton}
                                aria-label={
                                  file.hidden ? `Show ${file.title}` : `Hide ${file.title}`
                                }
                                title={file.hidden ? 'Show to investors' : 'Hide from investors'}
                                onClick={() =>
                                  actions.updateFile.mutate({ id: file.id, hidden: !file.hidden })
                                }
                              >
                                {file.hidden ? <Eye size={15} /> : <EyeOff size={15} />}
                              </button>
                              <button
                                type="button"
                                className={iconButton}
                                aria-label={`Edit ${file.title}`}
                                onClick={() => setEditingFile(file)}
                              >
                                <Pencil size={15} />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className={`${iconButton} hover:text-danger`}
                              aria-label={`Delete ${file.title}`}
                              onClick={() => setDeleting({ kind: 'file', item: file })}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {canCreate && <UploadBox section={section} upload={actions.uploadFile} />}
              </section>
            );
          })}
        </div>
      )}

      {sectionDialog && (
        <SectionDialog
          section={sectionDialog === 'new' ? null : sectionDialog}
          save={sectionDialog === 'new' ? actions.createSection : actions.updateSection}
          onClose={() => {
            actions.createSection.reset();
            actions.updateSection.reset();
            setSectionDialog(null);
          }}
        />
      )}
      {editingFile && (
        <FileDialog
          file={editingFile}
          sections={list}
          save={actions.updateFile}
          onClose={() => {
            actions.updateFile.reset();
            setEditingFile(null);
          }}
        />
      )}
      {previewing && (
        <Dialog
          open
          wide
          title={`${previewing.title} (preview with watermark)`}
          onClose={() => setPreviewing(null)}
        >
          <Suspense fallback={<p className="p-6 text-center text-text-muted">Opening the file…</p>}>
            <PdfViewer
              key={previewing.id}
              title={previewing.title}
              load={() => fetchPreview(previewing.id)}
            />
          </Suspense>
        </Dialog>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.item.title ?? ''}?`}
        confirmLabel="Delete"
        isBusy={deleteMutation.isPending}
        error={deleteMutation.error?.message}
        onConfirm={() =>
          deleteMutation.mutate(deleting.item.id, {
            onSuccess: () => {
              deleteMutation.reset();
              setDeleting(null);
            },
          })
        }
        onClose={() => {
          deleteMutation.reset();
          setDeleting(null);
        }}
      >
        {deleting?.kind === 'file'
          ? 'The file is removed from the room at once, with its reading statistics.'
          : 'An empty section is removed. A section that still has files cannot be deleted.'}
      </ConfirmDialog>
    </>
  );
}
