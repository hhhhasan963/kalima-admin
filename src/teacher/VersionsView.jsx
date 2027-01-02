import { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Hero, { HeroText, UiContext } from '../components/Hero.jsx';
import { deleteVersion, listVersions, saveVersion, setAllowed, setMandatory, versionStats } from '../lib/versionsApi.js';
import { formFrom, latestOf, nextName, validateForm, versionsError } from '../lib/versionsView.js';
import { ago } from '../lib/usersView.js';

const Badges = ({ ver }) => (
  <>
    {ver.mandatory_students && <span className="nf-st failed">إجباري للطلاب</span>}
    {ver.mandatory_teachers && <span className="nf-st failed">إجباري للمعلمين</span>}
    {!ver.allowed && <span className="nf-st failed">محجوب</span>}
  </>
);

// نافذة إضافة إصدار أو تعديله
function VersionModal({ ver, suggested, onClose, reload }) {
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
    run(() => saveVersion(form), 'تم الحفظ.');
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

  // خارج الصفحة: حتى تثبت النافذة على الشاشة لا على أسفل القائمة
  return createPortal(
    <div className="vm-back" role="dialog" aria-modal="true" aria-label={ver ? 'تعديل الإصدار' : 'إصدار جديد'} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card vm">
        <div className="vrs-h">
          <b>{ver ? 'تعديل الإصدار' : 'إصدار جديد'}</b>
          <button type="button" className="btn" onClick={onClose}>إغلاق</button>
        </div>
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
              {ver.allowed && act('del', 'حذف', 'تأكيد الحذف', async () => { await deleteVersion(ver.code); onClose(); })}
            </div>
          </>
        )}
        {msg && <p className="vrs-notes" role="status">{msg}</p>}
      </div>
    </div>,
    document.body
  );
}

// إدارة إصدارات التطبيق (للمدير)
export default function VersionsView() {
  const { v } = useContext(UiContext);
  const active = v === 'versions';
  const [list, setList] = useState(null);
  const [stats, setStats] = useState([]);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null); // 'new' أو رقم الإصدار المعدَّل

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
    else setOpen(null);
  }, [active]);

  const latest = list ? latestOf(list) : null;
  const countOf = (code) => (stats.find((s) => s.code === code) || {}).count || 0;
  const max = Math.max(1, ...stats.map((s) => s.count));
  const current = list && typeof open === 'number' ? list.find((x) => x.code === open) : null;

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
            <button type="button" className="btn p" onClick={() => setOpen('new')}>إضافة إصدار</button>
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
                  <button type="button" className="btn" onClick={() => setOpen(ver.code)}>تعديل</button>
                </div>
              </details>
            );
          })}
        </>
      )}
      {(open === 'new' || current) && (
        <VersionModal key={open} ver={current} suggested={nextName(list || [])} onClose={() => setOpen(null)} reload={load} />
      )}
    </div>
  );
}
