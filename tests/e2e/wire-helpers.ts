import type { Page } from '@playwright/test';
import { EXHIBITS } from '../../src/data/exhibits';
import { routes } from '../../src/data/routes';

export const ALL_ROUTES: string[] = routes(EXHIBITS);
export const PLACES = ['/', '/court', '/projects', '/work', '/research', '/education', '/personal', '/press'];

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export async function mode(page: Page): Promise<string> {
  return page.evaluate(() => window.__hall!.mode());
}

export async function stateName(page: Page): Promise<string> {
  return page.evaluate(() => window.__hall!.state().name);
}
