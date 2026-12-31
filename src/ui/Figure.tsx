import { useEffect, useRef, useState } from 'react';
import { visuals } from '../data';
import { progress } from '../store';
import { useFile } from '../vault';
import { widgets } from './widgets';
import { scenes } from './scenes';

function Lightbox({ path, alt, onClose }: { path: string; alt: string; onClose: () => void }) {
  const [big, setBig] = useState(false);
  const src = useFile(path);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="lightbox" onClose={onClose}>
      <div className="lightbox-bar">
        <span>Tap picture to {big ? 'fit' : 'enlarge'}</span>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
      <div className="lightbox-scroll">
        {src && <img src={src} alt={alt} className={big ? 'big' : ''} onClick={() => setBig(!big)} />}
      </div>
    </dialog>
  );
}

/** Tap to open full screen. A picture that fails to load is left out. */
export function Zoomable({ path, alt, className = '' }: { path: string; alt: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  const [open, setOpen] = useState(false);
  const src = useFile(path);
  if (broken || src === null) return null;
  if (!src) return <div className={`figure-wait ${className}`} />;
  return (
    <>
      <div className={`scroll-x ${className}`}>
      <button type="button" className="zoomable" onClick={() => setOpen(true)} aria-label={`Enlarge: ${alt}`}>
        <img
          src={src}
          alt={alt}
          onError={() => setBroken(true)}
          // A wide diagram scrolls sideways on a phone instead of shrinking until it cannot be read.
          // A small diagram is enlarged so its numbers can be read on a tablet.
          onLoad={({ currentTarget: { style, naturalWidth: w } }) => {
            style.minWidth = `${Math.min(w * 0.65, 620)}px`;
            if (w < 480) style.width = `${w * 1.5}px`;
          }}
        />
      </button>
      </div>
      {open && <Lightbox path={path} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

export const Results = ({ text }: { text: string }) => (
  <ul className="results">{text.split('\n').map((line) => <li key={line}>{line}</li>)}</ul>
);

export function VisualFigure({ id }: { id?: string }) {
  return <>{id?.split(',').map((one) => <OneFigure key={one} id={one} />)}</>;
}

function OneFigure({ id }: { id: string }) {
  const { lang } = progress.use();
  const [playing, setPlaying] = useState('');
  const Widget = widgets[id] ?? scenes[id];
  const v = visuals.get(id);
  if (Widget) return <figure className="figure"><Widget /></figure>;
  if (!v) return null;
  const gif = playing === v.id ? v.gif : undefined;
  const path = gif ?? v.png;
  return (
    <figure className="figure">
      <Zoomable key={path} path={path} alt={v.alt[lang]} />
      {v.gif && (
        <button type="button" className="link" onClick={() => setPlaying(gif ? '' : v.id)}>
          {gif ? 'Stop animation' : 'Play animation'}
        </button>
      )}
      {v.result && (
        <details className="words">
          <summary>{lang === 'th' ? 'ทายก่อน แล้วแตะดูค่าที่ LabVIEW รันได้' : 'Guess first, then tap to see what LabVIEW returned'}</summary>
          <Results text={v.result} />
        </details>
      )}
    </figure>
  );
}
