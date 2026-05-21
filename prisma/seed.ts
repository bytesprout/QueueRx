import { PrismaClient } from '@prisma/client';
import { scryptSync, randomBytes } from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

async function main() {
  console.log('Seeding database...');

  // Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-hospital' },
    update: {},
    create: { name: 'Demo Hospital Group', slug: 'demo-hospital' },
  });
  console.log(`Tenant: ${tenant.name} (${tenant.id})`);

  // Hospital
  const hospital = await prisma.hospital.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'DEMO' } },
    update: {},
    create: { tenantId: tenant.id, name: 'Demo City Hospital', code: 'DEMO' },
  });
  console.log(`Hospital: ${hospital.name} (${hospital.id})`);

  // Branch (no unique constraint — findFirst + create)
  let branch = await prisma.branch.findFirst({
    where: { tenantId: tenant.id, hospitalId: hospital.id, name: 'Main Branch', deletedAt: null },
  });
  if (!branch) {
    branch = await prisma.branch.create({
      data: { tenantId: tenant.id, hospitalId: hospital.id, name: 'Main Branch' },
    });
  }
  console.log(`Branch: ${branch.name} (${branch.id})`);

  // Users
  const usersData = [
    { email: 'admin@demo.local', role: 'TENANT_ADMIN' as const, label: 'Tenant Admin' },
    { email: 'receptionist@demo.local', role: 'RECEPTIONIST' as const, label: 'Receptionist' },
    { email: 'doctor@demo.local', role: 'DOCTOR' as const, label: 'Doctor' },
    { email: 'pharmacist@demo.local', role: 'PHARMACIST' as const, label: 'Pharmacist' },
  ];

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email: u.email } },
      update: {},
      create: {
        tenantId: tenant.id,
        hospitalId: hospital.id,
        branchId: branch.id,
        email: u.email,
        passwordHash: hashPassword('Password123!'),
        role: u.role,
      },
    });
    console.log(`User (${u.label}): ${user.email} (${user.id})`);
  }

  // Department (no unique constraint — findFirst + create)
  let dept = await prisma.department.findFirst({
    where: { tenantId: tenant.id, hospitalId: hospital.id, name: 'OPD', deletedAt: null },
  });
  if (!dept) {
    dept = await prisma.department.create({
      data: { tenantId: tenant.id, hospitalId: hospital.id, branchId: branch.id, name: 'OPD' },
    });
  }
  console.log(`Department: ${dept.name} (${dept.id})`);

  // Queue (no unique constraint — findFirst + create)
  let queue = await prisma.queue.findFirst({
    where: { tenantId: tenant.id, hospitalId: hospital.id, name: 'OPD Queue', deletedAt: null },
  });
  if (!queue) {
    queue = await prisma.queue.create({
      data: { tenantId: tenant.id, hospitalId: hospital.id, branchId: branch.id, name: 'OPD Queue' },
    });
  }
  console.log(`Queue: ${queue.name} (${queue.id})`);

  // Counter (no unique constraint — findFirst + create)
  let counter = await prisma.counter.findFirst({
    where: { tenantId: tenant.id, hospitalId: hospital.id, name: 'Counter 1', deletedAt: null },
  });
  if (!counter) {
    counter = await prisma.counter.create({
      data: {
        tenantId: tenant.id,
        hospitalId: hospital.id,
        branchId: branch.id,
        departmentId: dept.id,
        queueId: queue.id,
        name: 'Counter 1',
        isActive: true,
      },
    });
  }
  console.log(`Counter: ${counter.name} (${counter.id})`);

  console.log('\nSeed complete. Demo credentials:');
  console.log('  admin@demo.local / Password123!  (TENANT_ADMIN)');
  console.log('  receptionist@demo.local / Password123!  (RECEPTIONIST)');
  console.log('  doctor@demo.local / Password123!  (DOCTOR)');
  console.log('  pharmacist@demo.local / Password123!  (PHARMACIST)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
