'use client';
import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Field, Modal, useToast, tone } from '@/components/ui';
import { HoursPanel } from '@/components/hours';

const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short' });
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Leave days always with 2 decimals (e.g. 13.17, -1.00). */
export const n2 = (n: number) => (Math.round((+n || 0) * 100) / 100).toFixed(2);
/** A balance with 2 decimals; below zero in red. */
/** "Left this month" exactly as the employee's app shows it: loss of pay days as minus, else what is left. */
export const leftMonth = (s: any): number => (s.monthLop > 0 ? -s.monthLop : s.closing ?? s.remainingThisMonth);
export const Bal = ({ v }: { v: number }) => <span style={+v < 0 ? { color: 'var(--danger)', fontWeight: 600 } : undefined}>{n2(v)}</span>;

/** Every day of a request (chosen dates, or the from–to range of older requests). */
export function reqDays(r: any): string[] {
  if (r.dates?.length) return r.dates;
  const out: string[] = []; for (let t = +new Date(r.fromDate); t <= +new Date(r.toDate); t += 864e5) out.push(new Date(t).toISOString()); return out;
}

/** Part of each day: "Morning", "Evening", "10:00 – 12:00", or "" for full days. */
export const partLabel = (r: any) => (!r.half ? '' : [r.half === 'FIRST' ? 'Morning' : r.half === 'SECOND' ? 'Evening' : '', r.time ? timeLabel(r.time) : r.leaveFrom ? `${t12(r.leaveFrom)} – ${t12(r.leaveTo)}` : ''].filter(Boolean).join(' '));
const t12 = (x: string) => { const [h, m] = x.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
/** "2:00 pm – 6:00 pm (4h)" */
export const timeLabel = (t: any) => `${t12(t.from)} – ${t12(t.to)} (${Math.floor(t.minutes / 60)}h${t.minutes % 60 ? ` ${t.minutes % 60}m` : ''})`;
export const partWeight = (r: any) => (r.half ? r.weight ?? 0.5 : 1);

export function DayChips({ r }: { r: any }) {
  const lop = new Set((r.lopDates || []).map((d: string) => d.slice(0, 10)));
  return <div className="chips">{reqDays(r).map(d => <span key={d} className={`chip${lop.has(d.slice(0, 10)) ? ' lop' : ''}`} title={lop.has(d.slice(0, 10)) ? 'Loss of pay' : r.kind === 'WFH' ? 'Work from home' : 'Paid'}>{day(d)}</span>)}{r.half && <span className="chip" title={`Counts ${n2(partWeight(r))} day`}>{partLabel(r)}</span>}</div>;
}

export const KIND_LABEL: Record<string, string> = { LEAVE: 'Leave', EXTRA: 'Extra leave', WFH: 'Work from home' };
export const KindBadge = ({ r }: { r: any }) => <span className={`badge b-${r.kind === 'LEAVE' ? 'LEAVE' : r.kind}`}>{KIND_LABEL[r.kind] || 'Leave'}</span>;

/** Yearly days and monthly days (both set by the admin), monthly limit and carry forward. */
export function PolicyFields({ p, set, inherit }: { p: any; set: (p: any) => void; inherit?: any }) {
  // With `inherit` (per-employee form), each value can use the company value instead.
  const own = (k: string) => !inherit || k in p;
  const toggle = (k: string, on: boolean) => { const x = { ...p }; if (on) x[k] = inherit[k]; else delete x[k]; set(x); };
  const yearly = own('yearly') ? +p.yearly || 0 : inherit.yearly;
  const monthlyV = own('monthly') ? p.monthly : inherit.monthly;
  const auto = monthlyV == null;
  const per = auto ? yearly / 12 : +monthlyV || 0;
  // The monthly number is set by the admin, never worked out from the yearly one. An older policy with none gets
  // yearly ÷ 12 filled in once, which the admin can change.
  useEffect(() => { if (own('monthly') && (p.monthly == null || p.monthly === '') && yearly) set({ ...p, monthly: n2(yearly / 12) }); }, []);
  const Own = ({ k }: { k: string }) => inherit ? <label className="row small muted" style={{ gap: 4, marginTop: 4 }}><input type="checkbox" checked={own(k)} onChange={e => toggle(k, e.target.checked)} />Change for this employee</label> : null;
  const plan: any[] | null = own('monthCredits') ? (p.monthCredits?.length === 12 ? p.monthCredits : null) : inherit?.monthCredits?.length === 12 ? inherit.monthCredits : null;
  const planTotal = plan ? plan.reduce((a: number, x: any) => a + (+x || 0), 0) : 0;
  const setPlan = (v: any[] | null) => set({ ...p, monthCredits: v, ...(v ? { yearly: n2(v.reduce((a: number, x: any) => a + (+x || 0), 0)) } : {}) });
  return <div className="form">
    <div className="full">
      <div className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap' }}><span className="small muted">How leave is added:</span>
        <div className="tabs"><button type="button" className={!plan ? 'on' : ''} disabled={!own('monthCredits') && !!inherit} onClick={() => setPlan(null)}>Same every month</button><button type="button" className={plan ? 'on' : ''} disabled={!own('monthCredits') && !!inherit} onClick={() => setPlan(Array.from({ length: 12 }, () => n2(per)))}>Different for each month</button></div>
        <Own k="monthCredits" /></div>
      {plan && <><div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 6 }}>{MONTHS.map((m, i) => <label key={m} className="small" style={{ display: 'grid', gap: 2 }}><span className="muted">{m}</span><input className="input" type="number" min={0} max={31} step={0.25} aria-label={`Leave days in ${m}`} disabled={!own('monthCredits')} value={plan[i] ?? ''} onChange={e => { const v = [...plan]; v[i] = e.target.value; setPlan(v); }} /></label>)}</div>
        <p className="small" style={{ marginTop: 6, fontWeight: 600, color: '#16845B' }}>Total in the year: {n2(planTotal)} days. Each month gets exactly its days; the year's total is worked out from them.</p></>}
    </div>
    <Field label="Leave days per year"><input className="input" type="number" min={0} step={0.5} disabled={!own('yearly') || !!plan} title={plan ? 'The sum of the months above' : ''} value={plan ? n2(planTotal) : own('yearly') ? p.yearly ?? '' : inherit.yearly} onChange={e => set({ ...p, yearly: e.target.value })} /><Own k="yearly" /></Field>
    <Field label="Leave days added each month"><input className="input" type="number" min={0} step={0.25} disabled={!own('monthly') || !!plan} value={own('monthly') ? p.monthly ?? '' : n2(per)} onChange={e => set({ ...p, monthly: e.target.value })} placeholder="e.g. 1" /><Own k="monthly" /></Field>
    <Field label="Monthly limit (blank = no limit)"><input className="input" type="number" min={0} step={0.5} disabled={!own('monthlyLimit')} value={(own('monthlyLimit') ? p.monthlyLimit : inherit.monthlyLimit) ?? ''} onChange={e => set({ ...p, monthlyLimit: e.target.value === '' ? null : e.target.value })} /><Own k="monthlyLimit" /></Field>
    <Field label="Carry forward"><select className="input" disabled={!own('carryForward')} value={String(own('carryForward') ? !!p.carryForward : inherit.carryForward)} onChange={e => set({ ...p, carryForward: e.target.value === 'true' })}><option value="true">Yes: unused days move to the next month</option><option value="false">No: unused days lapse at month end</option></select><Own k="carryForward" /></Field>
    <Field label="Carry limit (blank = no limit)"><input className="input" type="number" min={0} step={0.5} disabled={!own('carryLimit')} value={(own('carryLimit') ? p.carryLimit : inherit?.carryLimit) ?? ''} onChange={e => set({ ...p, carryLimit: e.target.value === '' ? null : e.target.value })} /><Own k="carryLimit" /></Field>
    <p className="small muted full">Leave beyond the balance is loss of pay of that month. The next month starts again with its own credit.</p>
    {!plan && <p className="small muted full">{n2(per)} day(s) are added each month, up to {yearly} in the year. Taken leave comes off automatically; use Add / take for extra days{!auto && per * 12 > yearly + 0.05 ? `, until ${yearly} are reached (by ${MONTHS[Math.min(11, Math.ceil(yearly / (per || 1)) - 1)]})` : ''}{!auto && per * 12 < yearly - 0.05 ? ` (${n2(per * 12)} a year, less than the ${yearly} set)` : ''}.</p>}
  </div>;
}

