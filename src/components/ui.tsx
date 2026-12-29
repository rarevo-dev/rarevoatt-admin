'use client';
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import type React from 'react';
import { X } from 'lucide-react';
import { initials } from '@/lib/api';

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean | number }) {
  return (
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={wide ? { maxWidth: wide === true ? 820 : wide } : undefined}>
        <div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={16} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Colour of a number box, from its label: the same meaning has the same colour on every page (use with the `tint` class). */
export const tone = (label: any): any => {
  const l = String(label).toLowerCase();
  const c = /reject|absent|lop|loss of pay|negative|short|over time/.test(l) ? '#DC5555' : /late|half|waiting|pending|zero|break|out of/.test(l) ? '#E6A23C' : /visit|client/.test(l) ? '#1AA3C9' : /holiday|extra|after shift|before shift|overtime|checked out/.test(l) ? '#7A5AF8'
    : /left|remaining|present|approved|worked|in shift|working|final|closing|positive|on time/.test(l) ? '#16845B' : /wfh|from home/.test(l) ? '#1F6E8C' : /cancel|not checked/.test(l) ? '#8A958E' : '#3B5FA8';
  return { '--c': c };
};

export const Badge = ({ v, label }: { v?: string | null; label?: string }) => v === 'LATE' && !label
  ? <span className="badge b-PRESENT" title="Came late">Present<i style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 7, background: '#E6A23C', marginLeft: 5, verticalAlign: 'middle' }} /></span>
  : <span className={`badge b-${v}`}>{label || (v === 'WFH' ? 'WFH' : v === 'UNVERIFIED' ? 'Not verified' : (v || '').replace('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()))}</span>;

export const Field = ({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) => <div className={`field${full ? ' full' : ''}`}><label>{label}</label>{children}</div>;

export const Avatar = ({ name, src }: { name: string; src?: string | null }) => (src ? <img className="avatar" src={src} alt="" /> : <div className="avatar">{initials(name)}</div>);

export function SkeletonRows({ cols, rows = 6 }: { cols: number; rows?: number }) {
  return <>{Array.from({ length: rows }).map((_, i) => <tr key={i}>{Array.from({ length: cols }).map((_, j) => <td key={j}><div className="sk" style={{ width: `${50 + ((i + j) % 4) * 12}%` }} /></td>)}</tr>)}</>;
}

export function Empty({ text }: { text: string }) { return <div className="empty-state">{text}</div>; }

type Toast = { id: number; text: string; err?: boolean };
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random(); setList(l => [...l, { id, text, err }]);
    setTimeout(() => setList(l => l.filter(t => t.id !== id)), 3500);
  }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts">{list.map(t => <div key={t.id} className={`toast${t.err ? ' err' : ''}`}>{t.text}</div>)}</div></ToastCtx.Provider>;
}

/** An employee's name that opens their profile page (anywhere in the admin). */
export function EmpLink({ id, name, style }: { id?: string | null; name: string; style?: React.CSSProperties }) {
  if (!id) return <>{name}</>;
  return <a href={`/employees/${id}`} onClick={e => e.stopPropagation()} className="emp-link" style={{ color: 'inherit', fontWeight: 500, ...style }} title="Open profile">{name}</a>;
}
