// 초성 검색 (ㅈㄷㅈㅅ · 자동ㅈ → 자동재생)

const INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const SYLLABLE_FIRST = 0xac00;
const SYLLABLE_LAST = 0xd7a3;
const PER_INITIAL = 588; // 중성 21 × 종성 28

// Windows 입력기가 합친 겹자음(ㄳ → ㄱㅅ) 분리
const SPLIT: Record<string, string> = {
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ",
  ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};

const isInitial = (c: string) => INITIALS.includes(c);

export function initialOf(c: string): string | undefined {
  const code = c.charCodeAt(0);
  if (code < SYLLABLE_FIRST || code > SYLLABLE_LAST) return undefined;
  return INITIALS[Math.floor((code - SYLLABLE_FIRST) / PER_INITIAL)];
}

export function chosungQuery(q: string): string | undefined {
  const out = [...q].map((c) => SPLIT[c] ?? c).join("");
  return [...out].some(isInitial) ? out : undefined;
}

/** q는 chosungQuery() 결과, 둘 다 소문자 · 공백 제거 상태. 없으면 -1 */
export function chosungIndex(text: string, q: string): number {
  const t = [...text];
  const p = [...q];
  outer: for (let i = 0; i + p.length <= t.length; i++) {
    for (let j = 0; j < p.length; j++) {
      const want = p[j];
      const got = t[i + j];
      if (got === want) continue;
      if (isInitial(want) && initialOf(got) === want) continue;
      continue outer;
    }
    return i;
  }
  return -1;
}
