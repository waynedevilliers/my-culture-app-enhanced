// Demo content: six published organisations with images and one
// certificate each, so the pages can be looked at without entering data.
//
//   npm run seed:demo               add (skips organisations already there)
//   npm run seed:demo -- --remove   delete all demo content again
//
// Demo organisations are found by their `.example` emails, so real data is
// never touched. Remove the demo content before the site goes live.

import { PrismaClient } from '@prisma/client';
import { newRecipientCode } from '../src/lib/certificates';
import { DEMO_IMAGE_PREFIX, DEMO_ORGANIZATIONS } from '../src/lib/seed/demo';

const prisma = new PrismaClient();
const demoEmails = DEMO_ORGANIZATIONS.map((org) => org.email);

async function add() {
  let added = 0;
  for (const org of DEMO_ORGANIZATIONS) {
    const existing = await prisma.organization.findUnique({
      where: { email: org.email },
      select: { id: true },
    });
    if (existing) continue;

    const { certificate } = org;
    await prisma.$transaction(async (tx) => {
      const logo = await tx.image.create({
        data: {
          url: org.image,
          fileName: org.image.slice(DEMO_IMAGE_PREFIX.length),
        },
      });
      const created = await tx.organization.create({
        data: {
          name: org.name,
          email: org.email,
          description: org.description,
          city: org.city,
          published: true,
          verified: true,
          approvalStatus: 'approved',
          approvedAt: new Date(),
          logoId: logo.id,
        },
      });
      await tx.image.update({
        where: { id: logo.id },
        data: { organizationId: created.id },
      });
      await tx.certificate.create({
        data: {
          organizationId: created.id,
          language: certificate.language,
          color: certificate.color,
          introText: certificate.introText,
          achievement: certificate.achievement,
          addition: certificate.addition,
          signatures: certificate.signatures,
          issuedDate: new Date(certificate.issuedDate),
          recipients: {
            create: certificate.recipients.map((recipient) => ({
              ...recipient,
              code: newRecipientCode(),
            })),
          },
        },
      });
    });
    added += 1;
  }
  console.log(
    `Demo content: ${added} organisations added, ` +
      `${DEMO_ORGANIZATIONS.length - added} already present.`
  );
}

async function remove() {
  // Certificates and recipients go with their organisation (cascade).
  const [organizations, images] = await prisma.$transaction([
    prisma.organization.deleteMany({ where: { email: { in: demoEmails } } }),
    prisma.image.deleteMany({
      where: { url: { startsWith: DEMO_IMAGE_PREFIX } },
    }),
  ]);
  console.log(
    `Demo content removed: ${organizations.count} organisations, ${images.count} images.`
  );
}

(process.argv.includes('--remove') ? remove() : add())
  .catch((error) => {
    console.error(
      'Demo seed failed:',
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
