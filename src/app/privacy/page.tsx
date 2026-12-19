import type { Metadata } from 'next';
import { COMPANY, CONTACT, H, LegalPage, List } from '@/components/legal';

export const metadata: Metadata = { title: 'Privacy policy · RarevoAtt', description: 'What data the RarevoAtt attendance app collects, why, and how to have it deleted.' };

export default function Privacy() {
  return <LegalPage title="Privacy policy">
    <p>RarevoAtt is the attendance app of {COMPANY} for its employees. Only employees with an Employee ID from their admin can use it. This page explains what data the app (Android app and web app) collects and why.</p>
    <H>Location, also in the background</H>
    <p><b>RarevoAtt collects location data to record when you arrive at and leave the office (check-in, breaks, client visits and check-out), even when the app is closed or not in use.</b></p>
    <List items={[
      'The app asks before it uses your location. You can take the permission back at any time in your phone settings; attendance is then not detected automatically.',
      'Before check-in the phone checks around working hours whether you have reached the office. While you are checked in it reports about every 5 minutes whether you are in the office area, so that leaving and coming back are recorded. A notification is shown while this is active.',
      'Your position is saved with each check-in, check-out, break, return, login and logout, plus your latest position of the day. The app does not keep a map of where you go.',
      'When the phone is on WiFi, the name and ID of that WiFi network are used to see whether it is the office WiFi.',
    ]} />
    <H>Other data</H>
    <List items={[
      <><b>Your work profile</b>, entered by your admin: name, employee ID, email, phone number, designation, department, office, shift and joining date.</>,
      <><b>Attendance</b>: check-in and check-out times, breaks, working hours, leave, work from home and client visit requests with the reason you write.</>,
      <><b>Selfies</b>, only if you confirm your attendance with a selfie. Your admin sees them. They are deleted automatically after the time your company sets (90 days unless changed).</>,
      <><b>Fingerprint and face unlock</b> stay on your phone. The app only gets “confirmed” or “not confirmed”.</>,
      <><b>Device details</b>: phone model, Android version, app version and an ID for this installation, so that an Employee ID works on one device at a time. The web app also stores the browser type and an address for notifications.</>,
    ]} />
    <H>What it is used for</H>
    <p>Only for attendance, working hours, leave, and the pay calculation and reports made from them, and to protect accounts from misuse. There is no advertising, no tracking across other apps, and the data is not sold.</p>
    <H>Who can see it</H>
    <List items={[`You, in the app, and the admins of ${COMPANY} who manage attendance.`, 'Companies that run technical services for us, such as server hosting and the delivery of web notifications, only as far as needed for that service.', 'Authorities, if the law requires it.']} />
    <H>Security and how long it is kept</H>
    <List items={['All data is sent over an encrypted connection (HTTPS). Passwords are stored only in encrypted (hashed) form.', 'Attendance, leave and profile data are kept while you work for the company, and after that as long as needed for pay records and the law, or until your account is deleted.', 'Entries made without internet are kept on your phone until they are sent.']} />
    <H>Your choices</H>
    <p>You can ask to see, correct or delete your data: talk to your admin or write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. How deletion works: <a href="/delete-account">Delete your account</a>.</p>
    <H>Children</H><p>The app is for employees and not meant for children under 18.</p>
    <H>Changes</H><p>If this policy changes, the new version is published on this page with its date.</p>
  </LegalPage>;
}
