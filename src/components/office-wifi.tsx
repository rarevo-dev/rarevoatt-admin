'use client';
import { useState } from 'react';
import { Wifi, Trash2, Plus, Smartphone } from 'lucide-react';
import { api, fmtDT } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useToast } from '@/components/ui';

/**
 * Office WiFi networks. On one of these, employees can check in without GPS (GPS still works too).
 * Router ID: read by the Android app. Public IP: the office internet address, checked by the server (works for the iPhone web app).
 */
export function OfficeWifi({ officeId, wifis, onChange }: { officeId: string; wifis: any[]; onChange: () => void }) {
  const toast = useToast();
  const seen = useApi<any[]>(`/offices/${officeId}/wifi/seen`);
  const [w, setW] = useState<any>({});
  async function myIp() {
    if (!confirm('Use this only while you are at the office, connected to the office WiFi.\n\nIf you are at home or on mobile data, anyone on that network could check in as "office WiFi".')) return;
    try { const r = await api<{ ip: string }>('/offices/my-ip'); setW((x: any) => ({ ...x, publicIp: r.ip })); toast('Filled with the internet IP you are on now'); } catch (e: any) { toast(e.message, true); }
  }
  async function add(body: any) {
    try { await api(`/offices/${officeId}/wifi`, { method: 'POST', json: body }); setW({}); toast('WiFi added'); onChange(); seen.reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function remove(id: string) {
    if (!confirm('Remove this WiFi? Employees on it will need GPS to check in.')) return;
    try { await api(`/offices/${officeId}/wifi/${id}`, { method: 'DELETE' }); toast('WiFi removed'); onChange(); seen.reload(); } catch (e: any) { toast(e.message, true); }
  }
  return (<div className="full">
    <div className="row" style={{ gap: 6, fontWeight: 500, marginBottom: 4 }}><Wifi size={15} />Office WiFi</div>
    <p className="small muted" style={{ margin: '0 0 8px' }}>Employees on these networks can check in even if GPS is off or inaccurate. GPS inside the office area still works too.
      The <b>public IP</b> works for the iPhone web app (needs a fixed IP from your internet provider); the <b>router ID</b> works for the Android app, also without internet.</p>
    {wifis.length > 0 && <div className="table-wrap" style={{ marginBottom: 8 }}><table><thead><tr><th>Name</th><th>Router ID</th><th>Public IP</th><th></th></tr></thead><tbody>
      {wifis.map(x => <tr key={x.id}><td>{x.label}{x.ssid && x.ssid !== x.label ? <span className="muted"> ({x.ssid})</span> : null}</td><td>{x.bssid || '–'}</td><td>{x.publicIp || '–'}</td>
        <td><button className="icon-btn" title="Remove" style={{ color: 'var(--danger)' }} onClick={() => remove(x.id)}><Trash2 size={15} /></button></td></tr>)}
    </tbody></table></div>}
    {!!seen.data?.length && <div style={{ marginBottom: 8 }}>
      <div className="row small" style={{ gap: 6, fontWeight: 500, marginBottom: 4 }}><Smartphone size={14} />Seen from employees' phones inside the office</div>
      <div className="table-wrap"><table><thead><tr><th>WiFi</th><th>Router ID</th><th>Public IP</th><th>Last seen</th><th></th></tr></thead><tbody>
        {seen.data.map(s => <tr key={s.id}><td>{s.ssid || '–'}</td><td>{s.bssid || '–'}</td><td>{s.publicIp || '–'}</td><td className="small">{fmtDT(s.seenAt)}{s.employeeName ? ` · ${s.employeeName}` : ''}{s.count > 1 ? ` · ${s.count}×` : ''}</td>
          <td><button className="btn sm" type="button" onClick={() => add({ label: s.ssid || 'Office WiFi', ssid: s.ssid, bssid: s.bssid, publicIp: s.publicIp })}><Plus size={13} />Add</button></td></tr>)}
      </tbody></table></div>
    </div>}
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      <input className="input" style={{ flex: '1 1 140px' }} placeholder="WiFi name (e.g. Rarevo-Office)" value={w.ssid || ''} onChange={e => setW({ ...w, ssid: e.target.value, label: e.target.value })} />
      <input className="input" style={{ flex: '1 1 160px' }} placeholder="Router ID aa:bb:cc:dd:ee:ff" value={w.bssid || ''} onChange={e => setW({ ...w, bssid: e.target.value })} />
      <input className="input" style={{ flex: '1 1 130px' }} placeholder="Public IP" value={w.publicIp || ''} onChange={e => setW({ ...w, publicIp: e.target.value })} />
      <button className="btn sm" type="button" onClick={myIp} title="Use when you are on the office WiFi">Use my current IP</button>
      <button className="btn sm primary" type="button" disabled={!w.bssid && !w.publicIp} onClick={() => add(w)}><Plus size={13} />Add</button>
    </div>
  </div>);
}
