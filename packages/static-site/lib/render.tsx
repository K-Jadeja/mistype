import { type Manifest } from "@keybr/assets";
import { allLocales, defaultLocale, loadIntl } from "@keybr/intl";
import { ErrorPage, Shell, View } from "@keybr/pages-server";
import {
  type PageData,
  PageDataContext,
  type PageInfo,
  Pages,
  siteUrl,
} from "@keybr/pages-shared";
import { type IntlShape, RawIntlProvider } from "react-intl";

export type SiteFile = {
  readonly path: string;
  readonly content: string;
};

/** The pages which work without the server. */
const pages: readonly PageInfo[] = [
  Pages.practice,
  Pages.profile,
  Pages.help,
  Pages.typingTest,
  Pages.layouts,
  Pages.privacyPolicy,
];

export async function renderSite(
  manifest: Manifest,
): Promise<readonly SiteFile[]> {
  const view = new View(manifest);
  const files: SiteFile[] = [];
  for (const locale of allLocales) {
    const intl = await loadIntl(locale);
    for (const page of pages) {
      files.push({
        path: filePath(page, locale),
        content: renderPage(view, page, intl),
      });
    }
  }
  files.push({
    path: "404.html", // GitHub Pages expects this name.
    content: view.renderPage(
      <ErrorPage error={{ status: 404, message: "Not Found", expose: true }} />,
    ),
  });
  return files;
}

function filePath({ path }: PageInfo, locale: string): string {
  const dir = locale === defaultLocale ? "" : `${locale}/`;
  const name = path === "/" ? "index" : path.substring(1);
  return `${dir}${name}.html`;
}

function renderPage(view: View, page: PageInfo, intl: IntlShape): string {
  const pageData: PageData = {
    base: siteUrl,
    locale: intl.locale,
    user: null,
    publicUser: { id: null, name: "", imageUrl: null },
    settings: null,
  };
  return view.renderPage(
    <RawIntlProvider value={intl}>
      <PageDataContext.Provider value={pageData}>
        <Shell page={page} />
      </PageDataContext.Provider>
    </RawIntlProvider>,
  );
}
