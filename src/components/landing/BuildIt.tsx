import { getDictionary, type Locale } from "@/i18n";
import { Terminal } from "./Terminal";
import { Container, Eyebrow, H2, Lead } from "./ui";

export function BuildIt({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const b = t.build;
  return (
    <section
      id="build"
      aria-labelledby="build-title"
      className="py-16 lg:py-24"
    >
      <Container className="flex flex-col gap-8 xl:flex-row xl:items-center xl:gap-16">
        <div className="flex flex-col gap-4 xl:w-[480px] xl:shrink-0">
          <Eyebrow>{b.eyebrow}</Eyebrow>
          <H2 id="build-title">{b.title}</H2>
          <Lead>{b.body}</Lead>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Terminal
            label={b.terminal}
            commands={b.commands}
            commandsLabel={b.commandsLabel}
            copy={t.copy}
          />
          <p className="font-mono text-xs leading-[19px] text-muted">
            {b.note}
          </p>
        </div>
      </Container>
    </section>
  );
}
