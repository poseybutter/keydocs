import { Fragment } from "react";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
