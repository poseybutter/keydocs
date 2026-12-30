import { codeParts } from "../lib/richtext";
import { InlineKeys } from "./Kbd";

export function RichText({ text }: { text: string }) {
  return (
    <>
      {codeParts(text).map((p, i) =>
        p.keys ? (
          <InlineKeys key={i} value={p.keys} />
        ) : p.code ? (
          <code key={i} className="ic">
            {p.text}
          </code>
        ) : (
          p.text
        )
      )}
    </>
  );
}
