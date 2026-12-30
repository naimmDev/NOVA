import { db } from './mockDb';
import { getAnnouncementStatus } from './announcementService';
import { getRecentActivity } from './auditService';
import { listUsers } from './userAdminService';

const MAX_RECENT_ANNOUNCEMENTS = 4;
const RECENT_ACTIVITY_LIMIT = 6;

function countByRole(role) {
    const users = db.users.filter((user) => user.apiId && user.role === role);
  return { active: users.filter((user) => user.isActive).length, total: users.length };
}

export async function getAdminOverview() {
    await listUsers([]);
  const announcements = db.announcements.map((announcement) => ({
    ...announcement,
    status: getAnnouncementStatus(announcement),
  }));
  const activeStudentIds = new Set(
    db.users.filter((user) => user.role === 'STUDENT' && user.isActive).map((user) => user.id),
  );

  return {
    teachers: countByRole('TEACHER'),
    students: countByRole('STUDENT'),
    activeGroups: db.groups.filter((group) => group.isActive).length,
    publishedCount: announcements.filter((item) => item.status === 'ACTIVE').length,
    draftCount: announcements.filter((item) => item.status === 'DRAFT').length,
    studentsByGroup: db.groups
      .filter((group) => group.isActive)
      .map((group) => ({
        label: group.name,
        value: db.studentGroups.filter(
          (row) => row.groupId === group.id && activeStudentIds.has(row.studentId),
        ).length,
      })),
    recentAnnouncements: [...announcements]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_RECENT_ANNOUNCEMENTS),
  };
}
export async function getSuperAdminOverview() {
  await listUsers([]);
  const accounts = db.users.filter((user) => user.apiId);
  return {
    totalAccounts: accounts.length,
    inactiveAccounts: accounts.filter((user) => !user.isActive).length,
    admins: countByRole('ADMIN').total,
    teachers: countByRole('TEACHER').total,
    students: countByRole('STUDENT').total,
    recentActivity: await getRecentActivity(RECENT_ACTIVITY_LIMIT),
  };
}