/** Turns form values into what the API expects (numbers, null for auto / no limit). */
export const policyBody = (p: any) => Object.fromEntries(Object.entries(p).filter(([k]) => ['yearly', 'monthly', 'monthlyLimit', 'carryForward', 'carryLimit', 'allowNegative', 'maxNegative', 'monthCredits'].includes(k))
  .map(([k, v]) => [k, k === 'monthCredits' ? (Array.isArray(v) ? v.map(x => +x || 0) : null) : k === 'carryForward' || k === 'allowNegative' ? !!v : v === null || v === '' ? null : +(v as any)]));

/** Admin: change one employee's leave policy (only the values ticked differ from the company policy). */
export function EmployeePolicyModal({ employee, onClose, onSaved }: { employee: { id: string; name: string }; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const { data, reload } = useApi<any>(`/leave/policy/${employee.id}`);
  const pols = useApi<any[]>('/leave/policies');
  const [p, setP] = useState<any>(null);
  useEffect(() => { if (data) setP({ ...data.override }); }, [data]);
  async function save(body: any) {
    try { await api(`/leave/policy/${employee.id}`, { method: 'PUT', json: body }); toast('Leave policy saved'); onSaved?.(); onClose(); } catch (e: any) { toast(e.message, true); }
  }
  async function assign(policyId: string) {
    try { await api('/leave/policies/assign', { method: 'POST', json: { policyId, employeeIds: [employee.id] } }); toast('Policy changed'); reload(); onSaved?.(); } catch (e: any) { toast(e.message, true); }
  }
  return <Modal title={`Leave policy: ${employee.name}`} onClose={onClose} footer={<><button className="btn" onClick={() => save({})}>Remove own changes</button><div style={{ flex: 1 }} /><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!p} onClick={() => save(policyBody(p))}>Save</button></>}>
    {!data || !p ? <div className="sk" /> : <>
      <Field label="Policy"><select className="input" value={data.policyId} onChange={e => assign(e.target.value)}>{pols.data?.map(x => <option key={x.id} value={x.id}>{x.name}{x.isDefault ? ' (default)' : ''}</option>)}</select></Field>
      <p className="small muted" style={{ margin: '10px 0' }}>{data.policyName}: {data.global.yearly} days a year, {data.global.monthly == null ? n2(data.global.yearly / 12) : data.global.monthly} added each month, {data.global.monthlyLimit == null ? 'no monthly limit' : `max ${data.global.monthlyLimit} a month`}, carry forward {data.global.carryForward ? 'on' : 'off'}. Tick a value below to change it for this employee only.</p>
      <PolicyFields p={p} set={setP} inherit={data.global} />
    </>}
  </Modal>;
}

