// Prisma seed script. Run with: npm run prisma:seed
// Requires SEED_ADMIN_PASSWORD (and optionally SEED_ADMIN_EMAIL).
// Safe to run more than once: every record is looked up before it is created.

import { randomBytes } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/auth';
import { readSeedAdminConfig } from '../src/lib/seed/config';

const prisma = new PrismaClient();

async function main() {
  const admin = readSeedAdminConfig();

  // The password is only set when the admin is first created; re-running
  // the seed never resets it.
  const adminUser = await prisma.user.upsert({
    where: { email: admin.email },
    update: {},
    create: {
      email: admin.email,
      firstName: 'Admin',
      lastName: 'User',
      password: await hashPassword(admin.password),
      role: 'SUPER_ADMIN',
      verified: true,
    },
  });

  await prisma.organization.upsert({
    where: { email: 'org@example.org' },
    update: {},
    create: {
      name: 'MyCulture Foundation',
      email: 'org@example.org',
      description: 'A platform for cultural events and community engagement',
      website: 'https://example.org',
      verified: true,
      published: true,
      approvalStatus: 'approved',
      approvedAt: new Date(),
      userId: adminUser.id,
    },
  });

  await prisma.subscriber.upsert({
    where: { email: 'subscriber@example.com' },
    update: {},
    create: {
      email: 'subscriber@example.com',
      token: randomBytes(24).toString('base64url'),
      confirmationSentAt: new Date(),
      confirmedAt: new Date(),
    },
  });

  console.log(
    `Seed complete: super admin ${admin.email}, 1 organization, 1 subscriber.`
  );
}

main()
  .catch((error) => {
    console.error(
      'Seed failed:',
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
