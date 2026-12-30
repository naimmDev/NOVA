import CrudPage from '../../components/CrudPage';
import PersonCell from '../../components/PersonCell';
import RoleBadge from '../../components/RoleBadge';
import { ActiveStatusBadge } from '../../components/StatusBadge';
import { canToggleUser } from '../../services/permissions';
import { listUsersPage, setUserActive } from '../../services/userAdminService';
import {getFullName } from '../../utils/formatters';
import { useAuth } from '../auth/AuthContext';

const TABS = [
  { label: 'Todos' },
  { label: 'Administradores', role: 'ADMIN' },
  { label: 'Docentes', role: 'TEACHER' },
  { label: 'Estudiantes', role: 'STUDENT' },
];

// SuperAdmin view: every account in the system. Read only, except for activating/deactivating.
export default function AllUsersPage() {
  const { user: actor } = useAuth();

  const columns = [
    { label: 'Código', render: (row) => <code>{row.code}</code> },
    { label: 'Usuario', render: (row) => <PersonCell user={row} /> },
    { label: 'Rol', render: (row) => <RoleBadge role={row.role} /> },
    {
      label: 'Estado',
      render: (row, { run }) => (
        <ActiveStatusBadge
          active={row.isActive}
          confirmMessage={`¿Desactivar a ${getFullName(row)}?`}
          onToggle={canToggleUser(actor, row)
            ? () => run(() => setUserActive(actor, row.id, !row.isActive), 'Estado actualizado')
            : undefined}
        />
      ),
    },
  ];

  return (
    <CrudPage
      title="Usuarios"
      description="Consulta todas las cuentas del sistema y activa o desactiva su acceso. La creación y edición de administradores se realiza desde «Administradores»."
      singular="usuario"
      load={() => listUsers(ALL_ROLES)}
      columns={columns}
      tabs={TABS}
      serverPaging
      load={({ tab, ...params }) => listUsersPage({ ...params, role: tab.role })}      canCreate={false}
      canEdit={false}
    />
  );
}