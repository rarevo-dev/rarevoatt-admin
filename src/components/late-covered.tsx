'use client';
import { useState } from 'react';
import { api, fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { useToast } from '@/components/ui';

/** Past days still marked Late although the hours reached a full day: shown first, changed only on the button. */
export function LateCovered({ onChanged }: { onChanged?: () => void }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const { data, reload } = useApi<any[]>('/attendance/late-covered');
  if (!data?.length) return null;
  async function apply() {
    setBusy(true);
    try { const r = await api('/attendance/late-covered', { method: 'POST', json: { ids: data!.map(d => d.id) } }); toast(`${r.updated} day${r.updated === 1 ? '' : 's'} marked Present`); reload(); onChanged?.(); }
    catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  return <div className="card" style={{ marginBottom: 14 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Late days with full hours ({data.length})</h2><p className="small muted">These people came late but completed a full day. Check the list, then mark them Present. Their times and hours stay the same.</p></div>
      <button className="btn primary" disabled={busy} onClick={apply}>{busy ? 'Saving…' : 'Mark all Present'}</button></div>
    <div className="table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}><table><thead><tr><th>Date</th><th>Employee</th><th>In</th><th>Out</th><th>Late</th><th>Extra hours</th><th>Worked</th></tr></thead><tbody>
      {data.map(d => <tr key={d.id}><td>{fmtDate(d.date)}</td><td>{d.name} <span className="muted small">{d.employeeCode}</span></td><td>{fmtTime(d.checkIn)}</td><td>{fmtTime(d.checkOut)}</td><td>{fmtMin(d.lateMinutes)}</td><td>{fmtMin(d.extraMinutes)}</td><td>{fmtMin(d.workMinutes)}</td></tr>)}
    </tbody></table></div>
  </div>;
}