/** Create or edit a named policy. */
export function PolicyModal({ policy, onClose, onSaved }: { policy: any; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [p, setP] = useState<any>(policy.id ? { ...policy } : { name: '', yearly: 14, monthly: null, monthlyLimit: null, carryForward: true });
  async function save() {
    try {
      const body = { name: p.name, ...policyBody(p) };
      await api(policy.id ? `/leave/policies/${policy.id}` : '/leave/policies', { method: policy.id ? 'PATCH' : 'POST', json: body });
      toast(policy.id ? 'Policy saved. Balances of its employees use it from now on.' : 'Policy created'); onSaved(); onClose();
    } catch (e: any) { toast(e.message, true); }
  }
  return <Modal title={policy.id ? `Edit policy: ${policy.name}` : 'New leave policy'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!p.name?.trim()} onClick={save}>Save</button></>}>
    <div className="form" style={{ marginBottom: 10 }}><Field label="Policy name"><input className="input" value={p.name} placeholder="e.g. Standard, Senior staff, Probation" onChange={e => setP({ ...p, name: e.target.value })} /></Field></div>
    <PolicyFields p={p} set={setP} />
    {policy.id && <p className="small muted" style={{ marginTop: 8 }}>{policy.employees} employee(s) follow this policy. Their balances are worked out again with the new values.</p>}
  </Modal>;
}

const Owed = ({ v }: { v: number }) => v < 0 ? <span className="lop" title="Used ahead of what had built up; taken off the next months">{v}</span> : <>{v}</>;

