import { fmtMin, fmtTime } from '@/lib/api';

export const PART: Record<string, [string, string]> = { WORK: ['Worked', '#16845B'], VISIT: ['Client visit', '#2F7FC1'], EXTRA: ['Additional time', '#7A5AF8'], LEAVE: ['Half-day leave', '#3B5FA8'], OUT: ['Out', '#E6A23C'], LOP: ['LOP', '#DC5555'] };

/** The day in parts: 10:00-1:00 worked · 1:00-2:00 client visit · 2:00-6:00 LOP. `list`: one per line. */
export function DayParts({ parts, list }: { parts?: any[]; list?: boolean }) {
  if (!parts?.length) return <span className="muted">–</span>;
  return <div style={{ display: 'flex', flexWrap: 'wrap', flexDirection: list ? 'column' : 'row', gap: 4 }}>{parts.map((p, i) => { const [l, c] = PART[p.kind] || [p.kind, '#777']; return <span key={i} className="small" title={fmtMin(p.minutes)} style={{ background: c + '14', color: c, borderLeft: `3px solid ${c}`, borderRadius: 3, padding: '2px 6px', whiteSpace: 'nowrap' }}>{fmtTime(p.from)} – {fmtTime(p.to)} <b>{l}</b>{list && <span style={{ float: 'right', marginLeft: 8 }}>{fmtMin(p.minutes)}</span>}</span>; })}</div>;
}
