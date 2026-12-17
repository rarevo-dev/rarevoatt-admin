'use client';
import { useState } from 'react';
import { MapPin, Smartphone, Globe, LogOut, Check, X, Fingerprint } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Empty, Modal, SkeletonRows, useToast, EmpLink } from '@/components/ui';

export const mapUrl = (lat: number, lng: number) => `https://maps.google.com/?q=${lat},${lng}`;

/** A clickable map link for a location, or a dash. */
export function Loc({ lat, lng, label }: { lat?: number | null; lng?: number | null; label?: string }) {
  if (lat == null || lng == null) return <span className="muted">–</span>;
  return <a className="maplink" href={mapUrl(lat, lng)} target="_blank" rel="noreferrer" title={`${lat.toFixed(5)}, ${lng.toFixed(5)}`}><MapPin size={12} />{label || 'Open map'}</a>;
}

export const deviceName = (d: any) => [d?.model || (d?.platform === 'WEB' ? 'Web browser' : d?.platform === 'IOS' ? 'iPhone' : d?.platform ? 'Android phone' : ''), d?.os].filter(Boolean).join(', ') || '–';

export function DeviceIcon({ platform }: { platform?: string }) {
  return platform === 'WEB' ? <Globe size={14} /> : <Smartphone size={14} />;
}

export const ACTION: Record<string, [string, string]> = {
  NEW_DEVICE: ['First login on new device', '#2F7FC1'],
  LOGIN: ['Logged in', '#16845B'],
  LOGOUT: ['Logged out', '#77817A'],
  BLOCKED: ['Login blocked', '#DC5555'],
  LOGOUT_REQUEST: ['Sent login request to admin', '#C0782B'],
  ADMIN_LOGOUT: ['Logged out by admin', '#7A5AF8'],
};
export const ActionBadge = ({ a }: { a: string }) => { const [l, c] = ACTION[a] || [a, '#77817A']; return <span className="badge" style={{ background: c + '1A', color: c }}>{l}</span>; };

/** Log out an employee's device, with an optional note sent to the employee. */
/** Without deviceRowId: logs out every device of the employee. With it: only that device. */
export function LogoutButton({ employee, onDone, small, deviceRowId, deviceLabel }: { employee: { id: string; name: string }; onDone: () => void; small?: boolean; deviceRowId?: string; deviceLabel?: string }) {
  const toast = useToast(); const [open, setOpen] = useState(false); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await api(deviceRowId ? `/employees/${employee.id}/devices/${deviceRowId}/logout` : `/employees/${employee.id}/devices/logout`, { method: 'POST', json: { note: note || undefined } }); toast(deviceRowId ? `${employee.name} logged out of ${deviceLabel || 'that device'}.` : `${employee.name} logged out of all devices.`); setOpen(false); setNote(''); onDone(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  return <>
    <button className={`btn${small ? ' sm' : ''} danger`} onClick={() => setOpen(true)}><LogOut size={14} />{deviceRowId ? 'Log out this device' : 'Log out all devices'}</button>
    {open && <Modal title={`Log out ${employee.name}`} onClose={() => setOpen(false)} footer={<><button className="btn" onClick={() => setOpen(false)}>Cancel</button><button className="btn primary" disabled={busy} onClick={go}>Log out</button></>}>
      <p style={{ marginBottom: 10 }}>{deviceRowId ? <>Only <b>{deviceLabel || 'this device'}</b> is signed out. The app there stops working at once.</> : 'Every device of this employee is signed out and they can log in on another device.'}</p>
      <textarea className="input" rows={3} placeholder="Note for the employee (optional)" value={note} onChange={e => setNote(e.target.value)} />
    </Modal>}
  </>;
}

/** Approve (logs out the other device) or reject a device change request, with a note. */
export function RequestActions({ r, onDone }: { r: any; onDone: () => void }) {
  const toast = useToast(); const [mode, setMode] = useState<'APPROVED' | 'REJECTED' | null>(null); const [note, setNote] = useState('');
  async function go() {
    try { await api(`/device-requests/${r.id}`, { method: 'PATCH', json: { status: mode, note: note || undefined } }); toast(mode === 'APPROVED' ? (r.kind === 'RELOGIN' ? 'Approved. They can log in on that device now.' : 'Approved. The other device is logged out.') : 'Request rejected'); setMode(null); onDone(); }
    catch (e: any) { toast(e.message, true); }
  }
  return <>
    <div className="row" style={{ gap: 6 }}><button className="btn sm primary" onClick={() => setMode('APPROVED')}><Check size={14} />Approve</button><button className="btn sm" onClick={() => setMode('REJECTED')}><X size={14} />Reject</button></div>
    {mode && <Modal title={mode === 'APPROVED' ? (r.kind === 'RELOGIN' ? 'Approve login' : 'Approve device change') : 'Reject request'} onClose={() => setMode(null)} footer={<><button className="btn" onClick={() => setMode(null)}>Cancel</button><button className="btn primary" onClick={go}>{mode === 'APPROVED' ? (r.kind === 'RELOGIN' ? 'Approve login' : 'Approve & log out other device') : 'Reject'}</button></>}>
      <p style={{ marginBottom: 10 }}>{mode === 'APPROVED' && r.kind === 'RELOGIN' ? <><b>{r.employee?.name}</b> logged out earlier and wants to log in again on <b>{r.model}</b>. Approving allows one login on that device.</> : mode === 'APPROVED' ? <>This logs <b>{r.employee?.name}</b> out of {r.employee?.devices?.[0] ? <b>{deviceName(r.employee.devices[0])}</b> : 'their current device'} so they can log in on <b>{r.model}</b>.</> : <>{r.employee?.name} stays logged in on their current device.</>}</p>
      <textarea className="input" rows={3} placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} />
    </Modal>}
  </>;
}

