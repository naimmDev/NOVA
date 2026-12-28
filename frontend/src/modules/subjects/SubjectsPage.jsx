import Chips from '../../components/Chips';
import CrudPage from '../../components/CrudPage';
import { ActiveStatusBadge } from '../../components/StatusBadge';
import { deleteSubject, listSubjects, saveSubject, setSubjectActive } from '../../services/subjectService';
import { useAuth } from '../auth/AuthContext';

const FIELDS = [
  { key: 'name', label: 'Nombre de la asignatura', required: true, wide: true, maxLength: 60 },
  { key: 'isActive', label: 'Estado', type: 'checkbox', text: 'Asignatura activa', wide: true },
];

export default function SubjectsPage() {
  const { user } = useAuth();

  const columns = [
    { label: 'Asignatura', render: (row) => <b>{row.name}</b> },
    { label: 'Docentes', render: (row) => <Chips items={row.teacherNames} /> },
    {
      label: 'Estado',
      render: (row, { run }) => (
        <ActiveStatusBadge
          active={row.isActive}
          confirmMessage={`¿Desactivar la asignatura ${row.name}?`}
          onToggle={() => run(() => setSubjectActive(user, row.id, !row.isActive), 'Estado actualizado')}
        />
      ),
    },
  ];

  return (
    <CrudPage
      title="Asignaturas"
      description="Define las materias que se dictan en la escuela."
      singular="asignatura"
      createLabel="Nueva asignatura"
      createdText="Asignatura creada"
      deletedText="Asignatura eliminada"
      load={listSubjects}
      columns={columns}
      searchText={(row) => `${row.name} ${row.teacherNames.join(' ')}`}
      getFields={() => FIELDS}
      defaults={{ name: '', isActive: true }}
      getInitialValues={(row) => ({ name: row.name, isActive: row.isActive })}
      onSave={(values, row) => saveSubject(user, values, row?.id ?? null)}
      canDelete={(row) => !row.isInUse}
      onDelete={(row) => deleteSubject(user, row.id)}
    />
  );
}