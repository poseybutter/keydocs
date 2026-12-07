import { Fragment } from "react";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 검색어랑 겹치는 부분을 <mark>로 칠해요. 여러 단어면 단어마다 */
export function Hl({ text, q }: { text: string; q?: string }) {
  const terms = (q ?? "").trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map(escape).join("|")})`, "gi");
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? <mark key={i} className="hl">{p}</mark> : <Fragment key={i}>{p}</Fragment>
      )}
    </>
  );
}
