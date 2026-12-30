import type { Advisory } from "../../src/lib/advisories";
import { vulnerabilitiesOf } from "../../src/lib/advisories";
import { LIB_LABEL, type Finding } from "./lint";
import { tr } from "./messages";
import { scriptSrcsAt, shownVersion, versionFromName, type Found } from "./vendor";

export const VULNERABLE = "vulnerable-version";

const TYPE_NAME = (a: Advisory) =>
  ({
    rce: tr("원격 코드 실행", "remote code execution"),
    dos: tr("서비스 거부", "denial of service"),
    prototype: tr("프로토타입 오염", "prototype pollution"),
    xss: "XSS",
    exposure: tr("소스 코드 노출", "source code exposure"),
  })[a.type] ?? a.summary;

const blank = (s: string) => s.replace(/[^\n]/g, " ");
export const withoutMarkupComments = (text: string) => text.replace(/<!--[\s\S]*?-->|<%--[\s\S]*?--%>/g, blank);
const withoutCodeComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm, blank);

function cdnImportsAt(script: string): { src: string; start: number; end: number }[] {
  return [...withoutCodeComments(script).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|"[^"\n]+"\s*:\s*)(["'])(https?:\/\/[^"'\n]+)\1/dg)].map((m) => {
    const [start, end] = m.indices![2]!;
    return { src: m[2], start, end };
  });
}

/** CDN의 swiper@12.1은 12.1의 마지막 패치 */
const servedVersion = (src: string, version: string) => (/@v?\d+\.\d+(?![\d.])/.test(src) && version.split(".").length === 2 ? `${version}.999` : version);

export function vulnerableFindings(text: string, script: string, markup: boolean, resolveSrc: (src: string) => Found | undefined = versionFromName): Finding[] {
  const loaded = [
    ...(markup ? scriptSrcsAt(withoutMarkupComments(text)).map((s) => ({ ...s, found: resolveSrc(s.src) })) : []),
    ...cdnImportsAt(markup ? withoutMarkupComments(script) : script).map((s) => ({ ...s, found: versionFromName(s.src) })),
  ];
  return loaded.flatMap(({ src, start, end, found }): Finding[] => {
    const hit = found && vulnerabilitiesOf(found.lib, servedVersion(src, found.version));
    if (!hit) return [];
    const [worst] = hit.advisories;
    const n = hit.advisories.length;
    const lib = `${LIB_LABEL[found.lib]} ${shownVersion(found.version)}`;
    const kinds = [...new Set(hit.advisories.map(TYPE_NAME))].join(", ");
    const update = hit.safe ? tr(` ${hit.safe} 이상으로 올리세요.`, ` Update to ${hit.safe} or later.`) : tr(" 아직 수정된 버전이 없습니다.", " There is no fixed version yet.");
    return [
      {
        start,
        end,
        severity: worst.severity === "critical" || worst.severity === "high" ? "warning" : "info",
        code: VULNERABLE,
        message: tr(`${lib}에는 알려진 보안 취약점이 ${n}건 있습니다(${kinds}).${update}`, `${lib} has ${n} known ${n === 1 ? "vulnerability" : "vulnerabilities"} (${kinds}).${update}`),
        docsUrl: `https://github.com/advisories/${worst.id}`,
      },
    ];
  });
}
