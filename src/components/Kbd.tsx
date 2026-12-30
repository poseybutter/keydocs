import type { KeyCombo, Os } from "../types/item";
import { Fragment } from "react";
import { OS_LABEL, OS_ORDER, labelOf, sortCombo, steps } from "../lib/keys";
import type { InlineKeys as InlineKeysValue } from "../lib/richtext";
import { detectOs } from "../lib/storage";
import { t } from "../lib/i18n";

/** 스크린리더용 키 이름 */
const SPOKEN: Record<Os, Record<string, string>> = {
  mac: { meta: "Command", alt: "Option", shift: "Shift", ctrl: "Control" },
  win: { meta: "Windows", alt: "Alt", shift: "Shift", ctrl: "Ctrl" },
};

export function Kbd({ tokens, os, size = "md" }: { tokens: string[]; os: Os; size?: "inline" | "sm" | "md" | "lg" }) {
  const list = steps(sortCombo(tokens));
  const spoken = list.map((step) => step.map((t) => SPOKEN[os][t] ?? t).join(" + ")).join(`, ${t().then} `);
  return (
    <span className={`kbd-group kbd-group--${size}`}>
      <span className="blind">{spoken}</span>
      {list.map((step, si) => (
        <Fragment key={si}>
          {si > 0 && (
            <span className="kbd-then" aria-hidden="true">
              {t().then}
            </span>
          )}
          {step.map((t, i) => (
            <kbd key={i} className="kbd" aria-hidden="true">
              {labelOf(t, os)}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

export function KeyCols({ keys }: { keys: KeyCombo }) {
  return (
    <span className="keycols">
      {OS_ORDER.map((os) => (
        <span key={os} className="keycol">
          <span className="keycol__os">{OS_LABEL[os]}</span>
          {keys[os].length > 0 ? (
            <Kbd tokens={keys[os]} os={os} />
          ) : (
            <span className="keycol__none">
              <span aria-hidden="true">—</span>
              <span className="blind">{t().noKey}</span>
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

/** Mac · Windows 키가 같으면 한 번만 표시 */
export function InlineKeys({ value }: { value: InlineKeysValue }) {
  const { combo, only } = value;
  if (only) return <Kbd tokens={combo[only]} os={only} size="inline" />;
  if (combo.mac.join("+") === combo.win.join("+")) return <Kbd tokens={combo.mac} os={detectOs()} size="inline" />;
  return (
    <>
      {OS_ORDER.map((os, i) => (
        <Fragment key={os}>
          {i > 0 && " / "}
          {OS_LABEL[os]} <Kbd tokens={combo[os]} os={os} size="inline" />
        </Fragment>
      ))}
    </>
  );
}