export function LeaveOverview({ employee, expanded, onYear }: { employee: { id: string; name: string }; expanded?: boolean; onYear?: (y: number) => void }) {
  const [year, setYear] = useState(new Date().getFullYear());
  useEffect(() => { onYear?.(year); }, [year]);
  const { data, loading, reload } = useApi<any>(`/leave/summary/${employee.id}?year=${year}`, [year]);
  const [open, setOpen] = useState(!!expanded); const [edit, setEdit] = useState(false); const [ledger, setLedger] = useState(false); const [adj, setAdj] = useState(false); const [setB, setSetB] = useState(false);
  const p = data?.policy;
  return <div>
    <div className="card-head" style={{ marginBottom: 8 }}><h3>Leave {year}</h3>
      <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setLedger(true)}>Ledger</button><button className="btn sm" onClick={() => setSetB(true)}>Set balance</button><button className="btn sm" onClick={() => setAdj(true)}>Adjust</button><button className="btn sm" onClick={() => setEdit(true)}><Pencil size={13} />Leave policy</button><button className="btn sm" onClick={() => setYear(y => y - 1)}>‹</button><button className="btn sm" onClick={() => setYear(y => y + 1)}>›</button></div></div>
    {loading && !data ? <div className="sk" /> : data && <>
      <p className="small muted" style={{ marginBottom: 8 }}>{p.yearly} days a year, {n2(p.monthlyAccrual)} added each month{p.monthlyLimit != null ? `, max ${p.monthlyLimit} a month` : ''}, carry forward {p.carryForward ? 'on' : 'off'}. {p.custom ? <b>Custom for this employee.</b> : 'Company policy.'}{data.entitled < p.yearly ? ` ${n2(data.entitled)} this year (joined mid-year).` : ''}</p>
      <div className="grid stat9" style={{ marginBottom: 10 }}>
        {([['Yearly total', n2(data.entitled)], ['Used', n2(data.used)], ['Left this year', n2(data.balance ?? data.remainingYear)], ['Left this month', n2(leftMonth(data))], ['Extra (paid)', data.extraPaid], ['Work from home', data.wfhDays], ['Loss of pay', data.totalLop], ['Holidays', data.holidays], ['Waiting requests', data.pendingRequests]] as [string, any][]).map(([l, v]) =>
          <div key={l} className="card stat tint" style={{ ...tone(l), padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 18, color: l === 'Loss of pay' && +v > 0 ? 'var(--danger)' : l.startsWith('Left') ? (+v < 0 ? 'var(--danger)' : 'var(--primary-dark)') : undefined }}>{v}</span></div>)}
      </div>
      {data.absentDays > 0 && <p className="small muted" style={{ marginBottom: 8 }}>Absent days: {data.absentUsedLeave} used a leave, {data.absentLop} loss of pay.</p>}
      {Object.keys(data.byReason).length > 0 && <p className="small muted" style={{ marginBottom: 8 }}>Approved by reason: {Object.entries(data.byReason).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>}
      <button className="btn sm" onClick={() => setOpen(o => !o)}>{open ? 'Hide months' : 'Month by month'}</button>
      {open && <div className="table-wrap" style={{ marginTop: 8 }}><table><thead><tr><th>Month</th><th>Added</th><th>Carried in</th><th>Usable</th><th>Used</th><th>Left</th><th>Extra</th><th>WFH</th><th>LOP</th><th>{p.carryForward ? 'Carried out' : 'Lapsed'}</th></tr></thead>
        <tbody>{data.months.map((m: any) => <tr key={m.month} style={m.month === data.currentMonth ? { background: 'var(--primary-light)' } : undefined}><td>{MONTHS[m.month - 1]}</td><td>{m.accrued}</td><td><Owed v={m.carriedIn} /></td><td>{m.usable}</td><td>{m.used || '–'}</td><td><b>{m.remaining}</b></td><td>{m.extra || '–'}</td><td>{m.wfh || '–'}</td><td className={m.lop ? 'lop' : ''}>{m.lop || '–'}</td><td>{p.carryForward || m.carriedOut < 0 ? <Owed v={m.carriedOut} /> : m.lapsed}</td></tr>)}</tbody></table></div>}
    </>}
    {edit && <EmployeePolicyModal employee={employee} onClose={() => setEdit(false)} onSaved={reload} />}
    {ledger && <LedgerModal employee={employee} year={year} onClose={() => setLedger(false)} />}
    {setB && <SetBalanceModal employee={employee} onClose={() => setSetB(false)} onSaved={reload} />}
    {adj && <AdjustModal employee={employee} year={year} onClose={() => setAdj(false)} onSaved={reload} />}
  </div>;
}

const KIND: Record<string, [string, string]> = { CREDIT: ['Credit', '#16845B'], ADJUST: ['Adjusted', '#2F7FC1'], TAKEN: ['Taken (set)', '#3B5FA8'], LEAVE: ['Leave', '#3B5FA8'], ABSENT: ['Absent', '#DC5555'], LOP: ['Loss of pay', '#DC5555'], EXTRA: ['Extra (paid)', '#1F6E8C'], LAPSE: ['Lapsed', '#77817A'], YEAR_END: ['Year end', '#77817A'] };

