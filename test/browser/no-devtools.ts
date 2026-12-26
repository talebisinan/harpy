import { chromium } from "playwright-core";

/* Preloaded into a script so that Chrome refuses DevTools sessions, as Firefox and WebKit do. */
const launch = chromium.launch.bind(chromium);
chromium.launch = async options => {
  const browser = await launch(options);
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async options => {
    const page = await newPage(options);
    page.context().newCDPSession = () => Promise.reject(new Error("CDP session is only available in Chromium"));
    return page;
  };
  return browser;
};
