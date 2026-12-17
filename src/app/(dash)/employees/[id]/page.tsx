'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarCheck, CalendarX, Clock, AlarmClock, Plane, BadgeIndianRupee, Timer, CircleSlash, Hourglass, Home, LogOut, Coffee, TimerOff, Settings2 } from 'lucide-react';
import { RulesModal } from '@/components/rules';
import { AdminAccess } from '@/components/admin-access';
import { fmtDate, fmtMin, fmtTime } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Avatar, Badge, SkeletonRows } from '@/components/ui';
import { LeaveOverview, LeaveYearView } from '@/components/leave';
import { HoursPanel } from '@/components/hours';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function EmployeeDashboard() {
  const { id } = useParams<{ id: string }>();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear()); const [month, setMonth] = useState(now.getMonth() + 1); const [rules, setRules] = useState(false); const [ly, setLy] = useState(now.getFullYear());
  const { data: d, loading, reload } = useApi<any>(`/employees/${id}/summary?year=${year}${month ? `&month=${month}` : ''}`, [year, month]);
  const e = d?.employee, c = d?.counts || {}, mn = d?.minutes || {};
  const period = month ? `${MONTHS[month - 1]} ${year}` : `Year ${year}`;
  const Card = ({ icon: I, label, v, sub, tone }: any) => <div className={`card stat${tone ? ' ' + tone : ''}`}><div className="i"><I size={16} /></div><div className="small muted">{label}</div><div className="v">{loading ? '…' : v}</div>{sub && <div className="small muted">{sub}</div>}</div>;
  return <div>
    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
      <div className="row" style={{ gap: 12 }}>
        <a className="icon-btn" href="/employees" title="Back"><ArrowLeft size={16} /></a>
        {e && <><Avatar name={e.name} src={e.photoUrl} /><div><h1 style={{ margin: 0, fontSize: 20 }}>{e.name}</h1><div className="small muted">{e.employeeCode} · {e.designation || 'Employee'} · {e.department?.name || 'No department'} · {e.office?.name || 'No office'} · {e.shift?.name || 'No shift'}</div></div></>}
      </div>
      <div className="filters" style={{ margin: 0 }}>
        <button className="btn" onClick={() => setRules(true)}><Settings2 size={15} />Attendance rules</button>
        <select className="input" value={month} onChange={x => setMonth(+x.target.value)}><option value={0}>Whole year</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select className="input" value={year} onChange={x => setYear(+x.target.value)}>{[0, 1, 2, 3].map(k => now.getFullYear() - k).map(y => <option key={y}>{y}</option>)}</select>
      </div>
    </div>

    <h3 style={{ margin: '4px 0 8px' }}>Attendance · {period}</h3>
    <div className="grid stats">
      <Card icon={CalendarCheck} label="Present days" v={c.present ?? 0} sub={`${c.late ?? 0} of them late`} />
      <Card icon={AlarmClock} label="Late arrivals" v={c.late ?? 0} sub={`Total ${fmtMin(mn.late)}`} tone="warn" />
      <Card icon={CalendarX} label="Absent days" v={c.absent ?? 0} sub={d ? `${d.leave.absentUsedLeave} used a leave` : ''} tone="bad" />
      <Card icon={CircleSlash} label="Half days" v={c.halfDay ?? 0} tone="warn" />
      <Card icon={Plane} label="Leave taken" v={d?.leave.used ?? 0} sub={`${c.holiday ?? 0} holidays`} />
      <Card icon={Hourglass} label="Leave left" v={d ? d.leave.types.reduce((a: number, t: any) => a + t.remaining, 0) : 0} sub={month ? 'usable this month' : `of ${d?.leave.yearly ?? 0} this year`} />
      <Card icon={BadgeIndianRupee} label="Loss of pay (LOP)" v={`${d?.lop.total ?? 0} days`} sub={d ? `${d.lop.fromAbsent} absent · ${d.lop.fromLeave} leave over limit` : ''} tone="bad" />
      <Card icon={Clock} label="Hours worked" v={fmtMin(mn.work)} sub={mn.visit ? `incl. ${fmtMin(mn.visit)} client visits` : ''} />
      <Card icon={Timer} label="Overtime / extra" v={fmtMin((mn.overtime || 0) + (mn.extra || 0))} />
      <Card icon={Plane} label="Leave requests waiting" v={d?.leave.pending ?? 0} />
      <Card icon={Home} label="Work from home" v={c.wfh ?? 0} sub={d?.wfh ? `${d.wfh.used}${d.wfh.limit != null ? ` of ${d.wfh.limit}` : ''} this month${d.wfh.pending ? ` · ${d.wfh.pending} waiting` : ''}` : ''} />
      <Card icon={LogOut} label="Went out of office" v={`${d?.exits ?? 0} times`} sub={mn.exits ? `${fmtMin(mn.exits)} outside` : ''} />
      <Card icon={Coffee} label="Break" v={fmtMin(mn.break)} sub={mn.extraBreak ? `${fmtMin(mn.extraBreak)} over the allowed break` : 'within the allowed break'} tone={mn.extraBreak ? 'warn' : undefined} />
      <Card icon={TimerOff} label="Short-hour days" v={c.shortHours ?? 0} sub="worked less than a full day" tone={c.shortHours ? 'warn' : undefined} />
    </div>

    {d && <div className="card" style={{ marginTop: 14 }}><div className="card-head"><h2>Leave by type · {period}</h2></div>
      <div className="table-wrap"><table><thead><tr><th>Type</th><th>Yearly</th><th>Used</th><th>{month ? 'Left this month' : 'Left this year'}</th><th>LOP</th></tr></thead><tbody>
        {d.leave.types.length ? d.leave.types.map((t: any) => <tr key={t.id}><td>{t.name}</td><td>{t.yearly}</td><td>{t.used}</td>
          <td><b style={{ color: t.remaining ? 'var(--primary)' : 'var(--danger)' }}>{t.remaining}</b><div className="bar" style={{ marginTop: 4 }}><span style={{ width: `${Math.min(100, ((t.yearly - t.remainingYear) / (t.yearly || 1)) * 100)}%` }} /></div></td>
          <td style={{ color: t.lop ? 'var(--danger)' : undefined }}>{t.lop || '–'}</td></tr>) : <tr><td colSpan={5} className="muted">No leave types. Add them in Leave Management.</td></tr>}
      </tbody></table></div></div>}

    {rules && e && <RulesModal employee={e} onClose={() => setRules(false)} onSaved={reload} />}
    {e && <div style={{ marginTop: 14 }}><AdminAccess employee={e} /></div>}
    <div className="card" style={{ marginTop: 14 }}><HoursPanel employeeId={id} /></div>
    <div className="card" style={{ marginTop: 14 }}><LeaveOverview employee={{ id, name: e?.name || '' }} expanded onYear={setLy} /><LeaveYearView employee={{ id }} year={ly} /></div>

    <div className="card" style={{ marginTop: 14 }}><div className="card-head"><h2>Daily attendance · {period}</h2><a className="btn sm" href={`/calendar?employee=${id}`}>Open calendar</a></div>
      <div className="table-wrap"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Worked</th><th>Break</th><th>Extra break</th><th>Exits</th><th>Late</th><th>Overtime</th></tr></thead><tbody>
        {loading ? <SkeletonRows cols={10} /> : d?.records.length ? d.records.map((r: any) => <tr key={r.id}><td>{fmtDate(r.date)}</td><td><Badge v={r.status} />{r.leaveDeduct === 'LOP' && <span className="badge b-ABSENT" style={{ marginLeft: 4 }}>LOP</span>}{r.wfh && r.status !== 'WFH' && <span className="badge b-WFH" style={{ marginLeft: 4 }}>WFH</span>}{r.shortHours && <span className="badge b-LATE" style={{ marginLeft: 4 }}>Short hours</span>}</td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtMin(r.workMinutes)}</td><td>{fmtMin(r.breakMinutes)}</td><td style={{ color: r.extraBreakMinutes ? 'var(--danger)' : undefined }}>{fmtMin(r.extraBreakMinutes)}</td><td>{r.exitCount ? `${r.exitCount} (${r.exitMinutes}m)` : '–'}</td><td>{r.lateMinutes ? `${r.lateMinutes}m` : '–'}</td><td>{fmtMin(r.overtimeMin + (r.extraMinutes || 0))}</td></tr>) : <tr><td colSpan={10} className="muted">No attendance in this period</td></tr>}
      </tbody></table></div>
    </div>
  </div>;
}
