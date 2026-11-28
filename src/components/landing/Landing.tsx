import { getDictionary, localePath, ogImagePath, type Locale } from "@/i18n";
import { absoluteUrl, GITHUB_URL } from "@/lib/site";
import { BuildIt } from "./BuildIt";
import { FinalCta, Footer } from "./Closing";
import { Download } from "./Download";
import { Features } from "./Features";
import { Hero } from "./Hero";
import { HowItWorks } from "./HowItWorks";
import { Nav } from "./Nav";
import { Pain } from "./Pain";
import { Pillars } from "./Pillars";

export function Landing({ locale }: { locale: Locale }) {
  const { meta } = getDictionary(locale);
  // Structured data for search engines: what Collie is, that it is free and where it runs.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Collie",
    description: meta.description,
    url: absoluteUrl(localePath[locale]),
    image: absoluteUrl(ogImagePath(localePath[locale])),
    applicationCategory: "DeveloperApplication",
    operatingSystem: "macOS 15",
    inLanguage: meta.lang,
    license: "https://opensource.org/licenses/MIT",
    codeRepository: GITHUB_URL,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <>
      <script
        type="application/ld+json"
        // Static data from our own dictionary; `<` escaped so it can't close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Nav locale={locale} />
      <main>
        <Hero locale={locale} />
        <Pain locale={locale} />
        <Pillars locale={locale} />
        <Features locale={locale} />
        <HowItWorks locale={locale} />
        <Download locale={locale} />
        <BuildIt locale={locale} />
        <FinalCta locale={locale} />
      </main>
      <Footer locale={locale} />
    </>
  );
}
