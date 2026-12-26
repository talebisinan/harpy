import { chromium, devices, firefox, webkit, type Browser, type BrowserContextOptions, type LaunchOptions, type Locator, type Page } from "playwright-core";

const engines = { chrome: chromium, firefox, webkit };
const phones = { chrome: "Pixel 7", firefox: "Pixel 7", webkit: "iPhone 15" } as const;
export type BrowserName = keyof typeof engines;

/** The browser that the tests run in: `HARPY_TEST_BROWSER`, or Chrome. */
export const browserName = readBrowserName();
/** Whether `HARPY_TEST_PHONE` asks for the screen of a phone, with taps instead of clicks. */
export const isPhone = Boolean(process.env.HARPY_TEST_PHONE);

/** What every page made for phones has. Without it they show the page as wide as on a computer. */
export const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';

function readBrowserName(): BrowserName {
  const name = process.env.HARPY_TEST_BROWSER ?? "chrome";
  if (!Object.hasOwn(engines, name)) throw new Error(`HARPY_TEST_BROWSER must be one of ${Object.keys(engines).join(", ")}, not "${name}"`);
  return name as BrowserName;
}

/** Starts the browser under test. `chromeArguments` are left out in other browsers. */
export async function launchBrowser(chromeArguments: string[] = []): Promise<Browser> {
  const options: LaunchOptions = browserName === "chrome" ? { ...installedChrome(), args: chromeArguments } : {};
  const browser = await engines[browserName].launch(options);
  return isPhone ? asPhone(browser) : browser;
}

/** Google Chrome where it is usually installed, or the program that `HARPY_TEST_CHROME` names, for systems without such a place. */
function installedChrome(): LaunchOptions {
  const executablePath = process.env.HARPY_TEST_CHROME;
  return executablePath ? { executablePath } : { channel: "chrome" };
}

/** Makes every page of `browser` a phone's, so that the tests themselves do not have to know. */
function asPhone(browser: Browser): Browser {
  const { defaultBrowserType: _, isMobile, ...phone } = devices[phones[browserName]]!;
  // Firefox has no emulation of mobile pages, only of their size and touch.
  const settings: BrowserContextOptions = browserName === "firefox" ? phone : { ...phone, isMobile };
  const newContext = browser.newContext.bind(browser);
  const newPage = browser.newPage.bind(browser);
  browser.newContext = async options => {
    const context = await newContext({ ...options, ...settings });
    context.on("page", tapInsteadOfClick);
    return context;
  };
  browser.newPage = async options => {
    const page = await newPage({ ...options, ...settings });
    tapInsteadOfClick(page);
    return page;
  };
  return browser;
}

function tapInsteadOfClick(page: Page): void {
  // All locators share one class, which Playwright does not export.
  const locators = Object.getPrototypeOf(page.locator("body")) as Locator;
  locators.click = async function (options = {}) {
    for (let i = 0; i < (options.clickCount ?? 1); i++) await this.tap(options);
  };
  const pages = Object.getPrototypeOf(page) as Page;
  pages.click = function (selector, options) {
    return this.locator(selector).click(options);
  };
}
