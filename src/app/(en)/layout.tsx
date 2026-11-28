import { RootDocument } from "@/components/RootDocument";
import { localeMetadata } from "@/i18n";
import { siteViewport } from "@/lib/site";

export const metadata = localeMetadata("en");
export const viewport = siteViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
