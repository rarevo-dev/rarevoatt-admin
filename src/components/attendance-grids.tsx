'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { fmtMin } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Empty, EmpLink } from '@/components/ui';

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
/** Filters of the page around the grid (then the grid has no search box) and what a click on a day does. */
interface GridProps { search?: string; departmentId?: string; onDay?: (employeeId: string, date: string) => void }

const START = '2026-12-16'; // attendance starts here; earlier days are empty
const STAT: Record<string, [string, string]> = { PRESENT: ['P', '#16845B'], WORKING: ['W', '#16845B'], LATE: ['L', '#E6A23C'], HALF_DAY: ['H', '#E6A23C'], ABSENT: ['A', '#DC5555'], LEAVE: ['Lv', '#3B5FA8'], WFH: ['WFH', '#1F6E8C'], HOLIDAY: ['Hol', '#6A4BAA'], OFF: ['–', '#B9C2BC'] };

/** Time worked beyond the full hours of a day (8/8 +1h), as in the employee app. */
export const overMin = (e: any, r: any) => r?.overMinutes ?? Math.max(0, (r?.workMinutes || 0) - (e.minWorkMinutes || 480));
export const overTotal = (e: any) => e.records.reduce((t: number, r: any) => t + overMin(e, r), 0);
/** Late time not made up, over the records shown. */
export const lateTotal = (e: any) => e.records.reduce((t: number, r: any) => t + (r.lateRemaining || 0), 0);
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
export const isPresent = (s: string) => ['PRESENT', 'LATE', 'HALF_DAY', 'WORKING', 'WFH'].includes(s);
/** Status of one employee on one day for the month / year grids. */
export function dayState(e: any, k: string, dow: number, hol: Set<string>, rec: any, today: string) {
  if (rec) return rec.checkIn && !rec.checkOut && k === today ? 'WORKING' : rec.wfh && rec.status !== 'WFH' && rec.checkIn ? 'WFH' : rec.status;
  if (hol.has(k)) return 'HOLIDAY';
  if (e.weeklyOffDays.includes(dow)) return 'OFF';
  if (e.leaveDates?.includes(k)) return 'LEAVE'; // approved, also for days still to come
  if (k > today || k < START || k < (e.startedOn || '')) return ''; // not absent before they were added
  return k === today ? '' : 'ABSENT';
}

