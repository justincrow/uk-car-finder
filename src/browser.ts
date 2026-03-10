/**
 * Shared Playwright browser helper.
 * Uses the pre-installed Chromium binary.
 */
import os from "os";
import { chromium, Browser, BrowserContext, Page } from "playwright";

let _browser: Browser | null = null;

export async function getBrowser(): Promise<Browser> {
  if (!_browser) {
    const isLinux = os.platform() === "linux";
    const chromiumPath =
      process.env.CHROMIUM_PATH ||
      (isLinux
        ? "/root/.cache/ms-playwright/chromium-1194/chrome-linux/chrome"
        : undefined);
    _browser = await chromium.launch({
      headless: true,
      ...(chromiumPath ? { executablePath: chromiumPath } : { channel: "chrome" }),
      args: [
        "--no-first-run",
        ...(isLinux
          ? [
              "--no-sandbox",
              "--disable-setuid-sandbox",
              "--disable-dev-shm-usage",
              "--disable-gpu",
              "--no-zygote",
            ]
          : []),
      ],
    });
  }
  return _browser;
}

export async function closeBrowser(): Promise<void> {
  if (_browser) {
    await _browser.close();
    _browser = null;
  }
}

export async function newStealthContext(): Promise<BrowserContext> {
  const browser = await getBrowser();
  return browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    locale: "en-GB",
    timezoneId: "Europe/London",
    viewport: { width: 1280, height: 900 },
    extraHTTPHeaders: {
      "Accept-Language": "en-GB,en;q=0.9",
    },
  });
}

export async function fetchHtml(url: string, waitMs = 2000): Promise<string> {
  const ctx = await newStealthContext();
  let page: Page | null = null;
  try {
    page = await ctx.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(waitMs);
    return await page.content();
  } finally {
    if (page) await page.close();
    await ctx.close();
  }
}
