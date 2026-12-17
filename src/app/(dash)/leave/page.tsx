'use client';
import { useEffect, useState } from 'react';
import { Check, X, Plus, Trash2, Pencil, Save } from 'lucide-react';
import { api, fmtDate, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';
import { DayChips, SetBalanceModal, EmployeePolicyModal, KindBadge, KIND_LABEL, PolicyFields, n2, policyBody, reqDays } from '@/components/leave';

export default function Leave() {
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'types' | 'holidays' | 'reports'>('requests'); const [status, setStatus] = useState('PENDING');
  const [emp, setEmp] = useState(''); const [kind, setKind] = useState('');
  const reqs = useApi<any[]>(`/leave/requests?status=${status}${emp ? `&employeeId=${emp}` : ''}${kind ? `&kind=${kind}` : ''}`, [status, emp, kind]);
  const types = useApi<any[]>('/leave/types'); const hols = useApi<any[]>('/leave/holidays'); const emps = useApi<any[]>('/employees');
  const policy = useApi<any>('/leave/policy'); const balances = useApi<any[]>('/leave/balances');
  const [pol, setPol] = useState<any>(null);
  const [m, setM] = useState<any>(null); const [dec, setDec] = useState<any>(null); const [empPol, setEmpPol] = useState<any>(null); const [setBal, setSetBal] = useState<any>(null);
  useEffect(() => { if (policy.data) setPol({ ...policy.data }); }, [policy.data]);

  async function decide() {
    try { await api(`/leave/requests/${dec.r.id}`, { method: 'PATCH', json: { status: dec.status, note: dec.note || undefined, extraPaid: dec.r.kind === 'EXTRA' && dec.status === 'APPROVED' ? dec.extraPaid : undefined } }); toast(`${KIND_LABEL[dec.r.kind]} ${dec.status.toLowerCase()}`); setDec(null); reqs.reload(); balances.reload(); window.dispatchEvent(new Event('rva-devices')); } catch (e: any) { toast(e.message, true); }
  }
  async function savePolicy() {
    try { await api('/leave/policy', { method: 'PUT', json: { ...policyBody(pol), absentUsesLeave: !!pol.absentUsesLeave } }); toast('Leave policy saved. Balances use it from now on.'); policy.reload(); balances.reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function save() {
    try {
      if (m.kind === 'type') { await api(m.id ? `/leave/types/${m.id}` : '/leave/types', { method: m.id ? 'PATCH' : 'POST', json: { name: m.name } }); types.reload(); }
      else { await api('/leave/holidays', { method: 'POST', json: { name: m.name, date: m.date } }); hols.reload(); }
      setM(null); toast('Saved');
    } catch (e: any) { toast(e.message, true); }
  }
  const year = new Date().getFullYear();
  const empById = Object.fromEntries((emps.data || []).map(e => [e.id, e]));
  const custom = (balances.data || []).filter(b => b.custom);

  return (<>
    <div className="page-head"><h1>Leave Management</h1>
      <div className="tabs">{[['requests', 'Requests'], ['types', 'Leave policy'], ['reports', 'Reports'], ['holidays', 'Holidays']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k as any)}>{l}</button>)}</div></div>
    {tab === 'requests' && <>
      <div className="filters"><select className="input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option><option value="">All</option></select>
        <select className="input" value={kind} onChange={e => setKind(e.target.value)}><option value="">All requests</option><option value="LEAVE">Leave</option><option value="EXTRA">Extra leave</option><option value="WFH">Work from home</option></select>
        <select className="input" value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees (history)</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        <span className="small muted">Red days are loss of pay.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Request</th><th>Days</th><th>Paid / LOP</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>{reqs.loading && !reqs.data ? <SkeletonRows cols={7} /> : reqs.data?.length ? reqs.data.map(r => <tr key={r.id}><td><b style={{ fontWeight: 500 }}>{r.employee.name}</b> <span className="muted small">{r.employee.employeeCode}</span><div className="small muted">{fmtDT(r.createdAt)}</div></td>
          <td><KindBadge r={r} />{r.leaveType && <div className="small">{r.leaveType.name}</div>}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 260 }}><DayChips r={r} /></td>
          <td>{r.kind === 'WFH' ? '–' : r.status === 'PENDING' && r.kind === 'EXTRA' ? <span className="muted small">You decide</span> : <>{r.paidDays} paid{r.lopDays > 0 && <> · <span className="lop">{r.lopDays} LOP</span></>}</>}</td>
          <td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{r.reason || '–'}{r.adminNote && <div className="small muted">Your note: {r.adminNote}</div>}</td><td><Badge v={r.status} /></td>
          <td>{r.status === 'APPROVED' && <button className="btn sm" title="Cancel this leave; the days go back to the balance" onClick={async () => { const note = prompt(`Cancel ${r.employee.name}'s ${KIND_LABEL[r.kind].toLowerCase()}? The days go back to their balance.\n\nNote to the employee (optional):`); if (note === null) return; try { await api(`/leave/requests/${r.id}/cancel`, { method: 'POST', json: { note: note || undefined } }); toast('Leave cancelled, days given back'); reqs.reload(); balances.reload(); } catch (e: any) { toast(e.message, true); } }}><X size={13} />Cancel</button>}{r.status === 'PENDING' && <div className="row" style={{ gap: 4 }}><button className="btn sm" onClick={() => setDec({ r, status: 'APPROVED', extraPaid: true })}><Check size={13} />Approve</button><button className="btn sm danger" onClick={() => setDec({ r, status: 'REJECTED' })}><X size={13} />Reject</button></div>}</td></tr>) : <tr><td colSpan={7}><Empty text="No requests" /></td></tr>}</tbody></table></div>
    </>}
    {tab === 'types' && <>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h2>Company leave pool</h2><button className="btn primary" disabled={!pol} onClick={savePolicy}><Save size={15} />Save policy</button></div>
        <p className="small muted" style={{ marginBottom: 10 }}>Every employee gets one pool of leave a year. It builds up month by month (from the joining month); an employee can use what has built up. Casual, sick and other leave all come out of this pool. Change it for one employee with <b>Edit</b> below or from their profile.</p>
        {!pol ? <div className="sk" /> : <>
          <PolicyFields p={pol} set={setPol} />
          <label className="row small" style={{ marginTop: 10 }}><input type="checkbox" checked={!!pol.absentUsesLeave} onChange={e => setPol({ ...pol, absentUsesLeave: e.target.checked })} />Absent days use one leave from the pool when the month still has one; otherwise they are loss of pay.</label>
        </>}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-head"><h2>Employee balances {year}</h2><span className="small muted">{custom.length} with their own policy</span></div>
        <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Policy</th><th>This year's total</th><th>Used</th><th>Left this year</th><th>Left this month</th><th></th></tr></thead>
          <tbody>{balances.loading && !balances.data ? <SkeletonRows cols={7} rows={3} /> : balances.data?.length ? balances.data.filter(b => empById[b.employeeId]).map(b => <tr key={b.employeeId}><td><b style={{ fontWeight: 500 }}>{empById[b.employeeId].name}</b> <span className="muted small">{empById[b.employeeId].employeeCode}</span></td>
            <td>{b.custom ? <span className="badge b-LEAVE">Custom: {b.yearly}/yr, {b.monthly}/mo</span> : <span className="muted small">Company</span>}</td><td>{n2(b.entitled)}{b.entitled < b.yearly && <span className="small muted" title="Joined this year: leave builds up from the joining month"> of {b.yearly} (joined this year)</span>}</td><td>{n2(b.used)}</td><td><b>{n2(b.remainingYear)}</b></td><td><b>{n2(b.remainingThisMonth)}</b></td>
            <td><div className="row" style={{ gap: 4 }}><button className="btn sm" title="Set taken / remaining as it is today" onClick={() => setSetBal(empById[b.employeeId])}>Set balance</button><button className="icon-btn" title="Edit this employee's leave policy" onClick={() => setEmpPol(empById[b.employeeId])}><Pencil size={15} /></button></div></td></tr>) : <tr><td colSpan={7}><Empty text="No employees" /></td></tr>}</tbody></table></div>
      </div>

      <div className="card">
        <div className="card-head"><h2>Leave reasons</h2><button className="btn" onClick={() => setM({ kind: 'type' })}><Plus size={15} />Add reason</button></div>
        <p className="small muted" style={{ marginBottom: 8 }}>What employees choose when they ask for leave or extra leave. All reasons share the pool above.</p>
        <div className="chips">{types.data?.length ? types.data.map(t => <span key={t.id} className="chip row" style={{ gap: 4 }}>{t.name}
          <button className="icon-btn" title="Rename" onClick={() => setM({ kind: 'type', ...t })}><Pencil size={12} /></button>
          <button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={async () => { if (!confirm(`Delete "${t.name}"?`)) return; try { await api(`/leave/types/${t.id}`, { method: 'DELETE' }); types.reload(); } catch (e: any) { toast(e.message, true); } }}><Trash2 size={12} /></button></span>) : <Empty text="No reasons yet" />}</div>
      </div></>}
    {tab === 'reports' && <LeaveReports />}
    {tab === 'holidays' && <><div className="row" style={{ marginBottom: 10 }}><button className="btn primary" onClick={() => setM({ kind: 'holiday' })}><Plus size={15} />Add holiday</button><span className="muted small">{hols.data?.length ?? 0} holidays in {year}. Holidays and weekly offs are not counted as leave. Employees see this list in the app.</span></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Holiday</th><th></th></tr></thead><tbody>{hols.data?.length ? hols.data.map(h => <tr key={h.id}><td>{fmtDate(h.date)}</td><td>{h.name}</td><td><button className="icon-btn" onClick={async () => { await api(`/leave/holidays/${h.id}`, { method: 'DELETE' }); hols.reload(); }}><Trash2 size={15} /></button></td></tr>) : <tr><td colSpan={3}><Empty text="No holidays configured" /></td></tr>}</tbody></table></div></>}
    {m && <Modal title={m.kind === 'type' ? (m.id ? 'Rename reason' : 'Add leave reason') : 'Add holiday'} onClose={() => setM(null)} footer={<><button className="btn" onClick={() => setM(null)}>Cancel</button><button className="btn primary" disabled={!m.name || (m.kind === 'holiday' && !m.date)} onClick={save}>Save</button></>}>
      <div className="form"><Field label="Name"><input className="input" value={m.name || ''} placeholder={m.kind === 'type' ? 'e.g. Sick Leave' : ''} onChange={e => setM({ ...m, name: e.target.value })} /></Field>
        {m.kind === 'holiday' && <Field label="Date"><input className="input" type="date" value={m.date || ''} onChange={e => setM({ ...m, date: e.target.value })} /></Field>}</div>
    </Modal>}
    {setBal && <SetBalanceModal employee={setBal} onClose={() => setSetBal(null)} onSaved={balances.reload} />}
    {empPol && <EmployeePolicyModal employee={empPol} onClose={() => setEmpPol(null)} onSaved={balances.reload} />}
    {dec && <Modal title={`${dec.status === 'APPROVED' ? 'Approve' : 'Reject'} ${KIND_LABEL[dec.r.kind].toLowerCase()}`} onClose={() => setDec(null)} footer={<><button className="btn" onClick={() => setDec(null)}>Cancel</button><button className={`btn ${dec.status === 'APPROVED' ? 'primary' : 'danger'}`} onClick={decide}>{dec.status === 'APPROVED' ? 'Approve' : 'Reject'}</button></>}>
      <p style={{ marginBottom: 8 }}><b>{dec.r.employee.name}</b>: {KIND_LABEL[dec.r.kind]}{dec.r.leaveType ? ` (${dec.r.leaveType.name})` : ''}, {reqDays(dec.r).length} day(s).</p>
      <DayChips r={dec.r} />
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
  const { data, loading } = useApi<any[]>(`/leave/report?year=${year}&month=${month}`, [year, month]);
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cols: [string, string][] = month ? [['employeeCode', 'ID'], ['name', 'Employee'], ['department', 'Department'], ['opening', 'Opening'], ['credited', 'Credited'], ['adjusted', 'Adjusted'], ['used', 'Used'], ['lop', 'Loss of pay'], ['extraPaid', 'Extra (paid)'], ['wfh', 'WFH'], ['closing', 'Closing'], ['remainingYear', 'Left this year']]
    : [['employeeCode', 'ID'], ['name', 'Employee'], ['department', 'Department'], ['credited', 'Credited'], ['adjusted', 'Adjusted'], ['used', 'Used'], ['lop', 'Loss of pay'], ['extraPaid', 'Extra (paid)'], ['wfh', 'WFH'], ['remainingYear', 'Left this year']];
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
      <tbody>{loading && !data ? <SkeletonRows cols={cols.length} /> : data?.length ? data.map(r => <tr key={r.employeeId}>{cols.map(c => <td key={c[0]} style={c[0] === 'lop' && r.lop ? { color: 'var(--danger)' } : c[0] === 'closing' || c[0] === 'remainingYear' ? { fontWeight: 600 } : undefined}>{typeof r[c[0]] === 'number' ? n2(r[c[0]]) : r[c[0]] || '–'}</td>)}</tr>) : <tr><td colSpan={cols.length}><Empty text="No employees" /></td></tr>}</tbody></table></div>
  </>;
}
