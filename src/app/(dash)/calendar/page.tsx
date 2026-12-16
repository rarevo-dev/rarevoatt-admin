'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { AttendanceCalendar } from '@/components/calendar';
import { Empty } from '@/components/ui';

function Cal() {
  const sp = useSearchParams();
  const emps = useApi<any[]>('/employees');
  const [emp, setEmp] = useState(sp.get('employee') || '');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const cal = useApi<any>(emp ? `/attendance/calendar/${emp}?month=${month}` : null, [emp, month]);
  const { tick } = useLive(); useEffect(() => { if (tick && emp) cal.reload(); }, [tick]);
  return (<>
    <div className="page-head"><h1>Attendance Calendar</h1>
      <select className="input" style={{ width: 280 }} value={emp} onChange={e => setEmp(e.target.value)}><option value="">Select employee</option>{emps.data?.map(e => <option key={e.id} value={e.id}>{e.name} ({e.employeeCode})</option>)}</select></div>
    <div className="card">{emp ? <AttendanceCalendar data={cal.data} month={month} setMonth={setMonth} employeeId={emp} onChanged={cal.reload} /> : <Empty text="Select an employee to view their calendar" />}</div>
  </>);
}
export default function Page() { return <Suspense><Cal /></Suspense>; }
