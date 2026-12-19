'use client';
import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Image as Img, Plus } from 'lucide-react';
import { api, download, fmtDate, fmtMin, fmtTime, photoUrl } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { Badge, Empty, Field, Modal, SkeletonRows, useToast, EmpLink } from '@/components/ui';
import { Corrections } from '@/components/corrections';
import { LateCovered } from '@/components/late-covered';
import { RecordFilters, emptyFilter, toQs } from '@/components/filters';

export default function Records() {
  const toast = useToast();
  const [f, setF] = useState(emptyFilter); const qs = toQs(f);
  const ready = f.range !== 'custom' || (f.from && f.to);
  const { data, loading, reload } = useApi<any[]>(ready ? `/attendance/records?${qs}` : null, [qs]);
  const { tick } = useLive(); useEffect(() => { if (tick) reload(); }, [tick]);
  const [photos, setPhotos] = useState<any>(null); const [manual, setManual] = useState<any>(null);
  const emps = useApi<any[]>('/employees');
  async function exp(fmt: 'xlsx' | 'pdf') { try { await download(`/reports/export?${qs}&format=${fmt}`, `attendance.${fmt}`); } catch (e: any) { toast(e.message, true); } }
  async function saveManual() {
    try { await api('/attendance/manual', { method: 'POST', json: { employeeId: manual.employeeId, type: manual.type, at: manual.at ? new Date(manual.at).toISOString() : undefined, note: manual.note } }); toast('Attendance recorded'); setManual(null); reload(); } catch (e: any) { toast(e.message, true); }
  }
  return (<>
    <div className="page-head"><div><h1>Attendance Records</h1><div className="muted small">{data?.length ?? 0} records</div></div>
      <div className="row"><button className="btn" onClick={() => setManual({ type: 'CHECK_IN' })}><Plus size={15} />Manual entry</button><button className="btn" onClick={() => exp('xlsx')}><FileSpreadsheet size={15} />Excel</button><button className="btn" onClick={() => exp('pdf')}><FileText size={15} />PDF</button></div></div>
    <Corrections onChanged={reload} />
    <LateCovered onChanged={reload} />
    <RecordFilters f={f} set={setF} />
    <div className="table-wrap"><table><thead><tr><th>Date</th><th>Employee</th><th>Department</th><th>Office</th><th>Check-in</th><th>Check-out</th><th>Worked</th><th>Break</th><th>Exits</th><th>Late</th><th>Status</th><th>Verification</th><th></th></tr></thead>
      <tbody>{loading && !data ? <SkeletonRows cols={13} /> : data?.length ? data.map(r => {
        const ph = r.events.filter((e: any) => e.photo && !e.photo.deleted);
        return <tr key={r.id}><td>{fmtDate(r.date)}</td><td><div style={{ fontWeight: 500 }}><EmpLink id={r.employeeId} name={r.employee.name} /></div><div className="small muted">{r.employee.employeeCode}</div></td><td>{r.employee.department?.name || '–'}</td><td>{r.office?.name || '–'}</td>
          <td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtMin(r.workMinutes)}</td><td title={r.extraBreakMinutes ? `${r.extraBreakMinutes} min over the allowed break` : ''}>{fmtMin(r.breakMinutes)}{r.extraBreakMinutes > 0 && <span className="small lop"> +{r.extraBreakMinutes}m</span>}</td><td>{r.exitCount ? `${r.exitCount}× · ${r.exitMinutes}m` : '–'}</td><td>{r.lateMinutes ? `${r.lateMinutes}m` : '–'}</td><td><Badge v={r.status} />{r.wfh && r.status !== 'WFH' && <span className="badge b-WFH" style={{ marginLeft: 4 }}>WFH</span>}{r.shortHours && <span className="badge b-LATE" style={{ marginLeft: 4 }}>Short</span>}</td><td>{r.verifyStatus ? <Badge v={r.verifyStatus} /> : '–'}</td>
          <td>{ph.length > 0 && <button className="icon-btn" title="Selfies" onClick={() => setPhotos({ r, ph })}><Img size={15} /></button>}</td></tr>;
      }) : <tr><td colSpan={13}><Empty text={ready ? 'No records for these filters' : 'Pick a date range'} /></td></tr>}</tbody></table></div>

    {photos && <Modal title={`${photos.r.employee.name} · ${fmtDate(photos.r.date)}`} onClose={() => setPhotos(null)}>
      <div className="grid g2">{photos.ph.map((e: any) => <div key={e.id}><img src={photoUrl(e.photo.id)} alt="" style={{ width: '100%', borderRadius: 6, border: '1px solid var(--border)' }} /><div className="small muted" style={{ marginTop: 4 }}>{e.type.replace('_', ' ')} · {fmtTime(e.at)}{e.distanceM != null ? ` · ${Math.round(e.distanceM)} m` : ''}</div></div>)}</div>
    </Modal>}
    {manual && <Modal title="Manual attendance entry" onClose={() => setManual(null)} footer={<><button className="btn" onClick={() => setManual(null)}>Cancel</button><button className="btn primary" disabled={!manual.employeeId || (manual.note || '').trim().length < 3} onClick={saveManual}>Record</button></>}>
      <div className="form">
        <Field label="Employee" full><select className="input" value={manual.employeeId || ''} onChange={e => setManual({ ...manual, employeeId: e.target.value })}><option value="">Select</option>{emps.data?.map(d => <option key={d.id} value={d.id}>{d.name} ({d.employeeCode})</option>)}</select></Field>
        <Field label="Type"><select className="input" value={manual.type} onChange={e => setManual({ ...manual, type: e.target.value })}><option value="CHECK_IN">Check-in</option><option value="CHECK_OUT">Check-out</option></select></Field>
        <Field label="Time (blank = now)"><input className="input" type="datetime-local" value={manual.at || ''} onChange={e => setManual({ ...manual, at: e.target.value })} /></Field>
        <Field label="Reason" full><input className="input" placeholder="e.g. phone was switched off" value={manual.note || ''} onChange={e => setManual({ ...manual, note: e.target.value })} /></Field>
      </div><p className="small muted" style={{ marginTop: 10 }}>Manual entries are marked as MANUAL and recorded in the audit log.</p>
    </Modal>}
  </>);
}
