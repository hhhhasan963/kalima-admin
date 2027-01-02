import { useContext, useEffect, useState } from 'react';
import Hero, { HeroText, UiContext } from '../components/Hero.jsx';
import { listVersions, versionStats } from '../lib/versionsApi.js';
import { latestOf, versionsError } from '../lib/versionsView.js';
import Badges from './VersionBadges.jsx';
import { ago } from '../lib/usersView.js';

// إدارة إصدارات التطبيق (للمدير)
export default function VersionsView() {
  const { v, go } = useContext(UiContext);
  const active = v === 'versions';
  const [list, setList] = useState(null);
  const [stats, setStats] = useState([]);
  const [err, setErr] = useState('');

  const load = () =>
    Promise.all([listVersions(), versionStats().catch(() => [])])
      .then(([r, s]) => {
        setList(r || []);
        setStats(s || []);
        setErr('');
      })
      .catch((e) => setErr(versionsError(e)));

  useEffect(() => {
    if (active) load();
  }, [active]);

  const latest = list ? latestOf(list) : null;
  const countOf = (code) => (stats.find((s) => s.code === code) || {}).count || 0;
  const max = Math.max(1, ...stats.map((s) => s.count));

  return (
    <div id="vrs" className="vw">
      <Hero title="إدارة الإصدارات" sig="versions">
        <HeroText badge="للمدير" title="إدارة الإصدارات" sub="الإصدارات وعدد الأجهزة" />
      </Hero>

      {err && <div className="card stc-err">{err}</div>}
      {!err && !list && <div className="card">جارٍ التحميل…</div>}
      {list && (
        <>
          <details className="card vm-d">
            <summary>الأجهزة حسب الإصدار ({stats.reduce((a, s) => a + s.count, 0)})</summary>
            {!stats.length && <small className="nbx-h">لا توجد بيانات بعد. تظهر عند استعمال التطبيق.</small>}
            {stats.map((s) => (
              <div key={s.code} className="vm-bar">
                <span dir="ltr">{s.name}</span>
                <i><u style={{ width: `${(s.count / max) * 100}%` }} /></i>
                <span>{s.count}</span>
              </div>
            ))}
          </details>
          <div className="nbx-btns">
            <button type="button" className="btn p" onClick={() => go('version/new', { deep: true })}>إضافة إصدار</button>
          </div>
          {list.map((ver) => {
            const n = Object.keys(ver.links || {}).length;
            return (
              <details key={ver.code} className={'card vm-d vrs-item' + (ver.allowed ? '' : ' off')}>
                <summary>
                  <b dir="ltr">{ver.name}</b>
                  {latest && latest.code === ver.code && <span className="nf-st">الأحدث</span>}
                  <Badges ver={ver} />
                </summary>
                <small className="nbx-h">{countOf(ver.code)} جهاز · {n ? `${n} رابط تنزيل` : 'بلا رابط تنزيل'} · أُضيف {ago(ver.created_at)}</small>
                {Object.entries(ver.links || {}).map(([t, u]) => (
                  <small key={t} className="nbx-h">{t}: <bdi dir="ltr">{u}</bdi></small>
                ))}
                {ver.notes && <p className="vrs-notes">{ver.notes}</p>}
                <div className="nbx-btns">
                  <button type="button" className="btn" onClick={() => go(`version/${ver.code}`, { deep: true })}>تعديل</button>
                </div>
              </details>
            );
          })}
        </>
      )}
    </div>
  );
}