/** Every credit and deduction of a year, with the running balance. */
export function LedgerModal({ employee, year, onClose }: { employee: { id: string; name: string }; year: number; onClose: () => void }) {
  const { data } = useApi<any>(`/leave/ledger/${employee.id}?year=${year}`);
  return <Modal wide title={`Leave ledger ${year}: ${employee.name}`} onClose={onClose}>
    {!data ? <div className="sk" /> : <>
      <p className="small muted" style={{ marginBottom: 8 }}>{data.policy.yearly} days a year, credited monthly. Balance now: <b>{n2(data.balance)}</b>. Waiting and rejected requests are not here; they never change the balance.</p>
      <div className="table-wrap" style={{ maxHeight: 460, overflow: 'auto' }}><table><thead><tr><th>Date</th><th>Entry</th><th>Details</th><th style={{ textAlign: 'right' }}>Days</th><th style={{ textAlign: 'right' }}>Balance</th></tr></thead>
        <tbody>{data.lines.length ? data.lines.map((l: any, i: number) => { const [k, c] = KIND[l.kind] || [l.kind, '#77817A']; return <tr key={i}><td>{day(l.date)}</td><td><span className="badge" style={{ background: c + '1A', color: c }}>{k}</span></td><td style={{ whiteSpace: 'normal' }}>{l.label}</td>
          <td style={{ textAlign: 'right', color: l.days < 0 ? 'var(--danger)' : l.days > 0 ? 'var(--primary-dark)' : undefined }}>{l.days > 0 ? '+' : ''}{n2(l.days)}</td><td style={{ textAlign: 'right' }}><b>{n2(l.balance)}</b></td></tr>; })
          : <tr><td colSpan={5} className="muted">Nothing yet</td></tr>}</tbody></table></div>
    </>}
  </Modal>;
}

