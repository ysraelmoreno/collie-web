import { CopyButton } from "./CopyButton";

/** A terminal card with a copy button: one command per line, after a `$`. */
export function Terminal({
  label,
  commands,
  commandsLabel,
  copy,
}: {
  label: string;
  commands: readonly string[];
  commandsLabel: string;
  copy: { idle: string; done: string };
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface font-mono">
      <div className="flex items-center justify-between bg-surface-2 px-4 py-[10px]">
        <span className="text-xs leading-[22px] text-text-secondary">
          {label}
        </span>
        <CopyButton
          text={commands.join("\n")}
          idle={copy.idle}
          done={copy.done}
        />
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label={commandsLabel}
        className="overflow-x-auto p-5 text-sm focus-visible:-outline-offset-2 leading-[22px] text-fg"
      >
        <code>
          {commands.map((cmd) => (
            <span key={cmd} className="block">
              <span aria-hidden="true" className="select-none">
                ${" "}
              </span>
              {cmd}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
