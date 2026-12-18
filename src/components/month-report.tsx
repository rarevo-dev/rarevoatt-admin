'use client';
import { fmtMin } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dayState, isPresent, overTotal } from '@/components/attendance-grids';
import { Bal, n2 } from '@/components/leave';
import { Empty, EmpLink, SkeletonRows } from '@/components/ui';

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const red = (n: number) => (n ? { color: 'var(--danger)', fontWeight: 600 } : undefined);

/**
 * One row per employee for a month: attendance days and hours, late time, leave taken and left, loss of pay.
 * Leave comes from the same report as Leave Management, late time from the same list as Overview.
 */
export function MonthReport({ ym, search, departmentId }: { ym: string; search: string; departmentId: string }) {
  const [y, m] = ym.split('-').map(Number); const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const att = useApi<any>(`/attendance/range?from=${ym}-01&to=${ym}-${String(n).padStart(2, '0')}${departmentId ? `&departmentId=${departmentId}` : ''}`, [ym, departmentId]);
  const late = useApi<any>(`/attendance/late-month?month=${ym}`, [ym]);
  const leave = useApi<any[]>(`/leave/report?year=${y}&month=${m}`, [ym]);
  const today = todayIST(), q = search.trim().toLowerCase();
  const hol = new Set<string>((att.data?.holidays || []).map((h: any) => h.date.slice(0, 10)));
  const lateOf = new Map<string, any>((late.data?.employees || []).map((e: any) => [e.id, e]));
  const leaveOf = new Map<string, any>((leave.data || []).map((e: any) => [e.employeeId, e]));
  const rows = (att.data?.employees || []).filter((e: any) => !q || `${e.name} ${e.employeeCode}`.toLowerCase().includes(q)).map((e: any) => {
    const rec = new Map<string, any>(e.records.map((r: any) => [r.date.slice(0, 10), r]));
    const st = Array.from({ length: n }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`; return dayState(e, k, new Date(k + 'T00:00:00Z').getUTCDay(), hol, rec.get(k), today); });
    const c = (s: string) => st.filter(x => x === s).length;
    return { id: e.id, name: e.name, code: e.employeeCode, present: st.filter(isPresent).length, half: c('HALF_DAY'), absent: c('ABSENT'), mins: e.records.reduce((a: number, r: any) => a + (r.workMinutes || 0), 0), extra: overTotal(e), late: lateOf.get(e.id), leave: leaveOf.get(e.id),
      lop: (leaveOf.get(e.id)?.lop || 0) + e.records.filter((r: any) => r.status === 'ABSENT' && r.leaveDeduct !== 'LEAVE').length };
  });
  const loading = att.loading || late.loading || leave.loading;
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return <div className="card" style={{ marginTop: 14 }}>
    <div className="card-head"><div><h2>Monthly report · {title}</h2><p className="small muted">Leave taken includes approved days still to come this month, loss-of-pay leave, and absent days that used a leave. Half days are counted in Present.</p></div></div>
    <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Present</th><th>Half days</th><th>Absent</th><th>Late days</th><th>Late remaining</th><th>Hours worked</th><th>Extra hours</th><th>Leave taken</th><th>Leave left (month)</th><th>Leave left (year)</th><th>Loss of pay</th></tr></thead><tbody>
      {loading && !att.data ? <SkeletonRows cols={12} rows={5} /> : rows.length ? rows.map((r: any) => <tr key={r.id}><td><EmpLink id={r.id} name={r.name} /> <span className="small muted">{r.code}</span></td>
        <td><b>{r.present}</b></td><td>{r.half}</td><td style={red(r.absent)}>{r.absent}</td><td>{r.late?.lateDays ?? '–'}</td><td style={red(r.late?.remaining)}>{fmtMin(r.late?.remaining)}</td><td>{fmtMin(r.mins)}</td><td style={{ color: '#16845B', fontWeight: 600 }}>{fmtMin(r.extra)}</td>
        <td>{r.leave ? n2(r.leave.used + r.leave.extraPaid + r.leave.lop) : '–'}</td><td>{r.leave ? <Bal v={r.leave.closing} /> : '–'}</td><td><b>{r.leave ? <Bal v={r.leave.remainingYear} /> : '–'}</b></td><td style={red(r.lop)}>{r.leave ? r.lop : '–'}</td></tr>) : <tr><td colSpan={12}><Empty text="No employees match these filters" /></td></tr>}
    </tbody></table></div>
  </div>;
}
