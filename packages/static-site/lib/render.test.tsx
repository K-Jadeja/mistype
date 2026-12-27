import { test } from "node:test";
import { Manifest } from "@keybr/assets";
import { load } from "cheerio";
import { deepEqual, equal, isTrue } from "rich-assert";

process.env.STATIC_SITE_URL = "https://host.example/dir/";
const { renderSite } = await import("./render.tsx");

test("render", async () => {
  const files = new Map(
    (await renderSite(Manifest.fake)).map(({ path, content }) => [
      path,
      content,
    ]),
  );

  deepEqual(
    [...files.keys()].filter((path) => !path.includes("/")),
    [
      "index.html",
      "profile.html",
      "help.html",
      "typing-test.html",
      "layouts.html",
      "privacy-policy.html",
      "404.html",
    ],
  );
  isTrue(files.has("de/index.html"));
  isTrue(files.has("de/help.html"));

  const $ = load(files.get("de/help.html")!);
  equal($("html").attr("lang"), "de");
  equal($("#root").length, 1);
  equal(
    $('link[rel="alternate"][hreflang="en"]').attr("href"),
    "https://host.example/dir/help",
  );
  equal(
    $('link[rel="alternate"][hreflang="fr"]').attr("href"),
    "https://host.example/dir/fr/help",
  );
  isTrue($("script#page-data").text().includes('"locale":"de"'));

  equal(load(files.get("404.html")!)("a").attr("href"), "/dir/");
});
