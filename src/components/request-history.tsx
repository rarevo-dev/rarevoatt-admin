'use client';
import { useState } from 'react';
import Link from 'next/link';
import { fmtDT, fmtDate, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { KIND_LABEL, n2, partLabel, partWeight, reqDays } from '@/components/leave';
import { ChangedLine } from '@/components/request-edit';
import { Badge, Empty, EmpLink, SkeletonRows } from '@/components/ui';

const span = (a: string, b: string) => { const m = Math.round((+new Date(b) - +new Date(a)) / 60000); return `${Math.floor(m / 60)}h ${m % 60}m`; };
interface Row { key: string; type: string; employeeId: string; name: string; code: string; when: string; detail: string; reason?: string; note?: string; status: string; asked?: string; changed?: any; sort: string; href: string }

/** Every request of a month: leave, extra leave, work from home, client visits and extra visit hours, with their answer. */
export function RequestHistory({ ym, employeeIds }: { ym: string; employeeIds: Set<string> }) {
  const leave = useApi<any[]>('/leave/requests'); const visits = useApi<any[]>(`/visits?month=${ym}`, [ym]); const fixes = useApi<any[]>('/attendance/corrections');
  const [type, setType] = useState(''); const [status, setStatus] = useState('');
  const all: Row[] = [];
  for (const r of leave.data || []) {
    const days = reqDays(r).map(d => d.slice(0, 10)).filter(d => d.startsWith(ym)); // the days of this month
    if (!days.length) continue;
    all.push({ key: r.id, type: KIND_LABEL[r.kind] || 'Leave', employeeId: r.employeeId, name: r.employee.name, code: r.employee.employeeCode, when: days.map(d => +d.slice(8)).join(', '),
      detail: `${r.half ? `${n2(days.length * partWeight(r))} day (${partLabel(r)})` : `${days.length} day${days.length === 1 ? '' : 's'}`}${r.leaveType ? ` · ${r.leaveType.name}` : ''}${r.status === 'APPROVED' && r.lopDays ? ` · ${r.lopDays} loss of pay` : ''}`, reason: r.reason, note: r.adminNote, status: r.status, asked: r.createdAt, changed: r, sort: days[0], href: '/leave' });
  }
  for (const v of visits.data || []) {
    const b = { employeeId: v.employeeId, name: v.employee.name, code: v.employee.employeeCode, when: String(+v.date.slice(8, 10)), sort: v.date.slice(0, 10), href: '/visits' };
    const end = v.plannedTo || v.toAt; // the end that was approved first
    all.push({ ...b, key: v.id, type: 'Client visit', detail: `${v.client} · ${fmtTime(v.fromAt)} – ${fmtTime(end)} (${span(v.fromAt, end)})`, reason: v.purpose, note: v.adminNote, status: v.status, asked: v.createdAt, changed: v });
    if (v.extraStatus && v.extraTo) {
      const from = v.extraStatus === 'APPROVED' ? end : v.toAt;
      all.push({ ...b, key: v.id + 'x', type: 'Extra visit hours', detail: `${v.client} · until ${fmtTime(v.extraTo)} (+${span(from, v.extraTo)})`, reason: v.extraReason, note: v.extraNote, status: v.extraStatus });
    }
  }
  for (const c of fixes.data || []) if (c.date.startsWith(ym)) all.push({ key: c.id, type: 'Time correction', employeeId: c.employeeId, name: c.employee.name, code: c.employee.employeeCode, when: String(+c.date.slice(8, 10)), detail: `${fmtTime(c.fromAt)} – ${fmtTime(c.toAt)} (${span(c.fromAt, c.toAt)})`, reason: c.reason, note: c.adminNote, status: c.status, asked: c.createdAt, sort: c.date.slice(0, 10), href: '/records' });
  const mine = all.filter(r => employeeIds.has(r.employeeId)), types = [...new Set(mine.map(r => r.type))];
  const rows = mine.filter(r => (!type || r.type === type) && (!status || r.status === status)).sort((a, b) => b.sort.localeCompare(a.sort) || a.name.localeCompare(b.name));
  const waiting = mine.filter(r => r.status === 'PENDING').length;
  const loading = (leave.loading && !leave.data) || (visits.loading && !visits.data);
  const title = new Date(ym + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}><div><h2>Request history · {title}</h2><p className="small muted">{types.length ? types.map(t => `${t} ${mine.filter(r => r.type === t).length}`).join(' · ') : 'Leave, work from home, client visits and extra visit hours'}{waiting > 0 && <b style={{ color: '#B45309' }}> · {waiting} waiting for your answer</b>}</p></div>
      <div className="row" style={{ gap: 6 }}><select className="input" style={{ width: 170 }} value={type} onChange={e => setType(e.target.value)}><option value="">All requests</option>{['Leave', 'Extra leave', 'Work from home', 'Client visit', 'Extra visit hours', 'Time correction'].map(t => <option key={t}>{t}</option>)}</select>
        <select className="input" style={{ width: 140 }} value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option></select></div></div>
    {(leave.error || visits.error) && <p className="small" style={{ color: 'var(--danger)', marginBottom: 8 }}>{[leave.error && `Leave requests: ${leave.error}`, visits.error && `Client visits: ${visits.error}`].filter(Boolean).join(' · ')}</p>}
    <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}><table><thead><tr><th>Employee</th><th>Request</th><th>Day</th><th>Details</th><th>Reason</th><th>Requested on</th><th>Status</th><th></th></tr></thead><tbody>
      {loading ? <SkeletonRows cols={8} rows={3} /> : rows.length ? rows.map(r => <tr key={r.key}><td><EmpLink id={r.employeeId} name={r.name} /> <span className="small muted">{r.code}</span></td><td style={{ fontWeight: 500 }}>{r.type}</td><td>{r.when}</td><td style={{ whiteSpace: 'normal', maxWidth: 300 }}>{r.detail}{r.changed && <ChangedLine r={r.changed} />}</td>
        <td style={{ whiteSpace: 'normal', maxWidth: 240 }}>{r.reason || '–'}{r.note && <div className="small muted">Note: {r.note}</div>}</td><td className="small">{r.asked ? fmtDT(r.asked) : '–'}</td><td><Badge v={r.status} /></td>
        <td>{r.status === 'PENDING' && <Link className="btn sm" href={r.href}>Answer</Link>}</td></tr>) : <tr><td colSpan={8}><Empty text="No requests in this month" /></td></tr>}
    </tbody></table></div>
  </div>;
}
