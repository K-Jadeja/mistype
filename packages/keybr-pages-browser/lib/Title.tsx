import { type PageInfo, siteName } from "@keybr/pages-shared";
import { useEffect } from "react";
import { useIntl } from "react-intl";

export function Title({ page }: { readonly page: PageInfo }) {
  const { formatMessage } = useIntl();
  const title = `${formatMessage(page.title)} · ${siteName}`;
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
