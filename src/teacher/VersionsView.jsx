import { useContext, useEffect, useState } from 'react';
import Hero, { HeroText, UiContext } from '../components/Hero.jsx';
import { deleteVersion, listVersions, saveVersion, setAllowed, setMandatory } from '../lib/versionsApi.js';
import { formFrom, latestOf, nextName, validateForm, versionsError } from '../lib/versionsView.js';
import { ago } from '../lib/usersView.js';

// إدارة إصدارات التطبيق (للمعلم): إضافة إصدار برابطه، وجعله إجبارياً، وحظر نسخة
export default function VersionsView() {
  const { v } = useContext(UiContext);
  const active = v === 'versions';
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [form, setForm] = useState(() => formFrom(null));
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(''); // إجراء ينتظر تأكيداً: '<code>:<ما هو>'
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    listVersions()
      .then((r) => {
        setList(r || []);
        setErr('');
      })
      .catch((e) => setErr(versionsError(e)));

  useEffect(() => {
    if (active) load();
    else setSure('');
  }, [active]);

  const latest = list ? latestOf(list) : null;

  const startAdd = () => {
    const f = formFrom(null);
    f.name = nextName(list || []);
    setForm(f);
    setEditing(true);
    setMsg('');
  };
  const startEdit = (ver) => {
    setForm(formFrom(ver));
    setEditing(true);
    setMsg('');
  };

  const save = async () => {
    const errs = validateForm(form);
    if (errs.length) return setMsg(errs[0]);
    setBusy(true);
    try {
      await saveVersion(form);
      setMsg('تم الحفظ.');
      setEditing(false);
      await load();
    } catch (e) {
      setMsg(versionsError(e));
    }
    setBusy(false);
  };

  const flag = async (ver, key, action) => {
    const id = `${ver.code}:${key}`;
    if (sure !== id) return setSure(id); // الضغطة الأولى تطلب التأكيد
    setSure('');
    setBusy(true);
    try {
      await action();
      await load();
    } catch (e) {
      setMsg(versionsError(e));
    }
    setBusy(false);
  };

  const remove = async (ver) => {
    const id = `${ver.code}:del`;
    if (sure !== id) return setSure(id);
    setSure('');
    setBusy(true);
    try {
      await deleteVersion(ver.code);
      setEditing(false);
      await load();
    } catch (e) {
      setMsg(versionsError(e));
    }
    setBusy(false);
  };

  const setLink = (i, k, val) => setForm((f) => ({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, [k]: val } : l)) }));

  return (
    <div id="vrs" className="vw">
      <Hero title="إدارة الإصدارات" sig="versions">
        <HeroText badge="للمدير" title="إدارة الإصدارات" sub="التحديث الاختياري والإجباري وحظر النسخ" />
      </Hero>

      <div className="card">
        <b>إصدارات تطبيق كلمة</b>
        <small className="nbx-h">
          الأحدث الآن: {latest ? <span dir="ltr">{latest.name}</span> : 'لا يوجد'}. «إجباري» يمنع كل نسخة أقدم من ذلك الإصدار (للطلاب أو المعلمين)، و«حجب» يمنع النسخة نفسها عن الجميع.
        </small>
      </div>

      {err && <div className="card stc-err">{err}</div>}
      {!err && !list && <div className="card">جارٍ التحميل…</div>}

      {!editing && (
        <button type="button" className="btn p" onClick={startAdd} disabled={!list}>+ إصدار جديد</button>
      )}

      {editing && (
        <div className="card nf-form">
          <input dir="ltr" placeholder="V0.50" maxLength={8} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="اسم الإصدار" />
          {form.links.map((l, i) => (
            <div key={i} className="vrs-link">
              <input placeholder={i ? 'عنوان الرابط ' + (i + 1) : 'تنزيل مباشر'} maxLength={40} value={l.title} onChange={(e) => setLink(i, 'title', e.target.value)} aria-label={'عنوان الرابط ' + (i + 1)} />
              <input dir="ltr" placeholder="https://..." value={l.url} onChange={(e) => setLink(i, 'url', e.target.value)} aria-label={'الرابط ' + (i + 1)} />
            </div>
          ))}
          <textarea rows={4} maxLength={2000} placeholder={'ملاحظات ما الجديد\n- ...'} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} aria-label="ملاحظات" />
          <small className="nbx-h">الرابط يجب أن يكون عاماً ثابتاً (مثل GitHub Releases) ويبدأ بـ https://. ويُفضَّل وضع SHA-256 للملف في الملاحظات.</small>
          <button type="button" className="btn p" disabled={busy} onClick={save}>{busy ? 'لحظة…' : 'حفظ'}</button>
          <button type="button" className="btn" onClick={() => setEditing(false)}>إلغاء</button>
        </div>
      )}
      {msg && <p role="status">{msg}</p>}

      <div className="vrs-list">
        {(list || []).map((ver) => {
          const isLatest = latest && ver.code === latest.code;
          const n = Object.keys(ver.links || {}).length;
          return (
            <div key={ver.code} className={'card vrs-item' + (ver.allowed ? '' : ' off')}>
              <div className="vrs-h">
                <b dir="ltr">{ver.name}</b>
                {isLatest && <span className="nf-st">الأحدث</span>}
                {ver.mandatory_students && <span className="nf-st failed">إجباري للطلاب</span>}
                {ver.mandatory_teachers && <span className="nf-st failed">إجباري للمعلمين</span>}
                {!ver.allowed && <span className="nf-st failed">محجوب</span>}
              </div>
              <small className="nbx-h">{n ? `${n} رابط تنزيل` : 'بلا رابط تنزيل'} · أُضيف {ago(ver.created_at)}</small>
              {ver.notes && <p className="vrs-notes">{ver.notes}</p>}
              <div className="nbx-btns">
                <button type="button" className="btn" onClick={() => startEdit(ver)}>تعديل</button>
                {[['students', 'mandatory_students', 'الطلاب'], ['teachers', 'mandatory_teachers', 'المعلمين']].map(([key, field, who]) => (
                  <button key={key} type="button" className={'btn' + (sure === `${ver.code}:${key}` ? ' del' : '')} disabled={busy || (!n && !ver[field])} title={n ? undefined : 'أضف رابط تنزيل أولاً'} onClick={() => flag(ver, key, () => setMandatory(ver.code, { [key]: !ver[field] }))}>
                    {sure === `${ver.code}:${key}`
                      ? ver[field] ? `تأكيد إلغاء الإلزام عن ${who}` : `تأكيد: يُمنع ${who} على نسخة أقدم`
                      : `إجباري ${key === 'students' ? 'للطلاب' : 'للمعلمين'}: ${ver[field] ? 'نعم' : 'لا'}`}
                  </button>
                ))}
                <button type="button" className={'btn' + (sure === `${ver.code}:blk` ? ' del' : '')} disabled={busy} onClick={() => flag(ver, 'blk', () => setAllowed(ver.code, !ver.allowed))}>
                  {sure === `${ver.code}:blk` ? (ver.allowed ? 'تأكيد: تُمنع النسخة عن الجميع' : 'تأكيد') : ver.allowed ? 'حجب' : 'إلغاء الحجب'}
                </button>
                {ver.allowed && (
                  <button type="button" className={'btn' + (sure === `${ver.code}:del` ? ' del' : '')} disabled={busy} onClick={() => remove(ver)}>
                    {sure === `${ver.code}:del` ? 'تأكيد الحذف' : 'حذف'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
