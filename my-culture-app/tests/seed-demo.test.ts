import { existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { CertificateSchema } from '@/lib/schemas/certificate';
import { OrganizationSchema } from '@/lib/schemas/organization';
import { DEMO_IMAGE_PREFIX, DEMO_ORGANIZATIONS } from '@/lib/seed/demo';

describe('demo content', () => {
  it('has six organisations with unique emails', () => {
    expect(DEMO_ORGANIZATIONS).toHaveLength(6);
    const emails = DEMO_ORGANIZATIONS.map((org) => org.email);
    expect(new Set(emails).size).toBe(emails.length);
  });

  it('only uses reserved example domains, so no real inbox is reached', () => {
    for (const org of DEMO_ORGANIZATIONS) {
      expect(org.email).toMatch(/\.example$/);
      for (const recipient of org.certificate.recipients) {
        if (recipient.email) expect(recipient.email).toMatch(/@example\.com$/);
      }
    }
  });

  it.each(DEMO_ORGANIZATIONS)('$name passes the app validation', (org) => {
    expect(() =>
      OrganizationSchema.parse({
        name: org.name,
        email: org.email,
        description: org.description,
      })
    ).not.toThrow();
    // The form leaves empty optional fields out instead of sending null.
    const { addition, recipients, ...rest } = org.certificate;
    expect(() =>
      CertificateSchema.parse({
        ...rest,
        addition: addition ?? undefined,
        recipients: recipients.map((r) => ({
          name: r.name,
          email: r.email ?? undefined,
        })),
      })
    ).not.toThrow();
  });

  it.each(DEMO_ORGANIZATIONS)('$name has its image in public/demo', (org) => {
    expect(org.image.startsWith(DEMO_IMAGE_PREFIX)).toBe(true);
    expect(existsSync(join(process.cwd(), 'public', org.image))).toBe(true);
  });
});
