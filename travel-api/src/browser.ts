import fs from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';

export class BlockedError extends Error {
  readonly code = 'BLOCKED_OR_RATE_LIMITED';
  constructor(message: string) {
    super(message);
    this.name = 'BlockedError';
  }
}

function findChromeExecutable(): string | undefined {
  const fromEnv = process.env.PLAYWRIGHT_CHROME_PATH?.trim();
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
          'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : process.platform === 'darwin'
        ? [
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ]
        : [
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
          ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  // Fall back to Playwright's own installed Chromium (e.g., inside mcr.microsoft.com/playwright Docker image)
  return undefined;
}

class Semaphore {
  private current = 0;
  private queue: Array<() => void> = [];
  constructor(private readonly max: number) {}

  async acquire(): Promise<void> {
    if (this.current < this.max) {
      this.current++;
      return;
    }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.current++;
  }

  release(): void {
    this.current = Math.max(0, this.current - 1);
    const next = this.queue.shift();
    if (next) next();
  }
}

export class BrowserPool {
  private browser: Browser | null = null;
  private launching: Promise<Browser> | null = null;
  private sem: Semaphore;

  constructor(maxConcurrentPages = 2) {
    this.sem = new Semaphore(Math.max(1, maxConcurrentPages));
  }

  isReady(): boolean {
    return Boolean(this.browser && this.browser.isConnected());
  }

  private async ensureBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) return this.browser;
    if (this.launching) return this.launching;

    this.launching = (async () => {
      const executablePath = findChromeExecutable();
      const browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--no-first-run',
          '--disable-extensions',
        ],
      });
      browser.on('disconnected', () => {
        if (this.browser === browser) this.browser = null;
      });
      this.browser = browser;
      return browser;
    })().finally(() => {
      this.launching = null;
    });

    return this.launching;
  }

  async withPage<T>(
    opts: { locale?: string; blockImages?: boolean },
    fn: (page: Page) => Promise<T>
  ): Promise<T> {
    await this.sem.acquire();
    let context: BrowserContext | null = null;
    try {
      const browser = await this.ensureBrowser();
      context = await browser.newContext({
        viewport: { width: 1366, height: 900 },
        locale: opts.locale || 'en-US',
        timezoneId: 'Europe/Lisbon',
      });

      const page = await context.newPage();

      // Bloqueia apenas fontes/vídeos/analytics pesados para acelerar o carregamento das páginas públicas
      await page.route('**/*', (route) => {
        const type = route.request().resourceType();
        const url = route.request().url();
        if (
          type === 'media' ||
          type === 'font' ||
          (opts.blockImages && type === 'image') ||
          /google-analytics\.com|googletagmanager\.com|doubleclick\.net/i.test(url)
        ) {
          return route.abort();
        }
        return route.continue();
      });

      return await fn(page);
    } finally {
      if (context) {
        await context.close().catch(() => {});
      }
      this.sem.release();
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
  }
}

/**
 * Deteta bloqueio ou CAPTCHA da Google (/sorry/ ou reCAPTCHA).
 * Nunca tenta contornar CAPTCHAs — aborta de imediato com BlockedError para fallback limpo.
 */
export async function assertNotBlocked(page: Page): Promise<void> {
  const url = page.url();
  if (/google\.[^/]+\/(?:sorry|sgsync)\b|\/recaptcha\//i.test(url)) {
    throw new BlockedError('Google returned a rate-limit or verification page (/sorry or /sgsync).');
  }
  const hasCaptcha = await page
    .evaluate(() => {
      if (/^verifying/i.test((document.title || '').trim())) {
        return true;
      }
      const txt = (document.body?.innerText || '').slice(0, 1500);
      if (/unusual traffic from your computer network|systems have detected unusual traffic/i.test(txt)) {
        return true;
      }
      return Boolean(document.querySelector('iframe[src*="recaptcha"], #captcha-form, form[action*="/sorry/"]'));
    })
    .catch(() => false);
  if (hasCaptcha) {
    throw new BlockedError('Google requested human verification (CAPTCHA / rate-limit).');
  }
}

/**
 * Lida com o aviso normal de preferências de cookies RGPD na UE (consent.google.com) clicando em "Reject all".
 * Não contorna nenhum CAPTCHA nem controlo anti-bot.
 */
export async function handleStandardCookieBannerIfPresent(page: Page): Promise<void> {
  const url = page.url();
  if (!/consent\.google\./i.test(url)) return;

  const selectors = [
    'button:has-text("Reject all")',
    'button:has-text("Rejeitar tudo")',
    'button:has-text("Rechazar todo")',
    'button:has-text("Tout refuser")',
    'button:has-text("Alle ablehnen")',
    'form[action*="consent"] button',
  ];

  for (const sel of selectors) {
    const btn = page.locator(sel).first();
    if ((await btn.count()) > 0 && (await btn.isVisible().catch(() => false))) {
      await btn.click({ timeout: 4000 }).catch(() => {});
      await page.waitForURL((u) => !/consent\.google\./i.test(u.href), { timeout: 12000 }).catch(() => {});
      await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(800);
      return;
    }
  }
}
