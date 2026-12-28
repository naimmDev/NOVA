import RolePortal from './RolePortal';
import AdminDashboard from './AdminDashboard';
import AnnouncementsAdminPage from '../announcements/AnnouncementsAdminPage';
import SubjectsPage from '../subjects/SubjectsPage';
import GroupsPage from '../groups/GroupsPage';
import ScheduleAdminPage from '../horarios/ScheduleAdminPage';
import { StudentsPage, TeachersPage } from '../users/UsersPage';

const SECTIONS = [
  { id: 'home', label: 'Panel', icon: 'home' },
  { id: 'teachers', label: 'Docentes', icon: 'users' },
  { id: 'students', label: 'Estudiantes', icon: 'cap' },
  { id: 'groups', label: 'Grupos', icon: 'layers' },
  { id: 'subjects', label: 'Asignaturas', icon: 'book' },
  { id: 'schedules', label: 'Horario base', icon: 'calendar' },
  { id: 'announcements', label: 'Anuncios', icon: 'bell' },
];

const PAGES = {
  home: AdminDashboard,
  teachers: TeachersPage,
  students: StudentsPage,
  groups: GroupsPage,
  subjects: SubjectsPage,
  schedules: ScheduleAdminPage,
  announcements: AnnouncementsAdminPage,
};

export default function AdminPortal() {
  return <RolePortal roleLabel="Administración" sections={SECTIONS} pages={PAGES} />;
}