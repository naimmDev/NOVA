 import Chips from '../../components/Chips';
import CrudPage from '../../components/CrudPage';
import Icon from '../../components/Icon';
import PersonCell from '../../components/PersonCell';
import { ActiveStatusBadge } from '../../components/StatusBadge';
import { useAsyncData } from '../../hooks/useAsyncData';
import { canManageSchedule, canToggleUser } from '../../services/permissions';
import {
  MIN_PASSWORD_LENGTH,
  getAssignmentCatalog,
  listUsers,
  saveUser,
  setUserActive,
} from '../../services/userAdminService';
import { formatLocalDate, getFullName } from '../../utils/formatters';
import { openTeacherSchedule } from '../../utils/scheduleNavigation';
import { useAuth } from '../auth/AuthContext';
import { EMAIL, NATIONAL_ID, onlyName, onlyNationalId, randomPassword } from '../../utils/fieldRules';

const NATIONAL_ID_COLUMN = { label: 'Cédula', render: (row) => row.nationalId ?? '—' };

const ROLE_CONFIG = {
  TEACHER: {
    title: 'Docentes',
    singular: 'docente',
    personLabel: 'Docente',
    createdText: 'Docente creado',
    description: 'Registra a los docentes y asígnales sus grupos y asignaturas.',
    groupLabel: 'Grupos que atiende',
    subjectLabel: 'Asignaturas que imparte',
    hasNationalId: true,
    extraColumns: [
      NATIONAL_ID_COLUMN,
      { label: 'Grupos', render: (row) => <Chips items={row.groupNames} /> },
      { label: 'Asignaturas', render: (row) => <Chips items={row.subjectNames} /> },
    ],
  },
  STUDENT: {
    title: 'Estudiantes',
    singular: 'estudiante',
    personLabel: 'Estudiante',
    createdText: 'Estudiante creado',
    description: 'Registra a los estudiantes y colócalos en su grupo.',
    groupLabel: 'Grupo',
    groupHint: 'Normalmente un estudiante pertenece a un solo grupo.',
    hasNationalId: true,
    extraColumns: [NATIONAL_ID_COLUMN, { label: 'Grupo', render: (row) => <Chips items={row.groupNames} /> }],
  },
  ADMIN: {
    title: 'Administradores',
    singular: 'administrador',
    personLabel: 'Administrador',
    createdText: 'Administrador creado',
    description: 'Crea y controla las cuentas del personal administrativo de la escuela.',
    extraColumns: [{ label: 'Creado', render: (row) => formatLocalDate(row.createdAt) }],
  },
};

const DEFAULT_VALUES = {
  firstName: '', lastName: '', nationalId: '', email: '', password: '', groupIds: [], subjectIds: [], isActive: true,
};

const toFormValues = (row) => ({
  firstName: row.firstName,
  lastName: row.lastName,
  nationalId: row.nationalId ?? '',
  email: row.email,
  password: '',
  groupIds: row.groupIds,
  subjectIds: row.subjectIds,
  isActive: row.isActive,
});

// Active items, plus the ones already selected (so an inactive group is not silently dropped on edit).
const buildOptions = (items = [], selectedIds = []) =>
  items
    .filter((item) => item.isActive || selectedIds.includes(item.id))
    .map((item) => ({ value: item.id, label: item.isActive ? item.name : `${item.name} (inactivo)` }));

function UsersPage({ role }) {
  const config = ROLE_CONFIG[role];
  const { user: actor } = useAuth();
  const { data: catalog } = useAsyncData(getAssignmentCatalog);

  const getFields = (isNew) => [
       { key: 'firstName', label: 'Nombre', required: true, maxLength: 60, sanitize: onlyName },
    { key: 'lastName', label: 'Apellido', required: true, maxLength: 60, sanitize: onlyName },
    ...(config.hasNationalId ? [{
     key: 'nationalId', label: 'Cédula', wide: true, maxLength: 16,
sanitize: onlyNationalId, pattern: NATIONAL_ID, patternError: 'Cédula no válida. Ej. 8-1024-512 o E-8-12345.',
    }] : []),
    {
      key: 'email', label: 'Correo electrónico', type: 'email', required: true, wide: true,
      pattern: EMAIL, patternError: 'El correo debe tener @ y dominio.',
    },
    {
      key: 'password',
      label: 'Contraseña',
      type: 'password',
      required: 'create',
      wide: true,
      generate: randomPassword,
      hint: isNew
        ? `Contraseña generada (mínimo ${MIN_PASSWORD_LENGTH} caracteres). Cópiala antes de guardar.`
        : 'Déjala vacía para conservar la actual.',
    },
    ...(config.groupLabel ? [{
      key: 'groupIds',
      label: config.groupLabel,
      type: 'multi',
      wide: true,
      hint: config.groupHint,
      options: (values) => buildOptions(catalog?.groups, values.groupIds),
    }] : []),
    ...(config.subjectLabel ? [{
      key: 'subjectIds',
      label: config.subjectLabel,
      type: 'multi',
      wide: true,
      options: (values) => buildOptions(catalog?.subjects, values.subjectIds),
    }] : []),
    { key: 'isActive', label: 'Estado', type: 'checkbox', text: 'Cuenta activa', wide: true },
  ];

  const columns = [
    { label: 'Código', render: (row) => <code>{row.code}</code> },
    { label: config.personLabel, render: (row) => <PersonCell user={row} /> },
    ...config.extraColumns,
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
      title={config.title}
      description={config.description}
      singular={config.singular}
      createLabel={`Nuevo ${config.singular}`}
      createdText={config.createdText}
      load={() => listUsers([role])}
      columns={columns}
     searchText={(row) => `${getFullName(row)} ${row.email} ${row.code} ${row.nationalId ?? ''}`}
      getFields={getFields}
      defaults={DEFAULT_VALUES}
      getInitialValues={toFormValues}
      onSave={(values, row) => saveUser(actor, role, values, row?.id ?? null)}
      describeRow={getFullName}
      renderActions={role === 'TEACHER' && canManageSchedule(actor) ? (row) => row.isActive && (
        <button type="button" className="btn ghost sm" aria-label={`Ver o editar el horario de ${getFullName(row)}`}
          onClick={() => openTeacherSchedule(row.id)}>
          <Icon name="calendar" /> Ver/Editar horario
        </button>
      ) : undefined}
    />
  );
}

export const TeachersPage = () => <UsersPage role="TEACHER" />;
export const StudentsPage = () => <UsersPage role="STUDENT" />;
export const AdminsPage = () => <UsersPage role="ADMIN" />;