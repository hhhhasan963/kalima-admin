import { AuthProvider, useAuth } from './hooks/useAuth.jsx';
import { StoreProvider } from './hooks/useStore.jsx';
import { LessonsProvider } from './hooks/useLessons.jsx';
import { FxProvider } from './hooks/useFx.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import ResetPasswordScreen from './components/ResetPasswordScreen.jsx';
import TeacherApp from './teacher/TeacherApp.jsx';

const Msg = ({ children }) => (
  <div className="splash" role="alert" style={{ padding: 24, textAlign: 'center' }}>{children}</div>
);

// لوحة التحكم: تسجيل دخول المدير فقط. الصلاحية الفعلية يفرضها الخادم.
function Gate() {
  const { configured, loading, user, recovery, ready, isAdmin, signOut } = useAuth();
  if (loading || (user && !ready)) return <Msg>جارٍ التحميل…</Msg>;
  if (!configured) return <Msg>خطأ في إعداد التطبيق: لا يوجد اتصال بالخادم.</Msg>;
  if (recovery) return <ResetPasswordScreen />;
  if (!user) return <AuthScreen />;
  if (!isAdmin)
    return (
      <Msg>
        <p>هذا الحساب لا يملك صلاحية الإدارة، أو تعذّر التحقق منها.</p>
        <button type="button" className="btn p" onClick={signOut}>تسجيل الخروج</button>
      </Msg>
    );
  return (
    <StoreProvider>
      <LessonsProvider>
        <FxProvider>
            <TeacherApp />
        </FxProvider>
      </LessonsProvider>
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
