/*
 * The bundler fills in this constant at build time. If the address is given,
 * then the site is made of static files, there is no server behind it.
 */
const staticSiteUrl: string = process.env.STATIC_SITE_URL || "";

export const siteName = "Mistype";

export const siteUrl: string =
  staticSiteUrl || "https://k-jadeja.github.io/mistype/";

/** Where to get the source code. The license requires a link to it. */
export const sourceUrl = "https://github.com/K-Jadeja/mistype";

/**
 * Tells whether there is no server, which means that there are no accounts,
 * high scores, multiplayer and profiles of other people.
 */
export const isStaticSite: boolean = staticSiteUrl !== "";

/** Static files can be in a subdirectory of a host. Has no trailing slash. */
export const basePath: string = isStaticSite
  ? new URL(staticSiteUrl).pathname.replace(/\/$/, "")
  : "";
