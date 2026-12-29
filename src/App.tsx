import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Category, CategoryId, Keymap, Library, OptionItem, Os, Tool } from "./types/item";
import { allItems } from "./data";
import { categories } from "./data/categories";
import { localizeItem } from "./lib/localize";
import { resolveForTool, targetOf, type Resolved } from "./lib/resolve";
import { searchItems, suggest } from "./lib/search";
import { OS_LABEL, OS_ORDER, matchesCombo } from "./lib/keys";
import { detectOs, isExtension, load, save } from "./lib/storage";
import { currentSection } from "./lib/scroll";
import { getLang, catDesc, catLabel, t } from "./lib/i18n";
import { UNRELEASED_MAJORS, versionChoices, versionLabel, type VersionChoice } from "./lib/version";
import { optionAvailability } from "./lib/versionDiff";
import { Header } from "./components/Header";
import { SearchBar } from "./components/SearchBar";
import { ToolSegment, VersionBar, type Scope } from "./components/Chips";
import { CatMenu } from "./components/CatMenu";
import { OptionRow, ShortcutRow, SnippetCard } from "./components/ItemViews";
import { Lnb } from "./components/Lnb";
import { Home } from "./components/Home";
import { HitFilter, JumpNav, type JumpTarget } from "./components/InPageNav";

/** 단축키가 없는 카테고리. 여기서는 키로 찾기를 꺼요 */
const NO_CAPTURE: Scope[] = categories.filter((c) => c.type !== "shortcut").map((c) => c.id);

// "내 버전" select: 옵션 카테고리마다 라이브러리 · 기준 버전 · 고를 수 있는 버전 (since가 있는 것만)
type LibInfo = { name: Library; range: string; choices: VersionChoice[] };
const LIB_OF = new Map<CategoryId, LibInfo>();
for (const c of categories) {
  const opts = allItems.filter((i): i is OptionItem => i.kind === "option" && i.category === c.id);
  const sinces = opts.flatMap((o) => (o.since ? [o.since] : []));
  const lib = opts[0]?.library;
  if (!sinces.length || !lib) continue;
  const { name, versionRange } = lib;
  LIB_OF.set(c.id, { name, range: versionRange, choices: versionChoices(sinces, versionRange, UNRELEASED_MAJORS[name]) });
}
const CHOICES_BY_LIB = new Map([...LIB_OF.values()].map((l) => [l.name, l.choices]));

// #swiper 같은 해시로 카테고리를 바로 열어요 (공유용)
const SCOPES: Scope[] = ["all", "fav", ...categories.map((c) => c.id)];
const scopeFromHash = (): Scope | null => {
  const h = decodeURIComponent(window.location.hash.slice(1)) as Scope;
  return SCOPES.includes(h) ? h : null;
};

/** 한 카테고리 안을 화면에 그릴 덩어리로 나눠요: 단축키 목록 / 옵션 소제목별 / 스니펫 */
type Block =
  | { kind: "shortcut"; title?: string; items: Resolved[] }
  | { kind: "option"; title?: string; items: Resolved[] }
  | { kind: "snippet"; title?: string; items: Resolved[] };

function toBlocks(items: Resolved[]): Block[] {
  const blocks: Block[] = [];
  const shortcuts = items.filter((i) => i.kind === "shortcut");
  if (shortcuts.length) blocks.push({ kind: "shortcut", items: shortcuts });
  // 옵션은 group(소제목)별로. 검색 중이면 점수 순서 그대로 첫 등장 순
  const groups = new Map<string, Resolved[]>();
  for (const o of items) {
    if (o.kind !== "option") continue;
    const g = o.group ?? "";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(o);
  }
  for (const [g, list] of groups) blocks.push({ kind: "option", title: g || undefined, items: list });
  const snippets = items.filter((i) => i.kind === "snippet");
  if (snippets.length) {
    const g = snippets[0].kind === "snippet" ? snippets[0].group : undefined;
    // 옵션이랑 같이 있을 때만 소제목을 붙여요 (SCSS: 문법 + 믹스인)
    blocks.push({ kind: "snippet", title: groups.size ? g : undefined, items: snippets });
  }
  return blocks;
}