/** Devices, login history and requests for one employee (in the employee profile). */
export function EmployeeDevices({ employee }: { employee: { id: string; name: string } }) {
  const { data, loading, reload } = useApi<any>(`/employees/${employee.id}/devices`);
  const active = data?.devices?.find((d: any) => d.active);
  const pending = data?.requests?.filter((r: any) => r.status === 'PENDING') || [];
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
      <h3>Device & logins</h3>{data?.devices?.filter((d: any) => d.active).length > 1 && <LogoutButton small employee={employee} onDone={reload} />}
    </div>
    {loading && !data ? <div className="sk" /> : <>
      <div className="card" style={{ padding: 10, marginBottom: 10 }}>
        {active ? <div className="row" style={{ flexWrap: 'wrap' }}><DeviceIcon platform={active.platform} /><b>{deviceName(active)}</b><span className="badge b-PRESENT">Logged in</span>{active.faceIdSetUp && <span className="badge row" style={{ gap: 3 }}><Fingerprint size={11} />Face ID set up</span>}<span className="small muted">since {fmtDT(active.lastSeen)} · first used {fmtDT(active.firstSeen)}</span><Loc lat={active.firstLat} lng={active.firstLng} label="First login location" /><Loc lat={active.lastLat} lng={active.lastLng} label="Last location" /><span style={{ marginLeft: 'auto' }}><LogoutButton small employee={employee} deviceRowId={active.id} deviceLabel={deviceName(active)} onDone={reload} /></span></div>
          : <span className="muted">Not logged in on any device. They can log in on any phone.</span>}
      </div>
      {pending.map((r: any) => <div key={r.id} className="card" style={{ padding: 10, marginBottom: 10, borderColor: '#F0D9AE', background: '#FFFBF3' }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><div><b>Request:</b> log in on {r.model} · {fmtDT(r.createdAt)} <Loc lat={r.latitude} lng={r.longitude} />{r.note && <div className="small">"{r.note}"</div>}</div><RequestActions r={{ ...r, employee: { ...employee, devices: active ? [active] : [] } }} onDone={reload} /></div>
      </div>)}
      <div className="table-wrap" style={{ maxHeight: 300, overflow: 'auto' }}><table><thead><tr><th>When</th><th>What</th><th>Device</th><th>Location</th><th>Note</th></tr></thead>
        <tbody>{data?.events?.length ? data.events.map((e: any) => <tr key={e.id}><td>{fmtDT(e.at)}</td><td><ActionBadge a={e.action} /></td><td><span className="row" style={{ gap: 5 }}><DeviceIcon platform={e.platform} />{e.model || '–'}</span></td><td><Loc lat={e.latitude} lng={e.longitude} /></td><td className="small">{e.note || '–'}</td></tr>)
          : <tr><td colSpan={5}><Empty text="No logins yet" /></td></tr>}</tbody></table></div>
    </>}
  </div>;
}

/** Whole-company view: pending requests, who is logged in where, and recent activity. */
export function DevicesPage() {
  const reqs = useApi<any[]>('/device-requests?status=PENDING');
  const act = useApi<any[]>('/devices/active');
  const ev = useApi<any[]>('/device-events?take=300');
  const [q, setQ] = useState('');
  const reload = () => { reqs.reload(); act.reload(); ev.reload(); window.dispatchEvent(new Event('rva-devices')); };
  const match = (e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q.toLowerCase());
  return <>
    <div className="page-head"><div><h1>Devices & Logins</h1><div className="muted small">Each Employee ID can be logged in on one device at a time (app or web app). After a logout, logging in again needs your approval.</div></div>
      <input className="input" style={{ width: 240 }} placeholder="Search employee" value={q} onChange={e => setQ(e.target.value)} /></div>

    <div className="card" style={{ marginBottom: 14 }}><div className="card-head"><h2>Login & device requests {reqs.data?.length ? <span className="badge b-PENDING">{reqs.data.length} waiting</span> : null}</h2></div>
      {reqs.loading && !reqs.data ? <div className="sk" /> : reqs.data?.length ? <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Request</th><th>Logged in on</th><th>Wants to use</th><th>Requested</th><th>Where</th><th>Note</th><th></th></tr></thead>
        <tbody>{reqs.data.filter(r => match(r.employee)).map(r => <tr key={r.id}><td><b><EmpLink id={r.employeeId ?? r.employee?.id} name={r.employee.name} /></b><div className="small muted">{r.employee.employeeCode}</div></td><td><span className={`badge b-${r.kind === 'RELOGIN' ? 'LATE' : 'PENDING'}`}>{r.kind === 'RELOGIN' ? 'Login again' : 'Change device'}</span></td><td>{r.employee.devices?.[0] ? deviceName(r.employee.devices[0]) : <span className="muted">No device</span>}</td><td><span className="row" style={{ gap: 5 }}><DeviceIcon platform={r.platform} />{r.model}</span></td><td>{fmtDT(r.createdAt)}</td><td><Loc lat={r.latitude} lng={r.longitude} /></td><td style={{ whiteSpace: 'normal', maxWidth: 260 }}>{r.note || '–'}</td><td><RequestActions r={r} onDone={reload} /></td></tr>)}</tbody></table></div>
        : <Empty text="No requests waiting" />}
    </div>

    <div className="card" style={{ marginBottom: 14 }}><div className="card-head"><h2>Logged-in devices</h2><span className="muted small">{act.data?.length ?? 0} devices</span></div>
      <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Device</th><th>App</th><th>Logged in since</th><th>First login location</th><th>Last location</th><th></th></tr></thead>
        <tbody>{act.loading && !act.data ? <SkeletonRows cols={7} rows={3} /> : act.data?.filter(d => match(d.employee)).length ? act.data.filter(d => match(d.employee)).map(d => <tr key={d.id}><td><b><EmpLink id={d.employeeId ?? d.employee?.id} name={d.employee.name} /></b><div className="small muted">{d.employee.employeeCode}</div></td><td><span className="row" style={{ gap: 5 }}><DeviceIcon platform={d.platform} />{deviceName(d)}</span>{d.faceIdSetUp && <div className="small muted row" style={{ gap: 3 }}><Fingerprint size={11} />Face ID set up</div>}</td><td>{d.platform === 'WEB' ? 'Web app' : 'Android app'}{d.appVersion ? ` ${d.appVersion}` : ''}</td><td>{fmtDT(d.lastSeen)}</td><td><Loc lat={d.firstLat} lng={d.firstLng} /></td><td><Loc lat={d.lastLat} lng={d.lastLng} /></td><td><LogoutButton small employee={d.employee} deviceRowId={d.id} deviceLabel={deviceName(d)} onDone={reload} /></td></tr>)
          : <tr><td colSpan={7}><Empty text="No one is logged in" /></td></tr>}</tbody></table></div>
    </div>

    <div className="card"><div className="card-head"><h2>Recent logins & logouts</h2></div>
      <div className="table-wrap"><table><thead><tr><th>When</th><th>Employee</th><th>What</th><th>Device</th><th>Location</th><th>IP</th><th>Note</th></tr></thead>
        <tbody>{ev.loading && !ev.data ? <SkeletonRows cols={7} rows={5} /> : ev.data?.filter(e => match(e.employee)).length ? ev.data.filter(e => match(e.employee)).map(e => <tr key={e.id}><td>{fmtDT(e.at)}</td><td><b><EmpLink id={e.employeeId ?? e.employee?.id} name={e.employee.name} /></b><div className="small muted">{e.employee.employeeCode}</div></td><td><ActionBadge a={e.action} /></td><td><span className="row" style={{ gap: 5 }}><DeviceIcon platform={e.platform} />{e.model || '–'}</span></td><td><Loc lat={e.latitude} lng={e.longitude} /></td><td className="small muted">{e.ip || '–'}</td><td className="small" style={{ whiteSpace: 'normal', maxWidth: 240 }}>{e.note || '–'}</td></tr>)
          : <tr><td colSpan={7}><Empty text="No activity yet" /></td></tr>}</tbody></table></div>
    </div>
  </>;
}
