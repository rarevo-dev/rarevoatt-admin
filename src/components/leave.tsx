'use client';
import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Field, Modal, useToast } from '@/components/ui';

const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short' });
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const n2 = (n: number) => String(Math.round(n * 100) / 100);

/** Every day of a request (chosen dates, or the from–to range of older requests). */
export function reqDays(r: any): string[] {
  if (r.dates?.length) return r.dates;
  const out: string[] = []; for (let t = +new Date(r.fromDate); t <= +new Date(r.toDate); t += 864e5) out.push(new Date(t).toISOString()); return out;
}

export function DayChips({ r }: { r: any }) {
  const lop = new Set((r.lopDates || []).map((d: string) => d.slice(0, 10)));
  return <div className="chips">{reqDays(r).map(d => <span key={d} className={`chip${lop.has(d.slice(0, 10)) ? ' lop' : ''}`} title={lop.has(d.slice(0, 10)) ? 'Loss of pay' : r.kind === 'WFH' ? 'Work from home' : 'Paid'}>{day(d)}</span>)}</div>;
}

export const KIND_LABEL: Record<string, string> = { LEAVE: 'Leave', EXTRA: 'Extra leave', WFH: 'Work from home' };
export const KindBadge = ({ r }: { r: any }) => <span className={`badge b-${r.kind === 'LEAVE' ? 'LEAVE' : r.kind}`}>{KIND_LABEL[r.kind] || 'Leave'}</span>;

/** Yearly days, per month (auto = yearly / 12, or a custom figure), monthly limit and carry forward. */
export function PolicyFields({ p, set, inherit }: { p: any; set: (p: any) => void; inherit?: any }) {
  // With `inherit` (per-employee form), each value can use the company value instead.
  const own = (k: string) => !inherit || k in p;
  const toggle = (k: string, on: boolean) => { const x = { ...p }; if (on) x[k] = inherit[k]; else delete x[k]; set(x); };
  const yearly = own('yearly') ? +p.yearly || 0 : inherit.yearly;
  const monthlyV = own('monthly') ? p.monthly : inherit.monthly;
  const auto = monthlyV == null;
  const per = auto ? yearly / 12 : +monthlyV || 0;
  const Own = ({ k }: { k: string }) => inherit ? <label className="row small muted" style={{ gap: 4, marginTop: 4 }}><input type="checkbox" checked={own(k)} onChange={e => toggle(k, e.target.checked)} />Change for this employee</label> : null;
  return <div className="form">
    <Field label="Leave days per year"><input className="input" type="number" min={0} step={0.5} disabled={!own('yearly')} value={own('yearly') ? p.yearly ?? '' : inherit.yearly} onChange={e => set({ ...p, yearly: e.target.value })} /><Own k="yearly" /></Field>
    <Field label="Added each month">
      <div className="row" style={{ gap: 6 }}>
        <select className="input" style={{ width: 150 }} disabled={!own('monthly')} value={auto ? 'auto' : 'custom'} onChange={e => set({ ...p, monthly: e.target.value === 'auto' ? null : n2(yearly / 12) })}><option value="auto">Auto (÷ 12)</option><option value="custom">Custom</option></select>
        <input className="input" type="number" min={0} step={0.01} disabled={!own('monthly') || auto} value={auto ? n2(per) : monthlyV ?? ''} onChange={e => set({ ...p, monthly: e.target.value })} />
      </div><Own k="monthly" /></Field>
    <Field label="Monthly limit (blank = no limit)"><input className="input" type="number" min={0} step={0.5} disabled={!own('monthlyLimit')} value={(own('monthlyLimit') ? p.monthlyLimit : inherit.monthlyLimit) ?? ''} onChange={e => set({ ...p, monthlyLimit: e.target.value === '' ? null : e.target.value })} /><Own k="monthlyLimit" /></Field>
    <Field label="Carry forward"><select className="input" disabled={!own('carryForward')} value={String(own('carryForward') ? !!p.carryForward : inherit.carryForward)} onChange={e => set({ ...p, carryForward: e.target.value === 'true' })}><option value="true">Yes: unused days move to the next month</option><option value="false">No: unused days lapse at month end</option></select><Own k="carryForward" /></Field>
    <p className="small muted full">{n2(per)} day(s) are added each month{!auto && per * 12 > yearly + 0.05 ? `, until ${yearly} are reached (by ${MONTHS[Math.min(11, Math.ceil(yearly / (per || 1)) - 1)]})` : ''}{!auto && per * 12 < yearly - 0.05 ? ` (${n2(per * 12)} a year, less than the ${yearly} set)` : ''}.</p>
  </div>;
}

/** Turns form values into what the API expects (numbers, null for auto / no limit). */
export const policyBody = (p: any) => Object.fromEntries(Object.entries(p).filter(([k]) => ['yearly', 'monthly', 'monthlyLimit', 'carryForward'].includes(k))
  .map(([k, v]) => [k, k === 'carryForward' ? !!v : v === null || v === '' ? null : +(v as any)]));

