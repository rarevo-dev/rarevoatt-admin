import type { Metadata } from 'next';
import { CONTACT, H, LegalPage, List } from '@/components/legal';

export const metadata: Metadata = { title: 'Delete your account · RarevoAtt', description: 'How to ask for your RarevoAtt account and data to be deleted.' };
const body = encodeURIComponent('Please delete my RarevoAtt account and its data.\n\nEmployee ID: \nName: \nPhone number: ');

export default function DeleteAccount() {
  return <LegalPage title="Delete your account and data">
    <p>RarevoAtt accounts are created by your company&apos;s admin. You can ask for your account and its data to be deleted at any time.</p>
    <H>How to ask</H>
    <ol style={{ paddingLeft: 20, display: 'grid', gap: 6 }}>
      <li>Write to <a href={`mailto:${CONTACT}?subject=${encodeURIComponent('Delete my RarevoAtt account')}&body=${body}`}>{CONTACT}</a> with your Employee ID, name and phone number, or tell your admin.</li>
      <li>We check that the request is really from you.</li>
      <li>The account is deleted within 30 days and you get a confirmation.</li>
    </ol>
    <H>What is deleted</H>
    <List items={['Your profile and login', 'Attendance records with their locations, and selfies', 'Leave, work from home and client visit requests', 'Device details and notifications']} />
    <H>What may be kept</H>
    <p>Pay and employment records that the company has to keep by law, outside the app, for as long as the law asks, and a short log entry that the account was deleted.</p>
    <H>Delete only some data</H>
    <p>You can also ask for single items, for example your selfies, to be deleted without closing your account. Uninstalling the app does not delete your account.</p>
  </LegalPage>;
}
