import Chips from '../../components/Chips';
import PageHeader from '../../components/PageHeader';
import { useAsyncData } from '../../hooks/useAsyncData';
import { getUserAcademics } from '../../services/userService';
import { ROLE_LABELS, getFullName, getInitials } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();
  const isTeacher = user.role === 'TEACHER';
   const { data: academics } = useAsyncData(() => getUserAcademics(user), [user.id]);
  const groups = academics?.groups ?? [];
  const subjects = academics?.subjects ?? [];

  return (
    <>
      <PageHeader title="Mi perfil" description="Consulta tus datos." />
      <div className="profile-grid">
        <div className="card pad">
          <div className="profile-id">
            <span className="avatar lg">{getInitials(user)}</span>
            <div>
              <h3>{getFullName(user)}</h3>
              <span className="badge info">{ROLE_LABELS[user.role]}</span>
            </div>
          </div>
          <dl className="facts">
            <div><dt>Código</dt><dd>{user.code}</dd></div>
            <div><dt>Correo institucional</dt><dd>{user.email}</dd></div>
            <div><dt>{isTeacher ? 'Grupos que atiende' : 'Grupo'}</dt><dd><Chips items={groups} /></dd></div>
            {isTeacher && <div><dt>Asignaturas que imparte</dt><dd><Chips items={subjects} /></dd></div>}
          </dl>
        </div>
      </div>
    </>
  );
}