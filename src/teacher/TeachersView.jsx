import { useContext, useEffect, useState } from 'react';
import Hero, { HeroText, UiContext } from '../components/Hero.jsx';
import { useLessons } from '../hooks/useLessons.jsx';
import { useFx } from '../hooks/useFx.jsx';
import * as api from '../lib/teachersApi.js';
import { versionsError as errText } from '../lib/versionsView.js';

// حقل عددي: الفارغ = القيمة الافتراضية
const num = (s) => (String(s).trim() === '' ? null : Math.max(0, Math.floor(Number(s))));
const str = (n) => (n == null ? '' : String(n));

function Teacher({ t, grades, globalLimit, busy, run }) {
  const [students, setStudents] = useState(str(t.max_students));
  const [lessons, setLessons] = useState(str(t.lesson_limit));
  const [picked, setPicked] = useState(t.grades || []);
  const [sure, setSure] = useState('');
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const confirm = (key, action, msg) => () => (sure === key ? (setSure(''), run(action, msg)) : setSure(key));

  return (
    <div className="card vrs-item">
      <div className="vrs-h">
        <b>{t.display_name || t.email}</b>
        {t.is_default && <span className="nf-st">المعلم الأساسي</span>}
      </div>
      <small className="nbx-h" dir="ltr">{t.email} · {t.code || '—'}</small>
      <small className="nbx-h">
        الطلاب المرتبطون: {t.students_count}{t.max_students != null && ` من ${t.max_students}`} · الدروس الخاصة: {t.lessons_count} من {t.lesson_limit ?? globalLimit ?? '…'}
      </small>

      {t.is_default ? (
        <small className="nbx-h">المعلم الأساسي بلا حد للطلاب أو الصفوف.</small>
      ) : (
        <>
          <label className="cm-f">
            الحد الأقصى للطلاب
            <input type="number" min="0" inputMode="numeric" placeholder="بلا حد" value={students} onChange={(e) => setStudents(e.target.value)} />
          </label>
          <div className="stc-chips" role="group" aria-label="الصفوف المسموحة">
            <button type="button" className={picked.length ? '' : 'on'} onClick={() => setPicked([])}>كل الصفوف</button>
            {grades.map((g) => (
              <button key={g.id} type="button" className={picked.includes(g.id) ? 'on' : ''} onClick={() => toggle(g.id)}>{g.title || g.name || g.id}</button>
            ))}
          </div>
        </>
      )}
      <label className="cm-f">
        حد الدروس الخاصة
        <input type="number" min="0" max="1000" inputMode="numeric" placeholder={`الحد العام (${globalLimit ?? '…'})`} value={lessons} onChange={(e) => setLessons(e.target.value)} />
      </label>

      <div className="nbx-btns">
        <button type="button" className="btn p" disabled={busy} onClick={() => run(() => api.setLimits(t.user_id, num(students), picked.length ? picked : null, num(lessons)), 'حُفظت الحدود')}>
          حفظ
        </button>
        {!t.is_default && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={confirm('def', () => api.setDefault(t.user_id), 'صار المعلم الأساسي')}>
              {sure === 'def' ? 'تأكيد: يصبح معلم كل من لا معلم له' : 'تعيين أساسياً'}
            </button>
            <button type="button" className={'btn' + (sure === 'del' ? ' del' : '')} disabled={busy} onClick={confirm('del', () => api.removeTeacher(t.user_id), 'أُزيل المعلم')}>
              {sure === 'del' ? 'تأكيد: يعود طلابه للأساسي' : 'إزالة'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// إدارة المعلمين وحدودهم (للمدير)
export default function TeachersView() {
  const { v } = useContext(UiContext);
  const { grades } = useLessons();
  const { toast } = useFx();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [global, setGlobal] = useState('');
  const [rev, setRev] = useState(0); // يعيد ضبط حقول البطاقات بعد كل تحميل

  const load = async () => {
    try {
      const [list, s] = await Promise.all([api.listTeachers(), api.getSettings()]);
      setData({ list: list || [], limit: s.private_lesson_limit });
      setGlobal(str(s.private_lesson_limit));
      setRev((r) => r + 1);
      setErr('');
    } catch (e) {
      setErr(errText(e));
    }
  };
  useEffect(() => {
    if (v === 'teachers') load();
  }, [v]);

  const run = async (action, done) => {
    setBusy(true);
    try {
      await action();
      toast(done);
      await load();
    } catch (e) {
      toast(errText(e), 4000);
    }
    setBusy(false);
  };

  return (
    <div id="tch" className="vw">
      <Hero title="المعلمون" sig="teachers">
        <HeroText badge="للمدير" title="المعلمون" sub="الإضافة والحدود والمعلم الأساسي" />
      </Hero>

      {err && <div className="card stc-err">{err}</div>}
      {!err && !data && <div className="card">جارٍ التحميل…</div>}
      {data && (
        <>
          <div className="card">
            <label className="cm-f">
              إضافة معلم (بريد حساب موجود في التطبيق)
              <input type="email" dir="ltr" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <div className="nbx-btns">
              <button type="button" className="btn p" disabled={busy || !email.includes('@')} onClick={() => run(async () => { await api.addTeacher(email.trim()); setEmail(''); }, 'أُضيف المعلم')}>إضافة</button>
            </div>
          </div>
          <div className="card">
            <label className="cm-f">
              الحد العام للدروس الخاصة لكل معلم
              <input type="number" min="0" max="1000" inputMode="numeric" value={global} onChange={(e) => setGlobal(e.target.value)} />
            </label>
            <div className="nbx-btns">
              <button type="button" className="btn" disabled={busy || num(global) == null} onClick={() => run(() => api.setGlobalLimit(num(global)), 'حُفظ الحد العام')}>حفظ الحد العام</button>
            </div>
          </div>
          {data.list.map((t) => (
            <Teacher key={`${t.user_id}:${rev}`} t={t} grades={grades} globalLimit={data.limit} busy={busy} run={run} />
          ))}
        </>
      )}
    </div>
  );
}