/** Add or take leave days by hand, with a required reason. */
export function AdjustModal({ employee, year, onClose, onSaved }: { employee: { id: string; name: string }; year: number; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const list = useApi<any[]>(`/leave/adjustments/${employee.id}?year=${year}`);
  const [days, setDays] = useState(''); const [reason, setReason] = useState(''); const [month, setMonth] = useState(year === new Date().getFullYear() ? new Date().getMonth() + 1 : 12);
  async function save() {
    try { await api(`/leave/adjustments/${employee.id}`, { method: 'POST', json: { days: +days, reason, year, month } }); toast('Leave balance changed'); setDays(''); setReason(''); list.reload(); onSaved?.(); } catch (e: any) { toast(e.message, true); }
  }
  async function remove(id: string) { if (!confirm('Remove this change?')) return; try { await api(`/leave/adjustments/${id}`, { method: 'DELETE' }); list.reload(); onSaved?.(); } catch (e: any) { toast(e.message, true); } }
  return <Modal title={`Adjust leave: ${employee.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Close</button><button className="btn primary" disabled={!+days || reason.trim().length < 3} onClick={save}>Save change</button></>}>
    <div className="form">
      <Field label="Days (+ to add, - to take)"><input className="input" type="number" step={0.5} placeholder="e.g. 2 or -1" value={days} onChange={e => setDays(e.target.value)} /></Field>
      <Field label="Counts in"><select className="input" value={month} onChange={e => setMonth(+e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m} {year}</option>)}</select></Field>
      <Field label="Reason (required, the employee sees it)" full><input className="input" value={reason} placeholder="e.g. Worked on Sunday 14 Dec" onChange={e => setReason(e.target.value)} /></Field>
    </div>
    {list.data?.length ? <div style={{ marginTop: 12 }}><h3 style={{ marginBottom: 6 }}>Changes in {year}</h3>
      {list.data.map(a => <div key={a.id} className="row small" style={{ justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid var(--border)' }}><span>{a.kind === 'TAKEN' ? <b>Taken {a.days > 0 ? '+' : ''}{a.days}</b> : <b style={{ color: a.days < 0 ? 'var(--danger)' : 'var(--primary-dark)' }}>{a.days > 0 ? '+' : ''}{a.days}</b>} · {MONTHS[a.month - 1]} · {a.reason}</span><button className="btn sm" onClick={() => remove(a.id)}>Remove</button></div>)}</div> : null}
  </Modal>;
}

/**
 * Set an employee's leave as it is today: taken so far this year and remaining now.
 * From then on monthly credits add and approved leave / absent days are taken from it.
 */
export function SetBalanceModal({ employee, onClose, onSaved }: { employee: { id: string; name: string }; onClose: () => void; onSaved?: () => void }) {
  const toast = useToast();
  const year = new Date().getFullYear();
  const { data } = useApi<any>(`/leave/summary/${employee.id}?year=${year}`);
  const [remaining, setRemaining] = useState(''); const [taken, setTaken] = useState(''); const [reason, setReason] = useState('');
  useEffect(() => { if (data) { setRemaining(n2(data.balance ?? data.remainingYear)); setTaken(n2(data.used)); } }, [data]);
  async function save() {
    try {
      const r = await api(`/leave/set-balance/${employee.id}`, { method: 'POST', json: { remaining: +remaining, taken: taken === '' ? null : +taken, reason: reason || undefined } });
      toast(`Saved: ${n2(r.used)} taken, ${n2(r.balance ?? r.remainingYear)} remaining`); onSaved?.(); onClose();
    } catch (e: any) { toast(e.message, true); }
  }
  return <Modal title={`Set leave balance: ${employee.name}`} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={remaining === '' || !data} onClick={save}>Save</button></>}>
    {!data ? <div className="sk" /> : <>
      <p className="small muted" style={{ marginBottom: 10 }}>Now: {n2(data.used)} taken, {n2(data.balance ?? data.remainingYear)} remaining this year. Enter what it should be today. From then on {n2(data.policy.monthlyAccrual)} is added every month and approved leave or absent days are taken from it. Saved in the ledger with your reason.</p>
      <div className="form">
        <Field label={`Taken so far in ${year}`}><input className="input" type="number" min={0} step={0.5} value={taken} onChange={e => setTaken(e.target.value)} /></Field>
        <Field label="Remaining now"><input className="input" type="number" min={0} step={0.5} value={remaining} onChange={e => setRemaining(e.target.value)} /></Field>
        <Field label="Reason (optional, the employee sees it)" full><input className="input" placeholder="e.g. Balance from the old register" value={reason} onChange={e => setReason(e.target.value)} /></Field>
      </div>
    </>}
  </Modal>;
}

const DOT: Record<string, [string, string]> = { LEAVE: ['Paid leave', '#3B5FA8'], LOP: ['Loss of pay', '#DC5555'], EXTRA: ['Extra leave', '#1F6E8C'], WFH: ['Work from home', '#8A5CC2'], HOLIDAY: ['Holiday', '#D98A1A'], SUNDAY: ['Sunday', '#C9CFCB'] };

/** One employee's leave year: totals, leave per month and a 12-month calendar of every leave day. */
export function LeaveDashboard({ employee, onClose }: { employee: { id: string; name: string; employeeCode?: string }; onClose: () => void }) {
  const year = new Date().getFullYear();
  const { data: d } = useApi<any>(`/leave/summary/${employee.id}?year=${year}`);
  const tiles: [string, any, string?][] = d ? [['Yearly total', n2(d.entitled)], ['Used', n2(d.used)], ['Left this year', n2(d.balance ?? d.remainingYear), 'var(--primary-dark)'], ['Left this month', n2(leftMonth(d)), leftMonth(d) < 0 ? 'var(--danger)' : 'var(--primary-dark)'], ['Loss of pay', d.totalLop, d.totalLop > 0 ? 'var(--danger)' : undefined]] : [];
  return <Modal title={`${employee.name}${employee.employeeCode ? ` · ${employee.employeeCode}` : ''}`} onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Close</button><a className="btn primary" href={`/employees/${employee.id}`}>Open full profile</a></>}>
    <p className="small muted" style={{ marginBottom: 10 }}>Leave {year}{d?.policy ? ` · ${d.policy.name || 'Company policy'}: ${d.policy.yearly} a year, ${n2(d.policy.monthlyAccrual)} a month` : ''}</p>
    {!d ? <div className="sk" /> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 8 }}>
      {tiles.map(([l, v, c]) => <div key={l} className="card stat tint" style={{ ...tone(l), padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 18, color: c }}>{v}</span></div>)}
    </div>}
    <p className="small muted" style={{ marginTop: 10 }}>The full profile has month by month leave, the year calendar, hours worked and attendance.</p>
  </Modal>;
}

/** Leave per month (bars) and a 12-month calendar of every leave day, holiday and Sunday. */
export function LeaveYearView({ employee, year }: { employee: { id: string }; year: number }) {
  const reqs = useApi<any[]>(`/leave/requests?status=APPROVED&employeeId=${employee.id}`);
  const hols = useApi<any[]>(`/leave/holidays?year=${year}`, [year]);
  const sum = useApi<any>(`/leave/summary/${employee.id}?year=${year}`, [year]);
  const mark: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (const h of hols.data || []) { const k = String(h.date).slice(0, 10); mark[k] = 'HOLIDAY'; names[k] = h.name; }
  for (const r of reqs.data || []) {
    const lop = new Set((r.lopDates || []).map((d: string) => d.slice(0, 10)));
    for (const d of reqDays(r)) { const k = d.slice(0, 10); if (!k.startsWith(String(year))) continue; mark[k] = r.kind === 'WFH' ? 'WFH' : lop.has(k) ? 'LOP' : r.kind === 'EXTRA' ? 'EXTRA' : 'LEAVE'; names[k] = [KIND_LABEL[r.kind], r.leaveType?.name, r.reason].filter(Boolean).join(' · '); }
  }
  const months = sum.data?.months || [];
  const top = Math.max(1, ...months.map((m: any) => (m.used || 0) + (m.extra || 0) + (m.lop || 0)));
  const count = (k: string) => Object.values(mark).filter(v => v === k).length;
  return <div>
    <h3 style={{ margin: '18px 0 8px' }}>Leave taken each month</h3>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,1fr)', gap: 6, alignItems: 'end', height: 130 }}>
      {MONTHS.map((l, i) => { const m = months.find((x: any) => x.month === i + 1) || {}; const parts: [number, string][] = [[m.used || 0, DOT.LEAVE[1]], [m.extra || 0, DOT.EXTRA[1]], [m.lop || 0, DOT.LOP[1]]]; const tot = parts.reduce((a, [v]) => a + v, 0);
        return <div key={l} title={`${l}: ${n2(m.used || 0)} paid, ${m.extra || 0} extra, ${m.lop || 0} loss of pay`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
          <span className="small" style={{ fontWeight: 600 }}>{tot ? n2(tot) : ''}</span>
          <div style={{ width: '70%', display: 'flex', flexDirection: 'column-reverse', height: `${(tot / top) * 90}px`, borderRadius: 4, overflow: 'hidden' }}>{parts.map(([v, c], j) => v ? <div key={j} style={{ flex: v, background: c }} /> : null)}</div>
          <span className="small muted">{l}</span></div>; })}
    </div>
    <h3 style={{ margin: '18px 0 8px' }}>Calendar {year}</h3>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>{Object.entries(DOT).map(([k, [l, c]]) => <span key={k} className="small"><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: c, marginRight: 5 }} />{l}{k !== 'SUNDAY' ? ` (${count(k)})` : ''}</span>)}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))', gap: 14 }}>
      {MONTHS.map((l, mi) => { const first = new Date(Date.UTC(year, mi, 1)).getUTCDay(); const days = new Date(Date.UTC(year, mi + 1, 0)).getUTCDate();
        return <div key={l} className="card" style={{ padding: 10 }}><b className="small">{l}</b>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2, marginTop: 6 }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="small muted" style={{ textAlign: 'center', fontSize: 10 }}>{d}</span>)}
            {Array.from({ length: first }, (_, i) => <span key={'e' + i} />)}
            {Array.from({ length: days }, (_, i) => { const k = `${year}-${String(mi + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`; const t = mark[k]; const sun = (first + i) % 7 === 0;
              return <span key={k} title={names[k] || (sun ? 'Sunday' : '')} style={{ textAlign: 'center', fontSize: 11, lineHeight: '20px', borderRadius: 4, background: t ? DOT[t][1] : sun ? '#EEF1EF' : undefined, color: t ? '#fff' : sun ? '#9AA39D' : undefined, fontWeight: t ? 600 : 400 }}>{i + 1}</span>; })}
          </div></div>; })}
    </div>
  </div>;
}

/**
 * Master edit of one employee's leave: set taken / remaining, add, edit or delete every change, and the policy.
 * Balances are recalculated at once (monthly credits and approved leave continue from there).
 */
export function LeaveEditModal({ employee, onClose, onSaved, onPolicy }: { employee: { id: string; name: string }; onClose: () => void; onSaved?: () => void; onPolicy?: () => void }) {
  const toast = useToast();
  const year = new Date().getFullYear(), MON = MONTHS;
  const sum = useApi<any>(`/leave/summary/${employee.id}?year=${year}`);
  const list = useApi<any[]>(`/leave/adjustments/${employee.id}?year=${year}`);
  const [taken, setTaken] = useState(''); const [remaining, setRemaining] = useState(''); const [why, setWhy] = useState('');
  const [rows, setRows] = useState<Record<string, any>>({});
  const [add, setAdd] = useState<any>({ days: '', month: new Date().getMonth() + 1, reason: '' });
  useEffect(() => { if (sum.data) { setTaken(n2(sum.data.used)); setRemaining(n2(sum.data.balance ?? sum.data.remainingYear)); } }, [sum.data]);
  useEffect(() => { if (list.data) setRows(Object.fromEntries(list.data.map(a => [a.id, { days: String(a.days), month: a.month, reason: a.reason }]))); }, [list.data]);
  const refresh = () => { sum.reload(); list.reload(); onSaved?.(); };
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); toast(ok); refresh(); } catch (e: any) { toast(e.message, true); } };
  const s = sum.data;
  return <Modal wide title={`Edit leave: ${employee.name}`} onClose={onClose} footer={<button className="btn primary" onClick={onClose}>Done</button>}>
    {!s ? <div className="sk" /> : <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(120px,1fr))', marginBottom: 12 }}>
        {([['Credited so far', s.entitled], ['Taken', s.used], ['Left this year', s.balance ?? s.remainingYear], ['Left this month', leftMonth(s)]] as [string, number][]).map(([l, v]) =>
          <div key={l} className="card stat tint" style={{ ...tone(l), padding: 10 }}><span className="small muted">{l}</span><span className="v" style={{ fontSize: 18 }}><Bal v={v} /></span></div>)}
      </div>
      <p className="small muted" style={{ marginBottom: 12 }}>Policy: <b>{s.policyName || 'Company policy'}</b> · {s.policy.yearly} days a year, {n2(s.policy.monthlyAccrual)} a month{s.policy.allowNegative ? ', negative balance allowed' : ', beyond the balance = loss of pay'}. {onPolicy && <button className="btn sm" onClick={onPolicy}>Change policy</button>}</p>

      <h3 style={{ marginBottom: 6 }}>Set balance as it is today</h3>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <label className="small">Taken in {year} <input className="input" style={{ width: 90 }} type="number" step={0.5} min={0} value={taken} onChange={e => setTaken(e.target.value)} /></label>
        <label className="small">Remaining now <input className="input" style={{ width: 90 }} type="number" step={0.5} value={remaining} onChange={e => setRemaining(e.target.value)} /></label>
        <input className="input" style={{ flex: '1 1 200px' }} placeholder="Reason (optional)" value={why} onChange={e => setWhy(e.target.value)} />
        <button className="btn primary" disabled={remaining === ''} onClick={() => run(() => api(`/leave/set-balance/${employee.id}`, { method: 'POST', json: { remaining: +remaining, taken: taken === '' ? null : +taken, reason: why || undefined } }), 'Balance set')}>Save balance</button>
      </div>

      <h3 style={{ marginBottom: 6 }}>Changes by admin in {year}</h3>
      <div className="table-wrap"><table><thead><tr><th>Kind</th><th>Days (+ add / - take)</th><th>Counts in</th><th>Reason</th><th></th></tr></thead><tbody>
        {(list.data || []).map(a => { const r = rows[a.id] || {}; return <tr key={a.id}>
          <td><span className={`badge b-${a.kind === 'TAKEN' ? 'LEAVE' : 'PRESENT'}`}>{a.kind === 'TAKEN' ? 'Taken (set)' : 'Added / taken'}</span></td>
          <td><input className="input" style={{ width: 90 }} type="number" step={0.5} value={r.days ?? ''} onChange={e => setRows({ ...rows, [a.id]: { ...r, days: e.target.value } })} /></td>
          <td><select className="input" value={r.month} onChange={e => setRows({ ...rows, [a.id]: { ...r, month: +e.target.value } })}>{MON.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></td>
          <td><input className="input" value={r.reason ?? ''} onChange={e => setRows({ ...rows, [a.id]: { ...r, reason: e.target.value } })} /></td>
          <td><div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => run(() => api(`/leave/adjustments/${a.id}`, { method: 'PATCH', json: { days: +r.days, month: r.month, reason: r.reason } }), 'Change saved')}>Save</button>
            <button className="btn sm danger" onClick={() => { if (confirm('Delete this change? The balance is recalculated without it.')) run(() => api(`/leave/adjustments/${a.id}`, { method: 'DELETE' }), 'Change deleted'); }}>Delete</button></div></td></tr>; })}
        <tr style={{ background: 'var(--bg)' }}><td className="small muted">New</td>
          <td><input className="input" style={{ width: 90 }} type="number" step={0.5} placeholder="e.g. 2 or -1" value={add.days} onChange={e => setAdd({ ...add, days: e.target.value })} /></td>
          <td><select className="input" value={add.month} onChange={e => setAdd({ ...add, month: +e.target.value })}>{MON.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></td>
          <td><input className="input" placeholder="Reason (required)" value={add.reason} onChange={e => setAdd({ ...add, reason: e.target.value })} /></td>
          <td><button className="btn sm primary" disabled={!+add.days || add.reason.trim().length < 3} onClick={() => run(async () => { await api(`/leave/adjustments/${employee.id}`, { method: 'POST', json: { days: +add.days, reason: add.reason, year, month: add.month } }); setAdd({ days: '', month: add.month, reason: '' }); }, 'Change added')}>Add</button></td></tr>
      </tbody></table></div>
      <p className="small muted" style={{ marginTop: 8 }}>Every save, edit and delete is recorded in the activity log. Monthly credits and approved leave continue from the new balance.</p>
    </>}
  </Modal>;
}
