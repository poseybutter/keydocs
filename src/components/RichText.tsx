import { codeParts } from "../lib/richtext";
import { InlineKeys } from "./Kbd";

/**
 * 메모·팁 글에서 코드 이름(slidesPerView, data-lenis-prevent, .on() 등)은 코드 서체로,
 * [[shift+F2]]처럼 감싼 키는 작은 키캡으로 보여줘요
 */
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
