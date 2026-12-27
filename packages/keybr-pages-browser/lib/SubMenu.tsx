import {
  allLocales,
  defaultLocale,
  useIntlDisplayNames,
  usePreferredLocale,
} from "@keybr/intl";
import { Pages, sourceUrl } from "@keybr/pages-shared";
import { Link as StaticLink } from "@keybr/widget";
import { FormattedMessage, useIntl } from "react-intl";
import { Link as RouterLink } from "react-router";
import * as styles from "./SubMenu.module.less";

export function SubMenu({ currentPath }: { readonly currentPath: string }) {
  const { formatMessage } = useIntl();
  return (
    <div className={styles.root}>
      <ImportLink />
      <SourceLink />
      <BasedOnLink />
      <RouterLink to={Pages.privacyPolicy.path}>
        {formatMessage(Pages.privacyPolicy.link.label)}
      </RouterLink>
      <LocaleSwitcher currentPath={currentPath} />
    </div>
  );
}

function ImportLink() {
  const { formatMessage } = useIntl();
  return (
    <StaticLink
      href={`${sourceUrl}/blob/master/extension/README.md`}
      target="github"
      title={formatMessage({
        id: "footer.importLink.description",
        defaultMessage:
          "Install the browser extension which adds your typing history from keybr.com.",
      })}
    >
      <FormattedMessage
        id="footer.importLink.text"
        defaultMessage="Import from keybr.com"
      />
    </StaticLink>
  );
}

function SourceLink() {
  const { formatMessage } = useIntl();
  return (
    <StaticLink
      href={sourceUrl}
      target="github"
      title={formatMessage({
        id: "footer.sourceLink.description",
        defaultMessage:
          "This is free software. Get the source code, report a problem or suggest an idea.",
      })}
    >
      <FormattedMessage
        id="footer.sourceLink.text"
        defaultMessage="Source code"
      />
    </StaticLink>
  );
}

function BasedOnLink() {
  const { formatMessage } = useIntl();
  return (
    <StaticLink
      href="https://github.com/aradzie/keybr.com"
      target="github"
      title={formatMessage({
        id: "footer.basedOnLink.description",
        defaultMessage:
          "This is a modified version of keybr.com by Aliaksandr Radzivanovich.",
      })}
    >
      <FormattedMessage
        id="footer.basedOnLink.text"
        defaultMessage="Based on keybr.com"
      />
    </StaticLink>
  );
}

function LocaleSwitcher({ currentPath }: { readonly currentPath: string }) {
  const { formatLanguageName, formatLocalLanguageName } = useIntlDisplayNames();
  const preferredLocale = usePreferredLocale();
  const primary = [];
  primary.push(
    <StaticLink
      className={styles.localeLink}
      href={Pages.intlPath(currentPath, preferredLocale)}
    >
      {formatLocalLanguageName(preferredLocale)}
    </StaticLink>,
  );
  if (preferredLocale !== defaultLocale) {
    primary.push(
      <StaticLink
        className={styles.localeLink}
        href={Pages.intlPath(currentPath, defaultLocale)}
      >
        {formatLocalLanguageName(defaultLocale)}
      </StaticLink>,
    );
  }
  const secondary = [];
  for (const locale of allLocales) {
    if (locale !== preferredLocale && locale !== defaultLocale) {
      if (secondary.length > 0) {
        secondary.push(" ");
      }
      secondary.push(
        <StaticLink
          className={styles.localeLink}
          href={Pages.intlPath(currentPath, locale)}
          title={`${formatLocalLanguageName(locale)} / ${formatLanguageName(locale)}`}
        >
          {locale}
        </StaticLink>,
      );
    }
  }
  return (
    <>
      {...primary}
      <span className={styles.localeList}>{...secondary}</span>
    </>
  );
}
