import { test } from "node:test";
import { equal, isTrue } from "rich-assert";

process.env.STATIC_SITE_URL = "https://host.example/dir/";
const { Pages } = await import("./pages.ts");
const { basePath, isStaticSite } = await import("./site.ts");

test("paths of localized pages of a static site", () => {
  isTrue(isStaticSite);
  equal(basePath, "/dir");
  equal(Pages.intlBase("en"), "/dir");
  equal(Pages.intlBase("de"), "/dir/de");
  equal(Pages.intlPath("/", "en"), "/dir/");
  equal(Pages.intlPath("/", "de"), "/dir/de");
  equal(Pages.intlPath("/help", "en"), "/dir/help");
  equal(Pages.intlPath("/help", "de"), "/dir/de/help");
});
