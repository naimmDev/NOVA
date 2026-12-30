import { useState } from 'react';
import { StudentsPage, TeachersPage } from './UsersPage';

const VIEWS = [
  { id: 'teachers', label: 'Docentes', Page: TeachersPage },
  { id: 'students', label: 'Estudiantes', Page: StudentsPage },
];

export default function AdminUsersPage() {
  const [viewId, setViewId] = useState(VIEWS[0].id);
  const { Page } = VIEWS.find((view) => view.id === viewId);

  return (
    <>
      <div className="tabs" style={{ width: 'fit-content', marginBottom: 18 }}>
        {VIEWS.map((view) => (
          <button key={view.id} type="button" className={view.id === viewId ? 'on' : ''}
            aria-pressed={view.id === viewId} onClick={() => setViewId(view.id)}>
            {view.label}
          </button>
        ))}
      </div>
      <Page />
    </>
  );
}