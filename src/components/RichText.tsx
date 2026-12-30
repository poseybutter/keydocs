import { codeParts } from "../lib/richtext";
import { InlineKeys } from "./Kbd";

/** 코드 이름은 코드 서체, [[shift+F2]]는 키캡 */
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
