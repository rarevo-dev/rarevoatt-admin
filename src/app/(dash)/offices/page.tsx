'use client';
import { useState } from 'react';
import { Plus, Pencil, Crosshair, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast } from '@/components/ui';
import { ZoneMap } from '@/components/zone-map';
import { OfficeWifi } from '@/components/office-wifi';
import { DetectionForm } from '@/components/detection-form';

const area = (g: any) => !g ? '–' : g.shape === 'SQUARE' ? `Square ${Math.round(g.eastM + g.westM)} × ${Math.round(g.northM + g.southM)} m` : `Circle ${g.radiusM} m`;

export default function Offices() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any[]>('/offices'); const emps = useApi<any[]>('/employees');
  const [o, setO] = useState<any>(null);
  const open = (x?: any) => setO(x ? { ...x, latitude: x.geofence?.latitude, longitude: x.geofence?.longitude, radiusM: x.geofence?.radiusM, shape: x.geofence?.shape || 'CIRCLE', northM: x.geofence?.northM ?? undefined, southM: x.geofence?.southM ?? undefined, eastM: x.geofence?.eastM ?? undefined, westM: x.geofence?.westM ?? undefined, rotationDeg: x.geofence?.rotationDeg || 0, employeeIds: emps.data?.filter(e => e.officeId === x.id).map(e => e.id) || [] } : { active: true, radiusM: 150, timezone: 'Asia/Kolkata', employeeIds: [] });
  async function save() {
    const lat = +o.latitude, lng = +o.longitude;
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return toast('Enter a valid latitude and longitude', true);
    try { await api(o.id ? `/offices/${o.id}` : '/offices', { method: o.id ? 'PATCH' : 'POST', json: { name: o.name, address: o.address, timezone: o.timezone, active: o.active, latitude: lat, longitude: lng, radiusM: +o.radiusM, shape: o.shape, northM: o.northM, southM: o.southM, eastM: o.eastM, westM: o.westM, rotationDeg: o.rotationDeg, detection: o.detection || {}, employeeIds: o.employeeIds } }); toast('Office saved'); setO(null); reload(); emps.reload(); } catch (e: any) { toast(e.message, true); }
  }
  const fromLink = (v: string) => {
    const m = v.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/[?&]q=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || v.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || v.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/);
    if (m) { setO((x: any) => ({ ...x, latitude: (+m[1]).toFixed(6), longitude: (+m[2]).toFixed(6) })); toast('Location filled from link'); }
    else if (v.trim()) toast('Could not read coordinates. In Google Maps, right-click the office and copy the numbers.', true);
  };
  const here = () => navigator.geolocation.getCurrentPosition(p => setO({ ...o, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) }), () => toast('Could not read location', true), { enableHighAccuracy: true });
  return (<>
    <div className="page-head"><div><h1>Office Location Settings</h1><div className="muted small">Draw the office area on the map. Check-in, breaks, check-out and extra hours use this area.</div></div><button className="btn primary" onClick={() => open()}><Plus size={15} />Add office</button></div>
    <div className="table-wrap"><table><thead><tr><th>Office</th><th>Address</th><th>Latitude</th><th>Longitude</th><th>Area</th><th>WiFi</th><th>Shifts</th><th>Employees</th><th>Status</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={10} /> : data?.length ? data.map(x => <tr key={x.id}><td style={{ fontWeight: 500 }}>{x.name}</td><td style={{ whiteSpace: 'normal', maxWidth: 240 }}>{x.address || '–'}</td><td>{x.geofence?.latitude ?? '–'}</td><td>{x.geofence?.longitude ?? '–'}</td><td>{area(x.geofence)}</td><td>{x.wifis?.length || '–'}</td><td>{x.shifts.map((s: any) => s.name).join(', ') || '–'}</td><td>{x._count.employees}</td><td><Badge v={x.active ? 'PRESENT' : 'ABSENT'} label={x.active ? 'Active' : 'Inactive'} /></td><td><div className="row" style={{ gap: 2 }}><button className="icon-btn" title="Edit" onClick={() => open(x)}><Pencil size={15} /></button><button className="icon-btn" title="Delete" style={{ color: 'var(--danger)' }} onClick={async () => {
          if (!confirm(`Delete office "${x.name}"?\n\n${x._count.employees} employee(s) will have no office until you assign another. Past attendance is kept. This cannot be undone.`)) return;
          try { await api(`/offices/${x.id}`, { method: 'DELETE' }); toast('Office deleted'); reload(); emps.reload(); } catch (e: any) { toast(e.message, true); }
        }}><Trash2 size={15} /></button></div></td></tr>) : <tr><td colSpan={10}><Empty text="No offices yet. Add your first office location." /></td></tr>}</tbody></table></div>
    {o && <Modal wide title={o.id ? 'Edit office' : 'Add office'} onClose={() => setO(null)} footer={<><button className="btn" onClick={() => setO(null)}>Cancel</button><button className="btn primary" disabled={!o.name || o.latitude === undefined || o.longitude === undefined} onClick={save}>Save</button></>}>
      <div className="form">
        <Field label="Office name"><input className="input" value={o.name || ''} onChange={e => setO({ ...o, name: e.target.value })} /></Field>
        <Field label="Status"><select className="input" value={String(o.active)} onChange={e => setO({ ...o, active: e.target.value === 'true' })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>
        <Field label="Office address" full><input className="input" value={o.address || ''} onChange={e => setO({ ...o, address: e.target.value })} /></Field>
        <Field label="Paste Google Maps link or coordinates" full><input className="input" placeholder="https://maps.google.com/...@17.385044,78.486671  or  17.385044, 78.486671" onPaste={e => setTimeout(() => fromLink((e.target as HTMLInputElement).value), 0)} onBlur={e => fromLink(e.target.value)} /></Field>
        <Field label="Latitude"><input className="input" inputMode="decimal" value={o.latitude ?? ''} onChange={e => setO({ ...o, latitude: e.target.value })} placeholder="17.385044" /></Field>
        <Field label="Longitude"><input className="input" inputMode="decimal" value={o.longitude ?? ''} onChange={e => setO({ ...o, longitude: e.target.value })} placeholder="78.486671" /></Field>
        <Field label="Timezone"><input className="input" value={o.timezone} onChange={e => setO({ ...o, timezone: e.target.value })} /></Field>
        <div className="full row" style={{ flexWrap: 'wrap' }}><button className="btn sm" type="button" onClick={here}><Crosshair size={13} />Use my current location (when you are at the office)</button></div>
        <div className="full"><ZoneMap value={o} onChange={v => setO((x: any) => ({ ...x, ...v }))} /></div>
        <DetectionForm value={o.detection} onChange={v => setO({ ...o, detection: v })} />
        {o.id ? <OfficeWifi officeId={o.id} wifis={data?.find(x => x.id === o.id)?.wifis || []} onChange={reload} /> : <p className="small muted full">Save the office first, then edit it to add office WiFi.</p>}
        <Field label="Assigned employees" full><div style={{ maxHeight: 180, overflow: 'auto', border: '1px solid var(--border)', borderRadius: 6, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 4 }}>
          {emps.data?.map(e => <label key={e.id} className="row small" style={{ gap: 6 }}><input type="checkbox" checked={o.employeeIds.includes(e.id)} onChange={ev => setO({ ...o, employeeIds: ev.target.checked ? [...o.employeeIds, e.id] : o.employeeIds.filter((x: string) => x !== e.id) })} />{e.name} <span className="muted">{e.employeeCode}</span></label>)}</div></Field>
        <p className="small muted full">Assign working shifts to this office from Shifts & Working Hours.</p>
      </div>
    </Modal>}
  </>);
}
