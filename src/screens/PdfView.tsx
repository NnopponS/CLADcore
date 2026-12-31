import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { progress } from '../store';
import { useFile } from '../vault';
import { href } from '../router';
import { Head } from '../ui/bits';
import { Bit } from '../ui/Bit';

pdfjs.GlobalWorkerOptions.workerSrc = worker;
const fileOf = (lang: string) => `CLAD-cheat-sheet-${lang}.pdf`;

/** Phones do not show PDFs inside a page, so each page is drawn to a canvas as it scrolls into view. */
function Page({ doc, n, width, ratio, onSeen }: { doc: PDFDocumentProxy; n: number; width: number; ratio: number; onSeen: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const load = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '250px 400px' });
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && onSeen(n), { rootMargin: '-45% 0px -45% 0px' });
    load.observe(box.current!);
    seen.observe(box.current!);
    return () => { load.disconnect(); seen.disconnect(); };
  }, [n, onSeen]);
  useEffect(() => {
    if (!near || !width) return;
    const canvas = document.createElement('canvas');
    let task: { cancel: () => void; promise: Promise<void> } | undefined;
    let off = false;
    doc.getPage(n).then((page) => {
      if (off) return;
      // Cap the bitmap: phones refuse very large canvases.
      const scale = Math.min((width * Math.min(devicePixelRatio || 1, 3)) / page.getViewport({ scale: 1 }).width, 4);
      const viewport = page.getViewport({ scale });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      task = page.render({ canvas, viewport });
      return task.promise.then(() => { if (!off) box.current?.replaceChildren(canvas); });
    }).catch((e) => { if (e?.name !== 'RenderingCancelledException') console.error(e); });
    return () => { off = true; task?.cancel(); };
  }, [doc, n, near, width]);
  return <div ref={box} className="pdf-page" style={{ width, height: width * ratio }} role="img" aria-label={`Page ${n}`} />;
}

export default function PdfView() {
  const stored = progress.use().lang;
  const [lang, setLang] = useState(stored);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [at, setAt] = useState(1);
  const [fit, setFit] = useState(0);
  const url = useFile(fileOf(lang));
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const size = new ResizeObserver(([e]) => setFit(Math.floor(e.contentRect.width)));
    size.observe(frame.current!);
    return () => size.disconnect();
  }, []);
  useEffect(() => {
    setDoc(null);
    setFailed(url === null);
    setAt(1);
    if (!url) return;
    const task = pdfjs.getDocument({ url });
    let off = false;
    task.promise
      .then(async (d: PDFDocumentProxy) => {
        const v = (await d.getPage(1)).getViewport({ scale: 1 });
        if (!off) { setRatio(v.height / v.width); setDoc(d); }
      })
      .catch(() => !off && setFailed(true));
    return () => { off = true; task.destroy(); };
  }, [url]);

  return (
    <div className="pdf">
      <Head title="Cheat sheet" />
      <div className="pdf-bar">
        <div className="s-choice" role="group" aria-label="Cheat sheet language">
          {(['th', 'en'] as const).map((l) => <button key={l} type="button" aria-pressed={l === lang} onClick={() => setLang(l)}>{l === 'th' ? 'ไทย' : 'English'}</button>)}
        </div>
        <span className="count">{doc ? `${at} / ${doc.numPages}` : ''}</span>
        <button type="button" className="btn small" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))}>−</button>
        <button type="button" className="btn small" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom(Math.min(3, zoom + 0.5))}>+</button>
        <a className="btn primary" href={url ?? undefined} download={fileOf(lang)}>Download PDF</a>
      </div>
      <p className="sub"><a className="link" href={url ?? undefined} target="_blank" rel="noreferrer">Open in a new tab</a> <a className="link" href={href(`sheet/${lang}`)}>Read as a web page</a></p>
      <div ref={frame} className="pdf-frame" tabIndex={0} aria-label="Cheat sheet pages">
        {failed && <div className="empty-state"><Bit mood="sad" /><p>The PDF could not be loaded. Check the connection, or read the sheet as a web page.</p></div>}
        {!doc && !failed && <div className="empty-state"><Bit mood="think" /><p>Loading the cheat sheet</p></div>}
        {doc && fit > 0 && Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} n={i + 1} width={fit * zoom} ratio={ratio} onSeen={setAt} />)}
      </div>
    </div>
  );
}