/** Admin: change one employee's leave policy (only the values ticked differ from the company policy). */
export function EmployeePolicyModal({ employee, onClose, onSaved }: { employee: { id: string; name: string }; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const { data } = useApi<any>(`/leave/policy/${employee.id}`);
  const [p, setP] = useState<any>(null);
  useEffect(() => { if (data) setP({ ...data.override }); }, [data]);
  async function save(body: any) {
    try { await api(`/leave/policy/${employee.id}`, { method: 'PUT', json: body }); toast('Leave policy saved'); onSaved?.(); onClose(); } catch (e: any) { toast(e.message, true); }
  }
  return <Modal title={`Leave policy: ${employee.name}`} onClose={onClose} footer={<><button className="btn" onClick={() => save({})}>Use company policy</button><div style={{ flex: 1 }} /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!p} onClick={() => save(policyBody(p))}>Save</button></>}>
    {!data || !p ? <div className="sk" /> : <>
      <p className="small muted" style={{ marginBottom: 10 }}>Company policy: {data.global.yearly} days a year, {data.global.monthly == null ? 'auto' : data.global.monthly} a month, {data.global.monthlyLimit == null ? 'no monthly limit' : `max ${data.global.monthlyLimit} a month`}, carry forward {data.global.carryForward ? 'on' : 'off'}. Tick a value to change it for this employee only.</p>
      <PolicyFields p={p} set={setP} inherit={data.global} />
    </>}
  </Modal>;
}

/** A carried amount; negative = used ahead of what had built up, taken off the next months. */
const Owed = ({ v }: { v: number }) => v < 0 ? <span className="lop" title="Used ahead of what had built up; taken off the next months">{v}</span> : <>{v}</>;

/** Yearly leave of one employee: total, used, left this year and this month, then month by month. */
export function LeaveOverview({ employee }: { employee: { id: string; name: string } }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, loading, reload } = useApi<any>(`/leave/summary/${employee.id}?year=${year}`, [year]);
  const [open, setOpen] = useState(false); const [edit, setEdit] = useState(false);
  const p = data?.policy;
  return <div>
    <div className="card-head" style={{ marginBottom: 8 }}><h3>Leave {year}</h3>
      <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setEdit(true)}><Pencil size={13} />Leave policy</button><button className="btn sm" onClick={() => setYear(y => y - 1)}>‹</button><button className="btn sm" onClick={() => setYear(y => y + 1)}>›</button></div></div>
    {loading && !data ? <div className="sk" /> : data && <>
      <p className="small muted" style={{ marginBottom: 8 }}>{p.yearly} days a year, {n2(p.monthlyAccrual)} added each month{p.monthlyLimit != null ? `, max ${p.monthlyLimit} a month` : ''}, carry forward {p.carryForward ? 'on' : 'off'}. {p.custom ? <b>Custom for this employee.</b> : 'Company policy.'}{data.entitled < p.yearly ? ` ${n2(data.entitled)} this year (joined mid-year).` : ''}</p>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(130px,1fr))', marginBottom: 10 }}>
        {([['Yearly total', n2(data.entitled)], ['Used', n2(data.used)], ['Left this year', n2(data.remainingYear)], ['Left this month', n2(data.remainingThisMonth)], ['Extra (paid)', data.extraPaid], ['Work from home', data.wfhDays], ['Loss of pay', data.totalLop], ['Holidays', data.holidays], ['Waiting requests', data.pendingRequests]] as [string, any][]).map(([l, v]) =>
          <div key={l} className="card stat" style={{ padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 18, color: l === 'Loss of pay' && +v > 0 ? 'var(--danger)' : l.startsWith('Left') ? 'var(--primary-dark)' : undefined }}>{v}</span></div>)}
      </div>
      {data.absentDays > 0 && <p className="small muted" style={{ marginBottom: 8 }}>Absent days: {data.absentUsedLeave} used a leave, {data.absentLop} loss of pay.</p>}
      {Object.keys(data.byReason).length > 0 && <p className="small muted" style={{ marginBottom: 8 }}>Approved by reason: {Object.entries(data.byReason).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>}
      <button className="btn sm" onClick={() => setOpen(o => !o)}>{open ? 'Hide months' : 'Month by month'}</button>
      {open && <div className="table-wrap" style={{ marginTop: 8 }}><table><thead><tr><th>Month</th><th>Added</th><th>Carried in</th><th>Usable</th><th>Used</th><th>Left</th><th>Extra</th><th>WFH</th><th>LOP</th><th>{p.carryForward ? 'Carried out' : 'Lapsed'}</th></tr></thead>
        <tbody>{data.months.map((m: any) => <tr key={m.month} style={m.month === data.currentMonth ? { background: 'var(--primary-light)' } : undefined}><td>{MONTHS[m.month - 1]}</td><td>{m.accrued}</td><td><Owed v={m.carriedIn} /></td><td>{m.usable}</td><td>{m.used || '–'}</td><td><b>{m.remaining}</b></td><td>{m.extra || '–'}</td><td>{m.wfh || '–'}</td><td className={m.lop ? 'lop' : ''}>{m.lop || '–'}</td><td>{p.carryForward || m.carriedOut < 0 ? <Owed v={m.carriedOut} /> : m.lapsed}</td></tr>)}</tbody></table></div>}
    </>}
    {edit && <EmployeePolicyModal employee={employee} onClose={() => setEdit(false)} onSaved={reload} />}
  </div>;
}
