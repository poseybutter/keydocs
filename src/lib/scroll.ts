export function stickyOffset(): number {
  const header = document.querySelector<HTMLElement>(".header")?.offsetHeight ?? 0;
  const sticky = document.querySelector<HTMLElement>(".sticky")?.offsetHeight ?? 0;
  return header + sticky + 12;
}

export function atPageBottom(): boolean {
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
}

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
