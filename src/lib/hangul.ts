// 초성 검색: "ㅈㄷㅈㅅ" → 자동재생. 자모와 글자가 섞인 "자동ㅈ"(입력 중)도 맞춰요
// 검색어에 자음(ㄱ~ㅎ)이 있을 때만 쓰고, 없으면 search.ts가 그냥 indexOf로 찾아요

const INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const SYLLABLE_FIRST = 0xac00;
const SYLLABLE_LAST = 0xd7a3;
const PER_INITIAL = 588; // 중성 21 × 종성 28

// Windows 한글 입력기는 ㄱ 다음 ㅅ을 치면 "ㄳ" 한 글자로 합쳐요 → 초성 두 개로 풀어요
const SPLIT: Record<string, string> = {
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ",
  ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};

const isInitial = (c: string) => INITIALS.includes(c);

/** 한글 음절의 초성 ("자" → "ㅈ"). 음절이 아니면 undefined */
export function initialOf(c: string): string | undefined {
  const code = c.charCodeAt(0);
  if (code < SYLLABLE_FIRST || code > SYLLABLE_LAST) return undefined;
  return INITIALS[Math.floor((code - SYLLABLE_FIRST) / PER_INITIAL)];
}

/** 검색어를 초성 비교용으로: 겹자음(ㄳ)을 풀어요. 초성 검색이 아니면 undefined */
export function chosungQuery(q: string): string | undefined {
  const out = [...q].map((c) => SPLIT[c] ?? c).join("");
  return [...out].some(isInitial) ? out : undefined;
}

/**
 * text 안에서 q가 처음 맞는 위치 (없으면 -1). q의 자음은 그 자리 글자의 초성과 비교, 나머지는 같은 글자.
 * q는 chosungQuery()로 푼 것. 둘 다 이미 소문자 · 공백 제거된 상태
 */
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
