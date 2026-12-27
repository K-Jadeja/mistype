import { test } from "node:test";
import { equal, isFalse } from "rich-assert";
import { Pages } from "./pages.ts";
import { basePath, isStaticSite } from "./site.ts";

test("paths of localized pages", () => {
  isFalse(isStaticSite);
  equal(basePath, "");
  equal(Pages.intlBase("en"), "");
  equal(Pages.intlBase("de"), "/de");
  equal(Pages.intlPath("/", "en"), "/");
  equal(Pages.intlPath("/", "de"), "/de");
  equal(Pages.intlPath("/help", "en"), "/help");
  equal(Pages.intlPath("/help", "de"), "/de/help");
});
