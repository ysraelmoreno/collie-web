import type { Metadata } from "next";
import { RootDocument } from "@/components/RootDocument";
import { Footer } from "@/components/landing/Closing";
import { Nav } from "@/components/landing/Nav";
import { ButtonLink, Container, Eyebrow } from "@/components/landing/ui";
import { docsPath, localePath } from "@/i18n";
import { siteViewport } from "@/lib/site";

export const metadata: Metadata = {
  title: "Page not found — Collie",
  robots: { index: false },
};

export const viewport = siteViewport;

// Unmatched URLs of either locale land here; the copy is bilingual.
export default function GlobalNotFound() {
  return (
    <RootDocument locale="en">
      <Nav locale="en" />
      <main>
        <Container className="flex flex-col items-start gap-5 py-24 lg:py-40">
          <Eyebrow>404</Eyebrow>
          <h1 className="text-[40px] leading-[44px] font-extrabold tracking-[-0.03em] lg:text-[56px] lg:leading-[60px]">
            This page wandered off.
          </h1>
          <p className="text-lg leading-7 text-text-secondary">
            Esta página não existe. · This page does not exist.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={localePath.en} primary>
              Back to Collie
            </ButtonLink>
            <ButtonLink href={docsPath.en}>Read the docs</ButtonLink>
            <ButtonLink href={localePath.pt}>Ir para o início (PT)</ButtonLink>
          </div>
        </Container>
      </main>
      <Footer locale="en" />
    </RootDocument>
  );
}