const blockId = (cat: CategoryId, i: number) => `sg-${cat}-${i}`;

export default function App() {
  // Mac · Windows 키는 항상 같이 보여줘요. os는 검색 점수와 "키로 찾기" 표시에만 써요
  const [os] = useState<Os>(detectOs);
  const [tool, setTool] = useState<Tool>(() => load("keydocs:tool", "vscode"));
  const [keymap, setKeymap] = useState<Keymap>(() => load("keydocs:keymap", "vscode"));
  const [scope, setScope] = useState<Scope>(() => scopeFromHash() ?? load("keydocs:scope", "all"));
  const [favs, setFavs] = useState<string[]>(() => load("keydocs:favs", []));
  const [libVersion, setLibVersion] = useState<Partial<Record<Library, string>>>(() => load("keydocs:libVersion", {}));
  const [query, setQuery] = useState("");
  const [capture, setCapture] = useState(false);
  const [captured, setCaptured] = useState<string[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeBlock, setActiveBlock] = useState<string | null>(null);
  const jumpLock = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number>(undefined);

  useEffect(() => save("keydocs:tool", tool), [tool]);
  useEffect(() => save("keydocs:keymap", keymap), [keymap]);
  useEffect(() => save("keydocs:favs", favs), [favs]);
  useEffect(() => save("keydocs:libVersion", libVersion), [libVersion]);
  // 저장된 값이 지금 선택지에 없으면(데이터가 바뀐 경우) 최신으로
  const versionFor = (name: Library) => {
    const v = libVersion[name];
    return v && CHOICES_BY_LIB.get(name)?.some((c) => c.value === v) ? v : undefined;
  };
  useEffect(() => {
    save("keydocs:scope", scope);
    const url = scope === "all" ? window.location.pathname + window.location.search : `#${scope}`;
    window.history.replaceState(null, "", url);
  }, [scope]);

  useEffect(() => {
    const onHash = () => {
      const s = scopeFromHash();
      if (s) setScope(s);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // 팝업은 열자마자 바로 칠 수 있게
  useEffect(() => {
    if (isExtension()) inputRef.current?.focus();
  }, []);

  // "/" 로 검색창 포커스
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.closest("input, textarea, [role='textbox']");
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(t().copied);
      } catch {
        showToast(t().copyFailed);
      }
    },
    [showToast]
  );

  const toggleFav = (id: string) =>
    setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const resolved = useMemo(
    () => allItems.map((i) => resolveForTool(localizeItem(i, getLang()), targetOf(tool, keymap))).filter((i): i is Resolved => i !== null),
    [tool, keymap]
  );

  const inScope = useCallback(
    (i: Resolved) => scope === "all" || (scope === "fav" ? favs.includes(i.id) : i.category === scope),
    [scope, favs]
  );

  const searching = capture || query.trim() !== "";

  // 검색은 항상 전체에서 해요. 지금 카테고리에 없어도 다른 데 있는 걸 알려주려고
  const hits = useMemo(() => {
    if (capture) {
      if (!captured) return [];
      // 어느 OS 키든 맞으면 보여줘요
      return resolved.filter((i) => {
        if (i.kind !== "shortcut") return false;
        const k = i.resolvedKeys ?? i.keys;
        return matchesCombo(k.mac, captured) || matchesCombo(k.win, captured);
      });
    }
    return searchItems(resolved, query, os);
  }, [resolved, query, os, capture, captured]);

  const results = useMemo(() => hits.filter(inScope), [hits, inScope]);

  const suggestions = useMemo(
    () => (capture ? [] : suggest(scope === "all" || scope === "fav" ? resolved : resolved.filter(inScope), query)),
    [resolved, inScope, scope, query, capture]
  );

  const countBy = (list: Resolved[]) => {
    const m: Partial<Record<CategoryId, number>> = {};
    for (const r of list) m[r.category] = (m[r.category] ?? 0) + 1;
    return m;
  };
  // LNB 개수는 선택한 에디터 기준. 검색 중이면 검색 결과 개수로 바뀌어요
  const catCounts = useMemo(() => countBy(resolved), [resolved]);
  const hitCounts = useMemo(() => countBy(hits), [hits]);


  // 카테고리별로 묶되, 검색 중이면 점수 높은 카테고리가 먼저 오게
  const sections = useMemo(() => {
    const map = new Map<CategoryId, Resolved[]>();
    for (const r of results) {
      if (!map.has(r.category)) map.set(r.category, []);
      map.get(r.category)!.push(r);
    }
    const ordered = query.trim() ? Array.from(map.keys()) : categories.map((c) => c.id).filter((id) => map.has(id));
    return ordered.map((id) => ({ cat: categories.find((c) => c.id === id)! as Category, blocks: toBlocks(map.get(id)!) }));
  }, [results, query]);

  const currentCat = categories.find((c) => c.id === scope);
  const currentLib = LIB_OF.get(scope as CategoryId);
  const showHome = scope === "all" && !searching;

  // 카테고리 안 목차: 소제목이 2개 이상일 때만
  const jumpTargets: JumpTarget[] = useMemo(() => {
    if (!currentCat || searching || sections.length !== 1) return [];
    const t = sections[0].blocks
      .map((b, i) => ({ id: blockId(currentCat.id, i), label: b.title ?? "" }))
      .filter((b) => b.label);
    return t.length > 1 ? t : [];
  }, [currentCat, searching, sections]);

  // 스크롤 위치에 맞춰 목차에서 지금 보는 곳 표시: 기준선(sticky 아래)을 지난 마지막 섹션
  useEffect(() => {
    if (!jumpTargets.length) return;
    const ids = jumpTargets.map((t) => t.id);
    let raf = 0;
    const update = () => {
      raf = 0;
      if (jumpLock.current) return; // 목차로 이동하는 중에는 누른 곳 그대로
      const cur = currentSection(ids);
      if (cur) setActiveBlock(cur);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [jumpTargets]);

  // 목차를 누르면 바로 그곳을 칠하고, 부드러운 스크롤이 끝날 때까지 스크롤 계산을 멈춰요.
  // (안 멈추면 지나가는 섹션이 깜빡이고, 짧은 마지막 섹션 근처에선 엉뚱한 곳이 칠해져요)
  const onJump = (id: string) => {
    setActiveBlock(id);
    jumpLock.current = id;
    const release = () => {
      jumpLock.current = null;
      window.removeEventListener("scrollend", release);
      window.clearTimeout(timer);
    };
    window.addEventListener("scrollend", release);
    const timer = window.setTimeout(release, 1000); // scrollend 미지원 · 이미 그 자리라 스크롤이 없을 때
  };

  // 에디터 단축키가 화면에 있을 때만 "에디터 기준" 탭을 보여줘요
  const showToolBar = scope === "editor" || (!showHome && results.some((i) => i.category === "editor"));

  const changeScope = (s: Scope) => {
    setScope(s);
    // 아래로 내려간 상태에서 메뉴를 바꾸면 목록 처음부터 보이게
    if (window.scrollY > 120) window.scrollTo({ top: 0 });
    if (NO_CAPTURE.includes(s) && capture) {
      setCapture(false);
      setCaptured(null);
    }
  };

  const goHome = () => {
    setQuery("");
    setCapture(false);
    setCaptured(null);
    changeScope("all");
  };

  const searchAll = (q: string) => {
    setCapture(false);
    setCaptured(null);
    changeScope("all");
    setQuery(q);
  };

  const s = t();
  const scopeLabel = currentCat ? catLabel(currentCat) : scope === "fav" ? s.fav : s.all;
  const statusText = capture
    ? captured
      ? s.found(results.length)
      : s.pressToSearch
    : query.trim()
      ? s.queryStatus(query.trim(), scope === "all" ? null : scopeLabel, results.length)
      : "";

  return (
    <>
      <a className="skip" href="#results">{s.skip}</a>
      <Header onHome={goHome} />

      <div className="layout">
        <Lnb
          value={scope}
          onChange={changeScope}
          favCount={searching ? hits.filter((i) => favs.includes(i.id)).length : favs.length}
          total={searching ? hits.length : resolved.length}
          counts={searching ? hitCounts : catCounts}
          searching={searching}
          tool={tool}
          onToolChange={(t) => {
            setTool(t);
            changeScope("editor");
          }}
        />

        <main className="wrap">
          <section className="hero">
            {currentCat ? (
              <>
                <h1 className="hero__title">{catLabel(currentCat)}</h1>
                <p className="hero__sub">{catDesc(currentCat)}</p>
              </>
            ) : scope === "fav" ? (
              <>
                <h1 className="hero__title">{s.fav}</h1>
                <p className="hero__sub">{s.favSub}</p>
              </>
            ) : (
              <>
                <h1 className="hero__title">{s.heroTitle}</h1>
                <p className="hero__sub">{s.heroSub}</p>
              </>
            )}
          </section>

          <div className="sticky">
            <SearchBar
              inputRef={inputRef}
              query={query}
              onQueryChange={setQuery}
              capture={capture}
              onCaptureChange={setCapture}
              captured={captured}
              onCaptured={setCaptured}
              captureDisabled={NO_CAPTURE.includes(scope)}
              os={os}
              suggestions={suggestions}
              placeholder={currentCat ? s.placeholderIn(catLabel(currentCat)) : s.placeholder}
            />
            {searching ? (
              hits.length > 0 && <HitFilter value={scope} onChange={changeScope} total={hits.length} hits={hitCounts} />
            ) : (
              !showHome && (
                <>
                  <CatMenu value={scope} onChange={changeScope} />
                  {jumpTargets.length > 0 && <JumpNav targets={jumpTargets} active={activeBlock} onJump={onJump} />}
                </>
              )
            )}
          </div>

          {/* 에디터 메뉴에서는 데스크톱 LNB 2depth가 툴 선택을 대신해요 (IntelliJ 키맵 탭은 남겨요) */}
          {showToolBar && (
            <ToolSegment value={tool} onChange={setTool} keymap={keymap} onKeymapChange={setKeymap} lnbCovers={scope === "editor"} />
          )}
          {currentLib && (
            <VersionBar
              lib={currentLib.name}
              newCount={versionFor(currentLib.name) ? allItems.filter((i): i is OptionItem => i.kind === "option" && i.category === scope && optionAvailability(i, versionFor(currentLib.name)) === "missing").length : 0}
              latest={versionLabel(currentLib.range)}
              choices={currentLib.choices}
              value={versionFor(currentLib.name) ?? ""}
              onChange={(v) => setLibVersion((prev) => ({ ...prev, [currentLib.name]: v || undefined }))}
            />
          )}

          <p className={`status${statusText ? "" : " blind"}`} role="status" aria-live="polite">
            {statusText}
          </p>

          {/* 카테고리를 바꾸면 다시 그려서 등장 애니메이션이 나와요 */}
          <div id="results" key={scope} className="results" tabIndex={-1}>
            {showHome ? (
              <Home favCount={favs.length} popular={s.popular} onPick={changeScope} onSearch={searchAll} />
            ) : sections.length === 0 ? (
              renderEmpty()
            ) : (
              sections.map(({ cat, blocks }) => {
                // 카테고리 하나만 보고 있으면 제목이 히어로와 겹쳐서 숨겨요
                const soloHead = currentCat?.id === cat.id;
                return (
                  <section key={cat.id} className="group" aria-labelledby={`g-${cat.id}`}>
                    <div className={`group__head${soloHead ? " blind" : ""}`}>
                      <h2 className="group__title" id={`g-${cat.id}`}>{catLabel(cat)}</h2>
                      <span className="group__desc">{catDesc(cat)}</span>
                    </div>
                    {blocks.map((b, bi) => (
                      <div key={bi} className="opt-group" id={blockId(cat.id, bi)} tabIndex={-1}>
                        {b.title && <h3 className="opt-group__title">{b.title}</h3>}
                        {b.kind === "snippet" ? (
                          <div className="snips">
                            {b.items.map((i) =>
                              i.kind === "snippet" ? (
                                <SnippetCard key={i.id} item={i} os={os} q={query} fav={favs.includes(i.id)} onToggleFav={() => toggleFav(i.id)} onCopy={copy} />
                              ) : null
                            )}
                          </div>
                        ) : (
                          <div className="list">
                            {/* 표처럼: 단축키는 기능 | Mac | Windows, 옵션은 이름 | 설명. 장식용 머리줄이라 스크린리더에는 숨겨요 */}
                            {b.kind === "shortcut" ? (
                              <div className="list__head" aria-hidden="true">
                                <span>{s.colFeature}</span>
                                {OS_ORDER.map((o) => (
                                  <span key={o}>{OS_LABEL[o]}</span>
                                ))}
                                <span />
                              </div>
                            ) : (
                              <div className="list__head list__head--opt" aria-hidden="true">
                                <span>{s.colName}</span>
                                <span>{s.colDesc}</span>
                                <span />
                              </div>
                            )}
                            <ul className="rows">
                              {b.items.map((i) =>
                                i.kind === "option" ? (
                                  <OptionRow key={i.id} item={i} q={query} fav={favs.includes(i.id)} onToggleFav={() => toggleFav(i.id)} onCopy={copy} version={i.library && versionFor(i.library.name)} />
                                ) : (
                                  <ShortcutRow key={i.id} item={i} q={query} fav={favs.includes(i.id)} onToggleFav={() => toggleFav(i.id)} />
                                )
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </section>
                );
              })
            )}
          </div>
        </main>
      </div>

      <footer className="foot">
        <p>© {new Date().getFullYear()} keydocs. All rights reserved.</p>
      </footer>

      <div className={`toast${toast ? " is-show" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );

  function renderEmpty() {
    if (capture && !captured) {
      return (
        <div className="empty">
          <p className="empty__title">{s.emptyCapture}</p>
          <p className="empty__sub">{s.emptyCaptureEx}</p>
        </div>
      );
    }
    if (scope === "fav" && !searching) {
      return (
        <div className="empty">
          <p className="empty__title">{s.emptyFav}</p>
          <p className="empty__sub">{s.emptyFavSub}</p>
        </div>
      );
    }
    // 여기엔 없지만 다른 카테고리엔 있을 때: 바로 넘어가게
    if (hits.length > 0) {
      return (
        <div className="empty">
          <p className="empty__title">{s.notHere(scopeLabel)}</p>
          <p className="empty__sub">{s.foundElsewhere(hits.length)}</p>
          <div className="empty__chips">
            <button type="button" className="chip chip--primary" onClick={() => changeScope("all")}>
              {s.seeAll(hits.length)}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="empty">
        <p className="empty__title">{capture ? s.noCombo : s.noResult}</p>
        <p className="empty__sub">{s.suggestions}</p>
        <div className="empty__chips">
          {s.popular.map((p) => (
            <button key={p} type="button" className="chip" onClick={() => searchAll(p)}>
              {p}
            </button>
          ))}
        </div>
      </div>
    );
  }
}
