import { useAuth } from './AuthContext';

export default function PendingRoleView() {
  const { signOut } = useAuth();
  return (
    <main className="pending">
      <div className="card pad">
        <h2>Acceso no autorizado</h2>
        <p className="muted">Tu cuenta no tiene un portal asignado en este momento.</p>
        <button type="button" className="btn primary" onClick={signOut}>Cerrar sesión</button>
      </div>
    </main>
  );
}