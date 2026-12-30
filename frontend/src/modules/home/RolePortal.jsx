import AppShell from '../../components/AppShell';
import { useDbVersion } from '../../hooks/useDbVersion';
import { useHashSection } from '../../hooks/useHashSection';
import { getUnreadMessageCount } from '../../services/messageService';
import { getUnreadNotificationCount } from '../../services/notificationService';
import { useAuth } from '../auth/AuthContext';
import { getSchoolName } from '../../services/userService';
import { useAsyncData } from '../../hooks/useAsyncData';

// Layout shared by all four portals (SuperAdmin, Admin, Teacher, Student).
export default function RolePortal({ roleLabel, sections, pages }) {
   const version = useDbVersion();
  const { user, signOut } = useAuth();
  const activeId = useHashSection(sections);
  const Page = pages[activeId];
  const { data: messages } = useAsyncData(() => getUnreadMessageCount(user.id), [user.id, version]);
  const { data: notifications } = useAsyncData(() => getUnreadNotificationCount(user.id), [user.id, version]);
  const badges = { messages: messages ?? 0, notifications: notifications ?? 0 };
  return (
    <AppShell user={user} roleLabel={roleLabel} sections={sections} activeId={activeId} badges={badges} onSignOut={signOut} schoolName={getSchoolName()}>
      
      <Page />
    </AppShell>
  );
}