import type { KeyCombo, Os } from "../types/item";
import { Fragment } from "react";
import { OS_LABEL, OS_ORDER, labelOf, sortCombo, steps } from "../lib/keys";
import type { InlineKeys as InlineKeysValue } from "../lib/richtext";
import { detectOs } from "../lib/storage";
import { t } from "../lib/i18n";

/** 스크린리더용: ⌘ 같은 기호는 읽어주지 않거나 이상하게 읽어서 글자로 따로 둬요 */
const SPOKEN: Record<Os, Record<string, string>> = {
  mac: { meta: "Command", alt: "Option", shift: "Shift", ctrl: "Control" },
  win: { meta: "Windows", alt: "Alt", shift: "Shift", ctrl: "Ctrl" },
};

export function Kbd({ tokens, os, size = "md" }: { tokens: string[]; os: Os; size?: "inline" | "sm" | "md" | "lg" }) {
  // 차례로 누르는 키는 단계 사이에 "다음"을 넣어요: Ctrl N 다음 T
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

/**
 * Mac · Windows 키를 가로 두 열로. 데스크톱은 표 머리줄(.list__head)이 열 이름을 보여주고,
 * 좁은 화면에서는 칸마다 붙은 OS 라벨이 보여요. 키가 비어 있는 OS는 "—"
 */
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

/**
 * 메모 글 안의 키. Mac · Windows 키가 같으면(Shift+F2) 내 OS 기호로 한 번만,
 * 다르면(⌘ vs Ctrl) "Mac ⌘⌥Enter / Windows Ctrl+Alt+Enter"처럼 둘 다
 */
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
