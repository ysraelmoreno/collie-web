import type { Viewport } from "next";

// Explicit domain first, then the Vercel production domain (set at build), then a local fallback.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();

export const GITHUB_URL = "https://github.com/ysraelmoreno/collie";
export const README_URL = `${GITHUB_URL}#readme`;
export const RELEASES_LATEST_URL = `${GITHUB_URL}/releases/latest`;
/** Fixed-name asset uploaded by the release workflow; vercel.json sends /download here. */
export const DMG_URL = `${RELEASES_LATEST_URL}/download/Collie.dmg`;
export const DOWNLOAD_PATH = "/download";
export const LATEST_RELEASE_API =
  "https://api.github.com/repos/ysraelmoreno/collie/releases/latest";

/** localStorage key for the explicit theme choice (ThemeToggle + RootDocument script). */
export const THEME_KEY = "theme";

/** Browser chrome follows the OS theme (ink / paper). */
export const siteViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#15171C" },
    { media: "(prefers-color-scheme: light)", color: "#F4F2ED" },
  ],
};
