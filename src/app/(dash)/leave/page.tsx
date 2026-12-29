'use client';
import { useEffect, useState } from 'react';
import { Check, X, Plus, Trash2, Pencil, Save, Star, BookOpen, PlusCircle, BarChart3 } from 'lucide-react';
import { api, fmtDate, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast, EmpLink, tone } from '@/components/ui';
import { ChangedLine, LeaveRequestEdit } from '@/components/request-edit';
import { HolidaysTab } from '@/components/holidays';
import { Breakdown, hm } from '@/components/month-report';
import { DayChips, SetBalanceModal, EmployeePolicyModal, PolicyModal, AdjustModal, LedgerModal, LeaveDashboard, KindBadge, KIND_LABEL, n2, Bal, reqDays, LeaveEditModal, partLabel, partWeight, timeLabel } from '@/components/leave';

export default function Leave() {
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'types' | 'holidays' | 'reports'>('types'); const [status, setStatus] = useState('PENDING');
  const [emp, setEmp] = useState(''); const [kind, setKind] = useState('');
  const reqs = useApi<any[]>(`/leave/requests?status=${status}${emp ? `&employeeId=${emp}` : ''}${kind ? `&kind=${kind}` : ''}`, [status, emp, kind]);
  const types = useApi<any[]>('/leave/types'); const hols = useApi<any[]>('/leave/holidays'); const emps = useApi<any[]>('/employees');
  const policy = useApi<any>('/leave/policy'); const balances = useApi<any[]>('/leave/balances'); const pols = useApi<any[]>('/leave/policies');
  const [polM, setPolM] = useState<any>(null); const [adj, setAdj] = useState<any>(null); const [ledger, setLedger] = useState<any>(null); const [picked, setPicked] = useState<string[]>([]);
  const [pol, setPol] = useState<any>(null); const [dash, setDash] = useState<any>(null);
  const [m, setM] = useState<any>(null); const [dec, setDec] = useState<any>(null); const [edit, setEdit] = useState<any[] | null>(null); const [empPol, setEmpPol] = useState<any>(null); const [setBal, setSetBal] = useState<any>(null); const [editL, setEditL] = useState<any>(null);
  useEffect(() => { if (policy.data) setPol({ ...policy.data }); }, [policy.data]);

  async function decide() {
    try { await api(`/leave/requests/${dec.r.id}`, { method: 'PATCH', json: { status: dec.status, note: dec.note || undefined, extraPaid: dec.r.kind === 'EXTRA' && dec.status === 'APPROVED' ? dec.extraPaid : undefined } }); toast(`${KIND_LABEL[dec.r.kind]} ${dec.status.toLowerCase()}`); setDec(null); reqs.reload(); balances.reload(); window.dispatchEvent(new Event('rva-devices')); } catch (e: any) { toast(e.message, true); }
  }
  async function saveAbsent(on: boolean) {
    try { await api('/leave/policy', { method: 'PUT', json: { absentUsesLeave: on } }); setPol({ ...pol, absentUsesLeave: on }); toast('Saved'); balances.reload(); } catch (e: any) { toast(e.message, true); }
  }
  const reloadAll = () => { pols.reload(); balances.reload(); policy.reload(); };
  async function makeDefault(x: any) {
    if (!confirm(`Make "${x.name}" the default policy? Employees without a policy of their own will follow it.`)) return;
    try { await api(`/leave/policies/${x.id}`, { method: 'PATCH', json: { isDefault: true } }); toast(`${x.name} is now the default`); reloadAll(); } catch (e: any) { toast(e.message, true); }
  }
  async function delPolicy(x: any) {
    if (!confirm(`Delete "${x.name}"? Its ${x.employees} employee(s) move to the default policy.`)) return;
    try { await api(`/leave/policies/${x.id}`, { method: 'DELETE' }); toast('Policy deleted'); reloadAll(); } catch (e: any) { toast(e.message, true); }
  }
  async function assign(policyId: string) {
    if (!policyId || !picked.length) return;
    try { const r = await api('/leave/policies/assign', { method: 'POST', json: { policyId, employeeIds: picked } }); toast(`${r.updated} employee(s) moved`); setPicked([]); reloadAll(); } catch (e: any) { toast(e.message, true); }
  }
  async function save() {
    try {
      if (m.kind === 'type') { await api(m.id ? `/leave/types/${m.id}` : '/leave/types', { method: m.id ? 'PATCH' : 'POST', json: { name: m.name } }); types.reload(); }
      else { await api(m.id ? `/leave/holidays/${m.id}` : '/leave/holidays', { method: m.id ? 'PATCH' : 'POST', json: { name: m.name, date: m.date } }); hols.reload(); }
      setM(null); toast('Saved');
    } catch (e: any) { toast(e.message, true); }
  }
  const year = new Date().getFullYear();
  const empById = Object.fromEntries((emps.data || []).map(e => [e.id, e]));
  const custom = (balances.data || []).filter(b => b.custom);
  // Month view of the balances: opening, credited, used, adjusted, closing for one month (closing can be negative).
  const [bm, setBm] = useState(new Date().getMonth() + 1); const [by, setBy] = useState(new Date().getFullYear()); const [bf, setBf] = useState('');
  const mrep = useApi<any[]>(`/leave/report?year=${by}&month=${bm}`, [by, bm]);
  const mrow = Object.fromEntries((mrep.data || []).map(r => [r.employeeId, r]));
  // Loss of hours of the same month: the numbers of the monthly report (Attendance Calendar), so both pages agree.
  const hrep = useApi<any[]>(`/reports/month?month=${by}-${String(bm).padStart(2, '0')}`, [by, bm]);
  const hours: Record<string, any> = hrep.loading || hrep.error ? {} : Object.fromEntries((hrep.data || []).map(r => [r.id, r.totals]));
  const [days, setDays] = useState<any>(null);
  const future = (m: number) => by === new Date().getFullYear() && m > new Date().getMonth() + 1;
  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // Boxes on top: how many requests in each status, and the leave of the chosen month. Click one to see its list.
  const allReqs = useApi<any[]>('/leave/requests?status=');
  useEffect(() => { if (reqs.data) allReqs.reload(); }, [reqs.data]);
  const nReq = (s: string) => allReqs.data ? allReqs.data.filter(r => r.status === s).length : '–';
  const mon = MONTH_NAMES[bm - 1].slice(0, 3), active = (mrep.data || []).filter(r => empById[r.employeeId]);
  // Same as "Left this month" in the employee's app: loss of pay days as minus, else what is left.
  const left = (r: any) => (r.lopDays > 0 ? -r.lopDays : r.closing);
  const toReq = (s: string) => () => { setStatus(s); setEmp(''); setKind(''); setTab('requests'); };
  const toBal = (f: string) => () => { setBf(f); setTab('types'); };
  const nBal = (f: (c: number) => boolean) => mrep.data && emps.data ? active.filter(r => f(left(r))).length : '–';
  const total = (k: string) => mrep.data && emps.data ? n2(active.reduce((t, r) => t + (r[k] || 0), 0)) : '–';
  const boxes: [string, any, () => void, boolean][] = [
    ['Pending requests', nReq('PENDING'), toReq('PENDING'), tab === 'requests' && status === 'PENDING'], ['Approved requests', nReq('APPROVED'), toReq('APPROVED'), tab === 'requests' && status === 'APPROVED'], ['Rejected requests', nReq('REJECTED'), toReq('REJECTED'), tab === 'requests' && status === 'REJECTED'],
    [`Leave days used in ${mon}`, total('used'), toBal(''), false], [`Loss of pay days in ${mon}`, total('lopDays'), toBal('lop'), tab === 'types' && bf === 'lop'],
    [`Loss of hours in ${mon}`, hrep.loading || hrep.error || !emps.data ? '–' : hm(Object.entries(hours).reduce((t, [id, h]) => t + (empById[id] ? h.lop : 0), 0)), toBal('hours'), tab === 'types' && bf === 'hours'],
    ['Negative balance', nBal(c => c < -0.004), toBal('neg'), tab === 'types' && bf === 'neg'], ['Zero balance', nBal(c => Math.abs(c) <= 0.004), toBal('zero'), tab === 'types' && bf === 'zero'],
  ];
  const balFilter = (b: any) => { if (bf === 'hours') return hrep.loading || !!hrep.error || hours[b.employeeId]?.lop > 0; if (bf === 'lop') return mrow[b.employeeId]?.lopDays > 0; const c = mrow[b.employeeId] ? left(mrow[b.employeeId]) : null; return !bf || c == null || (bf === 'neg' ? c < -0.004 : bf === 'zero' ? Math.abs(c) <= 0.004 : c > 0.004); };

  return (<>
    <div className="page-head"><h1>Leave Management</h1>
      <div className="tabs">{[['types', 'Policies & balances'], ['requests', 'Requests'], ['holidays', 'Holidays & events'], ['reports', 'Reports']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k as any)}>{l}</button>)}</div></div>
    <div className="track-sum leave-sum">{boxes.map(([l, v, go, on]) => <button key={l} className={`tint${on ? ' on' : ''}`} style={tone(l)} onClick={go}><div className="muted small" title={l}>{l}</div><div className="n">{v}</div></button>)}</div>
    {tab === 'requests' && <>
      <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option><option value="">All</option></select>
        <select className="input" value={kind} onChange={e => setKind(e.target.value)}><option value="">All requests</option><option value="LEAVE">Leave</option><option value="EXTRA">Extra leave</option><option value="WFH">Work from home</option></select>
        <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees (history)</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <span className="small muted">Red days are loss of pay.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Request</th><th>Days</th><th>Paid / LOP</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>{reqs.loading && !reqs.data ? <SkeletonRows cols={7} /> : reqs.data?.length ? reqs.data.map(r => <tr key={r.id}><td><EmpLink id={r.employeeId} name={r.employee.name} /> <button className="icon-btn" style={{ display: 'inline-flex', verticalAlign: 'middle' }} title="Leave dashboard" onClick={() => setDash({ id: r.employeeId, ...r.employee })}><BarChart3 size={14} /></button> <span className="muted small">{r.employee.employeeCode}</span><div className="small muted">{fmtDT(r.createdAt)}</div></td>
          <td><KindBadge r={r} />{r.leaveType && <div className="small">{r.leaveType.name}</div>}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 260 }}><DayChips r={r} /><ChangedLine r={r} /></td>
          <td>{r.kind === 'WFH' ? '–' : r.status === 'PENDING' && r.kind === 'EXTRA' ? <span className="muted small">You decide</span> : <>{r.paidDays} paid{r.lopDays > 0 && <> · <span className="lop">{r.lopDays} LOP</span></>}</>}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{r.reason || '–'}{r.adminNote && <div className="small muted">Your note: {r.adminNote}</div>}</td><td><Badge v={r.status} /></td>
          <td><div className="row" style={{ gap: 4 }}>{['APPROVED', 'PENDING'].includes(r.status) && <button className="btn sm" title="Change the dates, half day or hours" onClick={() => setEdit(r.groupId ? reqs.data!.filter(x => x.groupId === r.groupId && x.status === r.status) : [r])}><Pencil size={13} />Edit</button>}{r.status === 'APPROVED' && <button className="btn sm" title="Cancel this leave; the days go back to the balance" onClick={async () => { const note = prompt(`Cancel ${r.employee.name}'s ${KIND_LABEL[r.kind].toLowerCase()}? The days go back to their balance.\n\nNote to the employee (optional):`); if (note === null) return; try { await api(`/leave/requests/${r.id}/cancel`, { method: 'POST', json: { note: note || undefined } }); toast('Leave cancelled, days given back'); reqs.reload(); balances.reload(); } catch (e: any) { toast(e.message, true); } }}><X size={13} />Cancel</button>}{r.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ r, status: 'APPROVED', extraPaid: true })}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => setDec({ r, status: 'REJECTED' })}><X size={13} />Reject</button></div>}</div></td></tr>) : <tr><td colSpan={7}><Empty text="No requests" /></td></tr>}</tbody></table></div>
    </>}
    {tab === 'types' && <>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h2>Leave policies</h2><button className="btn primary" onClick={() => setPolM({})}><Plus size={15} />New policy</button></div>
        <p className="small muted" style={{ marginBottom: 10 }}>Each employee follows one policy. Leave is added automatically at the start of every month (days per year ÷ 12, or your own amount), and unused days move to the next month, also from December into January, if the policy has carry forward on. Casual, sick and other reasons all come out of the same balance. Change one employee's values with <b>Edit</b> in the balances below.</p>
        <div className="table-wrap"><table><thead><tr><th>Policy</th><th>Days a year</th><th>Added each month</th><th>Monthly limit</th><th>Carry forward</th><th>Employees</th><th></th></tr></thead>
          <tbody>{pols.loading && !pols.data ? <SkeletonRows cols={7} rows={2} /> : pols.data?.map(x => <tr key={x.id}><td><b style={{ fontWeight: 500 }}>{x.name}</b> {x.isDefault && <span className="badge b-PRESENT">Default</span>}</td>
            <td>{n2(x.yearly)}</td><td>{x.monthCredits?.length === 12 ? <span title={x.monthCredits.map((v: number, i: number) => `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]} ${v}`).join(', ')}>Own plan per month</span> : <>{n2(x.monthlyAccrual)}{x.monthly == null && <span className="small muted" title="Edit the policy to set the monthly number"> (not set)</span>}</>}</td><td>{x.monthlyLimit == null ? <span className="muted">No limit</span> : n2(x.monthlyLimit)}</td><td>{x.carryForward ? 'Yes' : 'No (lapses monthly)'}</td><td>{x.employees}</td>
            <td><div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setPolM(x)}><Pencil size={13} />Edit</button>{!x.isDefault && <><button className="icon-btn" title="Make default" onClick={() => makeDefault(x)}><Star size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={() => delPolicy(x)}><Trash2 size={15} /></button></>}</div></td></tr>)}</tbody></table></div>
        {pol && <label className="row small" style={{ marginTop: 10 }}><input type="checkbox" checked={!!pol.absentUsesLeave} onChange={e => saveAbsent(e.target.checked)} />Absent days take one leave from the year's balance; loss of pay only when nothing is left.</label>}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h2>Employee balances</h2><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><select className="input" style={{ width: 90 }} value={by} onChange={e => setBy(+e.target.value)}>{[0, 1, 2].map(k => new Date().getFullYear() - k).map(y => <option key={y}>{y}</option>)}</select><select className="input" style={{ width: 190 }} value={bf} onChange={e => setBf(e.target.value)}><option value="">All balances</option><option value="neg">Negative</option><option value="zero">Zero</option><option value="pos">Positive</option><option value="lop">With loss of pay days</option><option value="hours">With loss of hours</option></select>{picked.length > 0 && <><span className="small muted">{picked.length} selected</span><select className="input" value="" onChange={e => assign(e.target.value)}><option value="">Move to policy…</option>{pols.data?.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></>}<span className="small muted">{custom.length} with their own changes</span></div></div>
        <div className="tabs months">{MONTH_NAMES.map((m, i) => <button key={m} className={bm === i + 1 ? 'on' : ''} disabled={future(i + 1)} title={`${m} ${by}`} onClick={() => setBm(i + 1)}>{m.slice(0, 3)}</button>)}</div>
        {hrep.error && <p className="small" style={{ color: 'var(--danger)', marginBottom: 8 }}>Could not load the loss of hours: {hrep.error}</p>}
        <div className="table-wrap"><table><thead><tr><th style={{ width: 28 }}><input type="checkbox" checked={!!balances.data?.length && picked.length === balances.data.filter(b => empById[b.employeeId]).length} onChange={e => setPicked(e.target.checked ? balances.data!.filter(b => empById[b.employeeId]).map(b => b.employeeId) : [])} /></th><th>Employee</th><th>Policy</th><th title="Balance at the start of the month (last month's closing)">From last month</th><th title="Monthly credit plus admin changes this month">Credited in {MONTH_NAMES[bm - 1].slice(0, 3)}</th><th title="Approved leave and absent days this month">Used in {MONTH_NAMES[bm - 1].slice(0, 3)}</th><th title="Loss of pay days this month: unpaid leave and absent days with no leave left">LOP in {mon}</th><th title="Missing hours that are not excused, plus the hours of unpaid leave and absent days. Click a number to see the days.">Loss of hours in {mon}</th><th title="Opening + credited - used (below 0 = used more than built up)">Closing {new Date(by, bm, 0).getDate()} {MONTH_NAMES[bm - 1].slice(0, 3)}</th><th title="Credited so far this year minus used (below 0 = used more than credited)">Total remaining ({by})</th><th></th></tr></thead>
          <tbody>{balances.loading && !balances.data ? <SkeletonRows cols={11} rows={3} /> : balances.data?.length ? balances.data.filter(b => empById[b.employeeId] && balFilter(b)).map(b => <tr key={b.employeeId}><td><input type="checkbox" checked={picked.includes(b.employeeId)} onChange={e => setPicked(e.target.checked ? [...picked, b.employeeId] : picked.filter(x => x !== b.employeeId))} /></td><td><EmpLink id={b.employeeId} name={empById[b.employeeId].name} /> <button className="icon-btn" style={{ display: 'inline-flex', verticalAlign: 'middle' }} title="Leave dashboard: months and calendar" onClick={() => setDash(empById[b.employeeId])}><BarChart3 size={14} /></button> <span className="muted small">{empById[b.employeeId].employeeCode}</span></td>
            <td>{b.policyName}{b.custom && <div><span className="badge b-LEAVE">Own: {b.yearly}/yr, {b.monthly}/mo</span></div>}</td>{(() => { const m = mrow[b.employeeId]; return m ? <><td><span className="num" style={tone('opening')}>{n2(m.opening)}</span></td><td><span className="num" style={tone('approved')}>{m.credited >= 0 ? '+' : ''}{n2(m.credited)}</span>{m.adjusted ? <div className="small muted">incl. {m.adjusted > 0 ? '+' : ''}{n2(m.adjusted)} by admin</div> : null}</td><td><span className="num" style={tone(m.used ? 'pending' : 'cancel')}>{m.used ? `-${n2(m.used)}` : '0.00'}</span></td><td>{m.lopDays > 0 ? <span className="num" style={tone('lop')}>{n2(m.lopDays)}</span> : '–'}</td><td>{(() => { const h = hours[b.employeeId]; return !h ? (hrep.loading ? '…' : '–') : h.lop > 0 ? <><button className="num" style={{ ...tone('lop'), cursor: 'pointer' }} title="See the days" onClick={() => setDays({ id: b.employeeId, name: empById[b.employeeId].name })}>{hm(h.lop)}</button>{h.lopDays > 0 && <div className="small muted">incl. {n2(h.lopDays)} unpaid day{h.lopDays === 1 ? '' : 's'}</div>}</> : '0h'; })()}</td><td><span className="num" style={tone(left(m) < 0 ? 'negative' : 'closing')}><Bal v={left(m)} /></span>{m.lopDays > 0 && <div className="small" style={{ color: 'var(--danger)' }}>{n2(m.lopDays)} day loss of pay</div>}</td></> : <td colSpan={6}>{mrep.loading ? '…' : '–'}</td>; })()}<td><span className="num" style={tone((b.balance ?? b.remainingYear) < 0 ? 'negative' : 'left')}><Bal v={b.balance ?? b.remainingYear} /></span><div className="small muted">{n2(b.entitled)} credited so far · {n2(b.yearly)} for the full year</div></td>
            <td><div className="row" style={{ gap: 4 }}><button className="btn sm primary" title="Set balance, add / edit / delete changes, policy" onClick={() => setEditL(empById[b.employeeId])}><Pencil size={13} />Edit</button><button className="icon-btn" title="Ledger: every credit and leave with the running balance" onClick={() => setLedger(empById[b.employeeId])}><BookOpen size={15} /></button></div></td></tr>) : <tr><td colSpan={11}><Empty text="No employees" /></td></tr>}</tbody></table></div>
        <p className="small muted" style={{ marginTop: 8 }}>Each month: From last month (last month's closing, never below 0) + Credited (monthly share of the yearly days, plus admin changes) - Used (approved leave and absent days) = Closing. The closing carries into next month, where the new monthly credit is added. Closing goes below 0 only when the policy allows a negative balance; otherwise days beyond the balance are loss of pay. <b>Loss of hours</b> = missing hours that are not excused, plus the hours of unpaid leave and absent days (so the LOP days are already inside it).</p>
        {days && <Breakdown id={days.id} name={days.name} ym={`${by}-${String(bm).padStart(2, '0')}`} onClose={() => setDays(null)} />}
      </div>

      <div className="card">
        <div className="card-head"><h2>Leave reasons</h2><button className="btn" onClick={() => setM({ kind: 'type' })}><Plus size={15} />Add reason</button></div>
        <p className="small muted" style={{ marginBottom: 8 }}>What employees choose when they ask for leave or extra leave. All reasons share the pool above.</p>
        <div className="chips">{types.data?.length ? types.data.map(t => <span key={t.id} className="chip row" style={{ gap: 4 }}>{t.name}
          <button className="icon-btn" title="Rename" onClick={() => setM({ kind: 'type', ...t })}><Pencil size={12} /></button>
          <button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={async () => { if (!confirm(`Delete "${t.name}"?`)) return; try { await api(`/leave/types/${t.id}`, { method: 'DELETE' }); types.reload(); } catch (e: any) { toast(e.message, true); } }}><Trash2 size={12} /></button></span>) : <Empty text="No reasons yet" />}</div>
      </div></>}
    {tab === 'reports' && <LeaveReports />}
    {tab === 'holidays' && <HolidaysTab />}
    {dash && <LeaveDashboard employee={dash} onClose={() => setDash(null)} />}
    {m && <Modal title={m.kind === 'type' ? (m.id ? 'Rename reason' : 'Add leave reason') : m.id ? 'Edit holiday' : 'Add holiday'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Cancel</button><button className="btn primary" disabled={!m.name || (m.kind === 'holiday' && !m.date)} onClick={save}>Save</button></>}>
      <div className="form"><Field label="Name"><input className="input" value={m.name || ''} placeholder={m.kind === 'type' ? 'e.g. Sick Leave' : ''} onChange={e => setM({ ...m, name: e.target.value })} /></Field>
        {m.kind === 'holiday' && <Field label="Date"><input className="input" type="date" value={m.date || ''} onChange={e => setM({ ...m, date: e.target.value })} /></Field>}</div>
    </Modal>}
    {editL && <LeaveEditModal employee={editL} onClose={() => setEditL(null)} onSaved={() => { balances.reload(); mrep.reload(); }} onPolicy={() => { setEmpPol(editL); setEditL(null); }} />}
    {setBal && <SetBalanceModal employee={setBal} onClose={() => setSetBal(null)} onSaved={balances.reload} />}
    {polM && <PolicyModal policy={polM} onClose={() => setPolM(null)} onSaved={reloadAll} />}
    {adj && <AdjustModal employee={adj} year={year} onClose={() => setAdj(null)} onSaved={balances.reload} />}
    {ledger && <LedgerModal employee={ledger} year={year} onClose={() => setLedger(null)} />}
    {empPol && <EmployeePolicyModal employee={empPol} onClose={() => setEmpPol(null)} onSaved={reloadAll} />}
    {edit && <LeaveRequestEdit rows={edit} onClose={() => setEdit(null)} onDone={() => { reqs.reload(); balances.reload(); mrep.reload(); }} />}
    {dec && <Modal title={`${dec.status === 'APPROVED' ? 'Approve' : 'Reject'} ${KIND_LABEL[dec.r.kind].toLowerCase()}`} onClose={() => setDec(null)} footer={<><button className="btn" onClick={() => setDec(null)}>Cancel</button><button className={`btn ${dec.status === 'APPROVED' ? 'primary' : 'danger'}`} onClick={decide}>{dec.status === 'APPROVED' ? 'Approve' : 'Reject'}</button></>}>
      <p style={{ marginBottom: 8 }}><b>{dec.r.employee.name}</b>: {KIND_LABEL[dec.r.kind]}{dec.r.leaveType ? ` (${dec.r.leaveType.name})` : ''}, {n2((dec.r.groupId ? (reqs.data || []).filter(x => x.groupId === dec.r.groupId) : [dec.r]).reduce((t: number, x: any) => t + reqDays(x).length * partWeight(x), 0))} day(s).</p>
      {dec.r.groupId ? <>{(reqs.data || []).filter(x => x.groupId === dec.r.groupId).map(x => <div key={x.id} className="row small" style={{ gap: 8, marginBottom: 4 }}><b style={{ minWidth: 210 }}>{partLabel(x) || `Full day${x.time ? ` ${timeLabel(x.time)}` : ''}`}</b><DayChips r={{ ...x, half: null }} /></div>)}<p className="small muted">Asked for together: your answer is for all of these dates.</p></> : <DayChips r={dec.r} />}
      {dec.r.reason && <p className="small" style={{ marginTop: 8 }}>Reason: "{dec.r.reason}"</p>}
      {dec.status === 'APPROVED' && dec.r.kind === 'LEAVE' && <p className="small muted" style={{ margin: '8px 0' }}>Paid and loss-of-pay days are worked out again with the balance at approval time.</p>}
      {dec.status === 'APPROVED' && dec.r.kind === 'WFH' && <p className="small muted" style={{ margin: '8px 0' }}>These days count as work from home, not as leave or absence.</p>}
      {dec.status === 'APPROVED' && dec.r.kind === 'EXTRA' && <div style={{ margin: '10px 0' }}>
        <label className="row small"><input type="radio" checked={dec.extraPaid === true} onChange={() => setDec({ ...dec, extraPaid: true })} /><b>Paid</b>: granted on top of the balance (the pool is not reduced)</label>
        <label className="row small" style={{ marginTop: 4 }}><input type="radio" checked={dec.extraPaid === false} onChange={() => setDec({ ...dec, extraPaid: false })} /><b>Loss of pay</b>: allowed, but unpaid</label>
      </div>}
      <textarea className="input" rows={3} style={{ marginTop: 8 }} placeholder="Note to the employee (optional)" value={dec.note || ''} onChange={e => setDec({ ...dec, note: e.target.value })} />
    </Modal>}
  </>);
}

