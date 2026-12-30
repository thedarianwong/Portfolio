// The Press Conference answers (M5-B2). An answer's href is null until Darian supplies that link; answers with a link are shown. Nothing here is guessed:
// no address or link is taken from git config, an old site or another file. Null answers are not shown.
// Pure data and a validator, no imports, so it can sit in the eager entry graph.

export interface ContactAnswer {
  id: string;
  label: string;
  /** null until Darian supplies the link. */
  href: string | null;
}

export interface Contact {
  question: string;
  answers: readonly ContactAnswer[];
}

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAILTO = /^mailto:[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
/** A site path such as /files/resume.pdf: letters, digits, dots, dashes, slashes; no "..", no "//". */
const SITE_PATH = /^\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;

/** The only link forms allowed in the contact answers: mailto:, https: or a site path. */
export function isAllowedContactHref(href: string): boolean {
  if (MAILTO.test(href)) return true;
  if (SITE_PATH.test(href) && !href.includes('..') && !href.includes('//')) return true;
  if (href.startsWith('https://')) {
    try {
      return new URL(href).protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

/** Checks the contact data. Returns one message per problem; [] means valid. */
export function validateContact(contact: Contact): string[] {
  const errors: string[] = [];
  if (contact.question.trim() === '') errors.push('contact: question is empty');
  const seen = new Set<string>();
  for (const a of contact.answers) {
    const where = `contact answer "${a.id}"`;
    if (!KEBAB.test(a.id)) errors.push(`${where}: id must be kebab-case`);
    if (seen.has(a.id)) errors.push(`${where}: duplicate id`);
    seen.add(a.id);
    if (a.label.trim() === '') errors.push(`${where}: label is empty`);
    if (a.href !== null && !isAllowedContactHref(a.href)) {
      errors.push(`${where}: href must be mailto:, https: or a site path like /files/...`);
    }
  }
  return errors;
}

/** The answers that have a link, in order. */
export function linkedAnswers(contact: Contact): Array<ContactAnswer & { href: string }> {
  return contact.answers.filter((a): a is ContactAnswer & { href: string } => a.href !== null);
}

export const CONTACT: Contact = {
  question: 'How can people reach you?',
  answers: [
    { id: 'email', label: 'Email me', href: 'mailto:thedarianwong@gmail.com' },
    { id: 'linkedin', label: 'Connect on LinkedIn', href: 'https://www.linkedin.com/in/thedarianwong' },
    { id: 'github', label: 'See my GitHub', href: 'https://github.com/thedarianwong' },
  ],
};
