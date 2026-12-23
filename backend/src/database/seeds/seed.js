require('dotenv/config');
const bcrypt = require('bcrypt');
const prisma = require('../../config/prisma');

const DEMO_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'NovaDemo2026!';
const BCRYPT_ROUNDS = 10;

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);

  // 1. Default system settings
  const defaultSettings = [
    { key: 'schoolName', value: 'C.E.B.G. Aminta Martínez' },
    { key: 'loginBackgroundUrl', value: '' },
    { key: 'agendaEditDeadlineRule', value: 'MONDAY_START' },
  ];

  for (const item of defaultSettings) {
    await prisma.setting.upsert({
      where: { key: item.key },
      update: {},
      create: item,
    });
  }

  // 2. Users (idempotent by email)
  const usersData = [
    {
      code: 'SA-001',
      nationalId: null,
      firstName: 'Laura',
      lastName: 'Mendoza',
      email: 'superadmin@nova.edu',
      role: 'SUPERADMIN',
    },
    {
      code: 'ADM-001',
      nationalId: null,
      firstName: 'Carlos',
      lastName: 'Rojas',
      email: 'admin@nova.edu',
      role: 'ADMIN',
    },
    {
      code: 'DOC-001',
      nationalId: null,
      firstName: 'Andrés',
      lastName: 'Villarreal',
      email: 'andres.villarreal@nova.edu',
      role: 'TEACHER',
    },
    {
      code: 'DOC-002',
      nationalId: null,
      firstName: 'Sofía',
      lastName: 'Castillo',
      email: 'sofia.castillo@nova.edu',
      role: 'TEACHER',
    },
    {
      code: 'EST-001',
      nationalId: '8-1024-512',
      firstName: 'Valentina',
      lastName: 'Pérez',
      email: 'valentina.perez@nova.edu',
      role: 'STUDENT',
    },
    {
      code: 'EST-002',
      nationalId: '8-1019-284',
      firstName: 'Mateo',
      lastName: 'Gómez',
      email: 'mateo.gomez@nova.edu',
      role: 'STUDENT',
    },
  ];

  const users = {};
  for (const item of usersData) {
    users[item.code] = await prisma.user.upsert({
      where: { email: item.email },
      update: {},
      create: {
        ...item,
        passwordHash,
        isActive: true,
        mustChangePassword: false,
      },
    });
  }

  // 3. Groups
  const group10A = await prisma.group.upsert({
    where: { grade_section: { grade: '10', section: 'A' } },
    update: {},
    create: { grade: '10', section: 'A', name: '10°A', isActive: true },
  });
  const group10B = await prisma.group.upsert({
    where: { grade_section: { grade: '10', section: 'B' } },
    update: {},
    create: { grade: '10', section: 'B', name: '10°B', isActive: true },
  });

  // 4. Subjects
  const math = await prisma.subject.upsert({
    where: { name: 'Matemáticas' },
    update: {},
    create: { name: 'Matemáticas', isActive: true },
  });
  const spanish = await prisma.subject.upsert({
    where: { name: 'Español' },
    update: {},
    create: { name: 'Español', isActive: true },
  });

  // 5. Academic links
  await prisma.teacherGroup.createMany({
    data: [
      { teacherId: users['DOC-001'].id, groupId: group10A.id },
      { teacherId: users['DOC-001'].id, groupId: group10B.id },
      { teacherId: users['DOC-002'].id, groupId: group10A.id },
    ],
    skipDuplicates: true,
  });

  await prisma.teacherSubject.createMany({
    data: [
      { teacherId: users['DOC-001'].id, subjectId: math.id },
      { teacherId: users['DOC-002'].id, subjectId: spanish.id },
    ],
    skipDuplicates: true,
  });

  await prisma.studentGroup.createMany({
    data: [
      { studentId: users['EST-001'].id, groupId: group10A.id },
      { studentId: users['EST-002'].id, groupId: group10B.id },
    ],
    skipDuplicates: true,
  });

  // 6. Initial ScheduleBlocks for DOC-001 & DOC-002
  await prisma.scheduleBlock.createMany({
    data: [
      { teacherId: users['DOC-001'].id, groupId: group10A.id, subjectId: math.id, dayOfWeek: 1, blockNumber: 1 },
      { teacherId: users['DOC-001'].id, groupId: group10A.id, subjectId: math.id, dayOfWeek: 1, blockNumber: 2 },
      { teacherId: users['DOC-001'].id, groupId: group10B.id, subjectId: math.id, dayOfWeek: 2, blockNumber: 1 },
      { teacherId: users['DOC-002'].id, groupId: group10A.id, subjectId: spanish.id, dayOfWeek: 1, blockNumber: 3 },
    ],
    skipDuplicates: true,
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
