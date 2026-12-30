import Chips from '../../components/Chips';
import CrudPage from '../../components/CrudPage';
import { ActiveStatusBadge } from '../../components/StatusBadge';
import { deleteGroup, listGroups, saveGroup, setGroupActive } from '../../services/groupService';
import { useAuth } from '../auth/AuthContext';
import { GRADE, onlyGrade, onlySection } from '../../utils/fieldRules';

const FIELDS = [
   {
    key: 'grade', label: 'Grado', required: true, sanitize: onlyGrade,
    pattern: GRADE, patternError: 'El grado es un número de 1 o 2 dígitos.',
  },
  { key: 'section', label: 'Sección', required: true, sanitize: onlySection },
  { key: 'isActive', label: 'Estado', type: 'checkbox', text: 'Grupo activo', wide: true },
];

export default function GroupsPage() {
  const { user } = useAuth();

  const columns = [
    { label: 'Grupo', render: (row) => <b>{row.name}</b> },
    { label: 'Docentes', render: (row) => <Chips items={row.teacherNames} /> },
    { label: 'Estudiantes', render: (row) => row.studentCount },
    {
      label: 'Estado',
      render: (row, { run }) => (
        <ActiveStatusBadge
          active={row.isActive}
          confirmMessage={`¿Desactivar el grupo ${row.name}?`}
          onToggle={() => run(() => setGroupActive(user, row.id, !row.isActive), 'Estado actualizado')}
        />
      ),
    },
  ];

  return (
    <CrudPage
      title="Grupos"
      description="Organiza los grupos de la escuela, por ejemplo 10°A o 11°B."
      singular="grupo"
      createLabel="Nuevo grupo"
      createdText="Grupo creado"
      deletedText="Grupo eliminado"
      load={listGroups}
      columns={columns}
      searchText={(row) => `${row.name} ${row.teacherNames.join(' ')}`}
      getFields={() => FIELDS}
      defaults={{ grade: '', section: '', isActive: true }}
      getInitialValues={(row) => ({ grade: row.grade, section: row.section, isActive: row.isActive })}
      onSave={(values, row) => saveGroup(user, values, row?.id ?? null)}
      canDelete={(row) => !row.isInUse}
      onDelete={(row) => deleteGroup(user, row.id)}
    />
  );
}