/** Month view: one row per employee, one coloured cell per day, with month totals. */
export function MonthGrid({ ym, setYm, search, departmentId, onDay }: GridProps & { ym: string; setYm: (m: string) => void }) {
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${ym}-01`, to = `${ym}-${String(n).padStart(2, '0')}`;
  const { data, loading } = useApi<any>(`/attendance/range?from=${from}&to=${to}${departmentId ? `&departmentId=${departmentId}` : ''}`, [from, to, departmentId]);
  const [own, setQ] = useState(''); const q = (search ?? own).trim();
  const today = todayIST();
  const hol = new Set<string>((data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const days = Array.from({ length: n }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`; return { k, d: i + 1, dow: new Date(k + 'T00:00:00Z').getUTCDay() }; });
  const emps = (data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase()));
  const step = (k: number) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); setYm(d.toISOString().slice(0, 7)); };
  return <>
    <div className="filters" style={{ justifyContent: 'space-between' }}>
      <div className="row"><button className="icon-btn" onClick={() => step(-1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 150, textAlign: 'center' }}>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button className="icon-btn" onClick={() => step(1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setYm(today.slice(0, 7))}>This month</button></div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{Object.entries(STAT).filter(([k]) => k !== 'WORKING').map(([k, [t, c]]) => <span key={k} className="small row" style={{ gap: 3 }}><i style={{ display: 'inline-block', minWidth: 18, padding: '0 3px', borderRadius: 3, background: c + '22', color: c, fontStyle: 'normal', fontWeight: 600, fontSize: 10, textAlign: 'center' }}>{t}</i>{({ PRESENT: 'Present', LATE: 'Late', HALF_DAY: 'Half day', ABSENT: 'Absent', LEAVE: 'Leave', WFH: 'WFH', HOLIDAY: 'Holiday', OFF: 'Week off' } as any)[k]}</span>)}
        {search === undefined && <div style={{ position: 'relative', minWidth: 200 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search employee" value={own} onChange={e => setQ(e.target.value)} /></div>}</div>
    </div>
    <div className="table-wrap"><table style={{ fontSize: 11 }}>
      <thead><tr><th style={{ minWidth: 170, position: 'sticky', left: 0, background: 'var(--card, #fff)' }}>Employee</th>{days.map(x => <th key={x.k} style={{ padding: '4px 2px', textAlign: 'center', minWidth: 26, ...(x.k === today ? { color: 'var(--primary-dark)', background: 'var(--primary-light)' } : {}) }}>{x.d}<div className="muted" style={{ fontWeight: 400, fontSize: 9 }}>{'SMTWTFS'[x.dow]}</div></th>)}<th>Present</th><th>Absent</th><th>Leave</th><th>Late</th><th>Late hours</th><th>Hours</th><th>Extra</th></tr></thead>
      <tbody>{loading && !data ? <tr><td colSpan={n + 8}><div className="sk" /></td></tr> : emps.length ? emps.map((e: any) => {
        const rec = new Map<string, any>(e.records.map((r: any) => [r.date.slice(0, 10), r]));
        const st = days.map(x => dayState(e, x.k, x.dow, hol, rec.get(x.k), today));
        const c = (f: (s: string) => boolean) => st.filter(f).length;
        const mins = e.records.reduce((a: number, r: any) => a + (r.workMinutes || 0), 0);
        return <tr key={e.id}><td style={{ position: 'sticky', left: 0, background: 'var(--card, #fff)' }}><EmpLink id={e.id} name={e.name} /> <span className="muted">{e.employeeCode}</span></td>
          {days.map((x, i) => { const sv = st[i], v = STAT[sv]; const r = rec.get(x.k); return <td key={x.k} onClick={onDay ? () => onDay(e.id, x.k) : undefined} style={{ padding: 2, textAlign: 'center', cursor: onDay ? 'pointer' : undefined }} title={`${x.k}${sv ? ' · ' + sv.replace('_', ' ').toLowerCase() : ''}${r?.workMinutes ? ' · ' + fmtMin(r.workMinutes) : ''}${overMin(e, r) ? ' · extra ' + fmtMin(overMin(e, r)) : ''}${r?.lateMinutes ? ' · late ' + fmtMin(r.lateMinutes) : ''}`}>{v ? <span style={{ display: 'block', borderRadius: 3, background: v[1] + '22', color: v[1], fontWeight: 600, fontSize: 9.5, lineHeight: '20px' }}>{v[0]}</span> : <span className="muted">·</span>}{(r?.leaveHalf || e.halfDates?.includes(x.k)) && <div title="Half-day leave" style={{ fontSize: 9, lineHeight: '11px', color: '#3B5FA8', fontWeight: 600 }}>½ Lv</div>}{overMin(e, r) > 0 && <div style={{ fontSize: 9, lineHeight: '11px', color: '#16845B' }}>+{hm(overMin(e, r))}</div>}{r?.overPending > 0 && <div title="Extra hours waiting for approval" style={{ fontSize: 9, lineHeight: '11px', color: '#B45309' }}>+{hm(r.overPending)}?</div>}{r?.lateRemaining > 0 && <div style={{ fontSize: 9, lineHeight: '11px', color: 'var(--danger)', fontWeight: 600 }}>-{hm(r.lateRemaining)}</div>}</td>; })}
          <td><b>{c(s => ['PRESENT', 'LATE', 'HALF_DAY', 'WORKING', 'WFH'].includes(s))}</b></td><td style={{ color: c(s => s === 'ABSENT') ? 'var(--danger)' : undefined }}>{c(s => s === 'ABSENT')}</td><td>{c(s => s === 'LEAVE')}</td><td>{c(s => s === 'LATE')}</td><td style={{ color: lateTotal(e) ? 'var(--danger)' : undefined, fontWeight: 600 }}>{fmtMin(lateTotal(e))}</td><td>{fmtMin(mins)}</td><td style={{ color: '#16845B', fontWeight: 600 }}>{fmtMin(overTotal(e))}</td></tr>;
      }) : <tr><td colSpan={n + 8}><Empty text="No employees" /></td></tr>}</tbody></table></div>
    <p className="small muted" style={{ marginTop: 6 }}><b style={{ color: '#16845B' }}>+1:00</b> under a day = extra time beyond the full hours. <b style={{ color: '#B45309' }}>+1:00?</b> = waiting for approval. <b style={{ color: 'var(--danger)' }}>-0:28</b> = late time not made up. Hover a day for its hours{onDay ? ', click it to open that employee\'s calendar' : ''}. Days before 16 Dec 2026 are empty (attendance started then).</p>
  </>;
}

/** Year view: one row per employee, days present and hours for each month. Click a month to open it. */
export function YearGrid({ onMonth, search, departmentId }: GridProps & { onMonth: (ym: string) => void }) {
  const [y, setY] = useState(+todayIST().slice(0, 4));
  const { data, loading } = useApi<any>(`/attendance/range?from=${y}-01-01&to=${y}-12-31${departmentId ? `&departmentId=${departmentId}` : ''}`, [y, departmentId]);
  const [own, setQ] = useState(''); const q = (search ?? own).trim();
  const today = todayIST();
  const hol = new Set<string>((data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const emps = (data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase()));
  const monthStats = (e: any, mi: number) => {
    const n = new Date(Date.UTC(y, mi + 1, 0)).getUTCDate(), rec = new Map<string, any>(e.records.map((r: any) => [r.date.slice(0, 10), r]));
    let p = 0, a = 0, lv = 0, mins = 0;
    for (let d = 1; d <= n; d++) {
      const k = `${y}-${String(mi + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, r = rec.get(k);
      const s = dayState(e, k, new Date(k + 'T00:00:00Z').getUTCDay(), hol, r, today);
      if (['PRESENT', 'LATE', 'HALF_DAY', 'WORKING', 'WFH'].includes(s)) p++; else if (s === 'ABSENT') a++; else if (s === 'LEAVE') lv++;
      mins += r?.workMinutes || 0;
    }
    return { p, a, lv, mins };
  };
  return <>
    <div className="filters" style={{ justifyContent: 'space-between' }}>
      <div className="row"><button className="icon-btn" onClick={() => setY(y - 1)}><ChevronLeft size={16} /></button><b style={{ minWidth: 80, textAlign: 'center' }}>{y}</b><button className="icon-btn" onClick={() => setY(y + 1)}><ChevronRight size={16} /></button><button className="btn sm" onClick={() => setY(+today.slice(0, 4))}>This year</button></div>
      {search === undefined && <div style={{ position: 'relative', minWidth: 220 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search employee" value={own} onChange={e => setQ(e.target.value)} /></div>}
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th style={{ minWidth: 180 }}>Employee</th>{MON.map((mo, i) => <th key={mo} style={{ textAlign: 'center', cursor: 'pointer' }} title={`Open ${mo} ${y}`} onClick={() => onMonth(`${y}-${String(i + 1).padStart(2, '0')}`)}>{mo}</th>)}<th>Present</th><th>Absent</th><th>Leave</th><th>Late hours</th><th>Hours</th><th>Extra</th></tr></thead>
      <tbody>{loading && !data ? <tr><td colSpan={19}><div className="sk" /></td></tr> : emps.length ? emps.map((e: any) => {
        const ms = MON.map((_, i) => monthStats(e, i)); const t = ms.reduce((a, x) => ({ p: a.p + x.p, a: a.a + x.a, lv: a.lv + x.lv, mins: a.mins + x.mins }), { p: 0, a: 0, lv: 0, mins: 0 });
        return <tr key={e.id}><td><EmpLink id={e.id} name={e.name} /> <span className="muted small">{e.employeeCode}</span></td>
          {ms.map((x, i) => <td key={i} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => onMonth(`${y}-${String(i + 1).padStart(2, '0')}`)} title={`${MON[i]}: ${x.p} present, ${x.a} absent, ${x.lv} leave, ${fmtMin(x.mins)}`}>{x.p || x.a || x.lv ? <><b style={{ color: '#16845B' }}>{x.p}</b>{x.a ? <span style={{ color: 'var(--danger)' }}> /{x.a}</span> : null}<div className="muted" style={{ fontSize: 10 }}>{x.mins ? fmtMin(x.mins) : ''}</div></> : <span className="muted">·</span>}</td>)}
          <td><b>{t.p}</b></td><td style={{ color: t.a ? 'var(--danger)' : undefined }}>{t.a}</td><td>{t.lv}</td><td style={{ color: lateTotal(e) ? 'var(--danger)' : undefined, fontWeight: 600 }}>{fmtMin(lateTotal(e))}</td><td>{fmtMin(t.mins)}</td><td style={{ color: '#16845B', fontWeight: 600 }}>{fmtMin(overTotal(e))}</td></tr>;
      }) : <tr><td colSpan={19}><Empty text="No employees" /></td></tr>}</tbody></table></div>
    <p className="small muted" style={{ marginTop: 6 }}>Each month: <b style={{ color: '#16845B' }}>days present</b> <span style={{ color: 'var(--danger)' }}>/ days absent</span> and hours worked. Click a month to see it day by day.</p>
  </>;
}
