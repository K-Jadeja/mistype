import { siteName, sourceUrl } from "@keybr/pages-shared";
import { Article, Link } from "@keybr/widget";

export function PrivacyPolicyPage() {
  return (
    <Article>
      <h1>Privacy Policy</h1>
      <p>
        {siteName} has no accounts, no ads and no trackers, and it does not send
        your data anywhere.
      </p>

      <h2>What is stored, and where</h2>
      <p>
        Your typing history, the mistakes you make and your settings are kept in
        your own browser, on this device. Nobody else can see them, the author
        of this site included. A cookie remembers your theme.
      </p>
      <p>
        To delete the typing history, use the button on the profile page. To
        delete everything, clear the data of this site in your browser. It
        cannot be recovered, because there is no other copy.
      </p>

      <h2>History from keybr.com</h2>
      <p>
        If you install the optional browser extension, then it copies your
        typing history from keybr.com to this site, inside of your browser. It
        does not send it anywhere else.
      </p>

      <h2>Hosting</h2>
      <p>
        This site is hosted on GitHub Pages. GitHub logs the IP addresses of
        visitors for security purposes, as explained in the{" "}
        <Link href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
          GitHub privacy statement
        </Link>
        .
      </p>

      <h2>Check it yourself</h2>
      <p>
        The <Link href={sourceUrl}>source code</Link> is open. If you have a
        question about privacy, open an issue there.
      </p>
    </Article>
  );
}
