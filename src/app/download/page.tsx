'use client';
import { useEffect, useState } from 'react';
import { Download, Smartphone, Apple, ShieldCheck } from 'lucide-react';

export default function DownloadPage() {
  const [a, setA] = useState<any>(null); const [i, setI] = useState<any>(null); const [isIOS, setIOS] = useState(false);
  useEffect(() => {
    setIOS(/iPhone|iPad|iPod/.test(navigator.userAgent));
    fetch('/api/app/latest?platform=ANDROID&build=0').then(r => r.json()).then(setA).catch(() => {});
    fetch('/api/app/latest?platform=IOS&build=0').then(r => r.json()).then(setI).catch(() => {});
  }, []);
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 440, display: 'grid', gap: 12 }}>
        <div className="row"><div className="avatar" style={{ background: 'var(--primary)', color: '#fff', width: 40, height: 40 }}>RA</div><div><h1>RarevoAtt</h1><div className="muted small">Employee attendance app</div></div></div>
        <div className="card" style={{ display: 'grid', gap: 10, order: isIOS ? 2 : 1 }}>
          <div className="row"><Smartphone size={18} color="var(--primary)" /><h2>Android</h2>{a?.version && <span className="badge b-PRESENT" style={{ marginLeft: 'auto' }}>v{a.version}</span>}</div>
          {a?.updateAvailable ? <>
            <a className="btn primary" style={{ justifyContent: 'center', height: 42 }} href="/api/app/download/android"><Download size={16} />Download APK</a>
            {a.notes && <div className="small muted">What's new: {a.notes}</div>}
            <ol className="small muted" style={{ paddingLeft: 18, display: 'grid', gap: 3 }}><li>Tap Download APK and open the file.</li><li>If asked, allow "Install unknown apps" for your browser.</li><li>Install, open RarevoAtt and sign in with the Employee ID from your admin.</li><li>Future updates appear inside the app. Tap Update.</li></ol>
          </> : <div className="small muted">Android app coming soon.</div>}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, order: isIOS ? 1 : 2 }}>
          <div className="row"><Apple size={18} /><h2>iPhone</h2>{i?.version && <span className="badge b-PRESENT" style={{ marginLeft: 'auto' }}>v{i.version}</span>}</div>
          {i?.downloadUrl ? <a className="btn primary" style={{ justifyContent: 'center', height: 42 }} href={i.downloadUrl}>Install via TestFlight / App Store</a>
            : <div className="small muted">iPhone apps can only be installed through the App Store or TestFlight. The iOS version will be available here once it's published.</div>}
        </div>
        <div className="row small muted" style={{ justifyContent: 'center', order: 3 }}><ShieldCheck size={14} />Official RarevoAtt app from your company</div>
      </div>
    </div>
  );
}
