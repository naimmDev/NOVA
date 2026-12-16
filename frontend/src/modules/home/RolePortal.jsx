import AppShell from '../../components/AppShell';
import { useDbVersion } from '../../hooks/useDbVersion';
import { useHashSection } from '../../hooks/useHashSection';
import { getUnreadMessageCount } from '../../services/messageService';
import { getUnreadNotificationCount } from '../../services/notificationService';
import { useAuth } from '../auth/AuthContext';

// Layout shared by all four portals (SuperAdmin, Admin, Teacher, Student).
export default function RolePortal({ roleLabel, sections, pages }) {
  useDbVersion();
  const { user, signOut } = useAuth();
  const activeId = useHashSection(sections);
  const Page = pages[activeId];
  const sectionIds = new Set(sections.map((section) => section.id));
  const badges = {
    ...(sectionIds.has('messages') ? { messages: getUnreadMessageCount(user.id) } : {}),
    ...(sectionIds.has('notifications') ? { notifications: getUnreadNotificationCount(user.id) } : {}),
  };

  return (
    <AppShell user={user} roleLabel={roleLabel} sections={sections} activeId={activeId} badges={badges} onSignOut={signOut}>
      <Page />
    </AppShell>
  );
}