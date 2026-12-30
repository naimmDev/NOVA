import { ToastProvider } from './components/ToastProvider';
import { AuthProvider, useAuth } from './modules/auth/AuthContext';
import LoginPage from './modules/auth/LoginPage';
import PendingRoleView from './modules/auth/PendingRoleView';
import AdminPortal from './modules/home/AdminPortal';
import StudentPortal from './modules/home/StudentPortal';
import SuperAdminPortal from './modules/home/SuperAdminPortal';
import TeacherPortal from './modules/home/TeacherPortal';

const PORTALS = {
  SUPERADMIN: SuperAdminPortal,
  ADMIN: AdminPortal,
  TEACHER: TeacherPortal,
  STUDENT: StudentPortal,
};

function AppRoutes() {
   const { user, loading } = useAuth();
  if (loading) return <p className="muted" style={{ textAlign: 'center', marginTop: '40vh' }}>Cargando…</p>;
  if (!user) return <LoginPage />;
  const Portal = PORTALS[user.role] ?? PendingRoleView;
  return <Portal />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </AuthProvider>
  );
}