/** Leave report for every employee, for a month or the whole year, with CSV (Excel) export. */
function LeaveReports() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear()); const [month, setMonth] = useState(now.getMonth() + 1);
  const { data: raw, loading } = useApi<any[]>(`/leave/report?year=${year}&month=${month}`, [year, month]);
  const data = raw?.map(r => ({ ...r, closing: r.lopDays > 0 ? -r.lopDays : r.closing })); // as on the balances tab and in the app
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cols: [string, string][] = month ? [['employeeCode', 'ID'], ['name', 'Employee'], ['department', 'Department'], ['opening', 'From last month'], ['credited', 'Credited'], ['adjusted', 'Adjusted'], ['used', 'Used'], ['lopDays', 'Loss of pay'], ['extraPaid', 'Extra (paid)'], ['wfh', 'WFH'], ['closing', 'Closing'], ['remainingYear', 'Left this year']]
    : [['employeeCode', 'ID'], ['name', 'Employee'], ['department', 'Department'], ['credited', 'Credited'], ['adjusted', 'Adjusted'], ['used', 'Used'], ['lopDays', 'Loss of pay'], ['extraPaid', 'Extra (paid)'], ['wfh', 'WFH'], ['remainingYear', 'Left this year']];
  function csv() {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const text = [cols.map(c => esc(c[1])).join(','), ...(data || []).map(r => cols.map(c => esc(r[c[0]])).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = `leave-${year}${month ? '-' + String(month).padStart(2, '0') : ''}.csv`; a.click();
  }
  return <>
    <div className="filters">
      <select className="input" value={month} onChange={e => setMonth(+e.target.value)}><option value={0}>Whole year</option>{MON.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
      <select className="input" value={year} onChange={e => setYear(+e.target.value)}>{[0, 1, 2].map(k => now.getFullYear() - k).map(y => <option key={y}>{y}</option>)}</select>
      <button className="btn" disabled={!data?.length} onClick={csv}>Export to Excel (CSV)</button>
      <span className="small muted">Credited = monthly credits plus admin adjustments. Only approved leave is counted.</span>
    </div>
    <div className="table-wrap"><table><thead><tr>{cols.map(c => <th key={c[0]}>{c[1]}</th>)}</tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={cols.length} /> : data?.length ? data.map(r => <tr key={r.employeeId}>{cols.map(c => <td key={c[0]} style={c[0] === 'lopDays' && r.lopDays ? { color: 'var(--danger)' } : c[0] === 'closing' || c[0] === 'remainingYear' ? { fontWeight: 600 } : undefined}>{typeof r[c[0]] === 'number' ? n2(r[c[0]]) : r[c[0]] || '–'}</td>)}</tr>) : <tr><td colSpan={cols.length}><Empty text="No employees" /></td></tr>}</tbody></table></div>
  </>;
}
