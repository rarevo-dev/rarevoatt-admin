'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react';
import { download, fmtDT, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Bal, n2 } from '@/components/leave';
import { Badge, Empty, EmpLink, Modal, SkeletonRows, useToast } from '@/components/ui';

const GREEN = '#16845B', WAIT = '#B45309', PAGE = 25;
/** "1h 12m", "-1h 5m", "0h" for nothing. */
export const hm = (m: number) => (m ? `${m < 0 ? '-' : ''}${Math.floor(Math.abs(m) / 60)}h ${Math.abs(m) % 60}m` : '0h');
export const signed = (m: number) => (m > 0 ? '+' : '') + hm(m);
const bal = (m: number) => ({ fontWeight: 700, color: m < 0 ? 'var(--danger)' : m > 0 ? GREEN : undefined });
const bad = (m: number) => (m ? { color: 'var(--danger)', fontWeight: 600 } : undefined);
const good = (m: number) => (m ? { color: GREEN, fontWeight: 600 } : undefined);
const lop = (m: number) => ({ fontWeight: 700, color: m ? 'var(--danger)' : undefined });
const num = (n: number) => (Number.isInteger(n) ? n : n2(n));
const short = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const title = (ym: string) => new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

type Col = { k: string; l: string; v: (e: any) => any; hint?: string };
const COLS: Col[] = [
  { k: 'name', l: 'Employee', v: e => e.name }, { k: 'present', l: 'Present', v: e => e.totals.present, hint: 'Includes late and half days' }, { k: 'half', l: 'Half', v: e => e.totals.halfDays }, { k: 'absent', l: 'Absent', v: e => e.totals.absent }, { k: 'late', l: 'Late', v: e => e.totals.lateDays }, { k: 'lateh', l: 'Late hours', v: e => e.totals.late, hint: 'Late at arrival, also when it was made up the same day' },
  { k: 'scheduled', l: 'Total', v: e => e.totals.scheduled, hint: 'Hours needed on the days worked' }, { k: 'worked', l: 'Worked', v: e => e.totals.worked, hint: 'In the shift + after the shift' }, { k: 'inShift', l: 'In shift', v: e => e.totals.inShift, hint: 'Worked until the shift end' }, { k: 'afterShift', l: 'After shift', v: e => e.totals.afterShift, hint: 'Worked after the shift end' }, { k: 'remaining', l: 'Remaining', v: e => e.totals.remaining, hint: 'Short of the needed hours, added up day by day' }, { k: 'extra', l: 'Extra', v: e => e.totals.extra, hint: 'Beyond the needed hours, once approved' }, { k: 'balance', l: 'Final', v: e => e.totals.balance, hint: 'Extra minus remaining. Only a summary: no day is changed by another' },
  { k: 'lop', l: 'LOP hours', v: e => e.totals.lop, hint: 'Unexcused missing hours, and unpaid absence or leave' }, { k: 'taken', l: 'Taken', v: e => e.leave.taken }, { k: 'lm', l: 'Left month', v: e => e.leave.leftMonth }, { k: 'ly', l: 'Left year', v: e => e.leave.leftYear }, { k: 'state', l: 'Records', v: e => e.totals.incomplete },
];

const GROUPS: [string, number][] = [['', 1], ['Days', 5], ['Hours', 8], ['Leave', 3], ['', 1]];
const START = new Set(['present', 'scheduled', 'taken', 'state']); // first column of a group: a line on its left
const edge = (k: string) => (START.has(k) ? { borderLeft: '1px solid var(--border)' } : undefined);
const cell = { padding: '9px 8px', whiteSpace: 'nowrap' as const };

