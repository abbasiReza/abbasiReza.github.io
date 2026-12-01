import { describe, it, expect } from 'vitest';
import { obfuscateEmail, revealEmail } from '@/lib/email';

describe('email obfuscation', () => {
  it('round-trips', () =>
    expect(revealEmail(obfuscateEmail('reza.abbasi@epfl.ch'))).toBe('reza.abbasi@epfl.ch'));

  it('hides the address', () => {
    const token = obfuscateEmail('reza.abbasi@epfl.ch');
    expect(token).not.toContain('@');
    expect(token).not.toMatch(/epfl|abbasi/);
  });
});
