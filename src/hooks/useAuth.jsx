import { unregisterPush } from '../lib/notify.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authStorageKey, startedAsRecovery, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

// المستخدم المحفوظ على الجهاز (من جلسة supabase-js في localStorage). نقرؤه فوراً بلا شبكة.
// يُستعمل لأمرين: (1) نفتح التطبيق مباشرة من النسخة المحلية دون انتظار المصادقة، (2) بلا إنترنت وبجلسة منتهية يبقى التطبيق يعمل.
// عند عودة الاتصال يجدّد supabase-js الجلسة تلقائياً.
function storedUser() {
  try {
    const s = JSON.parse(localStorage.getItem(authStorageKey));
    return s && s.user && s.user.id ? s.user : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = لم يُحسم بعد
  // مستخدم محفوظ ← نفتح التطبيق فوراً. السبب: عند وجود جلسة منتهية الصلاحية وبلا إنترنت تنتظر getSession() إعادات محاولة تجديد
  // الرمز حتى 30 ثانية (AUTO_REFRESH_TICK_DURATION_MS في supabase-js)، فلو انتظرناها لعلقت شاشة «جارٍ التحميل» هذه المدة.
  const [offlineUser, setOfflineUser] = useState(() => (supabase ? storedUser() : null));
  const [authReady, setAuthReady] = useState(false); // انتهى getSession فعلاً (يُستعمل لعرض «غير متصل» بدقة)
  const [recovery, setRecovery] = useState(startedAsRecovery); // يفتح شاشة «كلمة مرور جديدة»
  useEffect(() => {
    if (!supabase) {
      setSession(null);
      setAuthReady(true);
      return;
    }
    let alive = true;
    // سقف انتظار 3 ثوانٍ لمن ليس عنده مستخدم محفوظ (لا نترك الشاشة معلّقة). لا سقف عند فتح رابط استعادة كلمة المرور.
    const cap = startedAsRecovery
      ? 0
      : setTimeout(() => {
          if (alive) setSession((s) => (s === undefined ? null : s));
        }, 3000);
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!alive) return;
        clearTimeout(cap);
        setAuthReady(true);
        if (data.session) {
          setOfflineUser(null);
          setSession(data.session);
        } else {
          // خطأ شبكة: نبقي المستخدم المحفوظ. بلا خطأ: الجلسة ملغاة فعلاً (مثلاً رمز التجديد مرفوض) ← شاشة الدخول
          setOfflineUser(error ? storedUser() : null);
          setSession(null);
        }
      })
      .catch(() => {
        if (!alive) return;
        clearTimeout(cap);
        setAuthReady(true);
        setOfflineUser(storedUser());
        setSession(null);
      });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (s) {
        setOfflineUser(null);
      }
      setSession(s);
    });
    return () => {
      alive = false;
      clearTimeout(cap);
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback((email, password) => supabase.auth.signInWithPassword({ email, password }), []);
  // يرسل رابط استعادة كلمة المرور إلى البريد (لا يكشف إن كان البريد مسجّلاً أم لا)
  const requestReset = useCallback(
    (email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }),
    []
  );
  // التحقق برمز البريد لاستعادة كلمة المرور
  const verifyCode = useCallback(async (email, token) => {
    const r = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
    if (!r.error) setRecovery(true);
    return r;
  }, []);
  const updatePassword = useCallback(async (password) => {
    const r = await supabase.auth.updateUser({ password });
    if (!r.error) setRecovery(false);
    return r;
  }, []);
  // يمسح الدروس المحفوظة بالجهاز عند الخروج حتى لا تبقى لمن لم يعد مسجّلاً
  const clearContentCache = () => {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('kalima:v2:') || k.startsWith('kalima:teacher:'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {}
  };
  const cancelRecovery = useCallback(async () => {
    setRecovery(false);
    await supabase.auth.signOut();
    clearContentCache();
  }, []);
  const signOut = useCallback(async () => {
    setOfflineUser(null);
    await unregisterPush().catch(() => {});
    await supabase.auth.signOut();
    clearContentCache();
  }, []);

  const user = (session && session.user) || offlineUser || null;

  // هل هذا الحساب مدير؟ (الصلاحية الفعلية يفرضها الخادم؛ هذا فقط لإظهار اللوحة)
  const uid = user && user.id;
  const [ainfo, setAinfo] = useState({ uid: null, value: false });
  useEffect(() => {
    if (!supabase || !uid) return;
    const key = 'kalima:teacher:' + uid;
    let cached = null;
    try {
      cached = localStorage.getItem(key);
    } catch {}
    let alive = true;
    if (cached === '1') setAinfo({ uid, value: true });
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (!alive) return;
      // خطأ شبكة: نبقي النتيجة المحفوظة
      if (error) return setAinfo({ uid, value: cached === '1' });
      setAinfo({ uid, value: data === true });
      try {
        localStorage.setItem(key, data === true ? '1' : '0');
      } catch {}
    });
    return () => {
      alive = false;
    };
  }, [uid]);
  const isAdmin = !!uid && ainfo.uid === uid && ainfo.value;
  const ready = !uid || ainfo.uid === uid;
  const value = useMemo(
    () => ({
      configured: !!supabase,
      loading: session === undefined && !offlineUser,
      user,
      isAdmin,
      ready,
      offline: authReady && !session && !!offlineUser,
      recovery,
      requestReset,
      verifyCode,
      updatePassword,
      cancelRecovery,
      signIn,
      signOut,
    }),
    [session, authReady, user, isAdmin, ready, offlineUser, recovery, requestReset, verifyCode, updatePassword, cancelRecovery, signIn, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
