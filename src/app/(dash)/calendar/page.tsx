'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Users, UserCheck, UserX, Plane, Search, ArrowLeft, CalendarDays, BarChart3, AlarmClock } from 'lucide-react';
import { api } from '@/lib/api';
import { tone } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { AttendanceCalendar } from '@/components/calendar';
import { MonthGrid, YearGrid } from '@/components/attendance-grids';
import { LateGrid } from '@/components/late-grid';
import { RequestHistory } from '@/components/request-history';
import { MonthReport } from '@/components/month-report';

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/** Attendance summary for the selected date and filters; only the newest answer is shown (older ones are ignored). */
function useSummary(date: string, emp: string, dep: string, search: string, tick: number) {
  const [data, setData] = useState<any>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const qs = new URLSearchParams({ date, ...(emp ? { employeeId: emp } : {}), ...(dep ? { departmentId: dep } : {}), ...(search.trim() ? { search: search.trim() } : {}) });
      try { const r = await api(`/attendance/summary?${qs}`); if (my === seq.current) { setData(r); setError(null); } }
      catch (e: any) { if (my === seq.current) setError(e.message); }
      finally { if (my === seq.current) setLoading(false); }
    }, search ? 300 : 0); // wait while typing a search
    return () => clearTimeout(t);
  }, [date, emp, dep, search, tick]);
  return { data, loading, error };
}

function Cal() {
  const sp = useSearchParams();
  const emps = useApi<any[]>('/employees'); const deps = useApi<any[]>('/departments');
  const [emp, setEmp] = useState(sp.get('employee') || ''); const [dep, setDep] = useState(''); const [search, setSearch] = useState('');
  const [date, setDate] = useState(todayIST());
  const [month, setMonth] = useState(todayIST().slice(0, 7));
  const cal = useApi<any>(emp ? `/attendance/calendar/${emp}?month=${month}` : null, [emp, month]);
  const { tick } = useLive(); useEffect(() => { if (tick && emp) cal.reload(); }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState<'month' | 'year' | 'late'>('month'); // all employees
  const [bump, setBump] = useState(0);
  const sum = useSummary(date, emp, dep, search, (tick || 0) + bump);
  const pickDate = (d: string) => { setDate(d); if (d.slice(0, 7) !== month) setMonth(d.slice(0, 7)); };
  const changeMonth = (m: string) => { setMonth(m); if (date.slice(0, 7) !== m) setDate(m === todayIST().slice(0, 7) ? todayIST() : `${m}-01`); };
  // The employee list follows the department / search filters too.
  const list = (emps.data || []).filter(e => (!dep || e.departmentId === dep) && (!search.trim() || `${e.name} ${e.employeeCode}`.toLowerCase().includes(search.trim().toLowerCase())));
  useEffect(() => { if (emp && emps.data && !list.some(e => e.id === emp)) setEmp(''); }, [dep, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const s = sum.data;
  const cards: [string, any, any, string?][] = [['Total employees', s?.total, Users], ['Present', s?.present, UserCheck, 'var(--primary-dark)'], ['Absent', s?.absent, UserX, 'var(--danger)'], ['On leave', s?.onLeave, Plane, '#3B5FA8']];
  const extras = s ? ([['half day', s.halfDay], ['late', s.late], ['work from home', s.wfh], ['holiday', s.holiday], ['weekly off', s.weeklyOff], ['shift not over yet', s.notYet], ['no record', s.noRecord], ['loss of pay', s.lop]] as [string, number][]).filter(([, n]) => n > 0) : [];
  return (<>
    <div className="page-head"><h1>Attendance Calendar</h1>
      <div className="filters" style={{ margin: 0 }}>
        <div style={{ position: 'relative' }}><Search size={14} style={{ position: 'absolute', left: 9, top: 11, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 28, width: 200 }} placeholder="Search name or ID" value={search} onChange={e => setSearch(e.target.value)} /></div>
        <select className="input" style={{ width: 170 }} value={dep} onChange={e => setDep(e.target.value)}><option value="">All departments</option>{deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select className="input" style={{ width: 240 }} value={emp} onChange={e => setEmp(e.target.value)}><option value="">All employees ({list.length})</option>{list.map(e => <option key={e.id} value={e.id}>{e.name} ({e.employeeCode})</option>)}</select>
      </div></div>

    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
      <h3 style={{ margin: 0 }}>Attendance summary · {label}</h3>
      <div className="row" style={{ gap: 6 }}><input type="date" className="input" style={{ width: 160 }} value={date} onChange={e => e.target.value && pickDate(e.target.value)} /><button className="btn" disabled={date === todayIST()} onClick={() => pickDate(todayIST())}>Today</button></div>
    </div>
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', marginBottom: 6 }}>
      {cards.map(([l, v, I, color]) => <div key={l} className="card stat tint" style={tone(l)}><div className="row" style={{ justifyContent: 'space-between' }}><span className="small muted">{l}</span><I size={16} color={color || 'var(--muted)'} /></div>
        <span className="v" style={{ fontSize: 24, color }}>{sum.loading && !s ? '…' : sum.error ? '–' : v ?? 0}</span></div>)}
    </div>
    <div className="small muted" style={{ marginBottom: 14, minHeight: 18 }}>{sum.error ? <span style={{ color: 'var(--danger)' }}>Could not load the summary: {sum.error}</span> : sum.loading && s ? 'Updating…' : extras.length ? `Also: ${extras.map(([l, n]) => `${n} ${l}`).join(' · ')}. Half day, late and work from home are counted in Present.` : s && s.total === 0 ? 'No employees match these filters.' : ''}</div>

    {emp ? <button className="btn sm" style={{ marginBottom: 8 }} onClick={() => setEmp('')}><ArrowLeft size={14} />All employees</button>
      : <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}><h3 style={{ margin: 0 }}>All employees</h3>
        <div className="tabs"><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}><CalendarDays size={14} /> Month</button><button className={view === 'year' ? 'on' : ''} onClick={() => setView('year')}><BarChart3 size={14} /> Year</button><button className={view === 'late' ? 'on' : ''} onClick={() => setView('late')}><AlarmClock size={14} /> Late</button></div></div>}
    {emp ? <div className="card"><AttendanceCalendar data={cal.data} month={month} setMonth={changeMonth} employeeId={emp} onChanged={() => { cal.reload(); setBump(b => b + 1); }} date={date} onDate={pickDate} /><RequestHistory ym={month} employeeIds={new Set([emp])} /></div>
      : view === 'month' ? <><MonthGrid ym={month} setYm={changeMonth} search={search} departmentId={dep} onDay={(id, d) => { pickDate(d); setEmp(id); }} /><MonthReport ym={month} search={search} departmentId={dep} /><RequestHistory ym={month} employeeIds={new Set(list.map(e => e.id))} /></>
      : view === 'late' ? <LateGrid ym={month} setYm={changeMonth} employeeIds={new Set(list.map(e => e.id))} onDay={(id, d) => { pickDate(d); setEmp(id); }} />
      : <YearGrid search={search} departmentId={dep} onMonth={m => { changeMonth(m); setView('month'); }} />}
  </>);
}
export default function Page() { return <Suspense><Cal /></Suspense>; }
