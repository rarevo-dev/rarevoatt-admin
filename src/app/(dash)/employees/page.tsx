'use client';
import { useState } from 'react';
import { Plus, Search, KeyRound, Pencil, Copy, Eye, Trash2, LayoutDashboard } from 'lucide-react';
import { api, fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Avatar, Badge, Field, Modal, SkeletonRows, Empty, useToast } from '@/components/ui';
import { DeviceIcon, EmployeeDevices, deviceName } from '@/components/devices';
import { LeaveOverview, n2, Bal } from '@/components/leave';
import { AdminAccess } from '@/components/admin-access';

/** Date in India of a stored moment; today for a new employee. */
const dayOf = (d?: string) => new Date((d ? +new Date(d) : Date.now()) + 5.5 * 3600e3).toISOString().slice(0, 10);

export default function Employees() {
  const toast = useToast();
  const [q, setQ] = useState({ search: '', departmentId: '', officeId: '', active: '', sort: 'createdAt:desc' });
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as any).toString();
  const { data, loading, reload } = useApi<any[]>(`/employees?${qs}`, [qs]);
  const bal = useApi<any[]>('/leave/balances');
  const balOf = (id: string) => bal.data?.find(b => b.employeeId === id);
  const deps = useApi<any[]>('/departments'); const offices = useApi<any[]>('/offices'); const shifts = useApi<any[]>('/shifts');
  const [sel, setSel] = useState<string[]>([]);
  async function setRole(role: 'OFFICE' | 'ANYWHERE') {
    try { const r = await api('/employees/bulk-role', { method: 'POST', json: { ids: sel, role } }); toast(`${r.updated} employee(s) set to ${role === 'OFFICE' ? 'Office' : 'No location'}`); setSel([]); reload(); } catch (x: any) { toast(x.message, true); }
  }
  const [edit, setEdit] = useState<any>(null); const [creds, setCreds] = useState<any>(null); const [view, setView] = useState<any>(null);
  const [newDep, setNewDep] = useState('');

  async function save() {
    try {
      const body = { name: edit.name, email: edit.email, phone: edit.phone, designation: edit.designation, departmentId: edit.departmentId || null, officeId: edit.officeId || null, shiftId: edit.shiftId || null, joinedOn: edit.joinedOn ?? dayOf(edit.joinedAt), birthDate: edit.birthOn ?? (edit.birthDate ? String(edit.birthDate).slice(0, 10) : ''), active: edit.active ?? true, ...(edit.id ? { anywhereAccess: !!edit.anywhereAccess } : {}) };
      if (edit.id) { await api(`/employees/${edit.id}`, { method: 'PATCH', json: body }); toast('Employee updated'); }
      else { const r = await api('/employees', { method: 'POST', json: body }); setCreds({ name: edit.name, ...r.credentials }); }
      setEdit(null); reload();
    } catch (e: any) { toast(e.message, true); }
  }
  async function reset(e: any) {
    if (!confirm(`Reset password for ${e.name}? Their current sessions will be signed out.`)) return;
    try { const r = await api(`/employees/${e.id}/reset-password`, { method: 'POST' }); setCreds({ name: e.name, ...r }); } catch (x: any) { toast(x.message, true); }
  }
  async function del(e: any) {
    if (!confirm(`Delete ${e.name} (${e.employeeCode}) permanently?\n\nAll their attendance records, selfies and leave history will be deleted too. This cannot be undone.\n\nTip: to keep their history, edit them and set Status to Inactive instead.`)) return;
    try { await api(`/employees/${e.id}`, { method: 'DELETE' }); toast(`${e.name} deleted`); reload(); } catch (x: any) { toast(x.message, true); }
  }
  async function addDep() { if (!newDep) return; const d = await api('/departments', { method: 'POST', json: { name: newDep } }); deps.reload(); setEdit({ ...edit, departmentId: d.id }); setNewDep(''); }

  return (<>
    <div className="page-head"><div><h1>Employees</h1><div className="muted small">{data?.length ?? 0} employees</div></div><button className="btn primary" onClick={() => setEdit({ active: true })}><Plus size={16} />Add employee</button></div>
    {sel.length > 0 && <div className="card row" style={{ marginBottom: 10, gap: 8, flexWrap: 'wrap', borderColor: 'var(--primary)', background: 'var(--primary-light)' }}>
      <b className="small">{sel.length} selected · Attendance role:</b>
      <button className="btn sm primary" onClick={() => setRole('OFFICE')}>Office (location / WiFi needed)</button>
      <button className="btn sm" onClick={() => setRole('ANYWHERE')}>No location (reminders at shift start / end)</button>
      <button className="btn sm" onClick={() => setSel([])}>Clear</button>
    </div>}
    <div className="filters">
      <div style={{ position: 'relative', minWidth: 240 }}><Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 32 }} placeholder="Search name, ID, email" value={q.search} onChange={e => setQ({ ...q, search: e.target.value })} /></div>
      <select className="input" value={q.departmentId} onChange={e => setQ({ ...q, departmentId: e.target.value })}><option value="">All departments</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      <select className="input" value={q.officeId} onChange={e => setQ({ ...q, officeId: e.target.value })}><option value="">All offices</option>{offices.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      <select className="input" value={q.active} onChange={e => setQ({ ...q, active: e.target.value })}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select>
      <select className="input" value={q.sort} onChange={e => setQ({ ...q, sort: e.target.value })}><option value="createdAt:desc">Newest</option><option value="name:asc">Name A–Z</option><option value="employeeCode:asc">Employee ID</option></select>
    </div>
    <div className="table-wrap"><table>
      <thead><tr><th style={{ width: 30 }}><input type="checkbox" checked={!!data?.length && sel.length === data.length} onChange={e => setSel(e.target.checked ? (data || []).map(x => x.id) : [])} /></th><th>Employee</th><th>ID</th><th>Department</th><th>Designation</th><th>Office</th><th>Shift</th><th title="Leave left this month / this year, of the yearly total">Leave left</th><th>Attendance role</th><th>Device</th><th>Status</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={12} /> : data?.length ? data.map(e => (
        <tr key={e.id}><td><input type="checkbox" checked={sel.includes(e.id)} onChange={x => setSel(s => x.target.checked ? [...s, e.id] : s.filter(i => i !== e.id))} /></td><td><div className="row"><Avatar name={e.name} src={e.photoUrl} /><div><a href={`/employees/${e.id}`} style={{ fontWeight: 500, color: "inherit", display: "block" }}>{e.name}</a><div className="small muted">{e.email || e.phone || ''}</div></div></div></td>
          <td>{e.employeeCode}</td><td>{e.department?.name || '–'}</td><td>{e.designation || '–'}</td><td>{e.office?.name || '–'}</td><td>{e.shift?.name || '–'}</td><td>{balOf(e.id) ? <span title={`Leave they can take now. Credited so far this year: ${n2(balOf(e.id).entitled)}, used: ${n2(balOf(e.id).used)}. ${n2(balOf(e.id).monthly)} is added every month, ${n2(balOf(e.id).yearly)} in a full year.${balOf(e.id).custom ? ' (own policy)' : ''}`}><b><Bal v={balOf(e.id).remainingYear} /></b> <span className="small">days left</span><div className="small muted">of {n2(balOf(e.id).yearly)} per year · +{n2(balOf(e.id).monthly)} each month</div></span> : <span className="muted">–</span>}</td><td>{e.anywhereAccess ? <span className="badge b-WFH" title="No location needed; reminded to check in at shift start and out at shift end">No location</span> : <span className="badge b-PRESENT" title="Office area or office WiFi needed">Office</span>}{e.adminAccount?.active && <div><span className="badge b-LEAVE" title="Can log in to the admin site" style={{ marginTop: 3 }}>Admin: {e.adminAccount.customRole?.name || e.adminAccount.role}</span></div>}</td><td>{e.devices?.[0] ? <span className="row" style={{ gap: 5 }} title={`Logged in since ${new Date(e.devices[0].lastSeen).toLocaleString('en-IN')}`}><DeviceIcon platform={e.devices[0].platform} />{deviceName(e.devices[0])}</span> : <span className="muted">Not logged in</span>}</td>
          <td><Badge v={e.active ? 'PRESENT' : 'ABSENT'} label={e.active ? 'Active' : 'Inactive'} /></td>
          <td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="View" onClick={() => setView(e)}><Eye size={15} /></button><a className="icon-btn" title="Full dashboard" href={`/employees/${e.id}`}><LayoutDashboard size={15} /></a><button className="icon-btn" title="Edit" onClick={() => setEdit(e)}><Pencil size={15} /></button><button className="icon-btn" title="Reset password" onClick={() => reset(e)}><KeyRound size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={() => del(e)}><Trash2 size={15} /></button></div></td></tr>
      )) : <tr><td colSpan={12}><Empty text="No employees yet. Add your first employee." /></td></tr>}</tbody>
    </table></div>

    {edit && <Modal title={edit.id ? 'Edit employee' : 'Add employee'} onClose={() => setEdit(null)} footer={<><button className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary" onClick={save} disabled={!edit.name}>{edit.id ? 'Save' : 'Create & generate login'}</button></>}>
      <div className="form">
        <Field label="Full name *"><input className="input" value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></Field>
        <Field label="Designation"><input className="input" value={edit.designation || ''} onChange={e => setEdit({ ...edit, designation: e.target.value })} /></Field>
        <Field label="Joining date"><input className="input" type="date" value={edit.joinedOn ?? dayOf(edit.joinedAt)} onChange={e => setEdit({ ...edit, joinedOn: e.target.value })} /><span className="small muted">Attendance, absence (LOP) and leave count from this day.</span></Field>
        <Field label="Date of birth"><input className="input" type="date" value={edit.birthOn ?? (edit.birthDate ? String(edit.birthDate).slice(0, 10) : '')} onChange={e => setEdit({ ...edit, birthOn: e.target.value })} /><span className="small muted">A birthday greeting appears in their app that day.</span></Field>
        <Field label="Email"><input className="input" type="email" value={edit.email || ''} onChange={e => setEdit({ ...edit, email: e.target.value })} /></Field>
        <Field label="Phone"><input className="input" value={edit.phone || ''} onChange={e => setEdit({ ...edit, phone: e.target.value })} /></Field>
        <Field label="Department"><select className="input" value={edit.departmentId || ''} onChange={e => setEdit({ ...edit, departmentId: e.target.value })}><option value="">—</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="New department"><div className="row"><input className="input" value={newDep} onChange={e => setNewDep(e.target.value)} placeholder="e.g. Sales" /><button className="btn" type="button" onClick={addDep}>Add</button></div></Field>
        <Field label="Office location"><select className="input" value={edit.officeId || ''} onChange={e => setEdit({ ...edit, officeId: e.target.value })}><option value="">—</option>{offices.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        <Field label="Working shift"><select className="input" value={edit.shiftId || ''} onChange={e => setEdit({ ...edit, shiftId: e.target.value })}><option value="">—</option>{shifts.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
        {edit.id && <label className="row small full" style={{ gap: 6, alignItems: 'flex-start' }}><input type="checkbox" checked={!!edit.anywhereAccess} onChange={e => setEdit({ ...edit, anywhereAccess: e.target.checked })} /><span><b>Check in from anywhere</b> (special access). No office area or WiFi needed; the app reminds them at shift start and they still confirm with fingerprint / Face ID / selfie. Breaks and leaving are not tracked.</span></label>}
        {edit.id && <Field label="Status"><select className="input" value={String(edit.active)} onChange={e => setEdit({ ...edit, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>}
      </div>
      {edit.id && <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}><AdminAccess compact employee={edit} onChanged={reload} /></div>}
      {!edit.id && <p className="small muted" style={{ marginTop: 12 }}>An Employee ID and a temporary password are generated automatically. The employee must change the password at first login.</p>}
    </Modal>}

    {creds && <Modal title="Login credentials" onClose={() => setCreds(null)} footer={<button className="btn primary" onClick={() => setCreds(null)}>Done</button>}>
      <p style={{ marginBottom: 10 }}>Share these with <b>{creds.name}</b> securely. The password is shown only once.</p>
      <div className="cred">Employee ID: {creds.employeeId}<br />Temporary password: {creds.temporaryPassword}</div>
      <button className="btn" style={{ marginTop: 10 }} onClick={() => { navigator.clipboard.writeText(`RarevoAtt login\nEmployee ID: ${creds.employeeId}\nTemporary password: ${creds.temporaryPassword}\nApp: ${location.origin}/download`); toast('Copied'); }}><Copy size={14} />Copy message</button>
    </Modal>}

    {view && <Profile emp={view} onClose={() => setView(null)} />}
  </>);
}

function Profile({ emp, onClose }: { emp: any; onClose: () => void }) {
  const hist = useApi<any[]>(`/attendance/records?range=month&employeeId=${emp.id}`);
  return <Modal wide title={emp.name} onClose={onClose}>
    <div className="row" style={{ marginBottom: 14 }}><Avatar name={emp.name} src={emp.photoUrl} /><div><div style={{ fontWeight: 600 }}>{emp.employeeCode} · {emp.designation || 'Employee'}</div><div className="small muted">{emp.department?.name || 'No department'} · {emp.office?.name || 'No office'} · {emp.shift?.name || 'No shift'}</div></div></div>
    <h3 style={{ marginBottom: 8 }}>This month's attendance</h3>
    <div className="table-wrap"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Worked</th><th>Break</th><th>Client visit</th><th>Extra hours</th><th>Late</th></tr></thead>
      <tbody>{hist.loading ? <SkeletonRows cols={9} rows={4} /> : hist.data?.length ? hist.data.map(r => <tr key={r.id}><td>{fmtDate(r.date)}</td><td><Badge v={r.status} />{r.leaveDeduct === 'LOP' && <span className="small lop"> LOP</span>}{r.leaveDeduct === 'LEAVE' && <span className="small muted"> leave used</span>}</td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtMin(r.workMinutes)}</td><td>{fmtMin(r.breakMinutes)}</td><td>{fmtMin(r.visitMinutes)}</td><td>{fmtMin(r.extraMinutes)}</td><td>{r.lateMinutes ? `${r.lateMinutes}m` : '–'}</td></tr>) : <tr><td colSpan={9}><Empty text="No records this month" /></td></tr>}</tbody></table></div>
    <a className="btn" style={{ marginTop: 10 }} href={`/calendar?employee=${emp.id}`}>Open calendar</a>
    <div style={{ marginTop: 18 }}><LeaveOverview employee={emp} /></div>
    <div style={{ marginTop: 18 }}><EmployeeDevices employee={emp} /></div>
  </Modal>;
}
