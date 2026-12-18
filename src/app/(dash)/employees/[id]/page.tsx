'use client';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarCheck, CalendarX, Clock, AlarmClock, Plane, BadgeIndianRupee, Timer, CircleSlash, Hourglass, Home, LogOut, Coffee, TimerOff, Settings2 } from 'lucide-react';
import { RulesModal } from '@/components/rules';
import { AdminAccess } from '@/components/admin-access';
import { fmtDate, fmtMin, fmtTime, minH } from '@/lib/api';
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
  const [tab, setTab] = useState<'overview' | 'attendance' | 'leave' | 'hours' | 'access'>('overview');
  const leftNow = d ? d.leave.types.reduce((a: number, t: any) => a + t.remaining, 0) : 0;
  const attendance = <>
    <Card icon={CalendarCheck} label="Present days" v={c.present ?? 0} sub={`${c.late ?? 0} of them late`} />
    <Card icon={AlarmClock} label="Late arrivals" v={c.late ?? 0} sub={`Total ${fmtMin(mn.late)}`} tone="warn" />
    <Card icon={AlarmClock} label="Late time remaining" v={fmtMin(mn.lateRemaining)} sub={`${fmtMin(mn.lateMadeUp)} made up by staying on`} tone={mn.lateRemaining ? 'warn' : undefined} />
    <Card icon={CalendarX} label="Absent days" v={c.absent ?? 0} sub={d ? `${d.leave.absentUsedLeave} used a leave` : ''} tone="bad" />
    <Card icon={CircleSlash} label="Half days" v={c.halfDay ?? 0} tone="warn" />
    <Card icon={TimerOff} label="Short-hour days" v={c.shortHours ?? 0} sub="less than a full day" tone={c.shortHours ? 'warn' : undefined} />
    <Card icon={Home} label="Work from home" v={c.wfh ?? 0} sub={d?.wfh ? `${d.wfh.used}${d.wfh.limit != null ? ` of ${d.wfh.limit}` : ''} this month` : ''} />
    <Card icon={Clock} label="Hours worked" v={fmtMin(mn.work)} sub={mn.visit ? `incl. ${fmtMin(mn.visit)} client visits` : ''} />
    <Card icon={Timer} label="Overtime / extra" v={fmtMin(mn.overtime)} />
    <Card icon={Coffee} label="Break" v={fmtMin(mn.break)} sub={mn.extraBreak ? `${fmtMin(mn.extraBreak)} over` : 'within allowed'} tone={mn.extraBreak ? 'warn' : undefined} />
    <Card icon={LogOut} label="Went out of office" v={`${d?.exits ?? 0} times`} sub={mn.exits ? `${fmtMin(mn.exits)} outside` : ''} />
    <Card icon={Plane} label="Leave taken" v={d?.leave.used ?? 0} sub={`${c.holiday ?? 0} holidays`} />
    <Card icon={BadgeIndianRupee} label="Loss of pay" v={`${d?.lop.total ?? 0} days`} sub={d ? `${d.lop.fromAbsent} absent · ${d.lop.fromLeave} over limit` : ''} tone="bad" />
  </>;
  const TABS = [['overview', 'Overview'], ['attendance', 'Attendance'], ['leave', 'Leave'], ['hours', 'Hours worked'], ['access', 'Admin access']] as const;
  return <div>
    <div className="card" style={{ padding: 16, marginBottom: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="row" style={{ gap: 14 }}>
          <a className="icon-btn" href="/employees" title="Back"><ArrowLeft size={16} /></a>
          {e ? <><div style={{ transform: 'scale(1.35)', margin: '0 6px' }}><Avatar name={e.name} src={e.photoUrl} /></div>
            <div><h1 style={{ margin: 0, fontSize: 22 }}>{e.name} <span className="muted" style={{ fontSize: 14, fontWeight: 400 }}>{e.employeeCode}</span></h1>
              <div className="small muted" style={{ marginTop: 2 }}>{e.designation || 'Employee'} · {e.department?.name || 'No department'}</div>
              <div className="row small" style={{ gap: 14, marginTop: 6, flexWrap: 'wrap' }}>
                <span>🏢 {e.office?.name || 'No office'}</span><span>🕘 {e.shift ? `${e.shift.name} (${e.shift.startTime}–${e.shift.endTime})` : 'No shift'}</span>
                {e.phone && <span>📞 {e.phone}</span>}{e.email && <span>✉️ {e.email}</span>}{e.joinedAt && <span>📅 Joined {fmtDate(e.joinedAt)}</span>}
              </div></div></> : <div className="sk" style={{ width: 300 }} />}
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setRules(true)}><Settings2 size={15} />Attendance rules</button>
          <a className="btn" href={`/calendar?employee=${id}`}><CalendarCheck size={15} />Calendar</a>
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
        <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {(tab === 'overview' || tab === 'attendance') && <div className="filters" style={{ margin: 0 }}>
          <select className="input" value={month} onChange={x => setMonth(+x.target.value)}><option value={0}>Whole year</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
          <select className="input" value={year} onChange={x => setYear(+x.target.value)}>{[0, 1, 2, 3].map(k => now.getFullYear() - k).map(y => <option key={y}>{y}</option>)}</select>
        </div>}
      </div>
    </div>

    {tab === 'overview' && <>
      <h3 style={{ margin: '4px 0 8px' }}>{period}</h3>
      <div className="grid stats">
        <Card icon={CalendarCheck} label="Present days" v={c.present ?? 0} sub={`${c.late ?? 0} late`} />
        <Card icon={CalendarX} label="Absent days" v={c.absent ?? 0} tone="bad" />
        <Card icon={Clock} label="Hours worked" v={fmtMin(mn.work)} />
        <Card icon={Plane} label="Leave taken" v={d?.leave.used ?? 0} />
        <Card icon={Hourglass} label="Leave left" v={leftNow} sub={month ? 'usable this month' : `of ${d?.leave.yearly ?? 0} this year`} />
        <Card icon={BadgeIndianRupee} label="Loss of pay" v={`${d?.lop.total ?? 0} days`} tone="bad" />
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <div className="card"><HoursPanel employeeId={id} /></div>
        <div className="card"><div className="card-head"><h3>Recent days</h3><button className="btn sm" onClick={() => setTab('attendance')}>See all</button></div>
          <div className="table-wrap"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Worked</th></tr></thead><tbody>
            {loading ? <SkeletonRows cols={5} rows={5} /> : d?.records.length ? d.records.slice(0, 8).map((r: any) => <tr key={r.id}><td>{fmtDate(r.date)}</td><td><Badge v={r.status} /></td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtMin(r.workMinutes)}</td></tr>) : <tr><td colSpan={5} className="muted">No attendance in this period</td></tr>}
          </tbody></table></div></div>
      </div>
    </>}

    {tab === 'attendance' && <>
      <div className="grid stats">{attendance}</div>
      <div className="card" style={{ marginTop: 14 }}><div className="card-head"><h2>Daily attendance · {period}</h2></div>
        <div className="table-wrap"><table><thead><tr><th>Date</th><th>Status</th><th>In</th><th>Out</th><th>Worked</th><th>Break</th><th>Extra break</th><th>Exits</th><th>Late</th><th>Late left</th><th>Overtime</th></tr></thead><tbody>
          {loading ? <SkeletonRows cols={11} /> : d?.records.length ? d.records.map((r: any) => <tr key={r.id}><td>{fmtDate(r.date)}</td><td><Badge v={r.status} />{r.leaveDeduct === 'LOP' && <span className="badge b-ABSENT" style={{ marginLeft: 4 }}>LOP</span>}{r.wfh && r.status !== 'WFH' && <span className="badge b-WFH" style={{ marginLeft: 4 }}>WFH</span>}{r.shortHours && <span className="badge b-LATE" style={{ marginLeft: 4 }}>Short hours</span>}</td><td>{fmtTime(r.checkIn)}</td><td>{fmtTime(r.checkOut)}</td><td>{fmtMin(r.workMinutes)}</td><td>{fmtMin(r.breakMinutes)}</td><td style={{ color: r.extraBreakMinutes ? 'var(--danger)' : undefined }}>{fmtMin(r.extraBreakMinutes)}</td><td>{r.exitCount ? `${r.exitCount} (${r.exitMinutes}m)` : '–'}</td><td>{minH(r.lateMinutes)}</td><td style={{ color: r.lateRemaining ? 'var(--danger)' : undefined }}>{minH(r.lateRemaining)}</td><td>{fmtMin(r.overtimeMin)}</td></tr>) : <tr><td colSpan={11} className="muted">No attendance in this period</td></tr>}
        </tbody></table></div></div>
    </>}

    {tab === 'leave' && <>
      <div className="card"><LeaveOverview employee={{ id, name: e?.name || '' }} expanded onYear={setLy} /></div>
      <div className="card" style={{ marginTop: 14 }}><LeaveYearView employee={{ id }} year={ly} /></div>
    </>}

    {tab === 'hours' && <div className="card"><HoursPanel employeeId={id} /></div>}
    {tab === 'access' && e && <AdminAccess employee={e} />}

    {rules && e && <RulesModal employee={e} onClose={() => setRules(false)} onSaved={reload} />}
  </div>;
}
