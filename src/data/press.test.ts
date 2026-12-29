import { describe, expect, it } from 'vitest';
import { CONTACT, linkedAnswers, validateContact, type Contact } from './contact';
import { CONTACT_EMPTY, renderPage, renderPressQuestion } from './pages';
import { EXHIBITS } from './exhibits';

function withLinks(count: number): Contact {
  const labels = ['Email me', 'Connect on LinkedIn', 'See my GitHub'];
  const hrefs = ['mailto:someone@example.com', 'https://example.com/profile', 'https://example.com/code'];
  return {
    question: 'How can people reach you?',
    answers: labels.map((label, i) => ({ id: ['email', 'linkedin', 'github'][i] ?? 'extra', label, href: i < count ? (hrefs[i] ?? null) : null })),
  };
}

describe('press question block', () => {
  it('shows the empty line and no list with zero links', () => {
    const html = renderPressQuestion(withLinks(0));
    expect(html).toContain('class="press-question"');
    expect(html).toContain('<h2>How can people reach you?</h2>');
    expect(html).toContain(`<p class="empty">${CONTACT_EMPTY}</p>`);
    expect(html).not.toContain('<ul');
    expect(html).not.toContain('<a ');
  });

  it('lists one link with one link', () => {
    const html = renderPressQuestion(withLinks(1));
    expect(html).toContain('<ul class="answers"><li><a href="mailto:someone@example.com">Email me</a></li></ul>');
    expect(html).not.toContain('Contact links are coming.');
    expect(html.match(/<li>/g)?.length).toBe(1);
  });

  it('lists all three links with three links, in order, external ones with rel=noopener', () => {
    const html = renderPressQuestion(withLinks(3));
    expect(html.match(/<li>/g)?.length).toBe(3);
    const order = ['Email me', 'Connect on LinkedIn', 'See my GitHub'].map((l) => html.indexOf(`>${l}</a>`));
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1] ?? -1);
    expect(html).toContain('<a href="https://example.com/profile" rel="noopener">');
    expect(html).toContain('<a href="mailto:someone@example.com">');
  });

  it('renders the three real contact links', () => {
    expect(linkedAnswers(CONTACT)).toHaveLength(3);
    const html = renderPressQuestion();
    expect(html).toContain('<a href="https://www.linkedin.com/in/thedarianwong" rel="noopener">Connect on LinkedIn</a>');
    expect(html).toContain('<a href="https://github.com/thedarianwong" rel="noopener">See my GitHub</a>');
    expect(html).not.toContain(CONTACT_EMPTY);
  });

  it('renders the question block inside /press with one h1', () => {
    const body = renderPage('/press', EXHIBITS, new Map())?.body ?? '';
    expect(body.match(/<h1[\s>]/g)?.length).toBe(1);
    expect(body).toContain('class="press-question"');
  });

  it('throws if a link the rules refuse reaches the renderer', () => {
    const bad: Contact = { question: 'Q', answers: [{ id: 'x', label: 'X', href: 'javascript:alert(1)' }] };
    expect(() => renderPressQuestion(bad)).toThrow('href must be');
  });
});

describe('contact validator', () => {
  it('accepts null, mailto:, https: and site paths', () => {
    expect(validateContact({ question: 'Q', answers: [{ id: 'x', label: 'X', href: null }] })).toEqual([]);
    expect(validateContact({ question: 'Q', answers: [{ id: 'x', label: 'X', href: '/files/resume.pdf' }] })).toEqual([]);
    expect(validateContact(withLinks(3))).toEqual([]);
    expect(validateContact(CONTACT)).toEqual([]);
  });

  it('rejects other schemes, plain hosts, traversal and protocol-relative paths', () => {
    for (const href of ['http://example.com', 'javascript:alert(1)', 'example.com', '//evil.example', '/files/../secret', 'data:text/html,x', 'https://']) {
      const errors = validateContact({ question: 'Q', answers: [{ id: 'x', label: 'X', href }] });
      expect(errors, href).toHaveLength(1);
    }
  });

  it('rejects an empty question, a duplicate id and a bad id', () => {
    const errors = validateContact({
      question: ' ',
      answers: [
        { id: 'email', label: 'Email', href: null },
        { id: 'email', label: 'Email again', href: null },
        { id: 'Bad Id', label: 'X', href: null },
      ],
    });
    expect(errors.length).toBe(3);
  });
});
