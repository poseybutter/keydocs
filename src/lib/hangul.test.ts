import { describe, expect, it } from "vitest";
import { chosungIndex, chosungQuery, initialOf } from "./hangul";

describe("초성", () => {
  it("음절의 초성, 음절이 아니면 undefined", () => {
    expect(initialOf("자")).toBe("ㅈ");
    expect(initialOf("뻐")).toBe("ㅃ");
    expect(initialOf("힣")).toBe("ㅎ");
    expect(initialOf("a")).toBeUndefined();
    expect(initialOf("ㅈ")).toBeUndefined();
  });

  it("자음이 있어야 초성 검색, 겹자음(Windows 입력기 ㄳ)은 풀어요", () => {
    expect(chosungQuery("자동")).toBeUndefined();
    expect(chosungQuery("loop")).toBeUndefined();
    expect(chosungQuery("ㅈㄷ")).toBe("ㅈㄷ");
    expect(chosungQuery("ㄳ")).toBe("ㄱㅅ");
    expect(chosungQuery("ㅂㄹㅄ")).toBe("ㅂㄹㅂㅅ");
  });

  it("자음은 초성과, 글자는 같은 글자와 비교", () => {
    expect(chosungIndex("자동재생켜기", "ㅈㄷㅈㅅ")).toBe(0);
    expect(chosungIndex("반대방향으로자동재생", "ㅈㄷㅈㅅ")).toBe(6);
    expect(chosungIndex("자동재생", "자동ㅈ")).toBe(0);
    expect(chosungIndex("자동재생", "자ㄷ재")).toBe(0);
    expect(chosungIndex("자동재생", "ㅈㄷㅈㅈ")).toBe(-1);
    // 글자 자리에 다른 글자는 안 맞아요
    expect(chosungIndex("자동재생", "자ㄷ저")).toBe(-1);
    // 한글이 아닌 글자 사이에서도
    expect(chosungIndex("swiper자동재생", "rㅈㄷ")).toBe(5);
    expect(chosungIndex("", "ㅈ")).toBe(-1);
  });
});
