'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ListOrdered } from 'lucide-react';
import { fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { DaySummary, HoursBars } from '@/components/day-summary';
import { Breakdown, hm, signed } from '@/components/month-report';
import { Badge, tone } from '@/components/ui';

const RED = 'var(--danger)', GREEN = '#16845B', WAIT = '#B45309', LINE = '1px solid var(--border)';
const day = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { ...o, timeZone: 'UTC' });
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
type P = 'week' | 'month' | 'year';

/** Late, loss of pay and extra of a day or month, each only when there is some. */
function Notes({ x }: { x: any }) {
  const list: [string, number, string][] = [['Late', x.late, WAIT], ['LOP', x.lop, RED], ['Extra', x.extra, GREEN], ['Waiting', x.extraPending, WAIT]];
  return <>{list.filter(([, v]) => v > 0).map(([l, v, c]) => <div key={l} style={{ color: c, fontWeight: 600, whiteSpace: 'nowrap' }}>{l} {hm(v)}</div>)}</>;
}

/** An employee's late, LOP, extra and worked hours by week, month or year, with a calendar of every day. */
export function PeriodHours({ id, name, year, month }: { id: string; name: string; year: number; month: number }) {
  const [p, setP] = useState<P>('month'); const [date, setDate] = useState(today()); const [open, setOpen] = useState(false); const [picked, setPicked] = useState(today());
  // Follows the month and year chosen at the top of the profile.
  useEffect(() => { const t = today(); if (!month) { setP('year'); setDate(`${year}-01-01`); } else { const m = `${year}-${String(month).padStart(2, '0')}`; setDate(t.startsWith(m) ? t : `${m}-01`); setP(x => (x === 'year' ? 'month' : x)); } }, [year, month]);
  const { data, loading, error, reload } = useApi<any>(`/reports/period/${id}?period=${p}&date=${date}`, [id, p, date]);
  const move = (n: number) => { const [y, m, d] = date.split('-').map(Number); setDate(new Date(p === 'week' ? Date.UTC(y, m - 1, d + 7 * n) : p === 'month' ? Date.UTC(y, m - 1 + n, 1) : Date.UTC(y + n, 0, 1)).toISOString().slice(0, 10)); };
  const ok = data?.period === p, t = ok ? data.totals : null, sel = ok && p !== 'year' ? data.days.find((d: any) => d.date === picked && d.state !== 'NONE') : null, ym = date.slice(0, 7);
  const title = !ok ? '…' : p === 'week' ? `${day(data.start, { day: 'numeric', month: 'short' })} – ${day(data.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : p === 'month' ? day(data.start, { month: 'long', year: 'numeric' }) : data.start.slice(0, 4);
  const tiles: [string, string, string?][] = t ? [['Total worked', hm(t.worked)], ['Before shift', hm(t.beforeShift || 0)], ['In shift', hm(t.inShift)], ['After shift', hm(t.afterShift)], ['Late', `${hm(t.late)}`, t.late ? WAIT : undefined], ['LOP hours', hm(t.lop), t.lop ? RED : undefined], ['Extra', hm(t.extra), t.extra ? GREEN : undefined], ['Short', hm(t.remaining), t.remaining ? RED : undefined], ['Final', signed(t.balance), t.balance < 0 ? RED : t.balance > 0 ? GREEN : undefined]] : [];
  return <div className="card" style={{ marginBottom: 14 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><h2>Late, LOP and extra hours</h2>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div className="tabs">{(['week', 'month', 'year'] as P[]).map(x => <button key={x} className={p === x ? 'on' : ''} onClick={() => setP(x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>
        <div className="row" style={{ gap: 4 }}><button className="icon-btn" title={`Previous ${p}`} onClick={() => move(-1)}><ChevronLeft size={16} /></button><b className="small" style={{ minWidth: 130, textAlign: 'center' }}>{title}</b><button className="icon-btn" title={`Next ${p}`} disabled={!ok || data.end >= today()} onClick={() => move(1)}><ChevronRight size={16} /></button></div>
        {p === 'month' && <button className="btn sm" onClick={() => setOpen(true)}><ListOrdered size={14} />See every day</button>}
      </div></div>
    {error ? <p className="small" style={{ color: RED }}>Could not load the hours: {error} <button className="btn sm" onClick={reload}>Try again</button></p> : <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(112px,1fr))', gap: 8 }}>{(t ? tiles : Array.from({ length: 8 }, () => [' ', '…'] as [string, string])).map(([l, v, c], i) => <div key={i} className="card stat tint" style={{ ...tone(l), padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 17, color: c }}>{v}</span></div>)}</div>
      {data?.joined && ok && <p className="small" style={{ color: '#2F7FC1', marginTop: 8 }}>Joined on {day(data.joined, { day: 'numeric', month: 'long' })}: counted from that day.</p>}
      {t?.incomplete > 0 && <p className="small" style={{ color: WAIT, marginTop: 8 }}>{t.incomplete} day{t.incomplete === 1 ? '' : 's'} without a sure check-out not counted yet.</p>}
      {ok && (p === 'year'
        ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8, marginTop: 12 }}>{data.months.map((m: any) => <button key={m.month} title="Open this month" onClick={() => { setDate(`${m.month}-01`); setP('month'); }} style={{ textAlign: 'left', border: LINE, borderRadius: 8, padding: 10, background: 'transparent', cursor: 'pointer', font: 'inherit', fontSize: 12, color: 'inherit', minHeight: 92 }}>
            <b style={{ fontSize: 13 }}>{day(m.month + '-01', { month: 'long' })}</b>{m.totals.present + m.totals.absent + m.totals.lop > 0 ? <><div>Worked {hm(m.totals.worked)}</div><div className="muted">Shift {hm(m.totals.inShift)} · after {hm(m.totals.afterShift)}</div><Notes x={m.totals} />{m.totals.absent > 0 && <div style={{ color: RED }}>{m.totals.absent} absent</div>}</> : <div className="muted">No attendance</div>}</button>)}</div>
        : <div style={{ overflowX: 'auto', marginTop: 12, opacity: loading ? .6 : 1 }}><div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(96px,1fr))', minWidth: 690, borderTop: LINE, borderLeft: LINE, fontSize: 12 }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="small muted" style={{ padding: '6px 8px', borderRight: LINE, borderBottom: LINE, fontWeight: 600 }}>{d}</div>)}
            {Array.from({ length: (new Date(data.start + 'T00:00:00Z').getUTCDay() + 6) % 7 }, (_, i) => <div key={'x' + i} style={{ borderRight: LINE, borderBottom: LINE }} />)}
            {data.days.map((d: any) => <Cell key={d.date} d={d} on={d.date === picked} onClick={() => setPicked(d.date)} />)}
            {Array.from({ length: (7 - new Date(data.end + 'T00:00:00Z').getUTCDay()) % 7 }, (_, i) => <div key={'y' + i} style={{ borderRight: LINE, borderBottom: LINE }} />)}
          </div></div>)}
      {sel && <DaySummary d={sel} name={name} onDone={reload} />}
      {ok && <HoursBars need={p === 'year' ? 0 : Math.max(0, ...data.days.map((d: any) => d.scheduled))} picked={picked} onPick={k => { if (p === 'year') { setDate(`${k}-01`); setP('month'); } else setPicked(k); }}
        bars={p === 'year' ? data.months.map((m: any) => ({ key: m.month, label: day(m.month + '-01', { month: 'short' }), title: day(m.month + '-01', { month: 'long' }), shift: m.totals.inShift, after: m.totals.afterShift })) : data.days.map((d: any) => ({ key: d.date, label: String(+d.date.slice(8)), title: day(d.date, { weekday: 'short', day: 'numeric', month: 'short' }), shift: d.inShift, after: d.afterShift }))} />}
    </>}
    {open && <Breakdown id={id} name={name} ym={ym} onClose={() => setOpen(false)} />}
  </div>;
}

function Cell({ d, on, onClick }: { d: any; on: boolean; onClick: () => void }) {
  const hours = d.checkIn || d.worked > 0, off = d.status === 'OFF', isToday = d.date === today();
  return <div title="See this day" onClick={onClick} style={{ cursor: 'pointer', outline: on ? '2px solid var(--text)' : undefined, outlineOffset: -2, borderRight: LINE, borderBottom: LINE, padding: '6px 8px', minHeight: 92, background: off || d.status === 'HOLIDAY' ? 'var(--bg)' : undefined, boxShadow: isToday ? `inset 0 0 0 2px ${GREEN}` : undefined }}>
    <div className="row" style={{ justifyContent: 'space-between', gap: 4, marginBottom: 2 }}><b>{+d.date.slice(8)}</b>{off ? <span className="muted">Off</span> : d.state === 'INCOMPLETE' ? <span style={{ color: WAIT, fontWeight: 600 }}>Not sure</span> : d.status ? <Badge v={d.state === 'OPEN' ? 'WORKING' : d.status} /> : null}</div>
    {d.holiday && <div className="muted">{d.holiday}</div>}
    {hours && <><div className="muted" style={{ fontSize: 11 }}>{fmtTime(d.checkIn)} – {fmtTime(d.checkOut)}</div><div>Worked <b>{hm(d.worked)}</b></div><div className="muted" style={{ fontSize: 11 }}>Shift {hm(d.inShift)}{d.afterShift > 0 && <><br />After shift {hm(d.afterShift)}</>}</div></>}
    <Notes x={d} />
  </div>;
}
