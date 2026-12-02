import { useCallback, useEffect, useRef, useState } from 'react';
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Shows a PDF page by page as pictures (canvas), with PDF.js: no download button, no text to
// select or copy, no right click. The watermark is already inside the file (the server stamps
// it), so even a file pulled out of the browser carries it (decision 0018).
// Honest limit: a screenshot or a phone camera cannot be stopped by any website.
GlobalWorkerOptions.workerSrc = workerUrl;

const MAX_WIDTH = 1000;

function Page({ pdf, number, width, onVisible }) {
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const [isNear, setIsNear] = useState(number <= 2);
  const [height, setHeight] = useState(Math.round(width * 1.414));

  // Draw a page only when it comes near the screen: long files open quickly.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const near = new IntersectionObserver(([entry]) => entry.isIntersecting && setIsNear(true), {
      rootMargin: '800px 0px',
    });
    // "On screen": more than half of the page is visible. Reading time counts for it.
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && onVisible(number), {
      threshold: 0.5,
    });
    near.observe(box);
    seen.observe(box);
    return () => {
      near.disconnect();
      seen.disconnect();
    };
  }, [number, onVisible]);

  useEffect(() => {
    if (!isNear || !width) return undefined;
    let task;
    let cancelled = false;
    pdf.getPage(number).then((page) => {
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const ratio = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: scale * ratio });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      setHeight(Math.round(base.height * scale));
      task = page.render({ canvas, viewport });
      task.promise.catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, number, isNear, width]);

  return (
    <div
      ref={boxRef}
      className="mx-auto bg-doc-paper shadow-sm ring-1 ring-border"
      style={{ width, height }}
      data-page={number}
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label={`Page ${number}`} />
    </div>
  );
}

/**
 * @param {{ load: () => Promise<ArrayBuffer>, onPageChange?: (page: number) => void,
 *           title: string }} props
 *   load  fetches the (watermarked) file; called once per file
 */
export default function PdfViewer({ load, onPageChange, title }) {
  const boxRef = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [error, setError] = useState('');
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(1);
  const loadRef = useRef(load);
  const changeRef = useRef(onPageChange);
  useEffect(() => {
    changeRef.current = onPageChange;
  }, [onPageChange]);

  useEffect(() => {
    let cancelled = false;
    let task;
    loadRef
      .current()
      .then((bytes) => {
        if (cancelled) return;
        task = getDocument({ data: new Uint8Array(bytes), isEvalSupported: false });
        return task.promise.then((doc) => !cancelled && setPdf(doc));
      })
      .catch(() => !cancelled && setError('The file could not be opened. Please try again.'));
    return () => {
      cancelled = true;
      task?.destroy();
    };
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => setWidth(Math.min(MAX_WIDTH, box.clientWidth - 16));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const onVisible = useCallback((number) => {
    setPage(number);
    changeRef.current?.(number);
  }, []);

  return (
    <div
      ref={boxRef}
      className="select-none"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
    >
      {pdf && (
        <p
          className="sticky top-0 z-10 mb-2 text-center text-xs text-text-muted"
          aria-live="polite"
        >
          <span className="rounded-full bg-surface px-3 py-1 shadow-sm ring-1 ring-border">
            {title} · page {page} of {pdf.numPages}
          </span>
        </p>
      )}
      {error ? (
        <p className="p-6 text-center text-danger" role="alert">
          {error}
        </p>
      ) : !pdf || !width ? (
        <p className="p-6 text-center text-text-muted" role="status">
          Opening the file…
        </p>
      ) : (
        <div className="space-y-3 pb-6">
          {Array.from({ length: pdf.numPages }, (_, index) => (
            <Page
              key={index + 1}
              pdf={pdf}
              number={index + 1}
              width={width}
              onVisible={onVisible}
            />
          ))}
        </div>
      )}
    </div>
  );
}
