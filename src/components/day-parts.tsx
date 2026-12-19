import { fmtMin, fmtTime } from '@/lib/api';

export const PART: Record<string, [string, string]> = { WORK: ['Worked', '#16845B'], LATE: ['Late', '#C2410C'], VISIT: ['Client visit', '#1AA3C9'], BREAK: ['Break', '#8D6E63'], MARKED: ['Approved time', '#2F7FC1'], OUT: ['Out of office', '#E6A23C'], EXTRA: ['Extra time', '#7A5AF8'], LEAVE: ['Leave', '#3B5FA8'], LOP: ['LOP', '#DC5555'] };

/** The day as one thin coloured line. */
export function PartsBar({ parts }: { parts?: any[] }) {
  if (!parts?.length) return null;
  const t = (d: string) => +new Date(d), a = t(parts[0].from), whole = Math.max(6e4, Math.max(...parts.map(p => t(p.to))) - a);
  return <span style={{ position: 'relative', display: 'block', height: 6, marginTop: 4, borderRadius: 3, background: 'var(--border)', overflow: 'hidden' }}>{parts.map((p, i) => <i key={i} title={`${PART[p.kind]?.[0]} ${fmtTime(p.from)} – ${fmtTime(p.to)} (${fmtMin(p.minutes)})`} style={{ position: 'absolute', top: 0, bottom: 0, left: `${((t(p.from) - a) / whole) * 100}%`, width: `${((t(p.to) - t(p.from)) / whole) * 100}%`, background: PART[p.kind]?.[1] }} />)}</span>;
}

/** The day in parts: 10:00-1:00 worked · 1:00-2:00 client visit · 2:00-6:00 LOP. `list`: one per line. */
export function DayParts({ parts, list }: { parts?: any[]; list?: boolean }) {
  if (!parts?.length) return <span className="muted">–</span>;
  return <div style={{ display: 'flex', flexWrap: 'wrap', flexDirection: list ? 'column' : 'row', gap: 4 }}>{parts.map((p, i) => { const [l, c] = PART[p.kind] || [p.kind, '#777']; return <span key={i} className="small" title={fmtMin(p.minutes)} style={{ background: c + '14', color: c, borderLeft: `3px solid ${c}`, borderRadius: 3, padding: '2px 6px', whiteSpace: 'nowrap' }}>{fmtTime(p.from)} – {fmtTime(p.to)} <b>{l}</b>{list && <span style={{ float: 'right', marginLeft: 8 }}>{fmtMin(p.minutes)}</span>}</span>; })}</div>;
}
