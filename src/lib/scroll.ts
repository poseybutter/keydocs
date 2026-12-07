/**
 * 헤더 + 검색 영역(.sticky)이 화면 위를 가리는 높이.
 * 목차로 이동할 때 섹션을 이 아래에 놓고, "지금 보는 곳"도 이 선을 기준으로 정해요.
 * 고정값(예: 200px)으로 두면 칩·목차 줄 수에 따라 높이가 달라져서 한 칸씩 어긋나요
 */
export function stickyOffset(): number {
  const header = document.querySelector<HTMLElement>(".header")?.offsetHeight ?? 0;
  const sticky = document.querySelector<HTMLElement>(".sticky")?.offsetHeight ?? 0;
  return header + sticky + 12;
}

/** 페이지 맨 아래까지 내렸는지 (짧은 마지막 섹션은 선까지 못 올라와서 따로 봐요) */
export function atPageBottom(): boolean {
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
}

/**
 * 지금 보는 섹션: 기준선을 지난 마지막 섹션. 맨 아래면 마지막 섹션
 */
export function currentSection(ids: string[]): string | undefined {
  if (!ids.length) return undefined;
  if (atPageBottom()) return ids[ids.length - 1];
  const line = stickyOffset();
  let cur = ids[0];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top - line <= 1) cur = id;
  }
  return cur;
}