/** Monthly report of every employee. All numbers come from the server; a row opens the days they are made of. */
export function MonthReport({ ym, search, departmentId }: { ym: string; search: string; departmentId: string }) {
  const toast = useToast();
  const [office, setOffice] = useState(''); const [shift, setShift] = useState(''); const [only, setOnly] = useState(''); const [sort, setSort] = useState({ k: 'name', up: true }); const [page, setPage] = useState(0); const [open, setOpen] = useState<any>(null);
  const offices = useApi<any[]>('/offices'); const shifts = useApi<any[]>('/shifts');
  const qs = new URLSearchParams({ month: ym, ...(departmentId ? { departmentId } : {}), ...(office ? { officeId: office } : {}), ...(shift ? { shiftId: shift } : {}) }).toString();
  const { data, loading, error, reload } = useApi<any[]>(`/reports/month?${qs}`, [qs]);
  useEffect(() => setPage(0), [qs, search, only]);
  const q = search.trim().toLowerCase(), col = COLS.find(c => c.k === sort.k)!;
  const keep = (e: any) => (!q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q)) && (!only || (only === 'incomplete' ? e.totals.incomplete > 0 : only === 'lop' ? e.totals.lop > 0 : only === 'extra' ? e.totals.extra + e.totals.extraPending > 0 : only === 'late' ? e.totals.lateDays > 0 : e.totals.absent > 0));
  const rows = (data || []).filter(keep).sort((a, b) => { const x = col.v(a), y = col.v(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * (sort.up ? 1 : -1) || a.name.localeCompare(b.name); });
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), view = rows.slice(page * PAGE, page * PAGE + PAGE);
  // Everyone shown (all pages), added up.
  const all = (f: (e: any) => number) => rows.reduce((t, e) => t + f(e), 0), T = (k: string) => all(e => e.totals[k]);
  const exp = async (f: string) => { try { await download(`/reports/month/export?${qs}&format=${f}`, `monthly-report-${ym}.${f}`); } catch (e: any) { toast(e.message, true); } };
  const stop = (e: any) => e.stopPropagation();
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Monthly report · {title(ym)}</h2><p className="small muted">Each day is calculated on its own and added up. <b>Remaining</b> = short of the needed hours, <b>Extra</b> = beyond them (once approved), <b>Final</b> = extra − remaining. Days without a sure check-out are left out until you settle them. Click a person to see every day.</p></div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {(offices.data?.length || 0) > 1 && <select className="input" style={{ width: 140 }} value={office} onChange={e => setOffice(e.target.value)}><option value="">All offices</option>{offices.data!.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
        {(shifts.data?.length || 0) > 1 && <select className="input" style={{ width: 140 }} value={shift} onChange={e => setShift(e.target.value)}><option value="">All shifts</option>{shifts.data!.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
        <select className="input" style={{ width: 170 }} value={only} onChange={e => setOnly(e.target.value)}><option value="">Everyone</option><option value="incomplete">With days to settle</option><option value="lop">With loss of pay</option><option value="extra">With extra hours</option><option value="late">With late days</option><option value="absent">With absence</option></select>
        <button className="btn sm" onClick={() => exp('xlsx')}><FileSpreadsheet size={14} />Excel</button><button className="btn sm" onClick={() => exp('pdf')}><FileText size={14} />PDF</button></div></div>
    {error && <p className="small" style={{ color: 'var(--danger)', marginBottom: 8 }}>Could not load the report: {error} <button className="btn sm" onClick={reload}>Try again</button></p>}
    <div className="table-wrap" style={{ maxHeight: 680, overflow: 'auto' }}><table style={{ fontSize: 13 }}><thead style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--card, #fff)' }}><tr>{GROUPS.map(([g, n], i) => <th key={i} colSpan={n} style={{ ...cell, padding: '6px 8px 0', textAlign: 'center', borderBottom: 0, ...(i ? { borderLeft: '1px solid var(--border)' } : {}) }}>{g}</th>)}</tr><tr>{COLS.map((c, i) => <th key={c.k} title={c.hint} onClick={() => setSort(s => ({ k: c.k, up: s.k === c.k ? !s.up : c.k === 'name' }))} style={{ ...cell, cursor: 'pointer', ...edge(c.k), ...(i ? {} : { position: 'sticky', left: 0, background: 'var(--card, #fff)' }) }}>{c.l}{sort.k === c.k && (sort.up ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}</th>)}</tr></thead><tbody>
      {loading && !data ? <SkeletonRows cols={18} rows={5} /> : view.length ? view.map(e => { const t = e.totals; return <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(e)}>
        <td style={{ ...cell, position: 'sticky', left: 0, background: 'var(--card, #fff)' }}><span onClick={stop}><EmpLink id={e.id} name={e.name} /></span> <span className="small muted">{e.employeeCode}</span>{e.joinedInMonth && <div className="small" style={{ color: '#2F7FC1' }}>Joined {short(e.from)}: from that day</div>}</td>
        <td style={{ ...cell, ...edge('present') }}><b>{t.present}</b></td><td style={cell}>{t.halfDays}</td><td style={{ ...cell, ...bad(t.absent) }}>{num(t.absent)}</td><td style={cell}>{t.lateDays}</td><td style={{ ...cell, color: t.late ? WAIT : undefined }}>{hm(t.late)}</td>
        <td style={{ ...cell, ...edge('scheduled') }}>{hm(t.scheduled)}</td><td style={cell}><b>{hm(t.worked)}</b></td><td style={cell}>{hm(t.inShift)}</td><td style={cell}>{hm(t.afterShift)}</td><td style={{ ...cell, ...bad(t.remaining) }}>{hm(t.remaining)}</td><td style={{ ...cell, ...good(t.extra) }}>{hm(t.extra)}{t.extraPending > 0 && <div className="small" style={{ color: WAIT, fontWeight: 400 }}>{hm(t.extraPending)} waiting</div>}</td><td style={{ ...cell, ...bal(t.balance) }}>{signed(t.balance)}</td><td style={{ ...cell, ...lop(t.lop) }}>{hm(t.lop)}</td>
        <td style={{ ...cell, ...edge('taken') }}>{num(e.leave.taken)}</td><td style={cell}><Bal v={e.leave.leftMonth} /></td><td style={cell}><b><Bal v={e.leave.leftYear} /></b></td>
        <td style={{ ...cell, ...edge('state') }}><span className="row" style={{ gap: 4, justifyContent: 'space-between' }}>{t.incomplete ? <span className="badge" style={{ color: WAIT, background: '#FEF3C7' }}>{t.incomplete} to settle</span> : t.open ? <span className="small muted">Working now</span> : <span className="small" style={{ color: GREEN }}>Complete</span>}<ChevronRight size={14} className="muted" aria-label="See every day" /></span></td></tr>; }) : <tr><td colSpan={18}><Empty text="No employees match these filters" /></td></tr>}
      {rows.length > 0 && <tr style={{ fontWeight: 700 }}>{[
        <>Total · {rows.length} {rows.length === 1 ? 'person' : 'people'}</>, T('present'), T('halfDays'), <span style={bad(T('absent'))}>{num(T('absent'))}</span>, T('lateDays'), <span style={{ color: T('late') ? WAIT : undefined }}>{hm(T('late'))}</span>,
        hm(T('scheduled')), hm(T('worked')), hm(T('inShift')), hm(T('afterShift')), <span style={bad(T('remaining'))}>{hm(T('remaining'))}</span>, <span style={good(T('extra'))}>{hm(T('extra'))}{T('extraPending') > 0 && <div className="small" style={{ color: WAIT, fontWeight: 400 }}>{hm(T('extraPending'))} waiting</div>}</span>, <span style={bal(T('balance'))}>{signed(T('balance'))}</span>, <span style={lop(T('lop'))}>{hm(T('lop'))}</span>,
        num(Math.round(all(e => e.leave.taken) * 100) / 100), n2(all(e => e.leave.leftMonth)), n2(all(e => e.leave.leftYear)), T('incomplete') ? `${T('incomplete')} to settle` : '',
      ].map((v, i) => <td key={i} style={{ ...cell, ...edge(COLS[i].k), position: 'sticky', bottom: 0, zIndex: i ? 1 : 2, background: '#F1F6F3', borderTop: '2px solid var(--border)', ...(i ? {} : { left: 0 }) }}>{v}</td>)}</tr>}
    </tbody></table></div>
    {rows.length > PAGE && <div className="row small" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 8 }}><span className="muted">{page * PAGE + 1}–{Math.min(rows.length, (page + 1) * PAGE)} of {rows.length}</span><button className="btn sm" disabled={!page} onClick={() => setPage(page - 1)}>‹</button><button className="btn sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>›</button></div>}
    {open && <Breakdown id={open.id} name={open.name} ym={ym} onClose={() => setOpen(null)} />}
  </div>;
}

const ACTION: Record<string, string> = { adjust: 'Status changed', adjust_hours: 'Hours marked as worked', adjust_remove: 'Marked hours removed', adjust_reset: 'Changes undone', manual: 'Entered by hand', late_covered: 'Counted as Present' };
const look = (x: any) => (x ? `${String(x.status).replace('_', ' ').toLowerCase()}, ${fmtTime(x.checkIn)} – ${fmtTime(x.checkOut)}, ${hm(x.workMinutes)}` : 'no record');
const dayName = (d: any) => d.holiday ? `Holiday: ${d.holiday}` : d.leave ? `${d.leave.kind === 'WFH' ? 'Work from home' : d.leave.name || 'Leave'}${d.leaveHalf ? ` (${d.leaveHalf === 'FIRST' ? 'morning' : d.leaveHalf === 'SECOND' ? 'evening' : `${d.leave.from} – ${d.leave.to}`})` : d.checkIn && d.kind === 'LEAVE' ? (d.leaveDays ? `, came to work: ${d.leaveDays} day still used` : ', came to work: leave given back') : ''}${d.leave.lop ? ', unpaid' : ''}` : d.kind === 'OFF' ? 'Weekly off' : '';

/** One employee's month, date by date. The last line adds up to the row in the monthly report. */
export function Breakdown({ id, name, ym, onClose }: { id: string; name: string; ym: string; onClose: () => void }) {
  const { data, loading, error } = useApi<any>(`/reports/month/${id}?month=${ym}`, [id, ym]);
  const [hist, setHist] = useState(''); const t = data?.totals;
  const days = (data?.days || []).filter((d: any) => d.state !== 'NONE' || d.status);
  return <Modal wide={1180} title={`${name} · ${title(ym)}`} onClose={onClose} footer={<><a className="btn" href={`/calendar?employee=${id}`}>Open calendar to correct a day</a><button className="btn primary" onClick={onClose}>Close</button></>}>
    {data?.shift && <p className="small muted" style={{ marginBottom: 8 }}>Shift {data.shift.name}: {data.shift.startTime} – {data.shift.endTime}. Grey lines are not finished yet and count in no total.{data.joinedInMonth && <b> Joined on {short(data.from)}: this month counts from that day.</b>}</p>}
    {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : <div className="table-wrap" style={{ maxHeight: '62vh', overflow: 'auto' }}><table style={{ fontSize: 12 }}><thead style={{ position: 'sticky', top: 0, background: 'var(--card, #fff)', zIndex: 1 }}><tr>{['Date', 'Status', 'In', 'Out', 'Late', 'Required', 'Worked', 'In shift', 'After shift', 'Remaining', 'Extra', 'Balance', 'Loss of pay', 'Corrections'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>
      {loading && !data ? <SkeletonRows cols={14} rows={8} /> : days.length ? days.map((d: any) => { const done = d.state === 'DONE', hours = d.checkIn || d.worked > 0; return [<tr key={d.date} style={done ? undefined : { opacity: .65 }}>
        <td style={{ whiteSpace: 'nowrap' }}>{new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</td>
        <td>{d.state === 'INCOMPLETE' ? <span className="badge" style={{ color: WAIT, background: '#FEF3C7' }}>{d.checkOut ? 'Leaving time not sure' : 'No check-out'}</span> : d.status === 'OFF' ? <span className="muted">Weekly off</span> : <Badge v={d.state === 'OPEN' ? 'WORKING' : d.status} />}{dayName(d) && d.status !== 'OFF' && <div className="small muted">{dayName(d)}</div>}</td>
        <td>{fmtTime(d.checkIn)}</td><td>{fmtTime(d.checkOut)}</td>{hours ? <><td>{hm(d.late)}</td><td>{done ? hm(d.scheduled) : '–'}</td><td><b>{hm(d.worked)}</b></td><td>{hm(d.inShift)}</td><td>{hm(d.afterShift)}</td><td style={bad(d.remaining)}>{done ? hm(d.remaining) : '–'}</td><td style={good(d.extra)}>{done ? hm(d.extra) : '–'}{d.extraPending > 0 && <div style={{ color: WAIT }}>{hm(d.extraPending)} waiting</div>}{d.approval === 'REJECTED' && <div className="muted">rejected</div>}</td><td style={bal(d.balance)}>{done ? signed(d.balance) : '–'}</td></> : <td colSpan={8} />}
        <td style={lop(d.lop)}>{d.lop ? hm(d.lop) : done && hours ? '0h' : ''}</td><td>{d.history.length > 0 && <button className="btn sm" onClick={() => setHist(hist === d.date ? '' : d.date)}>{d.history.length}</button>}</td></tr>,
        hist === d.date && <tr key={d.date + 'h'}><td colSpan={14} style={{ background: 'var(--bg)', whiteSpace: 'normal' }}>{d.history.map((h: any, i: number) => <div key={i} className="small" style={{ padding: '3px 0' }}><b>{ACTION[h.action] || h.action}</b> by {h.by}, {fmtDT(h.at)}{h.reason && <> · {h.reason}</>}{(h.before || h.after) && <div className="muted">Before: {look(h.before)} → After: {look(h.after)}</div>}</div>)}</td></tr>]; }) : <tr><td colSpan={14}><Empty text="No days in this month yet" /></td></tr>}
      {t && days.length > 0 && <tr style={{ fontWeight: 700, background: 'var(--bg)' }}><td>Total</td><td colSpan={3}>{t.present} present, {num(t.absent)} absent{t.incomplete ? `, ${t.incomplete} to settle` : ''}</td><td>{hm(t.late)}</td><td>{hm(t.scheduled)}</td><td>{hm(t.worked)}</td><td>{hm(t.inShift)}</td><td>{hm(t.afterShift)}</td><td style={bad(t.remaining)}>{hm(t.remaining)}</td><td style={good(t.extra)}>{hm(t.extra)}</td><td style={bal(t.balance)}>{signed(t.balance)}</td><td style={lop(t.lop)}>{hm(t.lop)}</td><td /></tr>}
    </tbody></table></div>}
  </Modal>;
}
