import { Briefcase, Coffee, DoorOpen, Hourglass, LogOut, MapPin, Moon } from 'lucide-react';
import { fmtMin, fmtTime } from '@/lib/api';
import { PART } from '@/components/day-parts';

export const NOW: Record<string, [string, string, any]> = {
  OFFICE: ['In the office', PART.WORK[1], MapPin], VISIT: ['At client', PART.VISIT[1], Briefcase], VISIT_WAITING: ['At client, to approve', '#B45309', Hourglass],
  BREAK: ['On break', PART.BREAK[1], Coffee], OUT: ['Out of office', PART.OUT[1], DoorOpen], EXTRA: ['Extra time in the office', PART.EXTRA[1], Moon], CHECKED_OUT: ['Checked out', '#77817A', LogOut],
};

/** Where someone is right now: "At client: City Mall · since 1:00 pm (40m) · approved until 3:00 pm". */
export function NowStatus({ n }: { n?: any }) {
  if (!n) return null;
  const [label, c, Icon] = NOW[n.state], m = Math.max(0, Math.round((Date.now() - +new Date(n.since)) / 60000));
  const more = n.state === 'VISIT' ? `approved until ${fmtTime(n.until)}, counts as work` : n.state === 'VISIT_WAITING' ? `asked until ${fmtTime(n.until)}, counts once you approve it` : n.state === 'OUT' && n.after ? `the visit to ${n.after} is over, not back yet` : n.state === 'OFFICE' && n.visitNow ? `visit to ${n.visitNow} is approved for now, not left yet` : '';
  return <div className="presence" style={{ borderColor: c + '55', background: c + '0F', color: c }}><Icon size={14} style={{ flexShrink: 0 }} /><span><b>{label}{n.client ? `: ${n.client}` : ''}</b> · since {fmtTime(n.since)}{n.state !== 'CHECKED_OUT' && m > 0 ? ` (${fmtMin(m)})` : ''}{more && ` · ${more}`}</span></div>;
}
