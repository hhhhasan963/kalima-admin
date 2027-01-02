import { useContext, useEffect, useState } from 'react';
import Hero, { HeroText, UiContext } from '../components/Hero.jsx';
import Badges from './VersionBadges.jsx';
import { deleteVersion, listVersions, saveVersion, setAllowed, setMandatory, versionStats } from '../lib/versionsApi.js';
import { formFrom, latestOf, nextName, validateForm, versionsError } from '../lib/versionsView.js';
import { ago } from '../lib/usersView.js';

function VersionForm({ ver, suggested, count, latest, onDone, onDeleted, reload }) {
  const [form, setForm] = useState(() => {
    const f = formFrom(ver);
    if (!ver) f.name = suggested;
    return f;
  });
  const [sure, setSure] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const hasLink = ver && Object.keys(ver.links || {}).length > 0;
  const setLink = (i, k, val) => setForm((f) => ({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, [k]: val } : l)) }));

  const run = async (action, done) => {
    setBusy(true);
    setMsg('');
    try {
      await action();
      await reload();
      setMsg(done);
    } catch (e) {
      setMsg(versionsError(e));
    }
    setBusy(false);
  };
  const save = () => {
    const errs = validateForm(form);
    if (errs.length) return setMsg(errs[0]);
    run(async () => {
      await saveVersion(form);
      if (!ver) onDone();
    }, 'تم الحفظ.');
  };
  // الضغطة الأولى تطلب التأكيد
  const act = (key, label, confirmText, action, { disabled, done = 'تم التنفيذ.', on } = {}) => (
    <button
      type="button"
      className={'btn' + (sure === key ? ' del' : on ? ' p' : '')}
      disabled={busy || disabled}
      onClick={() => (sure === key ? (setSure(''), run(action, done)) : setSure(key))}
    >
      {sure === key ? confirmText : label}
    </button>
  );
  const mand = (key, field, who) =>
    act(key, `إجباري ${who}: ${ver[field] ? 'نعم' : 'لا'}`, ver[field] ? 'تأكيد إلغاء الإجباري' : 'تأكيد: تُمنع النسخ الأقدم', () => setMandatory(ver.code, { [key]: !ver[field] }), {
      disabled: !hasLink && !ver[field],
      on: ver[field],
    });

  return (
    <>
      {ver && (
        <div className="card">
          <div className="vrs-h">
            <b dir="ltr">{ver.name}</b>
            {latest && <span className="nf-st">الأحدث</span>}
            <Badges ver={ver} />
          </div>
          <small className="nbx-h">الأجهزة: {count} · روابط التنزيل: {Object.keys(ver.links || {}).length} · أُضيف {ago(ver.created_at)}</small>
        </div>
      )}
      <div className="card">
        <label className="cm-f">
          رقم الإصدار
          <input dir="ltr" placeholder="V0.80" maxLength={8} readOnly={!!ver} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <details className="vm-d">
          <summary>روابط التنزيل</summary>
          {form.links.map((l, i) => (
            <div key={i} className="cm-f">
              <input placeholder={i ? 'عنوان الرابط ' + (i + 1) : 'تنزيل مباشر'} maxLength={40} value={l.title} onChange={(e) => setLink(i, 'title', e.target.value)} aria-label={'عنوان الرابط ' + (i + 1)} />
              <input dir="ltr" placeholder="https://..." value={l.url} onChange={(e) => setLink(i, 'url', e.target.value)} aria-label={'الرابط ' + (i + 1)} />
            </div>
          ))}
        </details>
        <details className="vm-d">
          <summary>التغييرات</summary>
          <div className="cm-f">
            <textarea className="vm-notes" rows={6} maxLength={2000} placeholder={'ما الجديد\n- ...'} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} aria-label="التغييرات" />
          </div>
        </details>
        <div className="nbx-btns">
          <button type="button" className="btn p" disabled={busy} onClick={save}>حفظ</button>
        </div>

        {ver && (
          <>
            <p className="sec">الخيارات (تُنفَّذ فوراً)</p>
            {!hasLink && <small className="nbx-h">الإجباري معطّل: أضف رابط تنزيل واضغط «حفظ» أولاً.</small>}
            <div className="nbx-btns">
              {mand('students', 'mandatory_students', 'للطلاب')}
              {mand('teachers', 'mandatory_teachers', 'للمعلمين')}
              {act('blk', ver.allowed ? 'حجب' : 'إلغاء الحجب', ver.allowed ? 'تأكيد: تُمنع النسخة عن الجميع' : 'تأكيد إلغاء الحجب', () => setAllowed(ver.code, !ver.allowed))}
              {ver.allowed && act('del', 'حذف', 'تأكيد الحذف', async () => { await deleteVersion(ver.code); onDeleted(); })}
            </div>
          </>
        )}
        {msg && <p className="vrs-notes" role="status">{msg}</p>}
      </div>
    </>
  );
}

// صفحة إصدار واحد (id = رقم الإصدار أو new)
export default function VersionPage({ id }) {
  const { goBack } = useContext(UiContext);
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
    load();
  }, []);

  const isNew = id === 'new';
  const ver = list && !isNew ? list.find((x) => String(x.code) === id) : null;
  const latest = ver && latestOf(list);

  return (
    <div id="vrd" className="vw">
      <Hero title={isNew ? 'إصدار جديد' : 'تعديل الإصدار'} sig="versions">
        <HeroText badge="للمدير" title={isNew ? 'إصدار جديد' : ver ? ver.name : 'الإصدار'} sub="البيانات والخيارات" />
      </Hero>
      {err && <div className="card stc-err">{err}</div>}
      {!err && !list && <div className="card">جارٍ التحميل…</div>}
      {list && !isNew && !ver && <div className="card">الإصدار غير موجود.</div>}
      {list && (isNew || ver) && (
        <VersionForm
          ver={ver}
          suggested={nextName(list)}
          count={ver ? (stats.find((s) => s.code === ver.code) || {}).count || 0 : 0}
          latest={!!latest && latest.code === ver.code}
          reload={load}
          onDone={goBack}
          onDeleted={goBack}
        />
      )}
    </div>
  );
}
