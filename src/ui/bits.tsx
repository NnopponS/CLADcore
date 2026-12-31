import { useEffect, useRef, type ReactNode } from 'react';
import type { Domain } from '../types';
import { DOMAIN_LABEL } from '../data';
import { href } from '../router';

/** A short LabVIEW wire in the domain colour. */
export const Wire = ({ domain }: { domain: Domain }) => <span className={`wire ${domain}`} aria-hidden="true" />;

export const DomainName = ({ domain }: { domain: Domain }) => (
  <span className="domain-name">
    <Wire domain={domain} />
    {DOMAIN_LABEL[domain]}
  </span>
);

/** Score bar with a tick at the 70% pass mark. */
export function Meter({ percent, domain }: { percent: number | null; domain: Domain }) {
  return (
    <span className="meter" aria-hidden="true">
      <span className={`fill ${domain}`} style={{ width: `${percent ?? 0}%` }} />
      <span className="pass-mark" />
    </span>
  );
}

export function Head({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <div className="head">
      {back !== undefined && <a className="back" href={href(back)} aria-label="Back">‹</a>}
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
