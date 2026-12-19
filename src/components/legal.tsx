import Link from 'next/link';

/** Who answers questions about personal data. Shown on the public privacy and account deletion pages (Google Play reads both). */
export const COMPANY = 'Rarevo', CONTACT = 'admin@rarevoindia.com', UPDATED = '19 December 2026';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 20px 60px', lineHeight: 1.65 }}>
    <div className="row" style={{ gap: 12, marginBottom: 20 }}><img src="/logo.png" alt="" style={{ width: 56, height: 56 }} /><div><b>RarevoAtt</b><div className="small muted">Employee attendance app by {COMPANY}</div></div></div>
    <h1 style={{ fontSize: 26, marginBottom: 4 }}>{title}</h1><p className="small muted" style={{ marginBottom: 20 }}>Last updated: {UPDATED}</p>
    {children}
    <p className="small muted" style={{ marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 14 }}><Link href="/privacy">Privacy policy</Link> · <Link href="/delete-account">Delete your account</Link> · <a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
  </main>;
}
export const H = ({ children }: { children: React.ReactNode }) => <h2 style={{ fontSize: 18, margin: '26px 0 8px' }}>{children}</h2>;
export const List = ({ items }: { items: React.ReactNode[] }) => <ul style={{ paddingLeft: 20, display: 'grid', gap: 6 }}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
