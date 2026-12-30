let node_fs_promises = require("node:fs/promises");
let node_child_process = require("node:child_process");
let node_os = require("node:os");
let node_path = require("node:path");
// ../src/lib/version.ts
var RANGE = /^>=(\d+(?:\.\d+){0,2}) <(\d+(?:\.\d+){0,2})$/;
function parseRange(range) {
	const m = RANGE.exec(range);
	return m ? {
		min: m[1],
		max: m[2]
	} : void 0;
}
function versionLabel(range) {
	return parseRange(range)?.min ?? range;
}
/** "11.999.999" → "11.x" */
var shownVersion = (v) => v.replace(/(?:\.999)+$/, ".x");
function compareVersions(a, b) {
	const pa = a.split(".").map(Number);
	const pb = b.split(".").map(Number);
	for (let i = 0; i < 3; i++) {
		const d = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (d) return d;
	}
	return 0;
}
// ../src/data/legacy.ts
var HANDLER = String.raw`(?=function\b|async\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>|[A-Za-z_$][\w$.]*\s*\))`;
var TRAVERSE = /\.(?:find|children|filter|parent|parents|siblings|closest|eq|not|next|prev|first|last|end)\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/;
/** Map, d3에도 같은 이름의 메서드가 있음 */
function likelyJquery(text, dot) {
	if (onJquery(text, dot)) return true;
	const before = text.slice(Math.max(0, dot - 300), dot);
	if (TRAVERSE.test(before)) return true;
	const name = /(?:^|[^\w$.])([A-Za-z_][\w$]*)\s*$/.exec(before)?.[1];
	return !!name && new RegExp(String.raw`(?:^|[^\w$.])${name}\s*=\s*(?:\$|jQuery)\s*\(`).test(text);
}
function openingOf(text, close) {
	let depth = 0;
	for (let i = close; i >= 0; i--) if (text[i] === ")") depth++;
	else if (text[i] === "(" && --depth === 0) return i;
	return -1;
}
function onAjax(text, dot) {
	let i = dot;
	for (;;) {
		const before = text.slice(0, i).trimEnd();
		if (!before.endsWith(")")) return false;
		const open = openingOf(before, before.length - 1);
		if (open < 0) return false;
		const call = /(?:(\$|\bjQuery)\s*\.\s*(?:ajax|get|post|getJSON|getScript)|\.\s*(?:success|error|complete|done|fail|always))\s*$/.exec(before.slice(0, open));
		if (!call) return false;
		if (call[1]) return true;
		i = call.index;
	}
}
function dividesInSass(m, text) {
	const at = m.index + m[0].lastIndexOf("/");
	const start = Math.max(text.lastIndexOf(";", at), text.lastIndexOf("{", at), text.lastIndexOf("}", at)) + 1;
	const before = text.slice(start, at);
	if (m.groups.left === ")" && !/\$[\w-]+[^()]*\)\s*$/.test(before)) return false;
	let depth = 0;
	for (let i = before.length - 1; i >= 0; i--) if (before[i] === ")") depth++;
	else if (before[i] === "(" && depth-- === 0) {
		if (/(?:calc|min|max|clamp|round|abs|sign|mod|rem|hypot|pow|sqrt|exp|log|sin|cos|tan|url|var|rgba?|hsla?|color|oklch|lab|lch)$/i.test(before.slice(0, i))) return false;
		depth = 0;
	}
	return true;
}
var SLASH_PROPS = /(?:^|[\s;{])(?:aspect-ratio|grid(?:-area|-row|-column)?|font|border-radius)\s*:[^:;{}]*$/;
var RADIUS_DIVIDED = /border-radius\s*:[^;{}]*$/;
/** aspect-ratio: $w / $h, border-radius: $a / $b */
function separatesInSass(m, text) {
	const at = m.index + m[0].lastIndexOf("/");
	const before = text.slice(Math.max(0, at - 300), at);
	const value = SLASH_PROPS.exec(before)?.[0];
	if (!value || value.split("(").length > value.split(")").length) return false;
	return !(RADIUS_DIVIDED.test(before) && /^\/\s*[\d.]+\s*(?:[;})\s]|$)/.test(text.slice(at)));
}
var definedInSass = (name, text) => new RegExp(String.raw`@(?:function|mixin)\s+${name}\b`).test(text);
function twoFunctions(text, open) {
	let depth = 0;
	for (let i = open; i < text.length; i++) if ("([{".includes(text[i])) depth++;
	else if (")]}".includes(text[i]) && --depth === 0) return false;
	else if (text[i] === "," && depth === 1) return /^\s*(?:function\b|\([^()]*\)\s*=>|\w+\s*=>)/.test(text.slice(i + 1, i + 200));
	return false;
}
var NOT_CHAINED = /* @__PURE__ */ new Set([
	"get",
	"data",
	"toArray"
]);
function onJquery(text, dot) {
	let i = dot - 1;
	const skipSpace = () => {
		while (/\s/.test(text[i] ?? "")) i--;
	};
	for (;;) {
		skipSpace();
		let called = false;
		let indexed = false;
		while (text[i] === ")" || text[i] === "]") {
			if (text[i] === ")") called = true;
			else indexed = true;
			let depth = 0;
			do {
				if (text[i] === ")" || text[i] === "]") depth++;
				else if (text[i] === "(" || text[i] === "[") depth--;
				i--;
			} while (depth > 0 && i >= 0);
			skipSpace();
		}
		const end = i + 1;
		while (/[\w$]/.test(text[i] ?? "")) i--;
		const name = text.slice(i + 1, end);
		if (indexed) return false;
		if (name === "$" || name === "jQuery") return called;
		if (name.startsWith("$") && !called) return true;
		skipSpace();
		if (!name || text[i] !== "." || called && NOT_CHAINED.has(name)) return false;
		i--;
	}
}
/** .load(url)은 Ajax */
function isHandlerCall(m, text) {
	const arg = text.slice(m.index + m[0].length);
	if (/^(?:function\b|async\b|\([^()]*\)\s*=>|[\w$]+\s*=>)/.test(arg)) return true;
	if (m.groups?.ev === "load" && /^[\w$.]*(?:url|path|href|src|page)\b/i.test(arg)) return false;
	return onJquery(text, m.index);
}
var jqStatic = (name, kind = "call") => new RegExp(String.raw`(?<hit>(?:\$|\bjQuery)\.` + name.replace(/\./g, "\\.") + ")" + (kind === "call" ? String.raw`\s*\(` : String.raw`\b`));
var GSAP3 = "https://gsap.com/resources/3-migration/";
var GSAP_SPLIT = "https://gsap.com/blog/3-13/#a-few-very-uncommon-breaking-changes-in-splittext-v313";
var GSAP2_GLOBAL = "pauseAll|resumeAll|killAll|globalTimeScale";
var GSAP2_DEFAULTS = "defaultEase|defaultOverwrite";
var splitTextOption = (option) => new RegExp(String.raw`\bSplitText(?:\s*\.\s*create)?\s*\([^{};]*\{[^{}]*?\b` + option);
var TAILWIND4 = "https://tailwindcss.com/docs/upgrade-guide";
var SWIPER_CHANGELOG = "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md";
var R19 = "https://react.dev/blog/2024/04/25/react-19-upgrade-guide";
var jq = (name) => `https://api.jquery.com/${name}/`;
var JQ4_REMOVED = "https://jquery.com/upgrade-guide/4.0/#breaking-change-deprecated-apis-removed";
function effectiveRule(rule, version) {
	if (rule.removedIn && version && compareVersions(version, rule.removedIn) >= 0) return {
		status: "removed",
		since: rule.removedIn
	};
	return {
		status: rule.status,
		since: rule.since
	};
}
function easeFix(m, text) {
	const { name, type } = m.groups;
	const ease = `${name.toLowerCase()}.${type === "InOut" ? "inOut" : type.toLowerCase()}`;
	return /["'`]/.test(text[m.index - 1] ?? "") ? ease : `"${ease}"`;
}
var SWIPER_MODULES = "Navigation|Pagination|Scrollbar|Autoplay|A11y|Grid|FreeMode|Thumbs|Mousewheel|Keyboard|Parallax|Zoom|Controller|History|HashNavigation|Virtual|Manipulation|EffectFade|EffectCube|EffectFlip|EffectCoverflow|EffectCards|EffectCreative";
var legacyRules = [
	{
		id: "gsap-tweenmax-call",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: { code: /\b(?<hit>TweenMax|TweenLite)(?=\s*\.\s*(?:to|from|fromTo|set)\s*\()/ },
		message: "TweenMax나 TweenLite 대신 gsap을 쓰세요.",
		fix: "gsap",
		docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`
	},
	{
		id: "gsap-timeline-new",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: { code: /\bnew\s+(?:TimelineMax|TimelineLite)\s*\(/ },
		message: "new TimelineMax() 대신 gsap.timeline()을 쓰세요.",
		fix: "gsap.timeline(",
		docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`
	},
	{
		id: "gsap-old-class",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: { code: /(?<!new\s+)\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b(?!\s*\.\s*(?:(?:to|from|fromTo|set|pauseAll|resumeAll|killAll|globalTimeScale)\s*\(|(?:defaultEase|defaultOverwrite|autoSleep|selector|ticker)\b))/ },
		message: "TweenMax나 TimelineMax 대신 gsap과 gsap.timeline()을 쓰세요.",
		docsUrl: `${GSAP3}#new-tweentimeline-syntax-optional`
	},
	{
		id: "gsap-ease",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: {
			code: /\b(?<hit>(?<name>Power[0-4]|Back|Bounce|Circ|Elastic|Expo|Sine)\.ease(?<type>InOut|In|Out))\b(?!\s*\.\s*config)/,
			strings: true
		},
		message: "Power3.easeInOut 대신 \"power3.inOut\"처럼 문자열로 쓰세요.",
		fix: easeFix,
		docsUrl: `${GSAP3}#easing-optional`
	},
	{
		id: "gsap-ease-linear",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: {
			code: /\b(?<hit>Linear\.easeNone)\b/,
			strings: true
		},
		message: "Linear.easeNone 대신 \"none\"을 쓰세요.",
		fix: (m, text) => /["'`]/.test(text[m.index - 1] ?? "") ? "none" : "\"none\"",
		docsUrl: `${GSAP3}#easing-optional`
	},
	{
		id: "gsap-stagger-methods",
		old: "staggerTo() · staggerFrom() · staggerFromTo()",
		library: "gsap",
		status: "legacy",
		since: "3.0",
		find: { code: /\.(?<hit>stagger(?:To|From|FromTo))\s*\(/ },
		message: "staggerTo() 같은 메서드 대신 트윈의 stagger 속성을 쓰세요. 이 메서드들은 이제 배열이 아니라 타임라인을 돌려줍니다.",
		docsUrl: `${GSAP3}#staggers-optional`
	},
	{
		id: "gsap-cycle",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "cycle"
		},
		message: "cycle 대신 gsap.utils.wrap()을 쓰세요.",
		docsUrl: `${GSAP3}#cycle`
	},
	{
		id: "gsap-classname",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "className"
		},
		message: "className은 더 이상 애니메이션할 수 없습니다. 바꿀 속성을 직접 적거나 onComplete에서 classList.add()를 호출하세요.",
		docsUrl: `${GSAP3}#classname-tweens-removed`
	},
	...[
		"onStartScope",
		"onUpdateScope",
		"onCompleteScope",
		"onReverseCompleteScope"
	].map((key) => ({
		id: `gsap-${key}`,
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key
		},
		message: `${key} 대신 callbackScope를 쓰거나 함수에 .bind()를 붙이세요.`,
		docsUrl: `${GSAP3}#callback-scope`
	})),
	{
		id: "gsap-throwprops",
		caughtByTypes: true,
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\bThrowPropsPlugin\b/ },
		message: "{v}부터 ThrowPropsPlugin의 이름은 InertiaPlugin입니다.",
		fix: "InertiaPlugin",
		docsUrl: `${GSAP3}#throwpropsplugin-renamed-inertiaplugin`
	},
	{
		id: "gsap-bezier-plugin",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\bBezierPlugin\b/ },
		message: "BezierPlugin 대신 MotionPathPlugin을 쓰세요.",
		docsUrl: `${GSAP3}#motionpathplugin-replaces-bezierplugin`
	},
	{
		id: "gsap-bezier-key",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "bezier"
		},
		message: "bezier 대신 motionPath를 쓰세요. MotionPathPlugin이 필요합니다.",
		docsUrl: `${GSAP3}#motionpathplugin-replaces-bezierplugin`
	},
	{
		id: "gsap-add-callback",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\.(?<hit>addCallback)\s*\(/ },
		message: "timeline.addCallback() 대신 .call()을 쓰세요. 인자 순서가 다르니 주의하세요.",
		docsUrl: `${GSAP3}#removed-methodsproperties`
	},
	{
		id: "gsap-gstransform",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\.(?<hit>_gsTransform)\b/ },
		message: "_gsTransform 대신 gsap.getProperty()를 쓰세요.",
		docsUrl: `${GSAP3}#getting-an-objects-properties`
	},
	{
		id: "gsap-ticker-events",
		old: "TweenMax.ticker.addEventListener()",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\b(?<hit>(?:TweenMax|TweenLite|gsap)\s*\.\s*ticker\s*\.\s*(?:addEventListener|removeEventListener|useRAF))\s*\(/ },
		message: "ticker.addEventListener() 대신 gsap.ticker.add(함수)를 쓰고, 뺄 때는 remove(함수)를 쓰세요. useRAF()를 대신할 것은 없습니다.",
		docsUrl: `${GSAP3}#ticker`
	},
	{
		id: "gsap-global-controls",
		old: "TweenMax.pauseAll() · resumeAll() · killAll() · globalTimeScale()",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: new RegExp(String.raw`\b(?<hit>(?:TweenMax|TimelineMax|TweenLite|TimelineLite|gsap)\s*\.\s*(?<name>${GSAP2_GLOBAL}))\s*\(`) },
		message: "pauseAll()이나 killAll() 대신 gsap.globalTimeline의 pause(), resume(), clear(), timeScale()을 쓰세요.",
		fix: (m, text) => {
			const name = m.groups.name;
			const empty = /^\s*\)/.test(text.slice(m.index + m[0].length));
			if (name === "globalTimeScale") return "gsap.globalTimeline.timeScale";
			return empty && name !== "killAll" ? `gsap.globalTimeline.${name.replace("All", "")}` : void 0;
		},
		docsUrl: `${GSAP3}#removed-methodsproperties`
	},
	{
		id: "gsap-static-defaults",
		old: "TweenLite.defaultEase · TweenLite.defaultOverwrite · CSSPlugin.defaultTransformPerspective",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: new RegExp(String.raw`\b(?<hit>(?:(?:TweenMax|TweenLite)\s*\.\s*(?:${GSAP2_DEFAULTS})|CSSPlugin\s*\.\s*(?:defaultTransformPerspective|defaultSmoothOrigin)))\b`) },
		message: "defaultEase나 defaultOverwrite는 오류 없이 무시됩니다. gsap.defaults({ … })로 지정하세요.",
		docsUrl: `${GSAP3}#defaults`
	},
	{
		id: "gsap-static-config",
		old: "TweenLite.autoSleep · CSSPlugin.defaultForce3D · CSSPlugin.suffixMap",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\b(?<hit>(?:TweenMax|TweenLite)\s*\.\s*autoSleep|CSSPlugin\s*\.\s*(?:defaultForce3D|suffixMap))\b/ },
		message: "autoSleep, defaultForce3D, suffixMap은 gsap.config({ autoSleep, force3D, units })로 지정하세요.",
		docsUrl: `${GSAP3}#defaults`
	},
	{
		id: "gsap-selector",
		old: "TweenLite.selector",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: { code: /\b(?<hit>(?:TweenMax|TweenLite)\s*\.\s*selector)\b/ },
		message: "TweenLite.selector 대신 document.querySelectorAll()을 쓰세요.",
		docsUrl: `${GSAP3}#removed-methodsproperties`
	},
	{
		id: "gsap-color-props",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "colorProps"
		},
		message: "colorProps를 빼고 색 속성을 트윈에 바로 적으세요.",
		docsUrl: `${GSAP3}#colorpropsplugin-unnecessary`
	},
	{
		id: "gsap-skew-type",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "skewType"
		},
		message: "skewType 대신 공식 도우미 함수 compensatedSkew를 쓰세요.",
		docsUrl: `${GSAP3}#skewtype-eliminated`
	},
	{
		id: "gsap-on-overwrite",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			scope: "gsap",
			key: "onOverwrite"
		},
		message: "onOverwrite 대신 onInterrupt를 쓰세요. kill()로 멈출 때도 실행됩니다.",
		docsUrl: `${GSAP3}#overwriting`
	},
	{
		id: "gsap-overwrite-mode",
		caughtByTypes: true,
		old: "overwrite: \"concurrent\" · \"preexisting\" · \"allOnStart\"",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			code: /\boverwrite\s*:\s*["'](?<hit>concurrent|preexisting|allOnStart)["']/,
			strings: true
		},
		message: "{v}부터 overwrite에는 \"auto\", true, false만 쓸 수 있습니다.",
		docsUrl: `${GSAP3}#overwriting`
	},
	{
		id: "gsap-self-param",
		old: "onCompleteParams: [\"{self}\"]",
		library: "gsap",
		status: "removed",
		since: "3.0",
		find: {
			code: /\bon(?:Start|Update|Complete|Repeat|ReverseComplete)Params\s*:\s*\[[^\]]*?["'](?<hit>\{self\})["']/,
			strings: true
		},
		message: "\"{self}\" 대신 콜백 안에서 this를 쓰세요. 화살표 함수에서는 this가 트윈이 아닙니다.",
		docsUrl: `${GSAP3}#callback-scope`
	},
	{
		id: "gsap-splittext-line-threshold",
		library: "gsap",
		status: "removed",
		since: "3.13",
		find: { code: splitTextOption(String.raw`(?<hit>lineThreshold)\s*:`) },
		message: "lineThreshold는 빼세요. 줄을 나누는 방식이 바뀌어 더 이상 필요 없습니다.",
		docsUrl: GSAP_SPLIT
	},
	{
		id: "gsap-splittext-position",
		old: "SplitText position: \"absolute\"",
		library: "gsap",
		status: "removed",
		since: "3.13",
		find: {
			code: splitTextOption(String.raw`(?<hit>position)\s*:\s*["']absolute["']`),
			strings: true
		},
		message: "position: \"absolute\"는 쓸 수 없습니다. top, left 대신 x, y를 움직이세요.",
		docsUrl: GSAP_SPLIT
	},
	{
		id: "gsap-splittext-special-chars",
		old: "SplitText specialChars: 함수",
		library: "gsap",
		status: "removed",
		since: "3.13",
		find: { code: splitTextOption(String.raw`(?<hit>specialChars)\s*:\s*(?:function\b|\([^()]*\)\s*=>|[\w$]+\s*=>)`) },
		message: "{v}부터 specialChars에는 함수를 넘길 수 없습니다. 글자 배열을 넘기세요.",
		docsUrl: GSAP_SPLIT
	},
	{
		id: "gsap-yoyo-ease",
		library: "gsap",
		status: "deprecated",
		since: "3.15",
		find: {
			scope: "gsap",
			key: "yoyoEase"
		},
		message: "yoyoEase 대신 easeReverse를 쓰세요.",
		docsUrl: "https://gsap.com/blog/3-15/#what-about-yoyoease"
	},
	{
		id: "swiper-watch-visibility",
		library: "swiper",
		status: "removed",
		since: "7.0",
		find: {
			scope: "swiper",
			key: "watchSlidesVisibility"
		},
		message: "watchSlidesVisibility 대신 watchSlidesProgress를 쓰세요.",
		fix: "watchSlidesProgress",
		docsUrl: SWIPER_CHANGELOG
	},
	{
		id: "swiper-slides-per-column",
		library: "swiper",
		status: "removed",
		since: "7.0",
		find: {
			scope: "swiper",
			key: "slidesPerColumn"
		},
		message: "slidesPerColumn 대신 grid: { rows }를 쓰세요. Grid 모듈이 필요합니다.",
		docsUrl: SWIPER_CHANGELOG
	},
	{
		id: "swiper-lazy",
		caughtByTypes: true,
		library: "swiper",
		status: "removed",
		since: "9.0",
		find: {
			scope: "swiper",
			key: "lazy"
		},
		message: "lazy 옵션 대신 이미지에 loading=\"lazy\"를 넣으세요.",
		docsUrl: "https://swiperjs.com/migration-guide-v9"
	},
	{
		id: "swiper-modules-import",
		caughtByTypes: true,
		old: "import { Navigation } from \"swiper\"",
		library: "swiper",
		status: "removed",
		since: "10.0",
		find: {
			code: new RegExp(String.raw`\bimport\s*(?<def>[\w$]+\s*,\s*)?\{(?<names>[^}]*\b(?:${SWIPER_MODULES})\b[^}]*)\}\s*from\s*(?<hit>["']swiper["'])`),
			strings: true
		},
		message: "{v}부터 모듈은 \"swiper/modules\"에서 불러와야 합니다.",
		fix: (m) => {
			const { def, names, hit } = m.groups;
			if (def || /\bSwiper\b/.test(names)) return void 0;
			return `${hit[0]}swiper/modules${hit[0]}`;
		},
		docsUrl: "https://swiperjs.com/migration-guide-v10"
	},
	{
		id: "swiper-looped-slides",
		library: "swiper",
		status: "removed",
		since: "11.0",
		find: {
			scope: "swiper",
			key: "loopedSlides"
		},
		message: "loopedSlides는 빼세요. 빼고 나서 루프가 이상하면 loopAdditionalSlides를 써 보세요.",
		docsUrl: "https://swiperjs.com/migration-guide-v11"
	},
	{
		id: "swiper-container-class",
		old: "class=\"swiper-container\"",
		library: "swiper",
		status: "removed",
		since: "7.0",
		find: {
			code: /\bclass(?:Name)?\s*=\s*\{?\s*["'`](?<cls>[^"'`]*)["'`]/,
			strings: true,
			markup: true
		},
		test: (m) => /(?:^|\s)swiper-container(?:\s|$)/.test(m.groups.cls) && !/(?:^|\s)swiper(?:\s|$)/.test(m.groups.cls),
		fix: (m) => m[0].replace(/(["'`\s])swiper-container(?=[\s"'`])/, "$1swiper"),
		message: "{v}부터 바깥 요소의 클래스는 swiper-container가 아니라 swiper입니다.",
		docsUrl: `${SWIPER_CHANGELOG}#700-2021-08-25`
	},
	{
		id: "swiper-framework-import",
		old: "swiper/angular · swiper/svelte · swiper/solid",
		library: "swiper",
		status: "removed",
		since: "9.0",
		find: {
			code: /["'](?<hit>swiper\/(?:angular|svelte|solid))["']/,
			strings: true
		},
		message: "Angular, Svelte, Solid용 컴포넌트 대신 Swiper Element(swiper/element)를 쓰세요.",
		docsUrl: "https://swiperjs.com/migration-guide-v9"
	},
	{
		id: "swiper-scss-import",
		old: "swiper/scss",
		library: "swiper",
		status: "removed",
		since: "12.0",
		find: {
			code: /["'](?<hit>swiper\/scss)(?:\/[\w-]+)?["']/,
			strings: true
		},
		message: "swiper/scss 대신 swiper/css를 불러오세요.",
		fix: "swiper/css",
		docsUrl: SWIPER_CHANGELOG
	},
	{
		id: "lenis-package",
		old: "@studio-freight/lenis",
		library: "lenis",
		status: "deprecated",
		since: "1.0.44",
		find: {
			code: /["'](?<hit>@studio-freight\/lenis)["']/,
			strings: true
		},
		message: "{v}부터 패키지 이름은 \"lenis\"입니다. 이 이름으로 설치하고 불러오세요.",
		fix: "lenis",
		docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.44"
	},
	{
		id: "lenis-react-package",
		old: "@studio-freight/react-lenis",
		library: "lenis",
		status: "deprecated",
		since: "1.0.44",
		find: {
			code: /["'](?<hit>@studio-freight\/react-lenis)["']/,
			strings: true
		},
		message: "{v}부터는 \"lenis/react\"에서 불러오세요.",
		fix: "lenis/react",
		docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.44"
	},
	{
		id: "lenis-wheel-events-target",
		library: "lenis",
		status: "deprecated",
		since: "1.0.26",
		find: {
			scope: "lenis",
			key: "wheelEventsTarget"
		},
		message: "wheelEventsTarget 대신 eventsTarget을 쓰세요.",
		fix: "eventsTarget",
		docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.0.26"
	},
	{
		id: "lenis-naive-dimensions",
		library: "lenis",
		status: "deprecated",
		since: "1.3.17",
		find: {
			scope: "lenis",
			key: "__experimental__naiveDimensions"
		},
		message: "{v}부터 옵션 이름은 naiveDimensions입니다.",
		fix: "naiveDimensions",
		docsUrl: "https://github.com/darkroomengineering/lenis/releases/tag/v1.3.17"
	},
	{
		id: "jquery-bind",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		find: { code: /\.(?<hit>bind)\(\s*(?=["'`])/ },
		test: (m, text) => !/^["'`][A-Z]/.test(text.slice(m.index + m[0].length)) || onJquery(text, m.index),
		message: ".bind() 대신 .on()을 쓰세요.",
		fix: "on",
		docsUrl: jq("bind")
	},
	{
		id: "jquery-unbind",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		find: { code: /\.(?<hit>unbind)\s*\(/ },
		test: (m, text) => /^\s*["'`]/.test(text.slice(m.index + m[0].length)) || onJquery(text, m.index),
		message: ".unbind() 대신 .off()를 쓰세요.",
		fix: "off",
		docsUrl: jq("unbind")
	},
	{
		id: "jquery-delegate",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		find: { code: /\.(?<hit>delegate)\s*\(/ },
		message: ".delegate() 대신 .on()을 쓰세요. 인자 순서는 이벤트, 선택자, 핸들러입니다.",
		docsUrl: jq("delegate")
	},
	{
		id: "jquery-undelegate",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		find: { code: /\.(?<hit>undelegate)\s*\(/ },
		message: ".undelegate() 대신 .off()를 쓰세요.",
		docsUrl: jq("undelegate")
	},
	{
		id: "jquery-live",
		caughtByTypes: true,
		library: "jquery",
		status: "removed",
		since: "1.9",
		find: { code: /\.(?<hit>live|die)\s*\(/ },
		message: ".live()와 .die() 대신 .on()과 .off()를 쓰세요.",
		docsUrl: jq("live")
	},
	{
		id: "jquery-and-self",
		caughtByTypes: true,
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: { code: /\.(?<hit>andSelf)\s*\(/ },
		message: ".andSelf() 대신 .addBack()을 쓰세요.",
		fix: "addBack",
		docsUrl: jq("andSelf")
	},
	{
		id: "jquery-size",
		caughtByTypes: true,
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: { code: /\.(?<hit>size\(\s*\))/ },
		test: (m, text) => likelyJquery(text, m.index),
		message: ".size() 대신 .length를 쓰세요.",
		fix: "length",
		docsUrl: jq("size")
	},
	{
		id: "jquery-load-shorthand",
		old: ".load(핸들러) · .unload() · .error()",
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: { code: new RegExp(String.raw`\.(?<hit>(?<ev>load|unload|error)\(\s*)${HANDLER}`) },
		test: (m, text) => m.groups.ev === "error" ? onJquery(text, m.index) : isHandlerCall(m, text),
		message: ".load(핸들러) 대신 .on(\"load\", 핸들러)처럼 쓰세요.",
		fix: (m) => `on("${m.groups.ev}", `,
		docsUrl: jq("load-shorthand")
	},
	{
		id: "jquery-ajax-success",
		old: "$.ajax().success() · .error() · .complete()",
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: { code: /\.\s*(?<hit>success|error|complete)\s*\(/ },
		test: (m, text) => onAjax(text, m.index),
		message: ".success(), .error(), .complete() 대신 .done(), .fail(), .always()를 쓰세요. 옵션으로 넘기는 success는 그대로 써도 됩니다.",
		fix: (m) => ({
			success: "done",
			error: "fail",
			complete: "always"
		})[m.groups.hit],
		docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-special-case-deferred-methods-removed-from-jquery-ajax"
	},
	{
		id: "jquery-remove-attr-checked",
		old: ".removeAttr(\"checked\")",
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: {
			code: /\.(?<hit>removeAttr\(\s*["'](?<name>checked|selected)["']\s*\))/,
			strings: true
		},
		message: "{v}부터 이렇게 하면 체크나 선택이 풀리지 않습니다. .prop(\"checked\", false)를 쓰세요.",
		fix: (m) => `prop("${m.groups.name}", false)`,
		docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-removeattr-no-longer-sets-properties-to-false"
	},
	{
		id: "jquery-ready-event",
		old: "$(document).on(\"ready\", 핸들러)",
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: {
			code: /\(\s*document\s*\)\s*\.\s*(?<hit>(?:on|bind)\(\s*["']ready["'])/,
			strings: true
		},
		message: "{v}부터 \"ready\" 이벤트는 실행되지 않습니다. 오류도 나지 않으니 $(핸들러)로 바꾸세요.",
		docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-on-quot-ready-quot-fn-removed"
	},
	{
		id: "jquery-hash-selector",
		old: "$(\"#\")",
		library: "jquery",
		status: "removed",
		since: "3.0",
		find: {
			code: /(?:\$|\bjQuery|\.find)\(\s*(?<hit>["']#["'])\s*\)/,
			strings: true
		},
		message: "{v}부터 $(\"#\")는 오류가 나서 스크립트가 멈춥니다. 빈 결과가 필요하면 $()를 쓰세요.",
		docsUrl: "https://jquery.com/upgrade-guide/3.0/#breaking-change-jquery-quot-quot-and-find-quot-quot-are-invalid-syntax"
	},
	{
		id: "jquery-browser",
		caughtByTypes: true,
		old: "$.browser",
		library: "jquery",
		status: "removed",
		since: "1.9",
		find: { code: /(?:\$|\bjQuery)\s*\.\s*(?<hit>browser)\b/ },
		test: (_, text) => !/(?:\$|\bjQuery)\s*\.\s*browser\s*=[^=]/.test(text),
		message: "$.browser로 구분하지 말고 필요한 기능이 있는지 확인하세요. 예: \"IntersectionObserver\" in window.",
		docsUrl: "https://jquery.com/upgrade-guide/1.9/#jquery-browser-removed"
	},
	{
		id: "jquery-toggle-functions",
		old: ".toggle(함수, 함수)",
		library: "jquery",
		status: "removed",
		since: "1.9",
		find: { code: /\.(?<hit>toggle)\(\s*(?:function\b|\([^()]*\)\s*=>)/ },
		test: (m, text) => twoFunctions(text, text.indexOf("(", m.index)),
		message: ".toggle(함수, 함수) 대신 .on(\"click\") 안에서 상태에 따라 나눠 처리하세요.",
		docsUrl: "https://jquery.com/upgrade-guide/1.9/#toggle-function-function-removed"
	},
	{
		id: "jquery-hover-event",
		old: ".on(\"hover\", 핸들러)",
		library: "jquery",
		status: "removed",
		since: "1.9",
		find: {
			code: /\.(?:on|off|bind|unbind|live|delegate)\(\s*(?:["'][^"'\n]*["']\s*,\s*)?(?<hit>["']hover["'])/,
			strings: true
		},
		message: "\"hover\" 대신 \"mouseenter mouseleave\"를 쓰세요.",
		fix: () => "\"mouseenter mouseleave\"",
		docsUrl: "https://jquery.com/upgrade-guide/1.9/#quot-hover-quot-pseudo-event"
	},
	{
		id: "jquery-event-shorthand",
		library: "jquery",
		status: "deprecated",
		since: "3.3",
		find: { code: new RegExp(String.raw`\.(?!(?:focus|scroll)\(\s*[A-Za-z_$][\w$.]*\s*\))(?<hit>(?<ev>click|dblclick|contextmenu|blur|focus|focusin|focusout|change|select|submit|keydown|keypress|keyup|mousedown|mouseup|mouseenter|mouseleave|mousemove|mouseout|mouseover|resize|scroll)\(\s*)${HANDLER}`) },
		test: isHandlerCall,
		message: ".click(핸들러) 대신 .on(\"click\", 핸들러)처럼 쓰세요.",
		fix: (m) => `on("${m.groups.ev}", `,
		docsUrl: jq("click-shorthand")
	},
	{
		id: "jquery-hover",
		library: "jquery",
		status: "deprecated",
		since: "3.3",
		find: { code: /\.(?<hit>hover)\s*\(/ },
		message: ".hover() 대신 .on(\"mouseenter\", …)와 .on(\"mouseleave\", …)를 쓰세요.",
		docsUrl: jq("hover")
	},
	{
		id: "jquery-is-array",
		old: "$.isArray()",
		library: "jquery",
		status: "deprecated",
		since: "3.2",
		removedIn: "4.0",
		find: { code: jqStatic("isArray") },
		message: "$.isArray() 대신 Array.isArray()를 쓰세요.",
		fix: "Array.isArray",
		docsUrl: jq("jQuery.isArray")
	},
	{
		id: "jquery-parse-json",
		old: "$.parseJSON()",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		removedIn: "4.0",
		find: { code: jqStatic("parseJSON") },
		message: "$.parseJSON() 대신 JSON.parse()를 쓰세요.",
		fix: "JSON.parse",
		docsUrl: jq("jQuery.parseJSON")
	},
	{
		id: "jquery-now",
		old: "$.now()",
		library: "jquery",
		status: "deprecated",
		since: "3.3",
		removedIn: "4.0",
		find: { code: jqStatic("now") },
		message: "$.now() 대신 Date.now()를 쓰세요.",
		fix: "Date.now",
		docsUrl: jq("jQuery.now")
	},
	{
		id: "jquery-trim",
		old: "$.trim()",
		library: "jquery",
		status: "deprecated",
		since: "3.5",
		removedIn: "4.0",
		find: { code: jqStatic("trim") },
		message: "$.trim() 대신 문자열의 .trim()을 쓰세요.",
		docsUrl: jq("jQuery.trim")
	},
	{
		id: "jquery-is-function",
		old: "$.isFunction()",
		library: "jquery",
		status: "deprecated",
		since: "3.3",
		removedIn: "4.0",
		find: { code: jqStatic("isFunction") },
		message: "$.isFunction(x) 대신 typeof x === \"function\"으로 확인하세요.",
		docsUrl: jq("jQuery.isFunction")
	},
	{
		id: "jquery-proxy",
		old: "$.proxy()",
		library: "jquery",
		status: "deprecated",
		since: "3.3",
		find: { code: jqStatic("proxy") },
		message: "$.proxy() 대신 함수의 .bind()를 쓰세요.",
		docsUrl: jq("jQuery.proxy")
	},
	{
		id: "jquery-unique",
		old: "$.unique()",
		library: "jquery",
		status: "deprecated",
		since: "3.0",
		removedIn: "4.0",
		find: { code: /(?:\$|\bjQuery)\.(?<hit>unique)\s*\(/ },
		message: "$.unique() 대신 $.uniqueSort()를 쓰세요.",
		fix: "uniqueSort",
		docsUrl: jq("jQuery.unique")
	},
	{
		id: "jquery-is-numeric",
		old: "$.isNumeric()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("isNumeric") },
		message: "$.isNumeric() 대신 Number.isFinite()를 쓰거나 직접 확인하세요.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-is-window",
		old: "$.isWindow()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("isWindow") },
		message: "$.isWindow(obj) 대신 obj != null && obj === obj.window로 확인하세요.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-type",
		old: "$.type()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("type") },
		message: "$.type() 대신 typeof, Array.isArray(), instanceof를 쓰세요.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-node-name",
		old: "$.nodeName()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("nodeName") },
		message: "$.nodeName() 대신 element.nodeName.toLowerCase()를 쓰세요.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-camel-case",
		old: "$.camelCase()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("camelCase") },
		message: "$.camelCase()는 문서에 없던 내부 함수라 대신할 것이 없습니다.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-css-props",
		old: "$.cssProps",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("cssProps", "property") },
		message: "$.cssProps는 빼세요. 지금 브라우저에서는 접두사가 필요 없습니다.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-fx-interval",
		old: "$.fx.interval",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: jqStatic("fx.interval", "property") },
		message: "$.fx.interval은 빼세요. 더 이상 필요 없습니다.",
		docsUrl: JQ4_REMOVED
	},
	{
		id: "jquery-toggle-class-boolean",
		old: ".toggleClass(true) · .toggleClass()",
		library: "jquery",
		status: "removed",
		since: "4.0",
		find: { code: /\.(?<hit>toggleClass)\s*\(\s*(?:true|false)?\s*\)/ },
		message: "{v}부터 .toggleClass()에는 클래스 이름을 꼭 넘겨야 합니다.",
		docsUrl: "https://jquery.com/upgrade-guide/4.0/#breaking-change-toggleclass-boolean-undefined-signature-removed"
	},
	{
		id: "jquery-position-selector",
		library: "jquery",
		status: "deprecated",
		since: "3.4",
		find: {
			code: /["'][^"'\n]*?(?<hit>:(?:eq|gt|lt)\(\s*-?\d+\s*\)|:(?:first|last|even|odd)(?![\w-]))/,
			strings: true
		},
		message: ":eq()나 :first 같은 선택자 대신 .eq()나 .first() 메서드를 쓰세요.",
		docsUrl: jq("eq-selector")
	},
	{
		id: "react-dom-render",
		caughtByTypes: true,
		old: "ReactDOM.render()",
		library: "react",
		status: "deprecated",
		since: "18.0",
		removedIn: "19.0",
		find: { code: /\bReactDOM\s*\.\s*(?<hit>render)\s*\(/ },
		message: "ReactDOM.render() 대신 createRoot(el).render(<App />)를 쓰세요. createRoot는 react-dom/client에서 불러옵니다.",
		docsUrl: `${R19}#removed-reactdom-render`
	},
	{
		id: "react-dom-render-import",
		caughtByTypes: true,
		library: "react",
		status: "deprecated",
		since: "18.0",
		removedIn: "19.0",
		find: {
			code: /\bimport\s*\{[^}]*\b(?<hit>render|hydrate)\b[^}]*\}\s*from\s*["']react-dom["']/,
			strings: true
		},
		message: "render나 hydrate 대신 react-dom/client의 createRoot나 hydrateRoot를 불러오세요.",
		docsUrl: `${R19}#removed-reactdom-render`
	},
	{
		id: "react-dom-hydrate",
		caughtByTypes: true,
		old: "ReactDOM.hydrate()",
		library: "react",
		status: "deprecated",
		since: "18.0",
		removedIn: "19.0",
		find: { code: /\bReactDOM\s*\.\s*(?<hit>hydrate)\s*\(/ },
		message: "ReactDOM.hydrate() 대신 react-dom/client의 hydrateRoot()를 쓰세요.",
		docsUrl: `${R19}#removed-reactdom-hydrate`
	},
	{
		id: "react-unmount",
		caughtByTypes: true,
		old: "unmountComponentAtNode()",
		library: "react",
		status: "deprecated",
		since: "18.0",
		removedIn: "19.0",
		find: { code: /\b(?<hit>unmountComponentAtNode)\s*\(/ },
		message: "unmountComponentAtNode() 대신 root.unmount()를 쓰세요.",
		docsUrl: `${R19}#removed-unmountcomponentatnode`
	},
	{
		id: "react-find-dom-node",
		caughtByTypes: true,
		old: "findDOMNode()",
		library: "react",
		status: "removed",
		since: "19.0",
		find: { code: /\b(?<hit>findDOMNode)\s*\(/ },
		message: "findDOMNode() 대신 useRef로 요소를 참조하세요.",
		docsUrl: `${R19}#removed-reactdom-finddomnode`
	},
	{
		id: "react-prop-types",
		library: "react",
		status: "removed",
		since: "19.0",
		find: { code: /\.(?<hit>propTypes)\s*=/ },
		message: "{v}부터 propTypes는 검사하지 않고 조용히 무시합니다. TypeScript 타입을 쓰세요.",
		docsUrl: `${R19}#removed-proptypes-and-defaultprops`
	},
	{
		id: "react-default-props",
		library: "react",
		status: "removed",
		since: "19.0",
		find: { code: /\b(?<name>[A-Z][\w$]*)\.(?<hit>defaultProps)\s*=/ },
		test: (m, text) => !new RegExp(String.raw`\bclass\s+${m.groups.name}\b`).test(text),
		message: "{v}부터 함수 컴포넌트의 defaultProps는 무시됩니다. { size = 16 }처럼 매개변수 기본값을 쓰세요.",
		docsUrl: `${R19}#removed-proptypes-and-defaultprops`
	},
	{
		id: "react-legacy-context",
		old: "contextTypes · getChildContext()",
		library: "react",
		status: "removed",
		since: "19.0",
		find: { code: /\b(?<hit>getChildContext|childContextTypes|contextTypes)\b/ },
		message: "contextTypes나 getChildContext() 대신 createContext()를 쓰세요.",
		docsUrl: `${R19}#removed-removing-legacy-context`
	},
	{
		id: "react-string-ref",
		caughtByTypes: true,
		old: "ref=\"문자열\"",
		library: "react",
		status: "removed",
		since: "19.0",
		find: {
			code: /\bref\s*=\s*(?<hit>["'][^"'\n]*["'])/,
			strings: true
		},
		jsxOnly: true,
		message: "문자열 ref 대신 useRef()나 ref 콜백을 쓰세요.",
		docsUrl: `${R19}#removed-string-refs`
	},
	{
		id: "react-create-factory",
		caughtByTypes: true,
		library: "react",
		status: "removed",
		since: "19.0",
		find: { code: /\b(?<hit>createFactory)\s*\(/ },
		message: "createFactory 대신 JSX를 쓰세요.",
		docsUrl: `${R19}#removed-createfactory`
	},
	{
		id: "react-test-utils",
		old: "react-dom/test-utils",
		library: "react",
		status: "removed",
		since: "19.0",
		find: {
			code: /["'](?<hit>react-dom\/test-utils)["']/,
			strings: true
		},
		message: "act는 \"react-dom/test-utils\"가 아니라 \"react\"에서 불러오세요.",
		docsUrl: `${R19}#removed-react-dom-test-utils`
	},
	{
		id: "react-node-stream",
		old: "renderToNodeStream()",
		library: "react",
		status: "deprecated",
		since: "18.0",
		find: { code: /\b(?<hit>renderToNodeStream)\s*\(/ },
		message: "renderToNodeStream() 대신 renderToPipeableStream()을 쓰세요.",
		docsUrl: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide"
	},
	{
		id: "react-shallow-renderer",
		old: "react-test-renderer/shallow",
		library: "react",
		status: "removed",
		since: "19.0",
		find: {
			code: /["'](?<hit>react-test-renderer\/shallow)["']/,
			strings: true
		},
		message: "react-shallow-renderer 패키지에서 불러오세요. React 팀은 React Testing Library로 옮기는 것을 권장합니다.",
		docsUrl: `${R19}#removed-react-test-renderer-shallow`
	},
	{
		id: "react-forward-ref",
		library: "react",
		status: "legacy",
		since: "19.0",
		upgradeOnly: true,
		find: { code: /\b(?<hit>forwardRef)\s*[(<]/ },
		message: "{v}부터는 forwardRef 없이 ref를 prop으로 받을 수 있습니다.",
		docsUrl: "https://react.dev/reference/react/forwardRef"
	},
	{
		id: "sass-import",
		library: "sass",
		status: "deprecated",
		since: "1.80.0",
		find: {
			code: /(?<hit>@import)\s+(?!url\()["'](?![^"'\n]*\.css["'])(?!https?:)/,
			strings: true
		},
		message: "@import 대신 @use나 @forward를 쓰세요. Dart Sass 3에서 삭제될 예정입니다.",
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/import/"
	},
	...[
		"get",
		"merge",
		"has-key",
		"keys",
		"values",
		"remove"
	].map((fn) => ({
		id: `sass-map-${fn}`,
		library: "sass",
		status: "deprecated",
		since: "1.80.0",
		find: { code: new RegExp(String.raw`(?<![\w.$-])(?<hit>map-${fn})\s*\(`) },
		message: `map-${fn}() 대신 map.${fn}()${fn === "get" ? "을" : "를"} 쓰세요. 파일 위에 @use "sass:map"이 필요합니다.`,
		fix: `map.${fn}`,
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/import/"
	})),
	{
		id: "sass-slash-div",
		old: "$a / 2",
		library: "sass",
		status: "deprecated",
		since: "1.33.0",
		removedIn: "2.0.0",
		find: { code: /(?<left>\$[\w-]+(?:\s*\*\s*[\d.]+[a-z%]*|\s+[+-]\s+[\d.]+[a-z%]*)?|\))\s*(?<hit>\/)\s*(?=\$?[\w.(])/ },
		test: (m, text) => dividesInSass(m, text),
		validAfterRemoval: separatesInSass,
		message: "/ 대신 math.div()로 나누세요. Sass 2부터는 나누지 않고 / 글자를 그대로 출력합니다.",
		hasReason: true,
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/slash-div/"
	},
	{
		id: "sass-if-function",
		old: "if($조건, a, b)",
		library: "sass",
		status: "deprecated",
		since: "1.95.0",
		find: { code: /(?<![\w.$@-])(?<!else\s)(?<hit>if)\((?=[^;{}:]*,[^;{}:]*,)/ },
		message: "if($조건, a, b) 대신 CSS 문법인 if(sass($조건): a; else: b)나 @if를 쓰세요.",
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/if-function/"
	},
	{
		id: "sass-feature-exists",
		old: "feature-exists()",
		library: "sass",
		status: "deprecated",
		since: "1.78.0",
		removedIn: "2.0.0",
		find: { code: /(?<hit>(?:\bmeta\.)?\bfeature-exists)\s*\(/ },
		message: "feature-exists()는 빼고 새 기능을 바로 쓰세요.",
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/feature-exists/"
	},
	{
		id: "sass-color-functions",
		old: "darken() · lighten() · transparentize()",
		library: "sass",
		status: "deprecated",
		since: "1.79.0",
		removedIn: "2.0.0",
		find: { code: /(?<![\w.$-])(?<hit>darken|lighten|adjust-hue|desaturate|transparentize|fade-out|fade-in|opacify|saturate(?=\s*\([^(){};]*(?:\([^()]*\)[^(){};]*)*,))\s*\(/ },
		message: "darken()이나 lighten() 같은 함수 대신 color.scale()이나 color.adjust()를 쓰세요.",
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/color-functions/#single-channel-adjustment-functions"
	},
	{
		id: "sass-color-channel",
		old: "red() · hue() · lightness()",
		library: "sass",
		status: "deprecated",
		since: "1.79.0",
		removedIn: "2.0.0",
		find: { code: /(?<![\w.$-]|@include\s+|@function\s+|@mixin\s+)(?<hit>red|green|blue|hue|saturation|lightness)\s*\(/ },
		test: (m, text) => !definedInSass(m.groups.hit, text),
		message: "red()나 hue() 같은 함수 대신 color.channel($색, \"red\")를 쓰세요.",
		docsUrl: "https://sass-lang.com/documentation/breaking-changes/color-functions/#old-channel-functions"
	},
	{
		id: "sass-elseif",
		old: "@elseif",
		library: "sass",
		status: "deprecated",
		since: "1.3.2",
		removedIn: "2.0.0",
		find: { code: /(?<hit>@elseif)\b/ },
		message: "@elseif는 Sass 2부터 동작하지 않습니다. @else if로 띄어 쓰세요.",
		hasReason: true,
		fix: "@else if",
		docsUrl: "https://sass-lang.com/documentation/at-rules/control/if/#else-if"
	},
	{
		id: "tailwind-opacity",
		old: "bg-opacity-50 · text-opacity-50",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "bg-opacity-50 같은 클래스 대신 bg-black/50처럼 색에 투명도를 붙이세요.",
		docsUrl: `${TAILWIND4}#removed-deprecated-utilities`
	},
	{
		id: "tailwind-transition-transform",
		old: "transition-[opacity,transform]",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "{v}부터 transform만 적으면 scale, rotate, translate에는 전환 효과가 없습니다. transition-[opacity,scale]처럼 함께 적으세요.",
		docsUrl: `${TAILWIND4}#individual-transform-properties`
	},
	{
		id: "tailwind-transform-none",
		old: "transform-none",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "{v}부터 transform-none으로는 scale, rotate, translate가 초기화되지 않습니다. scale-none, rotate-none, translate-none을 쓰세요.",
		docsUrl: `${TAILWIND4}#individual-transform-properties`
	},
	{
		id: "tailwind-apply-reference",
		old: "@reference 없는 @apply",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "{v}부터 CSS 모듈이나 Vue, Svelte의 <style>에서 @apply를 쓰려면 @reference \"메인 CSS 경로\"가 필요합니다. 없으면 빌드 오류가 납니다.",
		docsUrl: `${TAILWIND4}#using-apply-with-vue-svelte-or-css-modules`
	},
	{
		id: "tailwind-sass",
		old: ".scss 안의 @apply · @tailwind",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "{v}부터 Sass, Less, Stylus와 함께 쓸 수 없습니다. Tailwind를 쓰는 부분은 .css 파일로 옮기세요.",
		docsUrl: `${TAILWIND4}#using-sass-less-and-stylus`
	},
	{
		id: "tailwind-config-options",
		old: "corePlugins · safelist · separator",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "{v}부터 corePlugins, safelist, separator 설정은 동작하지 않습니다. safelist는 CSS에서 @source inline()으로 지정하세요.",
		docsUrl: `${TAILWIND4}#using-a-javascript-config-file`
	},
	{
		id: "tailwind-resolve-config",
		old: "tailwindcss/resolveConfig",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		find: { custom: true },
		message: "resolveConfig 대신 var(--color-blue-500) 같은 CSS 변수나 getComputedStyle()을 쓰세요.",
		docsUrl: `${TAILWIND4}#theme-values-in-javascript`
	},
	{
		id: "tailwind-assembled-class",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		upgradeOnly: true,
		find: { custom: true },
		message: "{v}부터 shadow, blur, rounded의 크기 이름이 한 칸씩 밀렸습니다(sm은 xs로, 이름 없는 것은 sm으로). 조립한 클래스 이름은 공식 도구가 못 바꾸니 직접 고치세요.",
		docsUrl: `${TAILWIND4}#renamed-utilities`
	},
	{
		id: "tailwind-hidden-display",
		library: "tailwind",
		status: "removed",
		since: "4.0",
		upgradeOnly: true,
		find: { custom: true },
		message: "{v}부터 hidden 속성이 flex나 block 클래스보다 우선합니다. 보여야 하는 요소라면 hidden을 빼세요.",
		docsUrl: `${TAILWIND4}#hidden-attribute-takes-priority`
	},
	{
		id: "next-sync-params",
		old: "params.id · searchParams.q (await 없이)",
		library: "next",
		status: "deprecated",
		since: "15.0",
		removedIn: "16.0",
		find: { custom: true },
		message: "{v}부터 params와 searchParams는 Promise입니다. await 없이 읽으면 undefined가 나옵니다. 클라이언트 컴포넌트에서는 use()로 읽으세요.",
		docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#async-request-apis-breaking-change"
	},
	{
		id: "next-sync-request-api",
		caughtByTypes: true,
		old: "cookies().get() · headers().get() (await 없이)",
		library: "next",
		status: "deprecated",
		since: "15.0",
		removedIn: "16.0",
		find: { custom: true },
		message: "{v}부터 cookies(), headers(), draftMode()는 Promise를 돌려줍니다. await 없이 쓰면 실행 중에 오류가 납니다.",
		docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#async-request-apis-breaking-change"
	},
	{
		id: "next-image-quality",
		old: "<Image quality={90}> (images.qualities 설정 없이)",
		library: "next",
		status: "removed",
		since: "16.0",
		find: { custom: true },
		message: "{v}부터 images.qualities에 없는 값을 쓰면 이미지 요청이 400 오류로 실패합니다. next.config에 이 값을 추가하세요. 기본값은 [75]입니다.",
		docsUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16#qualities-default-breaking-change"
	}
];
// ../src/lib/keys.ts
var MODIFIERS = [
	"ctrl",
	"alt",
	"shift",
	"meta"
];
var isModifier = (t) => MODIFIERS.includes(t);
var MOD = {
	mac: "meta",
	win: "ctrl"
};
/** 데이터 표기는 "ctrl+N, T" */
var THEN = "then";
var joinSteps = (list) => list.flatMap((step, i) => i ? [THEN, ...step] : step);
function parse(spec, os) {
	return joinSteps(spec.split(/,\s+/).map((step) => parseStep(step, os)));
}
function parseStep(spec, os) {
	return spec.split("+").map((t) => t.trim()).filter(Boolean).map((t) => {
		const lower = t.toLowerCase();
		if (lower === "mod") return MOD[os];
		if (isModifier(lower)) return lower;
		return t.length === 1 ? t.toUpperCase() : t;
	});
}
function keys(spec, winSpec) {
	return {
		mac: parse(spec, "mac"),
		win: parse(winSpec ?? spec, "win")
	};
}
// ../src/data/editor.ts
var IJ_BOTH = ["intellij", "intellij-default"];
var vsk = (k, note) => ({ intellij: {
	keys: k,
	note
} });
var NO_KEY = vsk({
	mac: [],
	win: []
}, "VS Code 키맵에는 키 없음. Find Action에서 이름으로 실행");
/** 여기 없는 단축키는 기본 키맵 탭에서 숨김 */
var IJ = {
	"quick-open": {
		keys: keys("mod+shift+O", "ctrl+shift+N"),
		note: "Go to File"
	},
	"find-all": { keys: keys("mod+shift+F") },
	"move-line": {
		keys: keys("alt+shift+↓"),
		note: "↑로 바꾸면 위로 이동"
	},
	"dup-line": { keys: keys("mod+D") },
	"del-line": { keys: keys("meta+Backspace", "ctrl+Y") },
	"next-match": { keys: keys("ctrl+G", "alt+J") },
	"all-match": { keys: keys("ctrl+meta+G", "ctrl+alt+shift+J") },
	comment: { keys: keys("mod+/") },
	"block-comment": { keys: keys("mod+alt+/", "ctrl+shift+/") },
	format: {
		keys: keys("mod+alt+L"),
		note: "Reformat Code"
	},
	definition: {
		keys: keys("mod+B"),
		note: "Go to Declaration"
	},
	rename: { keys: keys("shift+F6") },
	"goto-line": { keys: keys("meta+L", "ctrl+G") },
	symbol: {
		keys: keys("mod+F12"),
		note: "File Structure"
	},
	terminal: { keys: keys("alt+F12") },
	sidebar: {
		keys: keys("meta+1", "alt+1"),
		note: "Project 창 열기/닫기"
	},
	"close-tab": { keys: keys("meta+W", "ctrl+F4") },
	"reopen-tab": { keys: keys("mod+shift+T") },
	"expand-sel": {
		keys: keys("alt+↑", "ctrl+W"),
		note: "누를 때마다 넓어짐. 줄이기는 [[alt+↓|ctrl+shift+W]]"
	},
	"new-line-below": {
		keys: keys("shift+Enter"),
		note: "위에 새 줄은 [[mod+alt+Enter]]"
	},
	fold: {
		keys: keys("mod+-"),
		note: "[[mod+=]]는 펼치기"
	},
	"cursor-undo": {
		keys: keys("ctrl+shift+G", "alt+shift+J"),
		note: "다음 같은 단어 선택으로 너무 많이 골랐을 때 마지막 것만 빼기"
	},
	"alt-click": {
		keys: keys("alt+shift"),
		note: "누른 채로 클릭"
	},
	"box-select": {
		keys: keys("alt"),
		note: "누른 채로 드래그"
	},
	"del-word": { keys: keys("alt+Backspace", "ctrl+Backspace") },
	suggest: {
		keys: keys("ctrl+Space"),
		note: "Mac도 Control"
	},
	"param-hint": { keys: keys("mod+P") },
	find: { keys: keys("mod+F") },
	replace: { keys: keys("mod+R") },
	"replace-all-files": { keys: keys("mod+shift+R") },
	"workspace-symbol": {
		keys: keys("meta+alt+O", "ctrl+alt+shift+N"),
		note: "Go to Symbol"
	},
	references: {
		keys: keys("alt+F7"),
		note: "Find Usages"
	},
	peek: {
		keys: keys("alt+Space", "ctrl+shift+I"),
		note: "Quick Definition"
	},
	"nav-back": {
		keys: keys("meta+[", "ctrl+alt+←"),
		note: "앞으로는 [[meta+]|ctrl+alt+→]]"
	},
	"next-error": {
		keys: keys("F2"),
		note: "이전 오류는 [[shift+F2]]"
	},
	problems: {
		keys: keys("meta+6", "alt+6"),
		note: "Problems 창"
	},
	scm: {
		keys: keys("meta+0", "alt+0"),
		note: "Commit 창"
	},
	settings: { keys: keys("meta+,", "ctrl+alt+S") },
	"tab-switch": {
		keys: keys("ctrl+Tab"),
		note: "Switcher. Mac도 Control"
	}
};
var s$6 = (id, title, k, keywords, opt = {}) => {
	const ij = IJ[id];
	return {
		kind: "shortcut",
		verified: true,
		category: "editor",
		id: `editor-${id}`,
		title,
		keys: k,
		keywords,
		...opt,
		...ij && { overrides: {
			...opt.overrides,
			"intellij-default": ij
		} }
	};
};
var editor = [
	s$6("palette", "명령 팔레트", keys("mod+shift+P"), [
		"command palette",
		"커맨드",
		"명령어"
	], { overrides: { intellij: { note: "IntelliJ에선 Find Action이 열림" } } }),
	s$6("quick-open", "파일 빠르게 열기", keys("mod+P"), [
		"quick open",
		"파일 찾기",
		"go to file"
	]),
	s$6("find-all", "전체 파일에서 검색", keys("mod+shift+F"), [
		"find in files",
		"전역 검색",
		"global search"
	]),
	s$6("move-line", "줄 위/아래로 이동", keys("alt+↓"), [
		"move line",
		"줄 옮기기",
		"라인 이동"
	], { note: "↑로 바꾸면 위로 이동" }),
	s$6("dup-line", "줄 복제", keys("shift+alt+↓"), [
		"duplicate",
		"copy line",
		"줄 복사",
		"라인 복사"
	]),
	s$6("del-line", "줄 삭제", keys("mod+shift+K"), ["delete line", "라인 삭제"]),
	s$6("next-match", "다음 같은 단어 선택", keys("mod+D"), [
		"multi cursor",
		"멀티 커서",
		"add selection",
		"다중 선택"
	]),
	s$6("all-match", "같은 단어 전부 선택", keys("mod+shift+L"), [
		"select all occurrences",
		"멀티 커서",
		"한번에 수정"
	]),
	s$6("cursor-below", "아래 줄에 커서 추가", keys("mod+alt+↓", "ctrl+alt+↓"), [
		"multi cursor",
		"멀티 커서",
		"column"
	]),
	s$6("comment", "주석 토글", keys("mod+/"), [
		"comment",
		"주석",
		"line comment"
	]),
	s$6("block-comment", "블록 주석", keys("shift+alt+A"), ["block comment", "여러 줄 주석"]),
	s$6("format", "문서 정렬", keys("shift+alt+F"), [
		"format",
		"prettier",
		"자동 정렬",
		"코드 정렬",
		"들여쓰기"
	]),
	s$6("definition", "정의로 이동", keys("F12"), ["go to definition", "선언으로 이동"]),
	s$6("rename", "이름 한번에 바꾸기", keys("F2"), [
		"rename symbol",
		"리네임",
		"변수명 변경"
	]),
	s$6("quick-fix", "빠른 수정", keys("mod+."), [
		"quick fix",
		"자동 수정",
		"import 추가"
	]),
	s$6("goto-line", "줄 번호로 이동", keys("ctrl+G"), ["go to line", "라인 이동"]),
	s$6("symbol", "파일 안 심볼로 이동", keys("mod+shift+O"), [
		"symbol",
		"함수 찾기",
		"outline"
	]),
	s$6("terminal", "터미널 열기/닫기", keys("ctrl+`"), [
		"terminal",
		"터미널",
		"콘솔"
	]),
	s$6("sidebar", "사이드바 숨기기", keys("mod+B"), [
		"sidebar",
		"탐색기",
		"explorer"
	]),
	s$6("split", "에디터 분할", keys("mod+\\"), ["split editor", "화면 분할"]),
	s$6("close-tab", "탭 닫기", keys("mod+W"), ["close", "탭 닫기"]),
	s$6("reopen-tab", "닫은 탭 다시 열기", keys("mod+shift+T"), ["reopen", "되살리기"]),
	s$6("word-wrap", "자동 줄바꿈 토글", keys("alt+Z"), [
		"word wrap",
		"줄바꿈",
		"긴 줄"
	]),
	s$6("expand-sel", "선택 영역 넓히기", keys("ctrl+shift+meta+→", "shift+alt+→"), [
		"expand selection",
		"태그 선택",
		"smart select"
	]),
	s$6("new-line-below", "아래에 새 줄 (커서 위치 상관없이)", keys("mod+Enter"), [
		"insert line below",
		"새 줄",
		"줄 추가"
	], { note: "[[mod+shift+Enter]]는 위에 새 줄" }),
	s$6("indent", "들여쓰기, 내어쓰기", keys("mod+]"), [
		"indent",
		"outdent",
		"들여쓰기",
		"탭"
	], { note: "[[mod+[]]는 내어쓰기" }),
	s$6("bracket", "짝 괄호로 이동", keys("mod+shift+\\"), [
		"bracket",
		"괄호",
		"짝",
		"matching"
	]),
	s$6("fold", "코드 접기", keys("mod+alt+[", "ctrl+shift+["), [
		"fold",
		"접기",
		"collapse"
	], { note: "]로 바꾸면 펼치기" }),
	s$6("select-line", "줄 선택", keys("mod+L"), [
		"select line",
		"줄 선택",
		"한 줄"
	], {
		tools: ["vscode", "intellij"],
		note: "누를 때마다 다음 줄까지 늘어남"
	}),
	s$6("cursor-undo", "커서 위치 되돌리기", keys("mod+U"), [
		"cursor undo",
		"멀티 커서 취소",
		"되돌리기"
	]),
	s$6("alt-click", "원하는 곳에 커서 추가", keys("alt"), [
		"alt click",
		"멀티 커서",
		"여러 곳 수정"
	], { note: "누른 채로 클릭" }),
	s$6("box-select", "세로로 박스 선택", keys("shift+alt"), [
		"column selection",
		"박스 선택",
		"세로 선택",
		"블록 선택"
	], { note: "누른 채로 드래그" }),
	s$6("del-word", "단어 단위로 지우기", keys("alt+Backspace", "ctrl+Backspace"), ["delete word", "단어 삭제"]),
	s$6("suggest", "자동완성 목록 열기", keys("ctrl+Space"), [
		"trigger suggest",
		"자동완성",
		"intellisense"
	], { note: "Mac도 Control" }),
	s$6("param-hint", "매개변수 힌트 보기", keys("mod+shift+Space"), [
		"parameter hints",
		"인자",
		"파라미터"
	]),
	s$6("find", "파일 안에서 찾기", keys("mod+F"), [
		"find",
		"찾기",
		"검색"
	]),
	s$6("replace", "파일 안에서 바꾸기", keys("mod+alt+F", "ctrl+H"), [
		"replace",
		"바꾸기",
		"치환"
	]),
	s$6("replace-all-files", "전체 파일에서 바꾸기", keys("mod+shift+H"), [
		"replace in files",
		"전체 치환",
		"일괄 변경"
	]),
	s$6("workspace-symbol", "프로젝트 전체 심볼로 이동", keys("mod+T"), [
		"workspace symbol",
		"함수 찾기",
		"클래스 찾기"
	]),
	s$6("references", "이 함수를 쓰는 곳 찾기", keys("shift+F12"), [
		"find references",
		"참조",
		"사용처",
		"usages"
	]),
	s$6("peek", "정의 미리보기 (이동 안 하고)", keys("alt+F12"), [
		"peek definition",
		"엿보기",
		"미리보기"
	]),
	s$6("nav-back", "이전 위치로 돌아가기", keys("ctrl+-", "alt+←"), [
		"go back",
		"뒤로",
		"이전 위치"
	], { note: "앞으로는 [[ctrl+shift+-|alt+→]]" }),
	s$6("next-error", "다음 오류, 경고로", keys("F8"), [
		"next problem",
		"다음 에러",
		"오류"
	]),
	s$6("problems", "문제(Problems) 패널", keys("mod+shift+M"), [
		"problems",
		"오류 목록",
		"에러 목록"
	]),
	s$6("panel", "아래 패널 열기/닫기", keys("mod+J"), [
		"panel",
		"패널",
		"터미널 영역"
	]),
	s$6("new-terminal", "새 터미널", keys("ctrl+shift+`"), ["new terminal", "터미널 추가"], { note: "Mac도 Control" }),
	s$6("explorer", "탐색기로 포커스", keys("mod+shift+E"), [
		"explorer",
		"파일 트리",
		"탐색기"
	]),
	s$6("scm", "소스 제어(Git) 패널", keys("ctrl+shift+G"), [
		"source control",
		"git",
		"깃",
		"커밋"
	], { note: "Mac도 Control" }),
	s$6("extensions", "확장 프로그램 패널", keys("mod+shift+X"), [
		"extensions",
		"확장",
		"플러그인"
	]),
	s$6("settings", "설정 열기", keys("mod+,"), [
		"settings",
		"설정",
		"preferences"
	]),
	s$6("md-preview", "마크다운 미리보기", keys("mod+shift+V"), [
		"markdown preview",
		"md",
		"미리보기",
		"readme"
	]),
	s$6("tab-switch", "최근 탭 오가기", keys("ctrl+Tab"), [
		"switch tab",
		"탭 이동",
		"최근 파일"
	], { note: "Mac도 Control" }),
	s$6("group-focus", "분할한 에디터로 포커스", keys("mod+1"), [
		"editor group",
		"분할 이동",
		"왼쪽 화면"
	], { note: "숫자를 바꾸면 두 번째, 세 번째" }),
	s$6("zoom", "화면 확대", keys("mod+="), [
		"zoom in",
		"확대",
		"글자 크게"
	], { note: "[[mod+-]]는 축소" }),
	s$6("cursor-inline", "AI 인라인 편집", keys("mod+K"), [
		"cursor",
		"ai",
		"inline edit",
		"코드 수정 요청"
	], { tools: ["cursor"] }),
	s$6("cursor-chat", "AI 채팅 열기", keys("mod+L"), [
		"cursor",
		"ai",
		"chat",
		"질문"
	], { tools: ["cursor"] }),
	s$6("cursor-agent", "에이전트 열기", keys("mod+I"), [
		"cursor",
		"ai",
		"agent",
		"composer"
	], { tools: ["cursor"] }),
	s$6("cursor-tab", "AI 자동완성 수락", keys("Tab"), [
		"cursor",
		"tab",
		"자동완성",
		"suggestion"
	], { tools: ["cursor"] }),
	s$6("cursor-terminal", "터미널에서 AI로 명령어 만들기", keys("mod+K"), [
		"cursor",
		"ai",
		"terminal",
		"명령어 생성"
	], {
		tools: ["cursor"],
		note: "터미널에 포커스가 있을 때"
	}),
	s$6("ij-everywhere", "어디서나 검색", keys("shift+shift"), [
		"search everywhere",
		"전체 검색",
		"쉬프트 두번"
	], {
		tools: IJ_BOTH,
		note: "[[shift]]를 빠르게 두 번"
	}),
	s$6("ij-action", "액션 찾기 (Find Action)", keys("mod+shift+A", "ctrl+shift+A"), ["find action", "명령 찾기"], {
		tools: IJ_BOTH,
		overrides: vsk(keys("mod+shift+P"), "Mac은 [[mac:meta+shift+A]]도 가능")
	}),
	s$6("ij-generate", "코드 생성 (Getter/Setter/생성자)", keys("mod+N", "alt+Insert"), [
		"generate",
		"getter",
		"setter",
		"constructor",
		"롬복"
	], {
		tools: IJ_BOTH,
		overrides: vsk(keys("ctrl+Enter", "alt+Insert"))
	}),
	s$6("ij-refactor", "리팩터링 메뉴", keys("ctrl+T", "ctrl+alt+shift+T"), ["refactor this", "리팩토링"], {
		tools: IJ_BOTH,
		overrides: vsk(keys("ctrl+shift+R"))
	}),
	s$6("ij-recent", "최근 파일", keys("mod+E", "ctrl+E"), ["recent files", "최근 연 파일"], { tools: IJ_BOTH }),
	s$6("ij-imports", "import 정리", keys("ctrl+alt+O"), ["optimize imports", "안 쓰는 import"], {
		tools: IJ_BOTH,
		overrides: vsk(keys("alt+shift+O"))
	}),
	s$6("ij-intention", "빠른 수정, 제안 (Show Intention)", keys("alt+Enter"), [
		"intention",
		"quick fix",
		"import 추가",
		"알트 엔터"
	], {
		tools: IJ_BOTH,
		overrides: vsk(keys("mod+."), "Mac은 [[mac:alt+Enter]]도 가능")
	}),
	s$6("ij-recent-loc", "최근 수정한 위치", keys("mod+shift+E", "ctrl+shift+E"), [
		"recent locations",
		"최근 위치",
		"방금 고친 곳"
	], {
		tools: IJ_BOTH,
		overrides: NO_KEY
	}),
	s$6("ij-class", "클래스로 이동", keys("mod+O", "ctrl+N"), ["go to class", "클래스 찾기"], {
		tools: IJ_BOTH,
		overrides: NO_KEY
	}),
	s$6("ij-extract-var", "변수로 추출", keys("mod+alt+V", "ctrl+alt+V"), [
		"extract variable",
		"변수 추출",
		"리팩토링"
	], { tools: IJ_BOTH }),
	s$6("ij-extract-method", "메서드로 추출", keys("mod+alt+M", "ctrl+alt+M"), [
		"extract method",
		"함수 추출",
		"리팩토링"
	], { tools: IJ_BOTH }),
	s$6("ij-surround", "감싸기 (if, try 등)", keys("mod+alt+T", "ctrl+alt+T"), [
		"surround with",
		"감싸기",
		"try catch"
	], {
		tools: IJ_BOTH,
		overrides: vsk(keys("mod+alt+T", "ctrl+alt+T"), "Mac VS Code 키맵은 [[mac:meta+alt+T]]가 '다른 탭 모두 닫기'와 겹침. 안 되면 Find Action에서 Surround With")
	}),
	s$6("ij-live", "라이브 템플릿 넣기", keys("mod+J", "ctrl+J"), [
		"live template",
		"템플릿",
		"스니펫"
	], {
		tools: IJ_BOTH,
		overrides: NO_KEY
	}),
	s$6("ij-run", "실행", keys("ctrl+R", "shift+F10"), ["run", "실행"], {
		tools: IJ_BOTH,
		overrides: vsk(keys("ctrl+F5"))
	}),
	s$6("ij-debug", "디버그 실행", keys("ctrl+D", "shift+F9"), ["debug", "디버그"], {
		tools: IJ_BOTH,
		overrides: vsk(keys("F5"))
	})
];
// ../src/data/figma.ts
var s$5 = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "figma",
	id: `figma-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var figma = [
	s$5("measure", "요소 간 간격 보기", keys("alt"), [
		"measure",
		"간격",
		"거리",
		"spacing",
		"마진"
	], "누른 채로 다른 요소에 마우스 올리기"),
	s$5("dev-mode", "Dev Mode 전환", keys("shift+D"), [
		"dev mode",
		"개발 모드",
		"inspect",
		"코드 보기"
	]),
	s$5("copy-png", "PNG로 복사", keys("mod+shift+C"), [
		"copy as png",
		"이미지 복사",
		"캡처"
	]),
	s$5("fit-all", "전체 화면에 맞추기", keys("shift+1"), ["zoom to fit", "전체 보기"]),
	s$5("fit-sel", "선택한 것 확대", keys("shift+2"), ["zoom to selection", "확대"]),
	s$5("zoom-100", "100%로 보기", keys("shift+0"), ["actual size", "원본 크기"]),
	s$5("autolayout", "오토 레이아웃 추가", keys("shift+A"), [
		"auto layout",
		"flex",
		"오토레이아웃"
	]),
	s$5("autolayout-rm", "오토 레이아웃 제거", keys("alt+shift+A"), ["remove auto layout", "오토레이아웃 해제"]),
	s$5("frame-sel", "선택 요소 프레임으로 감싸기", keys("mod+alt+G"), [
		"frame selection",
		"감싸기",
		"wrap"
	]),
	s$5("group", "그룹", keys("mod+G"), ["group", "묶기"]),
	s$5("ungroup", "그룹 해제", keys("mod+shift+G"), ["ungroup", "그룹 풀기"]),
	s$5("component", "컴포넌트 만들기", keys("mod+alt+K"), ["create component", "컴포넌트"]),
	s$5("detach", "인스턴스 분리", keys("mod+alt+B"), [
		"detach instance",
		"디태치",
		"인스턴스 해제"
	]),
	s$5("copy-props", "속성 복사", keys("mod+alt+C"), ["copy properties", "스타일 복사"]),
	s$5("paste-props", "속성 붙여넣기", keys("mod+alt+V"), ["paste properties", "스타일 붙여넣기"]),
	s$5("align-h", "가로 가운데 정렬", keys("alt+H"), ["align horizontal center", "가운데 정렬"]),
	s$5("align-v", "세로 가운데 정렬", keys("alt+V"), ["align vertical center", "가운데 정렬"]),
	s$5("hide", "숨기기/보이기", keys("mod+shift+H"), [
		"hide",
		"show",
		"숨김"
	]),
	s$5("lock", "잠금/해제", keys("mod+shift+L"), ["lock", "잠금"]),
	s$5("frame", "프레임 도구", keys("F"), [
		"frame",
		"artboard",
		"대지"
	], "A도 같은 기능"),
	s$5("text", "텍스트 도구", keys("T"), ["text", "글자"]),
	s$5("move", "이동 도구", keys("V"), [
		"move",
		"선택",
		"화살표 도구"
	]),
	s$5("hand", "화면 끌어서 이동", keys("Space"), [
		"hand",
		"손",
		"패닝",
		"pan"
	], "누른 채로 드래그"),
	s$5("rect", "사각형 도구", keys("R"), [
		"rectangle",
		"네모",
		"박스"
	]),
	s$5("ellipse", "원 도구", keys("O"), [
		"ellipse",
		"동그라미",
		"원"
	]),
	s$5("line", "선 도구", keys("L"), ["line", "선"]),
	s$5("arrow-tool", "화살표 도구", keys("shift+L"), ["arrow", "화살표 선"]),
	s$5("pen", "펜 도구", keys("P"), [
		"pen",
		"벡터",
		"path"
	]),
	s$5("pencil", "연필 도구", keys("shift+P"), ["pencil", "자유 곡선"]),
	s$5("slice", "슬라이스 도구", keys("S"), [
		"slice",
		"내보내기 영역",
		"export"
	]),
	s$5("comment", "코멘트 남기기", keys("C"), [
		"comment",
		"댓글",
		"피드백"
	]),
	s$5("eyedropper", "스포이드 (색 뽑기)", keys("I"), [
		"eyedropper",
		"색 추출",
		"color picker"
	]),
	s$5("image", "이미지 넣기", keys("mod+shift+K"), [
		"place image",
		"이미지 삽입",
		"사진"
	]),
	s$5("deep-select", "그룹 안쪽 요소 바로 선택", keys("mod"), [
		"deep select",
		"안쪽 선택",
		"그룹 무시"
	], "누른 채로 클릭"),
	s$5("select-child", "자식 레이어 선택", keys("Enter"), [
		"select children",
		"하위 선택",
		"안으로"
	]),
	s$5("select-parent", "부모 레이어 선택", keys("shift+Enter"), [
		"select parent",
		"상위 선택",
		"밖으로"
	]),
	s$5("next-layer", "다음 레이어 선택", keys("Tab"), ["next layer", "형제 선택"], "[[shift+Tab]]은 이전 레이어"),
	s$5("rename", "레이어 이름 바꾸기", keys("mod+R"), ["rename", "이름 변경"]),
	s$5("duplicate", "복제", keys("mod+D"), [
		"duplicate",
		"복사",
		"복제"
	]),
	s$5("forward", "한 칸 앞으로", keys("mod+]"), [
		"bring forward",
		"앞으로",
		"순서"
	]),
	s$5("backward", "한 칸 뒤로", keys("mod+["), [
		"send backward",
		"뒤로",
		"순서"
	]),
	s$5("mask", "마스크 만들기", keys("mod+alt+M"), [
		"mask",
		"마스크",
		"자르기"
	]),
	s$5("flip-h", "가로 뒤집기", keys("shift+H"), ["flip horizontal", "좌우 반전"]),
	s$5("flip-v", "세로 뒤집기", keys("shift+V"), ["flip vertical", "상하 반전"]),
	s$5("align-left", "왼쪽 정렬", keys("alt+A"), ["align left", "정렬"]),
	s$5("align-right", "오른쪽 정렬", keys("alt+D"), ["align right", "정렬"]),
	s$5("align-top", "위쪽 정렬", keys("alt+W"), ["align top", "정렬"]),
	s$5("align-bottom", "아래쪽 정렬", keys("alt+S"), ["align bottom", "정렬"]),
	s$5("tidy", "간격 균등하게 (Tidy up)", keys("ctrl+alt+T"), [
		"tidy up",
		"균등 배치",
		"간격 맞추기",
		"distribute"
	]),
	s$5("bold", "굵게", keys("mod+B"), ["bold", "볼드"]),
	s$5("italic", "기울임", keys("mod+I"), ["italic", "이탤릭"]),
	s$5("underline", "밑줄", keys("mod+U"), ["underline", "밑줄"]),
	s$5("layers-panel", "레이어 패널 보기", keys("alt+1"), ["layers", "레이어 목록"]),
	s$5("assets-panel", "에셋 패널 보기", keys("alt+2"), [
		"assets",
		"컴포넌트 목록",
		"라이브러리"
	]),
	s$5("hide-ui", "UI 숨기기 (캔버스만 보기)", keys("mod+\\"), [
		"hide ui",
		"패널 숨기기",
		"전체 화면"
	]),
	s$5("rulers", "눈금자 보기", keys("shift+R"), [
		"rulers",
		"룰러",
		"자"
	]),
	s$5("outline", "아웃라인 모드", keys("mod+Y"), [
		"outline",
		"윤곽선",
		"와이어프레임"
	]),
	s$5("find", "찾기 (레이어, 텍스트)", keys("mod+F"), [
		"find",
		"검색",
		"텍스트 찾기"
	]),
	s$5("next-frame", "다음 프레임으로", keys("N"), ["next frame", "다음 화면"], "[[shift+N]]은 이전 프레임"),
	s$5("present", "프로토타입 보기", keys("mod+alt+Enter"), [
		"present",
		"prototype",
		"프레젠테이션",
		"재생"
	])
];
// ../src/data/devtools.ts
var s$4 = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "devtools",
	id: `devtools-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var devtools = [
	s$4("open", "개발자 도구 열기", keys("meta+alt+I", "F12"), [
		"devtools",
		"inspect",
		"개발자도구",
		"검사"
	], "Windows는 [[win:ctrl+shift+I]]도 가능"),
	s$4("inspect", "요소 선택 모드", keys("mod+shift+C"), [
		"inspect element",
		"요소 검사",
		"선택"
	]),
	s$4("device", "디바이스(반응형) 모드", keys("mod+shift+M"), [
		"device mode",
		"모바일",
		"반응형",
		"responsive"
	], "개발자 도구가 열린 상태에서"),
	s$4("command", "명령 메뉴", keys("mod+shift+P"), [
		"command menu",
		"명령",
		"run command"
	], "개발자 도구가 열린 상태에서"),
	s$4("screenshot", "전체 페이지 스크린샷", keys("mod+shift+P"), [
		"screenshot",
		"캡처",
		"full size",
		"전체 캡처"
	], "명령 메뉴에서 'full size screenshot' 입력"),
	s$4("open-file", "소스 파일 열기", keys("mod+P"), [
		"open file",
		"소스",
		"sources"
	], "개발자 도구가 열린 상태에서"),
	s$4("console", "콘솔 바로 열기", keys("meta+alt+J", "ctrl+shift+J"), ["console", "콘솔"]),
	s$4("clear-console", "콘솔 지우기", keys("meta+K", "ctrl+L"), ["clear console", "로그 지우기"]),
	s$4("hard-reload", "캐시 무시하고 새로고침", keys("mod+shift+R"), [
		"hard reload",
		"강력 새로고침",
		"캐시 삭제"
	]),
	s$4("hide-el", "선택 요소 숨기기", keys("H"), ["hide element", "visibility"], "Elements 패널에서"),
	s$4("edit-html", "HTML로 편집", keys("F2"), ["edit as html", "마크업 수정"], "Elements 패널에서"),
	s$4("find-el", "Elements에서 찾기 (텍스트, 선택자, XPath)", keys("mod+F"), [
		"find",
		"검색",
		"선택자 찾기",
		"selector"
	], "Elements 패널에서"),
	s$4("delete-el", "선택 요소 삭제", keys("Delete"), [
		"delete element",
		"요소 지우기",
		"팝업 지우기"
	], "Elements 패널에서"),
	s$4("value-10", "CSS 숫자 10씩 바꾸기", keys("shift+↑"), [
		"값 증가",
		"숫자 조절",
		"px 올리기"
	], "[[↑]] [[↓]]는 1씩, [[alt+↑]] [[alt+↓]]는 0.1씩"),
	s$4("console-el", "고른 요소를 콘솔에서 쓰기", keys("Esc"), [
		"$0",
		"콘솔",
		"drawer",
		"선택 요소"
	], "콘솔에 $0 입력"),
	s$4("search-all", "모든 파일에서 검색", keys("meta+alt+F", "ctrl+shift+F"), [
		"search all",
		"전체 검색",
		"소스 검색"
	]),
	s$4("goto-symbol", "함수로 바로 이동", keys("mod+shift+O"), [
		"go to symbol",
		"함수 찾기",
		"메서드"
	], "Sources 패널에서"),
	s$4("goto-line", "줄 번호로 이동", keys("ctrl+G"), ["go to line", "줄 이동"], "Sources 패널에서. Mac도 Control"),
	s$4("breakpoint", "중단점 켜기/끄기", keys("mod+B"), [
		"breakpoint",
		"브레이크포인트",
		"중단점"
	], "Sources 패널에서"),
	s$4("resume", "일시정지, 계속 실행", keys("F8"), [
		"pause",
		"resume",
		"계속",
		"debugger"
	]),
	s$4("step-over", "다음 줄 실행 (Step over)", keys("F10"), [
		"step over",
		"한 줄씩",
		"디버깅"
	]),
	s$4("step-into", "함수 안으로 (Step into)", keys("F11"), [
		"step into",
		"안으로",
		"디버깅"
	]),
	s$4("step-out", "함수 밖으로 (Step out)", keys("shift+F11"), [
		"step out",
		"밖으로",
		"디버깅"
	]),
	s$4("console-multi", "콘솔에서 줄바꿈", keys("shift+Enter"), [
		"multiline",
		"여러 줄",
		"줄바꿈"
	]),
	s$4("console-focus", "콘솔로 포커스", keys("ctrl+`"), ["focus console", "콘솔 이동"], "Mac도 Control"),
	s$4("record", "녹화 시작/정지 (Network, Performance)", keys("mod+E"), [
		"record",
		"녹화",
		"네트워크 기록",
		"performance"
	]),
	s$4("panel-next", "다음 패널로", keys("mod+]"), ["next panel", "탭 이동"], "[[mod+[]]는 이전 패널"),
	s$4("dock", "도킹 위치 바꾸기", keys("mod+shift+D"), [
		"dock",
		"위치",
		"아래로",
		"오른쪽으로"
	]),
	s$4("settings", "개발자 도구 설정", keys("F1"), [
		"settings",
		"설정",
		"preferences"
	])
];
// ../src/data/excel.ts
var s$3 = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "excel",
	id: `excel-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var winOnly$1 = (spec) => ({
	mac: [],
	win: keys(spec).win
});
var excel = [
	s$3("edit", "셀 편집", keys("ctrl+U", "F2"), [
		"edit cell",
		"셀 수정",
		"편집 모드"
	], "Mac도 [[mac:F2]] 가능"),
	s$3("newline", "셀 안에서 줄바꿈", keys("ctrl+alt+Enter", "alt+Enter"), [
		"line break",
		"new line",
		"개행",
		"엔터",
		"셀 줄바꿈"
	], "Mac은 [[mac:alt+Return]]도 가능"),
	s$3("today", "오늘 날짜 넣기", keys("ctrl+;"), [
		"today",
		"date",
		"날짜",
		"현재 날짜"
	]),
	s$3("now", "지금 시각 넣기", keys("meta+;", "ctrl+shift+;"), [
		"time",
		"now",
		"시간",
		"현재 시간"
	]),
	s$3("format", "셀 서식", keys("mod+1"), [
		"format cells",
		"서식",
		"표시 형식"
	]),
	s$3("filter", "필터 켜기/끄기", keys("mod+shift+F", "ctrl+shift+L"), [
		"filter",
		"autofilter",
		"자동 필터",
		"거르기"
	], "Mac은 [[mac:ctrl+shift+L]]도 가능"),
	s$3("table", "표 만들기", keys("mod+T", "ctrl+T"), [
		"table",
		"표 서식",
		"테이블"
	], "Mac은 [[mac:ctrl+T]]도 가능"),
	s$3("autosum", "자동 합계", keys("meta+shift+T", "alt+="), [
		"autosum",
		"sum",
		"합계",
		"더하기"
	]),
	s$3("ref", "절대/상대 참조 바꾸기", keys("meta+T", "F4"), [
		"absolute reference",
		"$",
		"참조 고정",
		"달러"
	], "수식을 고치는 중에. Mac도 [[mac:F4]] 가능"),
	s$3("show-formula", "수식 보기 전환", keys("ctrl+`"), ["show formulas", "수식 표시"]),
	s$3("jump", "데이터 끝으로 이동", keys("mod+↓"), [
		"ctrl arrow",
		"끝으로",
		"마지막 행",
		"jump"
	], "방향키 4개 모두 가능"),
	s$3("select-end", "데이터 끝까지 선택", keys("mod+shift+↓"), [
		"select to end",
		"범위 선택",
		"끝까지"
	], "방향키 4개 모두 가능"),
	s$3("select-row", "행 전체 선택", keys("shift+Space"), ["select row", "줄 선택"]),
	s$3("select-col", "열 전체 선택", keys("ctrl+Space"), ["select column", "칸 선택"], "Mac은 입력 소스 전환 단축키와 겹칠 수 있음"),
	s$3("insert", "행/열 삽입", keys("mod+shift+="), [
		"insert row",
		"insert column",
		"행 추가",
		"열 추가"
	], "행이나 열을 선택한 뒤"),
	s$3("delete", "행/열 삭제", keys("mod+-"), [
		"delete row",
		"delete column",
		"행 삭제",
		"열 삭제"
	]),
	s$3("fill-down", "위 셀로 아래 채우기", keys("mod+D"), [
		"fill down",
		"복사",
		"채우기"
	]),
	s$3("fill-right", "왼쪽 셀로 오른쪽 채우기", keys("mod+R"), ["fill right", "채우기"]),
	s$3("sheet-next", "다음 시트", keys("alt+→", "ctrl+PageDown"), [
		"next sheet",
		"시트 이동",
		"탭 이동"
	]),
	s$3("sheet-prev", "이전 시트", keys("alt+←", "ctrl+PageUp"), [
		"previous sheet",
		"시트 이동",
		"탭 이동"
	]),
	s$3("find", "찾기", keys("mod+F"), ["find", "검색"]),
	s$3("replace", "찾아 바꾸기", keys("ctrl+H"), [
		"replace",
		"바꾸기",
		"치환"
	]),
	s$3("link", "하이퍼링크", keys("mod+K"), ["hyperlink", "링크"]),
	s$3("fill-all", "선택한 셀에 한 번에 입력", keys("mod+Enter", "ctrl+Enter"), [
		"fill selection",
		"동시 입력",
		"여러 셀 입력",
		"일괄 입력"
	], "범위를 선택하고 값을 입력한 뒤. Mac은 [[mac:ctrl+Enter]]도 가능"),
	{
		...s$3("flash-fill", "빠른 채우기", winOnly$1("ctrl+E"), [
			"flash fill",
			"자동 채우기",
			"패턴 채우기"
		], "Mac 키는 확인 필요"),
		verified: false
	},
	s$3("paste-special", "선택하여 붙여넣기", keys("meta+ctrl+V", "ctrl+alt+V"), [
		"paste special",
		"값만 붙여넣기",
		"값 붙여넣기",
		"서식 없이"
	]),
	s$3("repeat", "마지막 작업 반복", keys("meta+Y", "F4"), [
		"repeat",
		"반복",
		"다시 실행"
	]),
	s$3("goto", "이동", keys("ctrl+G", "F5"), [
		"go to",
		"셀 이동",
		"이동 옵션"
	], "Windows는 [[win:ctrl+G]]도 가능"),
	s$3("visible", "화면에 보이는 셀만 선택", keys("meta+shift+Z", "alt+;"), [
		"visible cells",
		"숨긴 행 빼고",
		"필터 복사",
		"보이는 셀"
	]),
	s$3("dropdown", "드롭다운 목록 열기", keys("alt+↓"), [
		"dropdown",
		"목록",
		"필터 열기",
		"유효성 목록"
	]),
	s$3("hide-row", "행 숨기기", keys("ctrl+9"), ["hide row", "줄 숨기기"]),
	s$3("hide-col", "열 숨기기", keys("ctrl+0"), ["hide column", "칸 숨기기"]),
	s$3("group", "그룹(개요) 묶기", keys("meta+shift+K", "alt+shift+→"), [
		"group",
		"개요",
		"접기",
		"outline"
	]),
	s$3("ungroup", "그룹(개요) 풀기", keys("meta+shift+J", "alt+shift+←"), ["ungroup", "개요 해제"]),
	s$3("new-sheet", "새 시트", keys("shift+F11"), [
		"new sheet",
		"시트 추가",
		"insert sheet"
	]),
	s$3("fx", "함수 삽입", keys("shift+F3"), [
		"insert function",
		"fx",
		"함수 마법사"
	]),
	s$3("note", "메모 넣기/고치기", keys("shift+F2"), [
		"note",
		"comment",
		"메모",
		"주석"
	]),
	s$3("pct", "백분율 서식", keys("ctrl+shift+5"), [
		"percent",
		"%",
		"퍼센트"
	]),
	s$3("comma", "천 단위 쉼표 서식", keys("ctrl+shift+1"), [
		"number format",
		"comma",
		"쉼표",
		"콤마",
		"숫자 서식"
	]),
	s$3("border", "바깥쪽 테두리", keys("meta+alt+0", "ctrl+shift+7"), [
		"border",
		"테두리",
		"외곽선"
	])
];
// ../src/data/powerpoint.ts
var s$2 = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "powerpoint",
	id: `powerpoint-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var winOnly = (spec) => ({
	mac: [],
	win: keys(spec).win
});
var powerpoint = [
	s$2("new-slide", "새 슬라이드", keys("mod+shift+N", "ctrl+M"), ["new slide", "슬라이드 추가"]),
	s$2("dup", "복제", keys("mod+D"), [
		"duplicate",
		"복사",
		"슬라이드 복제"
	]),
	s$2("show", "처음부터 슬라이드 쇼", keys("mod+shift+Enter", "F5"), [
		"slide show",
		"발표",
		"쇼 시작",
		"프레젠테이션"
	]),
	s$2("show-here", "현재 슬라이드부터 쇼", keys("meta+Enter", "shift+F5"), [
		"from current slide",
		"발표",
		"이어서"
	]),
	s$2("show-end", "슬라이드 쇼 끝내기", keys("Esc"), [
		"end show",
		"발표 종료",
		"나가기"
	]),
	s$2("black", "쇼 중에 화면 검게", keys("B"), [
		"black screen",
		"검은 화면",
		"블랙"
	], "한 번 더 누르면 돌아옴"),
	s$2("white", "쇼 중에 화면 하얗게", keys("W"), ["white screen", "흰 화면"], "한 번 더 누르면 돌아옴"),
	s$2("group", "그룹", keys("mod+alt+G", "ctrl+G"), ["group", "묶기"]),
	s$2("ungroup", "그룹 해제", keys("mod+alt+shift+G", "ctrl+shift+G"), ["ungroup", "그룹 풀기"]),
	s$2("front", "맨 앞으로 가져오기", keys("mod+shift+]"), [
		"bring to front",
		"순서",
		"위로"
	]),
	s$2("back", "맨 뒤로 보내기", keys("mod+shift+["), [
		"send to back",
		"순서",
		"아래로"
	]),
	s$2("copy-fmt", "서식 복사", keys("mod+shift+C"), [
		"copy format",
		"서식 복사",
		"스타일 복사"
	]),
	s$2("paste-fmt", "서식 붙여넣기", keys("mod+shift+V"), ["paste format", "서식 붙여넣기"]),
	s$2("bigger", "글자 크게", keys("mod+shift+."), [
		"font size",
		"크기 키우기",
		"글씨 크게"
	]),
	s$2("smaller", "글자 작게", keys("mod+shift+,"), [
		"font size",
		"크기 줄이기",
		"글씨 작게"
	]),
	s$2("center", "가운데 정렬", keys("mod+E"), ["align center", "정렬"]),
	s$2("ratio", "비율 유지하며 크기 조절", keys("shift"), [
		"keep ratio",
		"비율 고정",
		"정비율"
	], "누른 채로 모서리 드래그"),
	s$2("drag-copy", "끌어서 복제", keys("alt", "ctrl"), [
		"drag copy",
		"복사",
		"드래그 복제"
	], "누른 채로 도형 드래그"),
	s$2("left", "왼쪽 정렬", keys("mod+L"), ["align left", "정렬"]),
	s$2("right", "오른쪽 정렬", keys("mod+R"), ["align right", "정렬"]),
	s$2("link", "하이퍼링크", keys("mod+K"), ["hyperlink", "링크"]),
	s$2("straight", "수평, 수직으로만 이동", keys("shift"), [
		"straight",
		"일직선",
		"수평 이동",
		"수직 이동"
	], "누른 채로 도형 드래그"),
	s$2("rotate15", "15도씩 회전", keys("shift"), [
		"rotate",
		"회전",
		"각도"
	], "누른 채로 회전 핸들 드래그"),
	s$2("from-center", "가운데 기준으로 크기 조절", keys("alt", "ctrl"), [
		"resize from center",
		"중심",
		"가운데 기준"
	], "누른 채로 모서리 드래그"),
	{
		...s$2("nudge", "조금씩 움직이기", winOnly("ctrl+→"), [
			"nudge",
			"미세 이동",
			"1픽셀"
		], "방향키 4개 모두 가능. Mac 키는 확인 필요"),
		verified: false
	},
	s$2("guides", "안내선 보기", keys("meta+alt+ctrl+G", "alt+F9"), [
		"guides",
		"가이드",
		"안내선"
	]),
	s$2("goto-slide", "쇼 중에 원하는 슬라이드로", keys("Enter"), [
		"go to slide",
		"슬라이드 이동",
		"번호"
	], "슬라이드 번호를 누른 뒤 [[Enter]]"),
	s$2("presenter", "발표자 보기로 쇼 시작", keys("alt+Enter", "alt+F5"), [
		"presenter view",
		"발표자 도구",
		"슬라이드 노트"
	]),
	s$2("pen", "쇼 중에 펜으로 그리기", keys("mod+P"), [
		"pen",
		"필기",
		"그리기"
	], "[[mod+A]]는 화살표로 돌아가기"),
	s$2("laser", "쇼 중에 레이저 포인터", keys("mod+L"), ["laser pointer", "포인터"])
];
// ../src/data/word.ts
var s$1 = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "word",
	id: `word-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var word = [
	s$1("bold", "굵게", keys("mod+B"), [
		"bold",
		"진하게",
		"볼드"
	]),
	s$1("italic", "기울임", keys("mod+I"), ["italic", "이탤릭"]),
	s$1("underline", "밑줄", keys("mod+U"), ["underline"]),
	s$1("center", "가운데 정렬", keys("mod+E"), ["align center", "정렬"]),
	s$1("left", "왼쪽 정렬", keys("mod+L"), ["align left", "정렬"]),
	s$1("right", "오른쪽 정렬", keys("mod+R"), ["align right", "정렬"]),
	s$1("justify", "양쪽 정렬", keys("mod+J"), ["justify", "정렬"]),
	s$1("page-break", "페이지 나누기", keys("mod+Enter"), [
		"page break",
		"쪽 나누기",
		"다음 페이지"
	]),
	s$1("line-break", "문단 안에서 줄바꿈", keys("shift+Enter"), [
		"line break",
		"줄바꿈",
		"개행"
	]),
	s$1("bigger", "글자 크게", keys("mod+shift+."), [
		"font size",
		"크기 키우기",
		"글씨 크게"
	]),
	s$1("smaller", "글자 작게", keys("mod+shift+,"), [
		"font size",
		"크기 줄이기",
		"글씨 작게"
	]),
	s$1("sup", "위 첨자", keys("mod+shift+="), ["superscript", "윗첨자"]),
	s$1("sub", "아래 첨자", keys("mod+="), ["subscript", "아랫첨자"]),
	s$1("clear", "글자 서식 지우기", keys("ctrl+Space"), [
		"clear formatting",
		"서식 지우기",
		"초기화"
	], "Mac은 입력 소스 전환 단축키와 겹칠 수 있음"),
	s$1("copy-fmt", "서식 복사", keys("mod+shift+C"), [
		"copy format",
		"서식 복사",
		"스타일 복사"
	]),
	s$1("paste-fmt", "서식 붙여넣기", keys("mod+shift+V"), ["paste format", "서식 붙여넣기"]),
	s$1("h1", "제목 1 스타일", keys("mod+alt+1"), [
		"heading 1",
		"제목",
		"스타일"
	], "숫자를 바꾸면 제목 2, 3"),
	s$1("normal", "표준 스타일", keys("mod+shift+N"), [
		"normal style",
		"본문",
		"스타일"
	]),
	s$1("marks", "편집 기호 보기", keys("meta+8", "ctrl+shift+8"), [
		"show formatting marks",
		"문단 기호",
		"¶"
	]),
	s$1("find", "찾기", keys("mod+F"), ["find", "검색"]),
	s$1("replace", "찾아 바꾸기", keys("ctrl+H"), [
		"replace",
		"바꾸기",
		"치환"
	]),
	s$1("link", "하이퍼링크", keys("mod+K"), ["hyperlink", "링크"]),
	s$1("spell", "맞춤법 검사", keys("meta+alt+L", "F7"), [
		"spelling",
		"spell check",
		"오타"
	]),
	s$1("font", "글꼴 창 열기", keys("mod+D"), [
		"font dialog",
		"글꼴",
		"폰트"
	]),
	s$1("spacing1", "줄 간격 1줄", keys("mod+1"), [
		"line spacing",
		"줄 간격",
		"행간"
	], "[[mod+2]]는 2줄, [[mod+5]]는 1.5줄"),
	s$1("bullet", "글머리 기호", keys("mod+shift+L"), [
		"bullet",
		"목록",
		"리스트"
	]),
	s$1("case", "대소문자 바꾸기", keys("shift+F3"), [
		"change case",
		"대문자",
		"소문자"
	]),
	s$1("paste-special", "선택하여 붙여넣기", keys("meta+ctrl+V", "ctrl+alt+V"), [
		"paste special",
		"서식 없이 붙여넣기",
		"텍스트만"
	]),
	s$1("word-select", "단어 단위로 선택", keys("alt+shift+→", "ctrl+shift+→"), ["select word", "단어 선택"]),
	s$1("word-delete", "단어 단위로 지우기", keys("alt+Backspace", "ctrl+Backspace"), ["delete word", "단어 삭제"]),
	s$1("doc-end", "문서 맨 끝으로", keys("mod+End"), [
		"end of document",
		"맨 아래",
		"끝으로"
	], "맨 처음은 [[mod+Home]]. Mac에 End가 없으면 [[mac:fn+→]]"),
	s$1("goto", "페이지로 이동", keys("meta+alt+G", "ctrl+G"), [
		"go to page",
		"쪽 이동",
		"페이지 이동"
	], "Windows는 [[win:F5]]도 가능"),
	s$1("track", "변경 내용 추적", keys("mod+shift+E"), [
		"track changes",
		"수정 기록",
		"검토"
	]),
	s$1("comment", "메모 넣기", keys("meta+alt+A", "ctrl+alt+M"), [
		"comment",
		"메모",
		"댓글"
	]),
	s$1("count", "단어 수 세기", keys("mod+shift+G"), [
		"word count",
		"글자 수",
		"단어 수"
	]),
	s$1("update-field", "목차, 필드 업데이트", keys("F9"), [
		"update field",
		"update toc",
		"목차 갱신",
		"목차 업데이트"
	], "목차를 클릭한 뒤"),
	s$1("indent", "들여쓰기", keys("ctrl+shift+M", "ctrl+M"), ["indent", "들여쓰기"], "내어쓰기는 [[meta+shift+M|ctrl+shift+M]]")
];
// ../src/data/hangul.ts
var s = (id, title, k, keywords, note) => ({
	kind: "shortcut",
	verified: true,
	category: "hangul",
	id: `hangul-${id}`,
	title,
	keys: k,
	keywords,
	note
});
var win = (spec) => ({
	mac: [],
	win: keys(spec).win
});
var hangul = [
	s("char-shape", "글자 모양", keys("mod+L", "alt+L"), [
		"character shape",
		"글꼴",
		"폰트",
		"자간",
		"장평"
	]),
	s("para-shape", "문단 모양", keys("mod+T", "alt+T"), [
		"paragraph",
		"줄 간격",
		"들여쓰기",
		"여백"
	]),
	s("style", "스타일", keys("F6"), ["style", "개요"]),
	s("copy-shape", "모양 복사", keys("alt+C"), [
		"copy format",
		"서식 복사",
		"스타일 복사"
	]),
	s("bigger", "글자 크게", keys("mod+shift+E", "alt+shift+E"), [
		"font size",
		"크기 키우기",
		"글씨 크게"
	]),
	s("smaller", "글자 작게", keys("mod+shift+R", "alt+shift+R"), [
		"font size",
		"크기 줄이기",
		"글씨 작게"
	]),
	s("bold", "진하게", keys("mod+B", "ctrl+B"), ["bold", "굵게"]),
	s("page-break", "쪽 나누기", keys("ctrl+Enter"), [
		"page break",
		"페이지 나누기",
		"다음 쪽"
	]),
	s("block", "블록 설정", keys("F3"), [
		"select",
		"선택",
		"영역"
	], "[[win:F3]]을 누른 뒤 방향키로 선택"),
	s("cell-block", "표에서 셀 블록", keys("F5"), [
		"table cell",
		"셀 선택",
		"표"
	], "[[win:F5]]를 한 번 더 누른 뒤 방향키로 범위 선택"),
	s("merge", "셀 합치기", keys("M"), [
		"merge cells",
		"병합",
		"셀 병합",
		"표"
	], "[[F5]]로 셀을 선택한 뒤"),
	s("split", "셀 나누기", keys("S"), [
		"split cell",
		"분할",
		"표"
	], "[[F5]]로 셀을 선택한 뒤"),
	s("find", "찾기", keys("mod+F", "ctrl+F"), ["find", "검색"]),
	s("replace", "찾아 바꾸기", keys("mod+shift+H", "ctrl+H"), [
		"replace",
		"바꾸기",
		"치환"
	]),
	s("save", "저장", keys("mod+S", "alt+S"), ["save"], "[[win:ctrl+S]]도 가능"),
	s("save-as", "다른 이름으로 저장", keys("mod+shift+S", "alt+V"), ["save as", "pdf 저장"]),
	s("open", "불러오기", keys("mod+O", "alt+O"), ["open", "파일 열기"]),
	s("print", "인쇄", keys("mod+P", "alt+P"), [
		"print",
		"프린트",
		"출력"
	]),
	s("spell", "맞춤법 검사", keys("F8"), ["spelling", "오타"]),
	s("hanja", "한자로 바꾸기", keys("mod+F9", "F9"), ["hanja", "한자 변환"], "한자 키도 가능"),
	s("symbols", "문자표", keys("mod+F10", "ctrl+F10"), [
		"symbol",
		"특수문자",
		"기호"
	]),
	s("new", "새 문서", keys("mod+N", "alt+N"), ["new document", "새 파일"]),
	s("page-setup", "편집 용지", keys("F7"), [
		"page setup",
		"용지 설정",
		"여백",
		"가로 세로"
	]),
	s("italic", "기울임", keys("mod+I", "ctrl+I"), ["italic", "이탤릭"]),
	s("underline", "밑줄", keys("mod+U", "ctrl+U"), ["underline"]),
	s("align-center", "가운데 정렬", keys("ctrl+shift+C"), ["align center", "정렬"]),
	s("align-left", "왼쪽 정렬", keys("ctrl+shift+L"), ["align left", "정렬"]),
	s("align-right", "오른쪽 정렬", keys("ctrl+shift+R"), ["align right", "정렬"]),
	s("align-justify", "양쪽 정렬", keys("ctrl+shift+M"), ["justify", "정렬"]),
	s("line-wider", "줄 간격 넓게", keys("ctrl+shift+W", "alt+shift+Z"), [
		"line spacing",
		"줄 간격",
		"행간"
	]),
	s("line-narrower", "줄 간격 좁게", keys("ctrl+shift+Q", "alt+shift+A"), [
		"line spacing",
		"줄 간격",
		"행간"
	]),
	s("spacing-narrow", "자간 좁게", keys("mod+shift+N", "alt+shift+N"), ["letter spacing", "자간"]),
	s("spacing-wide", "자간 넓게", keys("mod+shift+W", "alt+shift+W"), ["letter spacing", "자간"]),
	s("width-narrow", "장평 좁게", keys("mod+shift+J", "alt+shift+J"), [
		"width",
		"장평",
		"글자 폭"
	]),
	s("width-wide", "장평 넓게", keys("mod+shift+K", "alt+shift+K"), [
		"width",
		"장평",
		"글자 폭"
	]),
	s("row-add", "표 줄, 칸 추가", keys("ctrl+I", "alt+Insert"), [
		"insert row",
		"insert column",
		"행 추가",
		"열 추가",
		"표"
	], "표 안에서"),
	s("row-del", "표 줄, 칸 지우기", keys("ctrl+D", "alt+Delete"), [
		"delete row",
		"delete column",
		"행 삭제",
		"열 삭제",
		"표"
	], "표 안에서"),
	s("table", "표 만들기", keys("ctrl+N, T"), [
		"table",
		"표 넣기",
		"테이블"
	], "[[win:ctrl+N]]을 누른 뒤 [[T]]"),
	s("image", "그림 넣기", keys("ctrl+N, I"), [
		"image",
		"picture",
		"사진",
		"이미지"
	]),
	s("page-num", "쪽 번호 매기기", keys("ctrl+N, P"), [
		"page number",
		"페이지 번호",
		"쪽번호"
	]),
	s("header", "머리말/꼬리말", keys("ctrl+N, H"), [
		"header",
		"footer",
		"머리글",
		"바닥글",
		"꼬리말"
	]),
	s("footnote", "각주", keys("ctrl+N, N"), ["footnote", "주석"]),
	{
		...s("object", "개체 속성", win("ctrl+N, K"), [
			"object properties",
			"고치기",
			"표 속성",
			"그림 속성"
		], "표나 그림을 선택한 뒤. Mac 키는 확인 필요"),
		verified: false
	},
	s("page-view", "쪽 윤곽 보기", keys("ctrl+G, L"), [
		"page view",
		"쪽 윤곽",
		"인쇄 모양",
		"여백 보기"
	])
];
// ../src/data/emmet.ts
var e = (id, title, code, preview, keywords, note, lang = "emmet") => ({
	kind: "snippet",
	verified: true,
	category: "emmet",
	id: `emmet-${id}`,
	title,
	lang,
	code,
	preview,
	keywords,
	note
});
var emmet = [
	e("boilerplate", "HTML 기본 구조", "!", `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Document</title>
</head>
<body>

</body>
</html>`, [
		"boilerplate",
		"doctype",
		"html5",
		"기본 틀"
	]),
	e("wrap", "래퍼 + 이너", ".wrap>.inner", `<div class="wrap">
  <div class="inner"></div>
</div>`, [
		"div",
		"class",
		"자식",
		"중첩"
	]),
	e("numbered", "번호 붙은 리스트", "ul>li.item$*3", `<ul>
  <li class="item1"></li>
  <li class="item2"></li>
  <li class="item3"></li>
</ul>`, [
		"반복",
		"번호",
		"numbering",
		"$"
	]),
	e("menu", "링크 메뉴", "ul>li*3>a[href=\"#\"]", `<ul>
  <li><a href="#"></a></li>
  <li><a href="#"></a></li>
  <li><a href="#"></a></li>
</ul>`, [
		"nav",
		"gnb",
		"메뉴",
		"링크"
	]),
	e("layout", "페이지 레이아웃", "(header>nav)+main+footer", `<header>
  <nav></nav>
</header>
<main></main>
<footer></footer>`, [
		"그룹",
		"괄호",
		"layout",
		"레이아웃"
	]),
	e("text", "텍스트 넣기", "a[href=\"#\"]{더보기}", `<a href="#">더보기</a>`, [
		"텍스트",
		"중괄호",
		"내용"
	]),
	e("table", "표", "table>caption+thead>tr>th*3^^tbody>tr*2>td*3", `<table>
  <caption></caption>
  <thead>
    <tr>
      <th></th>
      <th></th>
      <th></th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td></td><td></td><td></td>
    </tr>
    <tr>
      <td></td><td></td><td></td>
    </tr>
  </tbody>
</table>`, [
		"table",
		"표",
		"테이블",
		"climb",
		"^"
	], "^는 한 단계 위로 이동"),
	e("img", "이미지", "img", `<img src="" alt="">`, [
		"image",
		"이미지",
		"alt"
	]),
	e("input", "텍스트 입력", "input:t", `<input type="text" name="" id="">`, [
		"input",
		"form",
		"폼"
	]),
	e("lorem", "더미 텍스트", "lorem10", `Lorem ipsum dolor sit amet consectetur adipisicing elit. ...`, [
		"lorem",
		"더미",
		"placeholder"
	], "숫자는 단어 개수"),
	e("css-margin", "CSS: margin 두 값", "m10-20", `margin: 10px 20px;`, [
		"css",
		"margin",
		"여백"
	], void 0, "emmet"),
	e("css-width", "CSS: width 100%", "w100p", `width: 100%;`, [
		"css",
		"width",
		"퍼센트"
	]),
	e("css-flex", "CSS: display flex", "d:f", `display: flex;`, [
		"css",
		"flex",
		"플렉스"
	]),
	e("css-abs", "CSS: position absolute", "pos:a", `position: absolute;`, [
		"css",
		"position",
		"절대"
	]),
	e("css-radius", "CSS: border-radius", "bdrs8", `border-radius: 8px;`, [
		"css",
		"radius",
		"라운드"
	])
];
// ../src/data/swiper.ts
var DOCS$4 = "https://swiperjs.com/swiper-api";
/** 이름 규칙으로 만들 수 없는 앵커 */
var ANCHOR$1 = {
	enabled: "param-enabled",
	observer: "param-observer",
	"play-stop": "method-swiper-autoplay-start",
	navigation: "param-navigation-nextEl",
	scrollbar: "param-scrollbar-el",
	"real-index": "prop-swiper-realIndex",
	grid: "param-grid-rows",
	hash: "param-hashNavigation",
	"init-false": "param-init",
	"slide-to": "method-swiper-slideTo",
	update: "method-swiper-update",
	destroy: "method-swiper-destroy",
	"time-left": "event-autoplayTimeLeft",
	"transition-end": "event-slideChangeTransitionEnd",
	creative: "creative-effect",
	cards: "cards-effect",
	lazy: "lazy-loading"
};
var PAGE = { element: "https://swiperjs.com/element" };
function docsUrl(id, name) {
	if (PAGE[id]) return PAGE[id];
	const anchor = ANCHOR$1[id] ?? (/^[A-Za-z0-9.]+$/.test(name) ? `param-${name.replace(/\./g, "-")}` : void 0);
	return anchor ? `${DOCS$4}#${anchor}` : DOCS$4;
}
var SINCE$5 = {
	"container-class": "7.0.0",
	"auto-height": "3.2.5",
	parallax: "3.0.3",
	a11y: "3.0.5",
	destroy: "3.0.6",
	"real-index": "3.4.0",
	zoom: "3.4.0",
	virtual: "4.0.0",
	"watch-overflow": "4.1.0",
	"autoplay-reverse": "4.1.0",
	"slide-to": "4.1.5",
	"center-insufficient": "4.4.0",
	thumbs: "4.4.0",
	"css-mode": "5.0.0",
	"autoplay-hover": "6.6.0",
	enabled: "6.6.0",
	modules: "7.0.0",
	grid: "7.0.0",
	creative: "7.0.0",
	cards: "7.0.0",
	"per-group-auto": "7.0.0",
	rewind: "7.4.0",
	"bp-base": "6.5.0",
	nested: "6.3.3",
	"time-left": "9.0.0",
	element: "9.0.0",
	lazy: "9.0.0"
};
var make$6 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "swiper",
	id: `swiper-${id}`,
	name,
	title,
	type: o.type,
	default: o.def,
	since: SINCE$5[id],
	note: o.note,
	keywords: o.kw ?? [],
	group,
	library: {
		name: "swiper",
		versionRange: ">=14 <15"
	},
	docsUrl: docsUrl(id, name)
});
var layout = make$6("레이아웃");
var move = make$6("동작");
var auto = make$6("자동재생");
var page = make$6("페이지네이션, 화살표");
var fx$1 = make$6("효과");
var api$1 = make$6("메서드, 이벤트");
var setup = make$6("설치");
var options$2 = [
	layout("per-view", "slidesPerView", "한 화면에 보이는 슬라이드 수", {
		type: "number | \"auto\"",
		def: "1",
		note: "\"auto\"는 CSS로 슬라이드 너비 지정",
		kw: [
			"개수",
			"몇 개",
			"너비",
			"가변"
		]
	}),
	layout("space", "spaceBetween", "슬라이드 사이 간격(px)", {
		type: "number",
		def: "0",
		kw: [
			"간격",
			"gap",
			"여백",
			"마진"
		]
	}),
	layout("per-group", "slidesPerGroup", "한 번에 넘어가는 슬라이드 수", {
		type: "number",
		def: "1",
		kw: ["그룹", "여러 개씩"]
	}),
	layout("per-group-auto", "slidesPerGroupAuto", "slidesPerView: \"auto\"일 때 보이는 만큼씩 넘기기", {
		type: "boolean",
		def: "false",
		kw: [
			"auto",
			"그룹",
			"보이는 만큼"
		]
	}),
	layout("direction", "direction", "넘기는 방향", {
		type: "\"horizontal\" | \"vertical\"",
		def: "\"horizontal\"",
		kw: [
			"세로",
			"가로",
			"vertical",
			"방향"
		]
	}),
	layout("centered", "centeredSlides", "현재 슬라이드를 가운데에 표시", {
		type: "boolean",
		def: "false",
		kw: [
			"가운데",
			"센터",
			"peek"
		]
	}),
	layout("center-insufficient", "centerInsufficientSlides", "슬라이드가 slidesPerView보다 적으면 가운데 정렬", {
		type: "boolean",
		def: "false",
		note: "loop, grid.rows와 함께 사용 불가",
		kw: [
			"가운데",
			"센터",
			"개수 적을 때",
			"쏠림",
			"정렬",
			"팝업존",
			"배너",
			"등록 개수",
			"cms"
		]
	}),
	layout("auto-height", "autoHeight", "현재 슬라이드에 높이 맞추기", {
		type: "boolean",
		def: "false",
		kw: ["높이", "height"]
	}),
	layout("grid", "grid.rows · grid.fill", "여러 줄로 배치", {
		type: "number · \"row\" | \"column\"",
		note: "loop와 함께 사용 불가",
		kw: [
			"여러 줄",
			"2줄",
			"그리드",
			"grid"
		]
	}),
	layout("breakpoints", "breakpoints", "화면 너비별로 옵션 바꾸기", {
		type: "object",
		note: "min-width 기준",
		kw: [
			"반응형",
			"responsive",
			"모바일"
		]
	}),
	layout("bp-base", "breakpointsBase", "breakpoints 기준 (창 또는 컨테이너 너비)", {
		type: "\"window\" | \"container\"",
		def: "\"window\"",
		kw: [
			"breakpoints",
			"컨테이너",
			"기준"
		]
	}),
	move("initial", "initialSlide", "처음 보여줄 슬라이드 (0부터)", {
		type: "number",
		def: "0",
		kw: ["시작", "첫 슬라이드"]
	}),
	move("speed", "speed", "넘어가는 속도(ms)", {
		type: "number",
		def: "300",
		kw: [
			"속도",
			"전환 시간",
			"duration"
		]
	}),
	move("loop", "loop", "무한 반복", {
		type: "boolean",
		def: "false",
		note: "슬라이드가 slidesPerView + slidesPerGroup개 이상 필요",
		kw: [
			"무한",
			"반복",
			"순환"
		]
	}),
	move("rewind", "rewind", "마지막에서 처음으로 돌아가기", {
		type: "boolean",
		def: "false",
		kw: ["되감기", "처음으로"]
	}),
	move("grab", "grabCursor", "마우스를 올리면 손 모양 커서", {
		type: "boolean",
		def: "false",
		kw: [
			"커서",
			"cursor",
			"손"
		]
	}),
	move("touch", "allowTouchMove", "드래그, 스와이프로 넘기기 허용", {
		type: "boolean",
		def: "true",
		kw: [
			"터치",
			"드래그",
			"스와이프",
			"막기"
		]
	}),
	move("free", "freeMode", "칸에 맞추지 않고 자유롭게 스크롤", {
		type: "boolean | object",
		def: "false",
		kw: [
			"자유",
			"프리",
			"관성"
		]
	}),
	move("css-mode", "cssMode", "CSS scroll-snap으로 넘기기", {
		type: "boolean",
		def: "false",
		note: "loop 사용 불가",
		kw: [
			"scroll snap",
			"가볍게",
			"성능",
			"네이티브"
		]
	}),
	move("watch-overflow", "watchOverflow", "슬라이드가 부족하면 화살표와 페이지네이션 숨기기", {
		type: "boolean",
		def: "true",
		kw: [
			"1개",
			"부족",
			"화살표 숨김",
			"팝업존"
		]
	}),
	move("click-slide", "slideToClickedSlide", "누른 슬라이드로 이동", {
		type: "boolean",
		def: "false",
		kw: [
			"클릭",
			"이동",
			"썸네일"
		]
	}),
	move("nested", "nested", "Swiper 안에 Swiper를 넣을 때 (같은 방향)", {
		type: "boolean",
		def: "false",
		kw: [
			"중첩",
			"안쪽 swiper",
			"nested"
		]
	}),
	move("resistance", "resistanceRatio", "끝에서 더 당길 때의 저항", {
		type: "number",
		def: "0.85",
		kw: [
			"바운스",
			"끝",
			"당기기"
		]
	}),
	move("keyboard", "keyboard", "방향키로 넘기기", {
		type: "boolean | object",
		def: "false",
		kw: ["키보드", "방향키"]
	}),
	move("mousewheel", "mousewheel", "마우스 휠로 넘기기", {
		type: "boolean | object",
		def: "false",
		kw: [
			"휠",
			"wheel",
			"스크롤"
		]
	}),
	move("thumbs", "thumbs.swiper", "썸네일 Swiper 연결", {
		type: "Swiper",
		note: "썸네일 Swiper에 watchSlidesProgress: true 필요",
		kw: [
			"썸네일",
			"갤러리",
			"상품 상세"
		]
	}),
	move("virtual", "virtual", "보이는 슬라이드만 렌더링", {
		type: "boolean | object",
		def: "false",
		kw: [
			"성능",
			"가상",
			"많을 때"
		]
	}),
	move("hash", "hashNavigation · history", "슬라이드마다 주소 변경", {
		type: "boolean | object",
		def: "false",
		kw: [
			"url",
			"해시",
			"공유",
			"주소"
		]
	}),
	move("observer", "observer · observeParents", "DOM이 바뀌면 다시 계산", {
		type: "boolean",
		def: "false",
		note: "숨겨진 탭이나 모달 안에서 사용",
		kw: [
			"탭",
			"display none",
			"깨짐",
			"모달",
			"update"
		]
	}),
	move("a11y", "a11y", "스크린리더 안내 문구", {
		type: "object",
		kw: [
			"접근성",
			"웹접근성",
			"aria",
			"스크린리더",
			"한글화",
			"kwcag"
		]
	}),
	auto("autoplay", "autoplay", "자동재생 켜기", {
		type: "boolean | object",
		def: "false",
		kw: ["자동 슬라이드", "롤링"]
	}),
	auto("autoplay-delay", "autoplay.delay", "자동재생 간격(ms)", {
		type: "number",
		def: "3000",
		kw: ["간격", "시간"]
	}),
	auto("autoplay-interaction", "autoplay.disableOnInteraction", "사용자가 조작하면 자동재생 중지", {
		type: "boolean",
		def: "false",
		note: "v11 전에는 기본값 true",
		kw: ["터치", "계속"]
	}),
	auto("autoplay-hover", "autoplay.pauseOnMouseEnter", "마우스를 올리면 일시 정지", {
		type: "boolean",
		def: "false",
		kw: [
			"hover",
			"호버",
			"멈춤"
		]
	}),
	auto("autoplay-reverse", "autoplay.reverseDirection", "반대 방향으로 자동재생", {
		type: "boolean",
		def: "false",
		kw: ["반대", "역방향"]
	}),
	auto("autoplay-last", "autoplay.stopOnLastSlide", "마지막 슬라이드에서 자동재생 멈추기", {
		type: "boolean",
		def: "false",
		note: "loop에서는 효과 없음",
		kw: ["마지막", "멈춤"]
	}),
	auto("play-stop", "swiper.autoplay.start() · stop()", "자동재생 시작, 정지", {
		type: "method",
		note: "자동재생에는 정지 버튼 필요 (WCAG 2.2.2)",
		kw: [
			"정지",
			"일시정지",
			"pause",
			"play",
			"버튼",
			"웹접근성",
			"kwcag"
		]
	}),
	page("pagination-el", "pagination.el", "페이지네이션 요소 선택자", {
		type: "string",
		kw: [
			"점",
			"불릿",
			"dots"
		]
	}),
	page("pagination-click", "pagination.clickable", "불릿을 눌러 이동", {
		type: "boolean",
		def: "false",
		kw: ["클릭", "불릿"]
	}),
	page("pagination-type", "pagination.type", "페이지네이션 종류", {
		type: "\"bullets\" | \"fraction\" | \"progressbar\" | \"custom\"",
		def: "\"bullets\"",
		kw: [
			"페이지 번호",
			"숫자",
			"진행 바",
			"fraction",
			"progressbar"
		]
	}),
	page("pagination-dynamic", "pagination.dynamicBullets", "불릿이 많으면 일부만 표시", {
		type: "boolean",
		def: "false",
		kw: ["불릿 많을 때"]
	}),
	page("navigation", "navigation.nextEl · prevEl", "다음, 이전 버튼 선택자", {
		type: "string | HTMLElement",
		kw: [
			"화살표",
			"버튼",
			"arrow",
			"다음",
			"이전"
		]
	}),
	page("scrollbar", "scrollbar.el · scrollbar.draggable", "스크롤바 표시, 드래그", {
		type: "string | boolean",
		kw: [
			"스크롤바",
			"드래그",
			"진행 바"
		]
	}),
	fx$1("effect", "effect", "전환 효과", {
		type: "\"slide\" | \"fade\" | \"cube\" | \"coverflow\" | \"flip\" | \"creative\" | \"cards\"",
		def: "\"slide\"",
		note: "fade는 fadeEffect: { crossFade: true } 필요",
		kw: [
			"페이드",
			"fade",
			"효과",
			"메인 비주얼"
		]
	}),
	fx$1("creative", "effect: \"creative\" · creativeEffect", "직접 만드는 전환 효과", {
		type: "object",
		kw: [
			"효과",
			"creative",
			"커스텀 효과"
		]
	}),
	fx$1("cards", "effect: \"cards\"", "카드가 겹치는 효과", {
		type: "string",
		kw: [
			"카드",
			"cards",
			"효과"
		]
	}),
	fx$1("parallax", "parallax", "슬라이드 안 요소를 다른 속도로 이동", {
		type: "boolean",
		def: "false",
		note: "요소에 data-swiper-parallax 속성 필요",
		kw: ["패럴랙스", "메인 비주얼"]
	}),
	fx$1("zoom", "zoom", "더블탭, 핀치로 확대", {
		type: "boolean | object",
		def: "false",
		note: "이미지를 .swiper-zoom-container로 감싸기",
		kw: [
			"확대",
			"핀치",
			"상품 이미지"
		]
	}),
	fx$1("lazy", "loading=\"lazy\"", "이미지 지연 로딩", {
		type: "HTML 속성",
		note: "v9 전에는 Lazy 모듈",
		kw: [
			"lazy",
			"지연 로딩",
			"이미지",
			"성능"
		]
	}),
	api$1("enabled", "enabled · swiper.enable() · disable()", "Swiper 켜고 끄기", {
		type: "boolean",
		def: "true",
		kw: [
			"끄기",
			"비활성",
			"pc에서만",
			"모바일에서만"
		]
	}),
	api$1("slide-to", "swiper.slideTo() · slideToLoop()", "원하는 슬라이드로 이동", {
		type: "method",
		note: "loop에서는 slideToLoop()",
		kw: [
			"이동",
			"몇 번째",
			"메서드"
		]
	}),
	api$1("update", "swiper.update()", "크기와 슬라이드 수 다시 계산", {
		type: "method",
		note: "슬라이드를 추가하거나 지운 뒤 호출",
		kw: [
			"다시 계산",
			"깨짐",
			"ajax 후"
		]
	}),
	api$1("destroy", "swiper.destroy(true, true)", "Swiper 제거", {
		type: "method",
		kw: [
			"삭제",
			"제거",
			"destroy"
		]
	}),
	api$1("real-index", "swiper.realIndex", "loop에서의 실제 슬라이드 순서", {
		type: "number",
		kw: [
			"순서",
			"인덱스",
			"index",
			"activeIndex"
		]
	}),
	api$1("init-false", "init: false · swiper.init()", "나중에 초기화", {
		type: "boolean",
		def: "true",
		kw: [
			"초기화",
			"나중에",
			"init"
		]
	}),
	api$1("event", "on", "이벤트 (slideChange, init 등)", {
		type: "object",
		kw: [
			"이벤트",
			"콜백",
			"slideChange"
		]
	}),
	api$1("time-left", "autoplayTimeLeft", "자동재생 남은 시간 이벤트", {
		type: "event",
		kw: [
			"진행 바",
			"남은 시간",
			"원형",
			"progress"
		]
	}),
	api$1("transition-end", "slideChangeTransitionEnd · reachEnd", "전환 완료, 마지막 도달 이벤트", {
		type: "event",
		kw: [
			"이벤트",
			"끝",
			"마지막"
		]
	}),
	{
		...setup("container-class", ".swiper", "바깥 컨테이너 클래스", {
			type: "CSS 클래스",
			note: "v7 전에는 .swiper-container",
			kw: [
				"swiper-container",
				"컨테이너",
				"클래스",
				"마크업",
				"구조",
				"wrapper",
				"v7",
				"업그레이드"
			]
		}),
		docsUrl: "https://swiperjs.com/get-started#add-swiper-html-layout"
	},
	setup("modules", "modules", "npm에서 사용할 모듈 등록", {
		type: "array",
		kw: [
			"npm",
			"import",
			"모듈",
			"번들러"
		]
	}),
	setup("element", "<swiper-container>", "Swiper 웹 컴포넌트", {
		type: "HTML",
		note: "먼저 register() 호출",
		kw: [
			"web component",
			"웹 컴포넌트",
			"element",
			"swiper element"
		]
	})
];
var sk$2 = (id, title, code, keywords, o = {}) => ({
	kind: "snippet",
	verified: true,
	category: "swiper",
	id: `swiper-sk-${id}`,
	title,
	lang: o.lang ?? "js",
	code,
	keywords,
	note: o.note,
	group: "기본 코드",
	prefix: `sw-${id}`,
	library: {
		name: "swiper",
		versionRange: ">=14 <15"
	},
	docsUrl: `https://swiperjs.com/get-started#${o.anchor ?? "initialize-swiper"}`
});
var swiper$2 = [...[
	sk$2("init", "Swiper 기본 코드", `const swiper = new Swiper(".swiper", {
  $0
});`, [
		"시작",
		"초기화",
		"init",
		"기본",
		"뼈대"
	]),
	sk$2("nav", "Swiper 페이지네이션, 화살표", `const swiper = new Swiper(".swiper", {
  modules: [Navigation, Pagination],
  pagination: {
    el: ".swiper-pagination",
  },
  navigation: {
    nextEl: ".swiper-button-next",
    prevEl: ".swiper-button-prev",
  },
  $0
});`, [
		"페이지네이션",
		"화살표",
		"내비게이션",
		"점",
		"뼈대"
	], { note: "npm에서는 Navigation, Pagination 모듈 필요" }),
	sk$2("import", "Swiper npm import", `import Swiper from "swiper";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";`, [
		"import",
		"설치",
		"npm",
		"모듈",
		"css"
	], {
		note: "CDN의 swiper-bundle을 쓰면 필요 없음",
		anchor: "install-from-npm"
	}),
	sk$2("html", "Swiper HTML 구조", `<div class="swiper">
  <div class="swiper-wrapper">
    <div class="swiper-slide">Slide 1</div>
    <div class="swiper-slide">Slide 2</div>
    <div class="swiper-slide">Slide 3</div>
  </div>
  <div class="swiper-pagination"></div>
  <div class="swiper-button-prev"></div>
  <div class="swiper-button-next"></div>
</div>`, [
		"html",
		"마크업",
		"구조",
		"wrapper",
		"slide"
	], {
		lang: "html",
		anchor: "add-swiper-html-layout"
	})
], ...options$2];
// ../src/data/gsap.ts
var V3 = "https://gsap.com/docs/v3/";
var TWEEN = `${V3}GSAP/Tween#`;
var CSS = `${V3}GSAP/CorePlugins/CSS#`;
var ST = `${V3}Plugins/ScrollTrigger/`;
var DOCS$3 = {
	duration: `${TWEEN}duration`,
	delay: `${TWEEN}delay`,
	ease: `${TWEEN}ease`,
	stagger: `${TWEEN}stagger`,
	repeat: `${TWEEN}repeat`,
	yoyo: `${TWEEN}yoyo`,
	overwrite: `${TWEEN}overwrite`,
	paused: `${TWEEN}paused`,
	callback: `${TWEEN}onStart`,
	"repeat-delay": `${TWEEN}repeatDelay`,
	keyframes: `${TWEEN}keyframes`,
	immediate: `${TWEEN}immediateRender`,
	transform: `${CSS}transforms`,
	"auto-alpha": `${CSS}autoalpha`,
	"clear-props": `${CSS}clearprops`,
	"stagger-obj": `${V3}Staggers`,
	to: `${V3}GSAP/gsap.to()`,
	from: `${V3}GSAP/gsap.from()`,
	"from-to": `${V3}GSAP/gsap.fromTo()`,
	set: `${V3}GSAP/gsap.set()`,
	timeline: `${V3}GSAP/gsap.timeline()`,
	"match-media": `${V3}GSAP/gsap.matchMedia()`,
	register: `${V3}GSAP/gsap.registerPlugin()`,
	context: `${V3}GSAP/gsap.context()`,
	"quick-to": `${V3}GSAP/gsap.quickTo()`,
	"to-array": `${V3}GSAP/UtilityMethods/toArray()`,
	utils: `${V3}GSAP/UtilityMethods/`,
	"tl-control": `${V3}GSAP/Timeline`,
	label: `${V3}GSAP/Timeline`,
	"use-gsap": "https://gsap.com/resources/React#usegsap-hook-",
	free: "https://gsap.com/pricing/",
	split: `${V3}Plugins/SplitText/`,
	flip: `${V3}Plugins/Flip/`,
	observer: `${V3}Plugins/Observer/`,
	"scroll-to": `${V3}Plugins/ScrollToPlugin`,
	smoother: `${V3}Plugins/ScrollSmoother/`,
	trigger: `${ST}#trigger`,
	start: `${ST}#start`,
	end: `${ST}#end`,
	scrub: `${ST}#scrub`,
	pin: `${ST}#pin`,
	"pin-spacing": `${ST}#pinSpacing`,
	"toggle-actions": `${ST}#toggleActions`,
	once: `${ST}#once`,
	"toggle-class": `${ST}#toggleClass`,
	markers: `${ST}#markers`,
	invalidate: `${ST}#invalidateOnRefresh`,
	snap: `${ST}#snap`,
	callbacks: `${ST}#onEnter`,
	"container-anim": `${ST}#containerAnimation`,
	anticipate: `${ST}#anticipatePin`,
	"fast-end": `${ST}#fastScrollEnd`,
	create: `${ST}static.create()`,
	normalize: `${ST}static.normalizeScroll()`,
	refresh: `${ST}static.refresh()`,
	batch: `${ST}static.batch()`
};
var SINCE$4 = {
	...Object.fromEntries([
		"trigger",
		"start",
		"end",
		"scrub",
		"pin",
		"pin-spacing",
		"toggle-actions",
		"once",
		"toggle-class",
		"markers",
		"invalidate",
		"snap",
		"callbacks",
		"anticipate",
		"create",
		"refresh"
	].map((id) => [id, "3.3.0"])),
	batch: "3.3.1",
	flip: "3.9.0",
	"use-gsap": "3.12.5",
	split: "3.13.0",
	"container-anim": "3.8.0",
	"fast-end": "3.8.0",
	"quick-to": "3.10.0",
	normalize: "3.10.0",
	observer: "3.10.0",
	smoother: "3.10.0",
	"match-media": "3.11.0",
	context: "3.11.0",
	free: "3.13.0"
};
var make$5 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "gsap",
	id: `gsap-${id}`,
	name,
	title,
	type: o.type,
	default: o.def,
	since: SINCE$4[id],
	note: o.note,
	keywords: o.kw ?? [],
	group,
	library: {
		name: "gsap",
		versionRange: ">=3 <4"
	},
	docsUrl: DOCS$3[id] ?? (group === "ScrollTrigger" ? ST : V3)
});
var tw = make$5("트윈 옵션");
var fn$1 = make$5("메서드");
var st$2 = make$5("ScrollTrigger");
var options$1 = [
	tw("duration", "duration", "재생 시간(초)", {
		type: "number",
		def: "0.5",
		kw: ["시간", "속도"]
	}),
	tw("delay", "delay", "시작 전 대기 시간(초)", {
		type: "number",
		def: "0",
		kw: ["지연", "대기"]
	}),
	tw("ease", "ease", "속도 곡선", {
		type: "string",
		def: "\"power1.out\"",
		note: "\"none\"은 일정한 속도",
		kw: [
			"이징",
			"easing",
			"곡선"
		]
	}),
	tw("stagger", "stagger", "여러 요소의 시작 간격(초)", {
		type: "number | object",
		kw: [
			"순차",
			"차례",
			"하나씩"
		]
	}),
	tw("repeat", "repeat", "반복 횟수", {
		type: "number",
		def: "0",
		note: "-1은 무한 반복",
		kw: ["반복", "무한"]
	}),
	tw("yoyo", "yoyo", "왕복 재생", {
		type: "boolean",
		def: "false",
		kw: ["왕복", "되돌아오기"]
	}),
	tw("overwrite", "overwrite", "같은 대상의 애니메이션이 겹칠 때 처리 방법", {
		type: "boolean | \"auto\"",
		def: "false",
		kw: ["겹침", "충돌"]
	}),
	tw("paused", "paused", "멈춘 상태로 만들기", {
		type: "boolean",
		def: "false",
		kw: ["정지", "나중에 재생"]
	}),
	tw("transform", "x · y · xPercent · yPercent", "이동 (transform)", {
		type: "number",
		kw: [
			"이동",
			"translate",
			"위치"
		]
	}),
	tw("auto-alpha", "autoAlpha", "opacity와 visibility를 함께 변경", {
		type: "number",
		kw: [
			"투명도",
			"opacity",
			"숨기기",
			"페이드"
		]
	}),
	tw("callback", "onStart · onUpdate · onComplete", "시작, 진행, 완료 콜백", {
		type: "function",
		kw: [
			"콜백",
			"이벤트",
			"끝나면"
		]
	}),
	tw("repeat-delay", "repeatDelay · repeatRefresh", "반복 간격, 반복마다 값 다시 계산", {
		type: "number · boolean",
		kw: [
			"반복",
			"쉬는 시간",
			"랜덤"
		]
	}),
	tw("keyframes", "keyframes", "여러 단계 애니메이션", {
		type: "array | object",
		kw: [
			"키프레임",
			"단계",
			"keyframe"
		]
	}),
	tw("stagger-obj", "stagger: { each, from, grid }", "순차 재생 세부 설정", {
		type: "object",
		kw: [
			"순차",
			"가운데부터",
			"랜덤",
			"그리드"
		]
	}),
	tw("clear-props", "clearProps", "완료 후 인라인 스타일 제거", {
		type: "string",
		kw: [
			"인라인 스타일",
			"초기화",
			"정리"
		]
	}),
	tw("immediate", "immediateRender", "시작값을 바로 적용", {
		type: "boolean",
		kw: [
			"깜빡임",
			"시작값",
			"from"
		]
	}),
	fn$1("to", "gsap.to()", "현재 상태에서 지정한 값으로", {
		type: "method",
		kw: ["애니메이션"]
	}),
	fn$1("from", "gsap.from()", "지정한 값에서 현재 상태로", {
		type: "method",
		kw: ["등장", "fade up"]
	}),
	fn$1("from-to", "gsap.fromTo()", "시작값과 끝값 지정", {
		type: "method",
		kw: ["시작 끝"]
	}),
	fn$1("set", "gsap.set()", "애니메이션 없이 값 설정", {
		type: "method",
		kw: ["초기값", "즉시"]
	}),
	fn$1("timeline", "gsap.timeline()", "여러 애니메이션을 순서대로 재생", {
		type: "method",
		kw: [
			"타임라인",
			"순서",
			"인트로",
			"메인 비주얼"
		]
	}),
	fn$1("match-media", "gsap.matchMedia()", "화면 크기별 애니메이션", {
		type: "method",
		kw: [
			"반응형",
			"reduced motion",
			"접근성",
			"모바일"
		]
	}),
	fn$1("to-array", "gsap.utils.toArray()", "선택자를 배열로 변환", {
		type: "method",
		kw: [
			"배열",
			"panel",
			"forEach"
		]
	}),
	fn$1("register", "gsap.registerPlugin()", "플러그인 등록", {
		type: "method",
		kw: ["플러그인", "등록"]
	}),
	fn$1("context", "gsap.context() · ctx.revert()", "애니메이션을 묶어서 정리", {
		type: "method",
		note: "컴포넌트가 사라질 때 revert() 호출",
		kw: [
			"정리",
			"cleanup",
			"spa",
			"revert"
		]
	}),
	fn$1("use-gsap", "useGSAP()", "React용 훅 (@gsap/react)", {
		type: "hook",
		kw: [
			"react",
			"훅",
			"hook",
			"useEffect"
		]
	}),
	fn$1("quick-to", "gsap.quickTo()", "마우스 따라가기처럼 자주 바뀌는 값에 사용", {
		type: "method",
		kw: [
			"마우스",
			"커서",
			"따라가기",
			"성능",
			"quickSetter"
		]
	}),
	fn$1("utils", "gsap.utils.clamp() · mapRange() · random() · wrap()", "계산 함수", {
		type: "method",
		kw: [
			"유틸",
			"범위",
			"랜덤",
			"매핑"
		]
	}),
	fn$1("tl-control", "tl.play() · pause() · reverse() · progress() · timeScale()", "타임라인 재생 제어", {
		type: "method",
		kw: [
			"재생",
			"정지",
			"되감기",
			"속도",
			"hover"
		]
	}),
	fn$1("label", "tl.addLabel() · 위치 값", "타임라인 위치 지정", {
		type: "method",
		note: "\"<\"는 이전과 동시에, \">\"는 이전이 끝난 뒤",
		kw: [
			"위치",
			"position",
			"라벨",
			"동시에"
		]
	}),
	fn$1("free", "모든 플러그인 무료", "GSAP 3.13부터 모든 플러그인 무료", {
		type: "info",
		kw: [
			"무료",
			"플러그인",
			"club",
			"라이선스"
		]
	}),
	fn$1("split", "SplitText.create()", "글자, 단어, 줄 단위로 나누기", {
		type: "plugin",
		kw: [
			"텍스트",
			"글자",
			"split",
			"타이포",
			"한 글자씩"
		]
	}),
	fn$1("flip", "Flip.getState() · Flip.from()", "레이아웃 변경을 부드럽게 연결", {
		type: "plugin",
		kw: [
			"flip",
			"레이아웃 전환",
			"필터",
			"정렬"
		]
	}),
	fn$1("observer", "Observer.create()", "휠, 터치, 포인터 방향 감지", {
		type: "plugin",
		kw: [
			"휠",
			"스와이프",
			"풀페이지",
			"방향"
		]
	}),
	fn$1("scroll-to", "scrollTo (ScrollToPlugin)", "원하는 위치로 스크롤", {
		type: "plugin",
		kw: [
			"앵커",
			"스크롤 이동",
			"헤더 높이"
		]
	}),
	fn$1("smoother", "ScrollSmoother", "GSAP 부드러운 스크롤 플러그인", {
		type: "plugin",
		note: "#smooth-wrapper, #smooth-content 구조 필요",
		kw: [
			"smooth scroll",
			"부드러운 스크롤",
			"lenis",
			"패럴랙스"
		]
	}),
	st$2("trigger", "trigger", "기준이 되는 요소", {
		type: "string | Element",
		kw: ["기준", "대상"]
	}),
	st$2("start", "start", "시작 위치", {
		type: "string | number | function",
		def: "\"top bottom\"",
		note: "\"top 80%\"는 요소 위쪽이 화면 80% 지점에 닿을 때",
		kw: ["시작", "위치"]
	}),
	st$2("end", "end", "끝 위치", {
		type: "string | number | function",
		def: "\"bottom top\"",
		note: "\"+=1000\"은 시작부터 1000px",
		kw: [
			"끝",
			"위치",
			"길이"
		]
	}),
	st$2("scrub", "scrub", "스크롤에 맞춰 재생", {
		type: "boolean | number",
		def: "false",
		kw: ["스크롤 연동", "진행"]
	}),
	st$2("pin", "pin", "스크롤하는 동안 요소 고정", {
		type: "boolean | string | Element",
		def: "false",
		kw: [
			"고정",
			"sticky",
			"가로 스크롤"
		]
	}),
	st$2("pin-spacing", "pinSpacing", "고정한 만큼 아래 여백 추가", {
		type: "boolean | \"margin\"",
		def: "true",
		kw: ["여백", "겹침"]
	}),
	st$2("toggle-actions", "toggleActions", "구간을 지날 때의 동작", {
		type: "string",
		def: "\"play none none none\"",
		note: "onEnter, onLeave, onEnterBack, onLeaveBack 순서",
		kw: [
			"reverse",
			"되감기",
			"반복"
		]
	}),
	st$2("once", "once", "한 번만 실행", {
		type: "boolean",
		def: "false",
		kw: ["한 번만", "카운트업"]
	}),
	st$2("toggle-class", "toggleClass", "구간 안에 있을 때 클래스 추가", {
		type: "string | object",
		kw: ["클래스", "active"]
	}),
	st$2("markers", "markers", "시작, 끝 위치 표시", {
		type: "boolean | object",
		def: "false",
		note: "배포 전에 제거",
		kw: ["디버그", "위치 확인"]
	}),
	st$2("invalidate", "invalidateOnRefresh", "창 크기가 바뀌면 시작값 다시 계산", {
		type: "boolean",
		def: "false",
		kw: ["리사이즈", "반응형"]
	}),
	st$2("snap", "snap", "스크롤이 멈추면 가까운 지점으로 이동", {
		type: "number | array | object",
		kw: [
			"스냅",
			"맞추기",
			"섹션 단위"
		]
	}),
	st$2("callbacks", "onEnter · onLeave · onToggle · onUpdate", "구간 콜백", {
		type: "function",
		kw: [
			"콜백",
			"진행률",
			"방향",
			"progress"
		]
	}),
	st$2("container-anim", "containerAnimation", "가로 스크롤 안의 요소에 트리거 적용", {
		type: "Tween",
		kw: [
			"가로 스크롤",
			"horizontal",
			"안쪽 요소"
		]
	}),
	st$2("anticipate", "anticipatePin", "고정될 때 튀는 현상 줄이기", {
		type: "number",
		kw: [
			"pin",
			"튐",
			"덜컹"
		]
	}),
	st$2("fast-end", "fastScrollEnd · preventOverlaps", "빠르게 스크롤할 때 겹침 방지", {
		type: "boolean | number · boolean | string",
		kw: [
			"빠른 스크롤",
			"겹침",
			"끊김"
		]
	}),
	st$2("create", "ScrollTrigger.create()", "애니메이션 없이 트리거만 생성", {
		type: "method",
		kw: [
			"트리거만",
			"콜백",
			"헤더"
		]
	}),
	st$2("normalize", "ScrollTrigger.normalizeScroll()", "모바일 주소창 때문에 화면이 흔들리는 현상 방지", {
		type: "method",
		kw: [
			"모바일",
			"주소창",
			"ios",
			"덜컹"
		]
	}),
	st$2("refresh", "ScrollTrigger.refresh()", "위치 다시 계산", {
		type: "method",
		note: "이미지가 늦게 로드된 뒤 호출",
		kw: [
			"위치 틀어짐",
			"이미지",
			"로드"
		]
	}),
	st$2("batch", "ScrollTrigger.batch()", "화면에 들어온 요소를 묶어서 처리", {
		type: "method",
		kw: [
			"카드",
			"리스트",
			"등장",
			"무한스크롤"
		]
	})
];
var sk$1 = (id, title, code, keywords, o = {}) => ({
	kind: "snippet",
	verified: true,
	category: "gsap",
	id: `gsap-sk-${id}`,
	title,
	lang: o.lang ?? "js",
	code,
	keywords,
	note: o.note,
	since: id === "st" ? "3.3.0" : void 0,
	group: "기본 코드",
	prefix: `gs-${id}`,
	library: {
		name: "gsap",
		versionRange: ">=3 <4"
	},
	docsUrl: o.docsUrl ?? DOCS$3[id === "fromto" ? "from-to" : id === "tl" ? "timeline" : id]
});
var gsap$1 = [...[
	sk$1("to", "gsap.to() 기본 코드", `gsap.to("\${1:.box}", {
  $0
});`, [
		"to",
		"애니메이션",
		"트윈",
		"뼈대"
	]),
	sk$1("from", "gsap.from() 기본 코드", `gsap.from("\${1:.box}", {
  $0
});`, [
		"from",
		"등장",
		"트윈",
		"뼈대"
	]),
	sk$1("fromto", "gsap.fromTo() 기본 코드", `gsap.fromTo("\${1:.box}", { $2 }, {
  $0
});`, [
		"fromTo",
		"시작 끝",
		"트윈",
		"뼈대"
	]),
	sk$1("tl", "타임라인 기본 코드", `const tl = gsap.timeline();

tl.to("\${1:.box}", {
  $0
});`, [
		"timeline",
		"타임라인",
		"순서",
		"연속",
		"뼈대"
	]),
	sk$1("st", "ScrollTrigger 기본 코드", `gsap.to("\${1:.box}", {
  scrollTrigger: {
    trigger: "\${2:.box}",
    $0
  },
});`, [
		"scrolltrigger",
		"스크롤",
		"스크롤 애니메이션",
		"뼈대"
	], {
		note: "gsap.registerPlugin(ScrollTrigger) 필요",
		docsUrl: `${ST}#simple-example`
	}),
	sk$1("import", "GSAP import와 플러그인 등록", `import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);`, [
		"import",
		"설치",
		"npm",
		"registerPlugin",
		"플러그인 등록"
	], { docsUrl: "https://github.com/greensock/GSAP#npm" })
], ...options$1];
// ../src/data/lenis.ts
var SINCE$3 = {
	infinite: "0.2.12",
	prevent: "0.2.15",
	"stopped-class": "0.2.25",
	lerp: "1.0.0",
	wheel: "1.0.0",
	multiplier: "1.0.0",
	"sync-touch": "1.0.9",
	"prevent-wheel-touch": "1.0.16",
	package: "1.0.44",
	react: "1.0.44",
	"prevent-fn": "1.1.0",
	css: "1.1.9",
	"auto-raf": "1.1.15",
	anchors: "1.1.19"
};
var GH = "https://github.com/darkroomengineering/lenis";
var ANCHOR = {
	setup: "gsap-scrolltrigger",
	anchor: "methods",
	stop: "methods",
	prevent: "using-html-attributes",
	"prevent-wheel-touch": "using-html-attributes",
	"stopped-class": "recommended-css",
	package: "installation",
	css: "recommended-css",
	react: "packages"
};
var make$4 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "lenis",
	id: `lenis-${id}`,
	name,
	title,
	type: o.type,
	default: o.def,
	since: SINCE$3[id],
	note: o.note,
	keywords: [
		"smooth scroll",
		"부드러운 스크롤",
		...o.kw ?? []
	],
	group,
	library: {
		name: "lenis",
		versionRange: ">=1 <2"
	},
	docsUrl: `${GH}#${ANCHOR[id] ?? "settings"}`
});
var op = make$4("옵션");
var fn = make$4("메서드, 연동");
var pv = make$4("스크롤 제외");
var st$1 = make$4("설치, 설정");
var options = [
	op("lerp", "lerp", "부드러운 정도 (0~1, 작을수록 부드러움)", {
		type: "number",
		def: "0.1",
		kw: ["smooth"]
	}),
	op("duration", "duration", "스크롤 시간(초)", {
		type: "number",
		note: "lerp를 지정하면 무시됨",
		kw: ["시간", "속도"]
	}),
	op("wheel", "smoothWheel", "휠 스크롤을 부드럽게", {
		type: "boolean",
		def: "true",
		kw: ["휠", "wheel"]
	}),
	op("multiplier", "wheelMultiplier", "휠 스크롤 속도", {
		type: "number",
		def: "1",
		kw: ["속도", "휠"]
	}),
	fn("setup", "lenis.on(\"scroll\", ScrollTrigger.update)", "ScrollTrigger와 연결", {
		type: "method",
		kw: [
			"연동",
			"scrolltrigger",
			"gsap"
		]
	}),
	fn("anchor", "lenis.scrollTo()", "원하는 위치로 이동", {
		type: "method",
		note: "고정 헤더가 있으면 offset: -80처럼 높이 지정",
		kw: [
			"앵커",
			"anchor",
			"이동",
			"헤더"
		]
	}),
	fn("stop", "lenis.stop() · start()", "스크롤 정지, 다시 시작", {
		type: "method",
		kw: [
			"modal",
			"모달",
			"스크롤 막기",
			"body scroll"
		]
	}),
	pv("prevent", "data-lenis-prevent", "이 요소에서는 기본 스크롤 사용", {
		type: "HTML 속성",
		note: "모달처럼 안에 스크롤이 있는 요소에 사용",
		kw: [
			"prevent",
			"모달 스크롤",
			"안쪽 스크롤",
			"중첩 스크롤",
			"nested scroll",
			"스크롤 안 됨"
		]
	}),
	pv("prevent-wheel-touch", "data-lenis-prevent-wheel · data-lenis-prevent-touch", "휠 또는 터치만 제외", {
		type: "HTML 속성",
		kw: [
			"휠",
			"터치",
			"prevent"
		]
	}),
	pv("prevent-fn", "prevent: (node) => boolean", "제외할 요소를 함수로 지정", {
		type: "function",
		kw: [
			"prevent",
			"예외",
			"옵션"
		]
	}),
	pv("stopped-class", ".lenis-stopped", "lenis.stop() 상태일 때 html에 붙는 클래스", {
		type: "CSS 클래스",
		kw: [
			"stop",
			"클래스",
			"스크롤 잠금"
		]
	}),
	st$1("package", "npm i lenis", "설치", {
		type: "info",
		note: "이전 이름은 @studio-freight/lenis",
		kw: [
			"설치",
			"npm",
			"studio-freight",
			"패키지"
		]
	}),
	st$1("css", "import \"lenis/dist/lenis.css\"", "기본 CSS", {
		type: "CSS",
		kw: [
			"css",
			"스타일",
			"설치"
		]
	}),
	st$1("auto-raf", "autoRaf", "requestAnimationFrame 자동 실행", {
		type: "boolean",
		def: "false",
		note: "gsap.ticker로 실행할 때는 끄기",
		kw: [
			"raf",
			"requestAnimationFrame",
			"자동"
		]
	}),
	st$1("anchors", "anchors", "앵커 링크를 부드럽게 이동", {
		type: "boolean | object",
		def: "false",
		kw: [
			"앵커",
			"anchor",
			"헤더 높이"
		]
	}),
	st$1("sync-touch", "syncTouch", "터치 스크롤도 부드럽게", {
		type: "boolean",
		def: "false",
		kw: [
			"모바일",
			"터치",
			"ios"
		]
	}),
	st$1("infinite", "infinite", "무한 스크롤", {
		type: "boolean",
		def: "false",
		kw: [
			"무한 스크롤",
			"반복",
			"루프"
		]
	}),
	st$1("react", "<ReactLenis root>", "React에서 사용", {
		type: "component",
		kw: [
			"react",
			"컴포넌트",
			"훅"
		]
	})
];
var sk = (id, title, code, keywords, o = {}) => ({
	kind: "snippet",
	verified: true,
	category: "lenis",
	id: `lenis-sk-${id}`,
	title,
	lang: o.lang ?? "js",
	code,
	keywords,
	note: o.note,
	group: "기본 코드",
	prefix: `ln-${id}`,
	library: {
		name: "lenis",
		versionRange: ">=1 <2"
	},
	docsUrl: o.docsUrl ?? "https://github.com/darkroomengineering/lenis#setup"
});
var lenis$1 = [...[
	sk("init", "Lenis 기본 코드", `const lenis = new Lenis({
  autoRaf: true,
  $0
});`, [
		"시작",
		"초기화",
		"init",
		"기본",
		"뼈대",
		"부드러운 스크롤"
	]),
	sk("gsap", "Lenis와 ScrollTrigger", `const lenis = new Lenis();

lenis.on("scroll", ScrollTrigger.update);

gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

gsap.ticker.lagSmoothing(0);`, [
		"gsap",
		"scrolltrigger",
		"연동",
		"ticker",
		"뼈대"
	], { docsUrl: "https://github.com/darkroomengineering/lenis#gsap-scrolltrigger" }),
	sk("import", "Lenis npm import", `import Lenis from "lenis";
import "lenis/dist/lenis.css";`, [
		"import",
		"설치",
		"npm",
		"css"
	], { docsUrl: "https://github.com/darkroomengineering/lenis#installation" })
], ...options];
// ../src/data/scss.ts
var S = "https://sass-lang.com/documentation/";
var MDN$1 = "https://developer.mozilla.org/en-US/docs/Web/CSS/";
var DOCS$2 = {
	use: `${S}at-rules/use/`,
	"use-as-star": `${S}at-rules/use/#choosing-a-namespace`,
	"use-as": `${S}at-rules/use/#choosing-a-namespace`,
	"use-with": `${S}at-rules/use/#configuration`,
	default: `${S}variables/#default-values`,
	forward: `${S}at-rules/forward/`,
	"forward-show": `${S}at-rules/forward/#controlling-visibility`,
	"forward-prefix": `${S}at-rules/forward/#adding-a-prefix`,
	partial: `${S}at-rules/use/#partials`,
	index: `${S}at-rules/use/#index-files`,
	private: `${S}at-rules/use/#private-members`,
	import: `${S}at-rules/import/`,
	amp: `${S}style-rules/parent-selector/`,
	bem: `${S}style-rules/parent-selector/#adding-suffixes`,
	sibling: `${S}style-rules/parent-selector/`,
	context: `${S}style-rules/parent-selector/`,
	"at-root": `${S}at-rules/at-root/`,
	placeholder: `${S}style-rules/placeholder-selectors/`,
	extend: `${S}at-rules/extend/`,
	mixin: `${S}at-rules/mixin/`,
	content: `${S}at-rules/mixin/#content-blocks`,
	"content-using": `${S}at-rules/mixin/#passing-arguments-to-content-blocks`,
	apply: `${S}modules/meta/#apply`,
	call: `${S}modules/meta/#call`,
	"arg-default": `${S}at-rules/mixin/#optional-arguments`,
	"keyword-arg": `${S}at-rules/mixin/#keyword-arguments`,
	"rest-arg": `${S}at-rules/mixin/#taking-arbitrary-arguments`,
	function: `${S}at-rules/function/`,
	debug: `${S}at-rules/debug/`,
	if: `${S}at-rules/control/if/`,
	each: `${S}at-rules/control/each/`,
	for: `${S}at-rules/control/for/`,
	while: `${S}at-rules/control/while/`,
	var: `${S}variables/#scope`,
	interp: `${S}interpolation/`,
	"math-div": `${S}modules/math/#div`,
	"map-get": `${S}modules/map/#get`,
	"map-merge": `${S}modules/map/#merge`,
	"map-deep": `${S}modules/map/#get`,
	"map-set": `${S}modules/map/#set`,
	"map-deep-merge": `${S}modules/map/#deep-merge`,
	"map-keys": `${S}modules/map/#keys`,
	"map-has": `${S}modules/map/#has-key`,
	"list-append": `${S}modules/list/#append`,
	"list-length": `${S}modules/list/#length`,
	nth: `${S}modules/list/#nth`,
	"math-etc": `${S}modules/math/#round`,
	string: `${S}modules/string/#index`,
	"load-css": `${S}modules/meta/#load-css`,
	"color-adjust": `${S}modules/color/#adjust`,
	"color-scale": `${S}modules/color/#scale`,
	"color-change": `${S}modules/color/#change`,
	"color-channel": `${S}modules/color/#channel`,
	"color-space": `${S}modules/color/#to-space`,
	oklch: `${S}values/colors/`,
	"color-mix": `${S}modules/color/#mix`,
	"mixed-decls": `${S}breaking-changes/mixed-decls/`,
	calc: `${S}values/calculations/`,
	container: `${MDN$1}@container`,
	layer: `${MDN$1}@layer`,
	has: `${MDN$1}:has`,
	property: `${MDN$1}@property`,
	migrator: `${S}cli/migrator/#module`,
	"additional-data": "https://vite.dev/config/shared-options.html#css-preprocessoroptions",
	embedded: "https://github.com/sass/embedded-host-node#usage",
	comment: `${S}syntax/comments/`
};
var SINCE$2 = {
	use: "1.23.0",
	"use-as-star": "1.23.0",
	"use-as": "1.23.0",
	"use-with": "1.23.0",
	forward: "1.23.0",
	"forward-show": "1.23.0",
	"forward-prefix": "1.23.0",
	"content-using": "1.15.0",
	apply: "1.69.0",
	call: "1.23.0",
	"math-div": "1.33.0",
	"map-get": "1.23.0",
	"map-merge": "1.23.0",
	"map-keys": "1.23.0",
	"map-has": "1.23.0",
	"map-deep": "1.27.0",
	"map-set": "1.27.0",
	"map-deep-merge": "1.27.0",
	"list-append": "1.23.0",
	"list-length": "1.23.0",
	nth: "1.23.0",
	"math-etc": "1.25.0",
	string: "1.23.0",
	"load-css": "1.23.0",
	"color-adjust": "1.23.0",
	"color-scale": "1.23.0",
	"color-change": "1.23.0",
	"color-mix": "1.23.0",
	"color-channel": "1.79.0",
	"color-space": "1.79.0",
	"mixed-decls": "1.92.0",
	calc: "1.40.0"
};
var make$3 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "scss",
	id: `scss-${id}`,
	name,
	title,
	since: SINCE$2[id],
	note: o.note,
	keywords: o.kw ?? [],
	group,
	library: {
		name: "sass",
		versionRange: ">=2 <3"
	},
	docsUrl: DOCS$2[id]
});
var mod = make$3("모듈");
var sel = make$3("선택자");
var mix = make$3("믹스인, 함수");
var ctl = make$3("제어문");
var val = make$3("값, 내장 모듈");
var clr = make$3("색");
var css = make$3("CSS 기능");
var tool = make$3("도구, 빌드");
var scss = [
	mod("use", "@use", "다른 파일 불러오기", {
		note: "다른 규칙보다 위에 작성",
		kw: [
			"import",
			"불러오기",
			"모듈"
		]
	}),
	mod("use-as-star", "@use \"파일\" as *", "네임스페이스 없이 사용", { kw: [
		"as",
		"네임스페이스 생략",
		"전역처럼"
	] }),
	mod("use-as", "@use \"파일\" as 이름", "네임스페이스 이름 변경", { kw: [
		"별칭",
		"alias",
		"as"
	] }),
	mod("use-with", "@use \"파일\" with (...)", "변수 기본값을 바꿔서 불러오기", { kw: [
		"설정",
		"config",
		"with",
		"테마"
	] }),
	mod("default", "!default", "값이 없을 때만 적용되는 기본값", { kw: ["기본값", "덮어쓰기"] }),
	mod("forward", "@forward", "불러온 파일을 다시 내보내기", { kw: [
		"내보내기",
		"export",
		"index"
	] }),
	mod("forward-show", "@forward ... show · hide", "일부만 내보내기, 제외하기", { kw: [
		"일부만",
		"공개",
		"숨기기"
	] }),
	mod("forward-prefix", "@forward \"파일\" as 접두사-*", "이름 앞에 접두사 붙여서 내보내기", { kw: [
		"prefix",
		"접두사",
		"이름 충돌"
	] }),
	mod("partial", "_파일.scss", "따로 CSS로 만들지 않는 파일", { kw: [
		"partial",
		"파셜",
		"밑줄",
		"언더스코어"
	] }),
	mod("index", "_index.scss", "폴더 이름으로 불러오는 파일", { kw: ["index", "폴더"] }),
	mod("private", "$-변수 · $_변수", "파일 밖에서 쓸 수 없는 변수", { kw: [
		"private",
		"비공개",
		"숨기기"
	] }),
	mod("import", "@import", "이전 불러오기 방식", {
		note: "1.80부터 사용 중단 예정. @use 사용",
		kw: [
			"import",
			"deprecated",
			"마이그레이션"
		]
	}),
	sel("amp", "&", "부모 선택자", { kw: [
		"부모",
		"ampersand",
		"중첩",
		"nesting"
	] }),
	sel("bem", "&__요소 · &--수식어", "BEM 클래스 이름 이어 쓰기", { kw: [
		"bem",
		"element",
		"modifier",
		"이어 붙이기"
	] }),
	sel("sibling", "& + &", "같은 요소가 이어질 때", { kw: [
		"형제",
		"사이 간격",
		"인접"
	] }),
	sel("context", ".상위 &", "상위 요소 조건", { kw: [
		"상위",
		"조건",
		"다크모드",
		"부모 클래스"
	] }),
	sel("at-root", "@at-root", "중첩 밖으로 출력", { kw: ["최상위", "중첩 해제"] }),
	sel("placeholder", "%이름", "@extend 전용 선택자", { kw: [
		"placeholder",
		"플레이스홀더",
		"extend"
	] }),
	sel("extend", "@extend", "다른 선택자의 스타일 상속", {
		note: "@media 안에서 바깥 선택자 사용 불가",
		kw: [
			"상속",
			"extend",
			"물려받기"
		]
	}),
	mix("mixin", "@mixin · @include", "스타일 묶음", { kw: [
		"믹스인",
		"include",
		"재사용"
	] }),
	mix("content", "@content", "@include에 넘긴 스타일이 들어갈 자리", { kw: [
		"블록",
		"content",
		"미디어쿼리"
	] }),
	mix("content-using", "@content(값) · using ($인자)", "@content에 값 넘기기", { kw: [
		"content 인자",
		"using",
		"콜백"
	] }),
	mix("apply", "meta.get-mixin() · meta.apply()", "믹스인을 값으로 넘기기", { kw: [
		"믹스인 넘기기",
		"first-class mixin",
		"동적"
	] }),
	mix("call", "meta.get-function() · meta.call()", "함수를 값으로 넘기기", { kw: [
		"함수 넘기기",
		"동적 호출",
		"콜백"
	] }),
	mix("arg-default", "$인자: 기본값", "매개변수 기본값", { kw: [
		"기본값",
		"default",
		"파라미터"
	] }),
	mix("keyword-arg", "이름($인자: 값)", "키워드 인자 (순서 상관없이 넘기기)", { kw: ["named", "이름 붙은 인자"] }),
	mix("rest-arg", "$인자...", "가변 매개변수", { kw: [
		"rest",
		"가변",
		"여러 개"
	] }),
	mix("function", "@function · @return", "값을 반환하는 함수", { kw: [
		"함수",
		"return",
		"계산"
	] }),
	mix("debug", "@debug · @warn · @error", "컴파일 메시지 출력", {
		note: "@error는 컴파일 중단",
		kw: [
			"디버그",
			"로그",
			"에러",
			"console"
		]
	}),
	ctl("if", "@if · @else if · @else", "조건문", {
		note: "@elseif처럼 붙여 쓰면 동작하지 않음",
		kw: [
			"조건",
			"if",
			"elseif"
		]
	}),
	ctl("each", "@each", "리스트, 맵 반복", { kw: [
		"반복",
		"for each",
		"루프",
		"맵"
	] }),
	ctl("for", "@for", "숫자 반복", {
		note: "through는 끝값 포함, to는 제외",
		kw: [
			"반복",
			"through",
			"to",
			"루프"
		]
	}),
	ctl("while", "@while", "조건 반복", { kw: ["반복", "루프"] }),
	val("var", "$변수 · !global", "변수, 전역 변수", { kw: [
		"변수",
		"variable",
		"스코프",
		"scope"
	] }),
	val("interp", "#{}", "선택자, 속성, 문자열에 값 넣기", {
		kw: [
			"interpolation",
			"보간",
			"css 변수",
			"calc"
		],
		note: "CSS 변수에는 --gap: #{$gap}처럼 작성"
	}),
	val("math-div", "math.div()", "나누기 (sass:math)", {
		note: "calc() 밖의 /는 나누기로 동작하지 않음",
		kw: [
			"나누기",
			"division",
			"slash"
		]
	}),
	val("map-get", "map.get()", "맵에서 값 가져오기 (sass:map)", { kw: [
		"맵",
		"map-get",
		"꺼내기"
	] }),
	val("map-merge", "map.merge()", "맵 합치기", { kw: [
		"맵",
		"합치기",
		"추가"
	] }),
	val("map-deep", "map.get($맵, 키1, 키2)", "중첩 맵에서 값 가져오기", { kw: [
		"중첩 맵",
		"nested",
		"깊이"
	] }),
	val("map-set", "map.set()", "중첩 맵의 값 변경", { kw: [
		"맵",
		"바꾸기",
		"수정"
	] }),
	val("map-deep-merge", "map.deep-merge()", "중첩 맵까지 합치기", { kw: [
		"맵",
		"합치기",
		"중첩"
	] }),
	val("map-keys", "map.keys() · map.values()", "키 목록, 값 목록", { kw: [
		"맵",
		"목록",
		"키"
	] }),
	val("map-has", "map.has-key()", "키가 있는지 확인", { kw: [
		"맵",
		"확인",
		"있는지"
	] }),
	val("list-append", "list.append() · list.join()", "리스트에 추가, 합치기", { kw: [
		"리스트",
		"추가",
		"합치기"
	] }),
	val("list-length", "list.length()", "리스트 길이", { kw: [
		"리스트",
		"개수",
		"length"
	] }),
	val("nth", "list.nth()", "리스트의 n번째 값 (sass:list)", {
		kw: [
			"리스트",
			"번째",
			"index"
		],
		note: "1부터 시작"
	}),
	val("math-etc", "math.round() · math.clamp() · math.pow()", "반올림, 범위 제한, 거듭제곱", { kw: [
		"반올림",
		"clamp",
		"제곱",
		"수학"
	] }),
	val("string", "string.index() · string.slice()", "문자열 위치 찾기, 자르기 (sass:string)", {
		kw: [
			"문자열",
			"자르기",
			"찾기"
		],
		note: "1부터 시작"
	}),
	val("load-css", "meta.load-css()", "다른 파일의 CSS 넣기", { kw: ["불러오기", "중첩 import"] }),
	clr("color-adjust", "color.adjust()", "색 밝기, 투명도 조절 (sass:color)", {
		note: "lighten(), darken()은 2.0에서 삭제",
		kw: [
			"색",
			"밝게",
			"어둡게",
			"lighten",
			"darken",
			"투명도"
		]
	}),
	clr("color-scale", "color.scale()", "색을 비율로 조절", { kw: [
		"색",
		"팔레트",
		"단계",
		"밝게"
	] }),
	clr("color-change", "color.change()", "색 채널 값 지정", { kw: [
		"색",
		"투명도",
		"alpha"
	] }),
	clr("color-channel", "color.channel()", "색 채널 값 가져오기", {
		note: "red(), hue(), lightness()는 2.0에서 삭제",
		kw: [
			"채널",
			"명도",
			"lightness",
			"hue"
		]
	}),
	clr("color-space", "color.to-space()", "다른 색 공간으로 변환", { kw: [
		"oklch",
		"색 공간",
		"p3",
		"변환"
	] }),
	clr("oklch", "oklch() · color-mix()", "CSS 색 함수", { kw: [
		"oklch",
		"color-mix",
		"최신 색"
	] }),
	clr("color-mix", "color.mix()", "두 색 섞기", { kw: [
		"색",
		"섞기",
		"mix"
	] }),
	css("mixed-decls", "속성 → 중첩 규칙 순서", "속성과 중첩 규칙의 순서", {
		kw: [
			"mixed-decls",
			"순서",
			"중첩",
			"nesting"
		],
		note: "속성은 중첩 규칙보다 위에 작성"
	}),
	css("calc", "calc(100% - $gap)", "calc()에서 변수 사용", { kw: [
		"calc",
		"min",
		"max",
		"clamp"
	] }),
	css("container", "@container", "컨테이너 쿼리", {
		note: "부모에 container-type 필요",
		kw: [
			"container query",
			"컨테이너",
			"반응형",
			"카드"
		]
	}),
	css("layer", "@layer", "스타일 우선순위 묶음", { kw: [
		"layer",
		"우선순위",
		"cascade",
		"specificity"
	] }),
	css("has", ":has()", "자식, 형제 조건으로 선택", { kw: [
		"has",
		"부모 선택자",
		"조건"
	] }),
	css("property", "@property", "CSS 변수에 타입 지정", { kw: [
		"css 변수",
		"커스텀 속성",
		"애니메이션"
	] }),
	tool("migrator", "sass-migrator module", "@import를 @use로 바꾸는 공식 도구", { kw: [
		"마이그레이션",
		"import",
		"변환",
		"migrator"
	] }),
	tool("additional-data", "css.preprocessorOptions.scss.additionalData", "Vite에서 모든 SCSS 파일 위에 코드 추가", { kw: [
		"vite",
		"전역",
		"자동 import"
	] }),
	tool("embedded", "sass-embedded", "더 빠른 Sass 패키지", { kw: [
		"빌드 속도",
		"vite",
		"성능"
	] }),
	val("comment", "// · /* */", "한 줄 주석, 여러 줄 주석", {
		note: "//는 CSS에 남지 않음",
		kw: ["주석", "comment"]
	})
];
// ../src/data/javascript.ts
var API$1 = "https://developer.mozilla.org/en-US/docs/Web/API/";
var JS = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/";
var REF$1 = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";
var DOCS$1 = {
	"const-let": `${REF$1}Statements/const`,
	"method-short": `${REF$1}Functions/Method_definitions`,
	template: `${REF$1}Template_literals`,
	destructuring: `${REF$1}Operators/Destructuring_assignment`,
	"spread-config": `${REF$1}Operators/Spread_syntax`,
	"default-param": `${REF$1}Functions/Default_parameters`,
	optional: `${REF$1}Operators/Optional_chaining`,
	qs: `${API$1}Document/querySelector`,
	closest: `${API$1}Element/closest`,
	matches: `${API$1}Element/matches`,
	parent: `${API$1}Node/parentElement`,
	sibling: `${API$1}Element/nextElementSibling`,
	"class-add": `${API$1}Element/classList`,
	"class-toggle": `${API$1}DOMTokenList/toggle`,
	"class-contains": `${API$1}DOMTokenList/contains`,
	attr: `${API$1}Element/setAttribute`,
	dataset: `${API$1}HTMLElement/dataset`,
	text: `${API$1}Node/textContent`,
	"insert-html": `${API$1}Element/insertAdjacentHTML`,
	append: `${API$1}Element/append`,
	remove: `${API$1}Element/remove`,
	hidden: `${API$1}HTMLElement/hidden`,
	listen: `${API$1}EventTarget/addEventListener`,
	once: `${API$1}EventTarget/addEventListener#once`,
	passive: `${API$1}EventTarget/addEventListener#passive`,
	signal: `${API$1}EventTarget/addEventListener#signal`,
	unlisten: `${API$1}EventTarget/removeEventListener`,
	delegate: `${API$1}Element/closest`,
	prevent: `${API$1}Event/preventDefault`,
	ready: `${API$1}Document/DOMContentLoaded_event`,
	custom: `${API$1}CustomEvent/CustomEvent`,
	rect: `${API$1}Element/getBoundingClientRect`,
	"into-view": `${API$1}Element/scrollIntoView`,
	"scroll-to": `${API$1}Window/scrollTo`,
	"scroll-y": `${API$1}Window/scrollY`,
	io: `${API$1}IntersectionObserver`,
	ro: `${API$1}ResizeObserver`,
	mq: `${API$1}Window/matchMedia`,
	raf: `${API$1}Window/requestAnimationFrame`,
	map: `${JS}Array/map`,
	find: `${JS}Array/find`,
	some: `${JS}Array/some`,
	includes: `${JS}Array/includes`,
	reduce: `${JS}Array/reduce`,
	from: `${JS}Array/from`,
	at: `${JS}Array/at`,
	entries: `${JS}Object/entries`,
	clone: `${API$1}Window/structuredClone`,
	fetch: `${API$1}Window/fetch`,
	async: `${REF$1}Statements/async_function`,
	all: `${JS}Promise/all`,
	timeout: `${API$1}Window/setTimeout`
};
var make$2 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "javascript",
	id: `js-${id}`,
	name,
	title,
	type: "method",
	note: o.note,
	keywords: o.kw ?? [],
	group,
	docsUrl: DOCS$1[id]
});
var dom = make$2("찾기, 순회");
var edit = make$2("클래스, 속성, 내용");
var ev$1 = make$2("이벤트");
var view = make$2("크기, 스크롤, 관찰");
var arr = make$2("배열, 객체");
var io = make$2("비동기, 타이머");
var syn = make$2("문법");
var javascript = [
	dom("qs", ".querySelector() · .querySelectorAll()", "선택자로 찾기 (첫 번째, 전부)", { kw: [
		"선택자",
		"찾기",
		"$",
		"getElementById",
		"nodelist"
	] }),
	dom("closest", ".closest()", "가장 가까운 조상 찾기 (자신 포함)", { kw: [
		"부모",
		"조상",
		"상위"
	] }),
	dom("matches", ".matches()", "선택자에 맞는지 확인", { kw: [
		"is",
		"확인",
		"체크",
		"선택자"
	] }),
	dom("parent", ".parentElement · .children", "부모 요소, 자식 요소", { kw: [
		"부모",
		"자식",
		"parent",
		"children"
	] }),
	dom("sibling", ".nextElementSibling · .previousElementSibling", "다음, 이전 형제 요소", { kw: [
		"형제",
		"다음",
		"이전",
		"next",
		"prev"
	] }),
	edit("class-add", ".classList.add() · .remove()", "클래스 추가, 제거", { kw: [
		"클래스",
		"class",
		"addClass",
		"removeClass"
	] }),
	edit("class-toggle", ".classList.toggle()", "클래스 추가 또는 제거", { kw: [
		"토글",
		"active",
		"toggleClass"
	] }),
	edit("class-contains", ".classList.contains()", "클래스가 있는지 확인", { kw: [
		"hasClass",
		"확인",
		"클래스"
	] }),
	edit("attr", ".getAttribute() · .setAttribute()", "속성 읽기, 쓰기", { kw: [
		"속성",
		"attr",
		"aria",
		"웹접근성"
	] }),
	edit("dataset", ".dataset", "data-* 값 읽기, 쓰기", {
		note: "값은 항상 문자열",
		kw: [
			"data 속성",
			"data",
			"데이터"
		]
	}),
	edit("text", ".textContent", "텍스트 읽기, 쓰기", { kw: [
		"텍스트",
		"text",
		"innerText",
		"내용"
	] }),
	edit("insert-html", ".insertAdjacentHTML()", "원하는 위치에 HTML 넣기", {
		note: "사용자 입력에는 사용 금지 (XSS)",
		kw: [
			"html 넣기",
			"append",
			"innerHTML",
			"템플릿"
		]
	}),
	edit("append", ".append() · .prepend()", "끝 또는 앞에 추가", { kw: [
		"추가",
		"appendChild",
		"넣기"
	] }),
	edit("remove", ".remove()", "요소 제거", { kw: [
		"삭제",
		"제거",
		"removeChild"
	] }),
	edit("hidden", ".hidden", "숨기기, 보이기", { kw: [
		"숨기기",
		"보이기",
		"show",
		"hide",
		"display"
	] }),
	ev$1("listen", ".addEventListener()", "이벤트 연결", { kw: [
		"이벤트",
		"click",
		"on",
		"바인딩"
	] }),
	ev$1("once", "{ once: true }", "한 번만 실행", { kw: [
		"한 번만",
		"one",
		"once"
	] }),
	ev$1("passive", "{ passive: true }", "스크롤, 터치 성능 개선", {
		note: "preventDefault() 사용 불가",
		kw: [
			"passive",
			"스크롤 성능",
			"touchmove",
			"wheel"
		]
	}),
	ev$1("signal", "{ signal } · AbortController", "여러 이벤트를 한 번에 해제", { kw: [
		"해제",
		"off",
		"abort",
		"destroy",
		"정리"
	] }),
	ev$1("unlisten", ".removeEventListener()", "이벤트 해제", {
		note: "연결할 때와 같은 함수 필요",
		kw: [
			"해제",
			"off",
			"remove"
		]
	}),
	ev$1("delegate", "e.target.closest(selector)", "이벤트 위임", { kw: [
		"위임",
		"동적",
		"delegate",
		"부모에 연결"
	] }),
	ev$1("prevent", ".preventDefault()", "기본 동작 막기", { kw: [
		"기본 동작",
		"막기",
		"submit",
		"링크",
		"return false"
	] }),
	ev$1("ready", "\"DOMContentLoaded\"", "HTML을 모두 읽은 뒤 실행", { kw: [
		"ready",
		"로드",
		"시작",
		"init",
		"load"
	] }),
	ev$1("custom", "new CustomEvent()", "직접 만든 이벤트", { kw: [
		"trigger",
		"dispatchEvent",
		"커스텀 이벤트",
		"detail"
	] }),
	view("rect", ".getBoundingClientRect()", "화면 기준 위치와 크기", { kw: [
		"위치",
		"좌표",
		"offset",
		"크기"
	] }),
	view("into-view", ".scrollIntoView()", "요소가 보이도록 스크롤", { kw: [
		"스크롤 이동",
		"앵커",
		"보이게"
	] }),
	view("scroll-to", "window.scrollTo({ top, behavior })", "원하는 위치로 스크롤", { kw: [
		"스크롤 이동",
		"맨 위로",
		"top 버튼",
		"animate"
	] }),
	view("scroll-y", "window.scrollY", "세로 스크롤 위치", { kw: [
		"스크롤",
		"scrollTop",
		"pageYOffset",
		"헤더"
	] }),
	view("io", "new IntersectionObserver()", "요소가 화면에 보이는지 감지", { kw: [
		"화면에 보이면",
		"등장",
		"lazy",
		"스크롤 애니메이션",
		"observer"
	] }),
	view("ro", "new ResizeObserver()", "요소 크기 변경 감지", { kw: [
		"크기 변경",
		"resize",
		"observer"
	] }),
	view("mq", "window.matchMedia()", "미디어 쿼리 확인", { kw: [
		"반응형",
		"미디어 쿼리",
		"모바일",
		"breakpoint",
		"reduced motion"
	] }),
	view("raf", "requestAnimationFrame()", "다음 화면을 그리기 전에 실행", { kw: [
		"애니메이션",
		"프레임",
		"raf",
		"성능"
	] }),
	arr("map", ".map() · .filter()", "배열 변환, 필터", { kw: [
		"배열",
		"변환",
		"거르기",
		"반복"
	] }),
	arr("find", ".find() · .findIndex()", "조건에 맞는 첫 번째 값, 위치", { kw: [
		"찾기",
		"검색",
		"index"
	] }),
	arr("some", ".some() · .every()", "하나라도 맞는지, 모두 맞는지", { kw: [
		"확인",
		"조건",
		"검사"
	] }),
	arr("includes", ".includes()", "값이 있는지 확인", { kw: [
		"포함",
		"있는지",
		"indexOf"
	] }),
	arr("reduce", ".reduce()", "배열을 하나의 값으로 합치기", {
		note: "초기값이 없으면 빈 배열에서 오류",
		kw: [
			"합계",
			"누적",
			"sum"
		]
	}),
	arr("from", "Array.from()", "배열로 변환", { kw: [
		"nodelist",
		"변환",
		"toArray",
		"spread"
	] }),
	arr("at", ".at()", "n번째 값 (음수는 뒤에서부터)", { kw: [
		"마지막",
		"last",
		"인덱스"
	] }),
	arr("entries", "Object.entries() · Object.keys()", "객체를 배열로 변환", { kw: [
		"객체 반복",
		"키",
		"values",
		"for in"
	] }),
	arr("clone", "structuredClone()", "객체 깊은 복사", {
		note: "함수, DOM 요소는 복사 불가",
		kw: [
			"복사",
			"deep copy",
			"깊은 복사",
			"extend"
		]
	}),
	io("fetch", "fetch()", "서버 요청", {
		note: "404, 500은 오류가 아니므로 response.ok 확인",
		kw: [
			"ajax",
			"요청",
			"api",
			"http",
			"json"
		]
	}),
	io("async", "async · await", "비동기 작업 기다리기", { kw: [
		"비동기",
		"promise",
		"then",
		"await"
	] }),
	io("all", "Promise.all()", "여러 요청을 동시에 실행", {
		note: "하나라도 실패하면 전체 실패",
		kw: [
			"동시에",
			"병렬",
			"여러 요청",
			"allSettled"
		]
	}),
	io("timeout", "setTimeout() · clearTimeout()", "일정 시간 뒤 실행, 취소", { kw: [
		"타이머",
		"지연",
		"debounce",
		"디바운스",
		"delay"
	] }),
	syn("const-let", "const · let", "변수 선언", { kw: [
		"var",
		"변수",
		"블록 스코프",
		"es6"
	] }),
	syn("method-short", "{ init() {} }", "메서드 축약 문법", { kw: [
		"메서드",
		"축약",
		"객체 리터럴",
		"모듈"
	] }),
	syn("template", "`${변수}`", "템플릿 문자열", { kw: [
		"템플릿 리터럴",
		"백틱",
		"문자열",
		"html 조립"
	] }),
	syn("destructuring", "const { a, b } = obj", "구조 분해 할당", { kw: [
		"구조 분해",
		"destructuring",
		"offset"
	] }),
	syn("spread-config", "{ ...a, ...b }", "객체 합치기", { kw: [
		"spread",
		"전개",
		"extend",
		"옵션 합치기",
		"CONFIG"
	] }),
	syn("default-param", "fn(a = 1)", "매개변수 기본값", { kw: [
		"기본값",
		"매개변수",
		"default"
	] }),
	syn("optional", "?. · ??", "값이 없을 때 처리", { kw: [
		"옵셔널 체이닝",
		"optional chaining",
		"nullish",
		"기본값"
	] })
];
// ../src/data/jquery.ts
var API = "https://api.jquery.com/";
var MDN = "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/";
var DOCS = {
	ready: `${API}ready/`,
	delegate: `${API}on/`,
	"each-arrow": `${API}each/`,
	"await-ajax": `${API}jQuery.ajax/`,
	"arrow-this": `${MDN}Functions/Arrow_functions`,
	iterate: `${MDN}Statements/for...of`,
	passive: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#passive",
	import: `${MDN}Statements/import`
};
function apiPage(name) {
	const m = /^\.([A-Za-z]+)/.exec(name);
	return m ? `${API}${m[1]}/` : void 0;
}
var SINCE$1 = {
	ready: "1.0",
	on: "1.7",
	delegate: "1.7",
	off: "1.7",
	one: "1.1",
	trigger: "1.0",
	find: "1.0",
	closest: "1.3",
	parent: "1.0",
	siblings: "1.0",
	eq: "1.1.2",
	index: "1.0",
	filter: "1.0",
	each: "1.0",
	is: "1.0",
	length: "1.0",
	class: "1.0",
	"toggle-class": "1.0",
	"has-class": "1.2",
	attr: "1.0",
	prop: "1.6",
	data: "1.2.3",
	val: "1.0",
	slide: "1.0",
	fade: "1.0",
	stop: "1.2",
	animate: "1.0",
	iterate: "1.12.0",
	"scroll-top": "1.2.6",
	offset: "1.2",
	position: "1.2",
	outer: "1.2.6",
	size: "1.0"
};
var make$1 = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "jquery",
	id: `jquery-${id}`,
	name,
	title,
	type: "method",
	since: SINCE$1[id],
	note: o.note,
	keywords: o.kw ?? [],
	group,
	library: {
		name: "jquery",
		versionRange: ">=3.7 <4"
	},
	docsUrl: DOCS[id] ?? apiPage(name) ?? API
});
var ev = make$1("이벤트");
var tr$1 = make$1("찾기, 순회");
var at = make$1("클래스, 속성");
var fx = make$1("효과");
var sz = make$1("크기, 위치");
var etc = make$1("Ajax, 설치");
var jquery$1 = [
	ev("ready", "$(function () {})", "DOM이 준비되면 실행", { kw: [
		"ready",
		"로드",
		"시작",
		"init"
	] }),
	ev("on", ".on()", "이벤트 연결", { kw: [
		"이벤트",
		"click",
		"바인딩"
	] }),
	ev("delegate", ".on(event, selector, fn)", "이벤트 위임", { kw: [
		"위임",
		"동적",
		"ajax 후",
		"delegate"
	] }),
	ev("off", ".off()", "이벤트 해제", { kw: [
		"해제",
		"네임스페이스",
		"namespace",
		"중복"
	] }),
	ev("one", ".one()", "한 번만 실행되는 이벤트", { kw: ["한 번만", "once"] }),
	ev("trigger", ".trigger()", "이벤트 실행", { kw: [
		"실행",
		"강제",
		"focus"
	] }),
	tr$1("find", ".find()", "자손 찾기", { kw: [
		"찾기",
		"자식",
		"하위"
	] }),
	tr$1("closest", ".closest()", "가장 가까운 조상 찾기 (자신 포함)", { kw: [
		"부모",
		"조상",
		"상위"
	] }),
	tr$1("parent", ".parent() · .parents()", "부모, 모든 조상", { kw: ["부모", "상위"] }),
	tr$1("siblings", ".siblings()", "형제 요소", { kw: [
		"형제",
		"나머지",
		"다른 탭"
	] }),
	tr$1("eq", ".eq()", "n번째 요소 (0부터)", { kw: [
		"번째",
		"순서",
		"index"
	] }),
	tr$1("index", ".index()", "형제 중 몇 번째인지", { kw: [
		"순서",
		"인덱스",
		"몇 번째"
	] }),
	tr$1("filter", ".filter() · .not()", "조건에 맞는 요소, 제외한 요소", { kw: ["거르기", "제외"] }),
	tr$1("each", ".each()", "하나씩 반복", { kw: [
		"반복",
		"forEach",
		"루프"
	] }),
	tr$1("is", ".is()", "조건에 맞는지 확인", { kw: [
		"확인",
		"체크",
		"visible"
	] }),
	tr$1("length", ".length", "요소 개수", { kw: [
		"개수",
		"있는지",
		"존재"
	] }),
	at("class", ".addClass() · .removeClass()", "클래스 추가, 제거", { kw: ["클래스", "class"] }),
	at("toggle-class", ".toggleClass()", "클래스 추가 또는 제거", {
		note: "4에서는 클래스 이름 필수",
		kw: ["토글", "active"]
	}),
	at("has-class", ".hasClass()", "클래스가 있는지 확인", { kw: ["확인", "클래스"] }),
	at("attr", ".attr()", "속성 읽기, 쓰기", {
		note: "checked, disabled는 .prop() 사용",
		kw: [
			"속성",
			"aria",
			"웹접근성"
		]
	}),
	at("prop", ".prop()", "checked, disabled 같은 상태 값", { kw: [
		"checked",
		"disabled",
		"hidden",
		"체크박스"
	] }),
	at("data", ".data()", "data-* 값 읽기", {
		note: "처음 읽은 값이 저장되어 속성을 바꿔도 반영 안 됨",
		kw: ["data 속성", "데이터"]
	}),
	at("val", ".val() · .text() · .html()", "입력값, 텍스트, HTML", { kw: [
		"값",
		"input",
		"텍스트",
		"내용"
	] }),
	fx("slide", ".slideToggle() · .slideUp() · .slideDown()", "높이로 펼치기, 접기", { kw: [
		"아코디언",
		"accordion",
		"faq",
		"접기",
		"펼치기"
	] }),
	fx("fade", ".fadeIn() · .fadeOut()", "서서히 나타내기, 숨기기", { kw: [
		"페이드",
		"fade",
		"숨기기"
	] }),
	fx("stop", ".stop()", "애니메이션 멈추기", { kw: [
		"연타",
		"쌓임",
		"멈춤"
	] }),
	fx("animate", ".animate()", "CSS 애니메이션", { kw: ["애니메이션", "스크롤 이동"] }),
	sz("scroll-top", ".scrollTop()", "스크롤 위치", { kw: [
		"스크롤",
		"scroll",
		"헤더",
		"top"
	] }),
	sz("offset", ".offset()", "문서 기준 위치", { kw: ["위치", "좌표"] }),
	sz("position", ".position()", "부모 기준 위치", { kw: ["위치", "상대 위치"] }),
	sz("outer", ".outerHeight() · .outerWidth()", "padding, border를 포함한 크기", {
		note: "true를 넘기면 margin 포함",
		kw: [
			"높이",
			"너비",
			"크기",
			"margin"
		]
	}),
	sz("size", ".width() · .height()", "내용 크기", { kw: [
		"너비",
		"높이",
		"크기"
	] }),
	ev("arrow-this", "(e) => {} 핸들러", "화살표 함수 핸들러", {
		note: "this 대신 e.currentTarget 사용",
		kw: [
			"화살표 함수",
			"arrow function",
			"this",
			"currentTarget",
			"bind"
		]
	}),
	tr$1("each-arrow", ".each((i, el) => {})", "화살표 함수로 반복", {
		note: "this 대신 두 번째 인자 사용",
		kw: [
			"each",
			"화살표 함수",
			"this",
			"반복"
		]
	}),
	tr$1("iterate", "for (const el of $items) · [...$items]", "배열처럼 반복", { kw: [
		"for of",
		"배열",
		"toArray",
		"spread"
	] }),
	etc("await-ajax", "await $.ajax()", "await로 응답 받기", { kw: [
		"async",
		"await",
		"promise",
		"ajax",
		"비동기"
	] }),
	ev("passive", "addEventListener(\"scroll\", fn, { passive: true })", "스크롤, 터치 성능 개선", {
		note: ".on()은 passive 미지원",
		kw: [
			"passive",
			"스크롤 성능",
			"touchmove",
			"바닐라"
		]
	}),
	etc("import", "import $ from \"jquery\"", "npm에서 불러오기", { kw: [
		"import",
		"npm",
		"vite",
		"모듈",
		"esm"
	] })
];
// ../src/data/react.ts
var REF = "https://react.dev/reference/react/";
var DOM = "https://react.dev/reference/react-dom/";
var COMMON = `${DOM}components/common`;
var BLOG_19 = "https://react.dev/blog/2024/12/05/react-19";
var SINCE = {
	portal: "16.0.0",
	fragment: "16.2.0",
	"strict-mode": "16.3.0",
	"create-context": "16.3.0",
	memo: "16.6.0",
	lazy: "16.6.0",
	suspense: "16.6.0",
	"use-state": "16.8.0",
	"use-reducer": "16.8.0",
	"use-ref": "16.8.0",
	"use-context": "16.8.0",
	"use-effect": "16.8.0",
	"use-layout-effect": "16.8.0",
	"use-memo": "16.8.0",
	"use-callback": "16.8.0",
	"use-id": "18.0.0",
	"use-transition": "18.0.0",
	"use-deferred-value": "18.0.0",
	"create-root": "18.0.0",
	use: "19.0.0",
	"use-action-state": "19.0.0",
	"use-optimistic": "19.0.0",
	"use-form-status": "19.0.0",
	"form-action": "19.0.0",
	"ref-prop": "19.0.0",
	"context-provider": "19.0.0",
	metadata: "19.0.0"
};
var make = (group) => (id, name, title, o = {}) => ({
	kind: "option",
	verified: true,
	category: "react",
	id: `react-${id}`,
	name,
	title,
	type: o.type ?? "method",
	since: SINCE[id],
	note: o.note,
	keywords: [
		"react",
		"리액트",
		...o.kw ?? []
	],
	group,
	library: {
		name: "react",
		versionRange: ">=19 <20"
	},
	docsUrl: o.docs ?? `${REF}${name}`
});
var st = make("Hooks");
var ef = make("Effect");
var pf = make("성능");
var form = make("폼");
var api = make("컴포넌트, API");
var jsx = make("JSX");
var react$1 = [
	st("use-state", "useState", "상태 만들기", {
		note: "객체와 배열은 새로 만들어서 전달",
		kw: [
			"state",
			"상태",
			"hook",
			"훅"
		]
	}),
	st("use-reducer", "useReducer", "여러 상태를 함께 관리", { kw: [
		"reducer",
		"dispatch",
		"상태 관리",
		"hook"
	] }),
	st("use-ref", "useRef", "렌더링과 무관한 값, DOM 참조", { kw: [
		"ref",
		"dom",
		"참조",
		"querySelector",
		"hook"
	] }),
	st("use-context", "useContext", "Context 값 읽기", { kw: [
		"context",
		"전역",
		"prop drilling",
		"hook"
	] }),
	st("use-id", "useId", "고유 id 만들기", {
		note: "목록의 key로 사용 금지",
		kw: [
			"id",
			"label",
			"접근성",
			"aria",
			"hook"
		]
	}),
	ef("use-effect", "useEffect", "렌더링 후 실행", {
		note: "정리할 작업은 함수로 반환",
		kw: [
			"effect",
			"마운트",
			"mount",
			"cleanup",
			"정리",
			"의존성 배열",
			"hook"
		]
	}),
	ef("use-layout-effect", "useLayoutEffect", "화면에 그리기 전에 실행", { kw: [
		"layout",
		"깜빡임",
		"크기 측정",
		"hook"
	] }),
	pf("use-memo", "useMemo", "계산 결과 저장", { kw: [
		"memo",
		"메모이제이션",
		"캐시",
		"최적화",
		"hook"
	] }),
	pf("use-callback", "useCallback", "함수 저장", { kw: [
		"callback",
		"함수",
		"최적화",
		"hook"
	] }),
	pf("memo", "memo", "props가 같으면 다시 렌더링하지 않기", { kw: [
		"memo",
		"리렌더링",
		"최적화",
		"React.memo"
	] }),
	pf("use-transition", "useTransition", "급하지 않은 업데이트 미루기", { kw: [
		"transition",
		"startTransition",
		"로딩",
		"pending",
		"hook"
	] }),
	pf("use-deferred-value", "useDeferredValue", "값을 늦게 반영하기", { kw: [
		"deferred",
		"검색",
		"디바운스",
		"debounce",
		"hook"
	] }),
	st("use", "use", "Promise, Context 읽기", { kw: [
		"use",
		"promise",
		"비동기",
		"data fetching",
		"react 19"
	] }),
	form("use-action-state", "useActionState", "폼 결과와 대기 상태", { kw: [
		"action",
		"form",
		"폼",
		"제출",
		"pending",
		"react 19"
	] }),
	form("use-optimistic", "useOptimistic", "응답 전에 화면 먼저 변경", { kw: [
		"optimistic",
		"낙관적 업데이트",
		"좋아요",
		"react 19"
	] }),
	form("use-form-status", "useFormStatus", "부모 폼의 제출 상태", {
		note: "form 안의 자식 컴포넌트에서만 동작",
		kw: [
			"form",
			"폼",
			"submit",
			"pending",
			"react 19"
		],
		docs: `${DOM}hooks/useFormStatus`
	}),
	form("form-action", "<form action={fn}>", "함수로 폼 제출 처리", {
		type: "JSX 속성",
		kw: [
			"form action",
			"formdata",
			"submit",
			"폼 제출",
			"react 19"
		],
		docs: `${DOM}components/form`
	}),
	api("ref-prop", "ref", "ref를 props로 받기", {
		type: "props",
		note: "19 전에는 forwardRef 필요",
		kw: [
			"forwardRef",
			"ref",
			"props",
			"react 19"
		],
		docs: BLOG_19
	}),
	api("context-provider", "<Context value={…}>", "Context 값 전달", {
		type: "JSX 문법",
		note: "19 전에는 Context.Provider",
		kw: [
			"provider",
			"context",
			"react 19"
		],
		docs: BLOG_19
	}),
	api("metadata", "<title> · <meta>", "문서 제목, 메타 태그", {
		type: "JSX 문법",
		kw: [
			"title",
			"meta",
			"head",
			"seo",
			"react 19"
		],
		docs: `${DOM}components/title`
	}),
	api("create-root", "createRoot", "앱 시작", {
		kw: [
			"render",
			"root",
			"시작",
			"main"
		],
		docs: `${DOM}client/createRoot`
	}),
	api("create-context", "createContext", "Context 만들기", { kw: ["context", "전역 상태"] }),
	api("fragment", "<>…</>", "태그 없이 묶기", {
		type: "JSX 문법",
		note: "key가 필요하면 `<Fragment key={id}>`",
		kw: [
			"fragment",
			"프래그먼트",
			"빈 태그",
			"wrapper"
		],
		docs: `${REF}Fragment`
	}),
	api("lazy", "lazy", "필요할 때 컴포넌트 불러오기", { kw: [
		"lazy",
		"code splitting",
		"코드 분할",
		"dynamic import"
	] }),
	api("suspense", "<Suspense fallback={…}>", "불러오는 동안 보여 줄 화면", {
		type: "JSX 문법",
		kw: [
			"suspense",
			"로딩",
			"fallback",
			"스켈레톤"
		],
		docs: `${REF}Suspense`
	}),
	api("portal", "createPortal", "다른 DOM 위치에 렌더링", {
		kw: [
			"portal",
			"모달",
			"modal",
			"토스트",
			"z-index"
		],
		docs: `${DOM}createPortal`
	}),
	api("strict-mode", "<StrictMode>", "개발 중 문제 확인", {
		type: "JSX 문법",
		note: "개발 중에는 Effect가 두 번 실행됨",
		kw: [
			"strict",
			"두 번 실행",
			"두번 렌더링",
			"개발 모드"
		],
		docs: `${REF}StrictMode`
	}),
	jsx("class-name", "className", "HTML의 class", {
		type: "JSX 속성",
		kw: ["class", "클래스"],
		docs: COMMON
	}),
	jsx("html-for", "htmlFor", "label의 for", {
		type: "JSX 속성",
		kw: [
			"for",
			"label",
			"레이블"
		],
		docs: COMMON
	}),
	jsx("style", "style={{ }}", "인라인 스타일", {
		type: "JSX 속성",
		kw: [
			"style",
			"inline style",
			"인라인 스타일",
			"css"
		],
		docs: COMMON
	}),
	jsx("on-click", "onClick={fn}", "이벤트 연결", {
		type: "JSX 속성",
		note: "`handle()`이 아니라 `handle` 전달",
		kw: [
			"event",
			"이벤트",
			"click",
			"onchange",
			"핸들러"
		],
		docs: "https://react.dev/learn/responding-to-events"
	}),
	jsx("tab-index", "tabIndex", "HTML의 tabindex", {
		type: "JSX 속성",
		kw: [
			"tabindex",
			"aria",
			"data",
			"접근성"
		],
		docs: COMMON
	}),
	jsx("value", "value · defaultValue", "입력값", {
		type: "JSX 속성",
		note: "value에는 onChange 필요",
		kw: [
			"input",
			"controlled",
			"uncontrolled",
			"제어 컴포넌트",
			"입력"
		],
		docs: `${DOM}components/input`
	}),
	jsx("key", "key", "목록 항목 구분", {
		type: "JSX 속성",
		note: "배열 index 대신 고유 id 사용",
		kw: [
			"key",
			"map",
			"목록",
			"리스트",
			"반복"
		],
		docs: "https://react.dev/learn/rendering-lists"
	}),
	jsx("and", "{cond && <A />}", "조건부 렌더링", {
		type: "JSX 문법",
		note: "0은 화면에 표시됨. `{count > 0 && …}` 사용",
		kw: [
			"조건",
			"if",
			"삼항",
			"conditional",
			"&&"
		],
		docs: "https://react.dev/learn/conditional-rendering"
	}),
	jsx("self-closing", "<img />", "빈 태그 닫기", {
		type: "JSX 문법",
		kw: [
			"self closing",
			"닫는 태그",
			"br",
			"input"
		],
		docs: "https://react.dev/learn/writing-markup-with-jsx"
	}),
	jsx("inner-html", "dangerouslySetInnerHTML", "HTML 문자열 넣기", {
		type: "JSX 속성",
		note: "사용자 입력에는 사용 금지 (XSS)",
		kw: [
			"innerHTML",
			"html 문자열",
			"xss",
			"에디터 내용"
		],
		docs: COMMON
	})
];
// ../src/data/index.ts
var allItems = [
	...editor,
	...figma,
	...devtools,
	...excel,
	...powerpoint,
	...word,
	...hangul,
	...emmet,
	...swiper$2,
	...gsap$1,
	...lenis$1,
	...scss,
	...javascript,
	...jquery$1,
	...react$1
];
// src/context.ts
var CALLS = [
	[/\bnew\s+Swiper\s*$/, "swiper"],
	[/\bnew\s+Lenis\s*$/, "lenis"],
	[/\bScrollTrigger\s*\.\s*create\s*$/, "gsap.scrollTrigger"],
	[/[\w$)]\s*\.\s*(?:to|from|fromTo)\s*$/, "gsap"],
	[/\bgsap\s*\.\s*set\s*$/, "gsap"],
	[/[\w$)]\s*\.\s*stagger(?:To|From|FromTo)\s*$/, "gsap"],
	[/\bnew\s+Tween(?:Max|Lite)\s*$/, "gsap"]
];
var NESTED = { "gsap.scrollTrigger": "gsap.scrollTrigger" };
var keyBefore = (before) => /(?:^|[{,\s])(?:["']([^"']+)["']|([\w$]+))\s*:\s*$/.exec(before)?.slice(1).find(Boolean);
var WINDOW = 200;
function scopeOf$1(text, stack, idx, known) {
	const open = stack[idx];
	if (open.ch !== "{") return void 0;
	const key = keyBefore(text.slice(Math.max(0, open.at - WINDOW), open.at));
	if (key !== void 0) {
		if (idx === 0 || stack[idx - 1].ch !== "{") return void 0;
		const parent = scopeOf$1(text, stack, idx - 1, known);
		if (!parent) return void 0;
		if (parent === "swiper.breakpoints") return "swiper";
		const nested = NESTED[`${parent}.${key}`] ?? `${parent}.${key}`;
		return known(nested) || nested === "swiper.breakpoints" ? nested : void 0;
	}
	if (idx === 0 || stack[idx - 1].ch !== "(") return void 0;
	const callee = text.slice(Math.max(0, stack[idx - 1].at - WINDOW), stack[idx - 1].at);
	return CALLS.find(([re]) => re.test(callee))?.[1];
}
/** 주석, 문자열을 공백으로 바꿈 (위치 유지) */
function mask(text, keepStrings = false) {
	const out = text.split("");
	const blank = (from, to) => {
		for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
	};
	for (let i = 0; i < text.length; i++) {
		const c = text[i];
		if (c === "/" && text[i + 1] === "/") {
			const end = text.indexOf("\n", i);
			const to = end < 0 ? text.length : end;
			blank(i, to);
			i = to;
		} else if (c === "/" && text[i + 1] === "*") {
			const end = text.indexOf("*/", i + 2);
			const to = end < 0 ? text.length : end + 2;
			blank(i, to);
			i = to - 1;
		} else if (c === "\"" || c === "'" || c === "`") {
			let j = i + 1;
			while (j < text.length && text[j] !== c) {
				if (text[j] === "\\") j++;
				else if (text[j] === "\n" && c !== "`") break;
				j++;
			}
			if (!keepStrings) blank(i + 1, Math.min(j, text.length));
			i = j;
		}
	}
	return out.join("");
}
function scanObjects(masked, known) {
	const stack = [];
	const objs = [];
	const result = [];
	for (let i = 0; i < masked.length; i++) {
		const c = masked[i];
		if (c === "{" || c === "(" || c === "[") {
			stack.push({
				ch: c,
				at: i
			});
			const scope = c === "{" ? scopeOf$1(masked, stack, stack.length - 1, known) : void 0;
			const obj = scope && scope !== "swiper.breakpoints" ? {
				scope,
				keys: []
			} : void 0;
			objs.push(obj);
			if (obj) result.push(obj);
		} else if (c === "}" || c === ")" || c === "]") {
			stack.pop();
			objs.pop();
		} else if (/[A-Za-z_$]/.test(c) && !/[\w$.]/.test(masked[i - 1] ?? "")) {
			const name = /^[A-Za-z_$][\w$]*/.exec(masked.slice(i, i + 80))[0];
			const obj = objs[objs.length - 1];
			if (obj && /^\s*:/.test(masked.slice(i + name.length, i + name.length + 40)) && /[{,]\s*$/.test(masked.slice(Math.max(0, i - 40), i))) obj.keys.push({
				name,
				start: i,
				end: i + name.length
			});
			i += name.length - 1;
		}
	}
	return result;
}
// src/options.ts
var NOT_OPTION = /* @__PURE__ */ new Set([
	"method",
	"hook",
	"event",
	"plugin",
	"info",
	"component"
]);
var INSTANCE = /* @__PURE__ */ new Set([
	"swiper",
	"lenis",
	"tl",
	"gsap"
]);
var PIECE = /^([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?(?:\s*:.*)?$/;
function scopeOf(item, parent) {
	if (item.category === "swiper") return parent ? `swiper.${parent}` : "swiper";
	if (item.category === "gsap" && !parent) return item.group === "ScrollTrigger" ? "gsap.scrollTrigger" : "gsap";
	if (item.category === "lenis" && !parent) return "lenis";
}
function entriesOf(item) {
	if (item.type !== void 0 && NOT_OPTION.has(item.type)) return [];
	const pieces = item.name.split(" · ");
	const types = item.type?.split(" · ");
	const typeAt = (i) => types && types.length === pieces.length ? types[i] : item.type;
	let prefix;
	const out = [];
	pieces.forEach((piece, i) => {
		const m = PIECE.exec(piece.trim());
		if (!m) return;
		const [parent, key] = m[2] ? [m[1], m[2]] : [i > 0 ? prefix : void 0, m[1]];
		if (i === 0) prefix = m[2] ? m[1] : void 0;
		if (parent && INSTANCE.has(parent)) return;
		const scope = scopeOf(item, parent);
		if (!scope) return;
		out.push({
			scope,
			key,
			item,
			type: typeAt(i),
			def: pieces.length === 1 ? item.default : void 0
		});
	});
	return out;
}
var OPTION_SCOPES = /* @__PURE__ */ new Map();
for (const item of allItems) {
	if (item.kind !== "option") continue;
	for (const e of entriesOf(item)) {
		const list = OPTION_SCOPES.get(e.scope) ?? [];
		if (!list.some((x) => x.key === e.key)) list.push(e);
		OPTION_SCOPES.set(e.scope, list);
	}
}
// ../src/data/legacy-en.ts
var callbackScope = (key) => `Use callbackScope, or .bind() the function, instead of ${key}`;
var LEGACY_EN = {
	"gsap-tweenmax-call": "Use gsap instead of TweenMax or TweenLite",
	"gsap-timeline-new": "Use gsap.timeline() instead of new TimelineMax()",
	"gsap-old-class": "Use gsap or gsap.timeline() instead of legacy classes such as TweenMax and TimelineMax",
	"gsap-ease": "Use a string such as \"power3.inOut\" instead of Power3.easeInOut",
	"gsap-ease-linear": "Use \"none\" instead of Linear.easeNone",
	"gsap-stagger-methods": "Use the tween's stagger property. The old methods return a timeline, not an array",
	"gsap-cycle": "Use gsap.utils.wrap() instead of cycle",
	"gsap-classname": "className can no longer be animated. Animate the properties directly, or call classList.add() in onComplete",
	"gsap-onStartScope": callbackScope("onStartScope"),
	"gsap-onUpdateScope": callbackScope("onUpdateScope"),
	"gsap-onCompleteScope": callbackScope("onCompleteScope"),
	"gsap-onReverseCompleteScope": callbackScope("onReverseCompleteScope"),
	"gsap-throwprops": "ThrowPropsPlugin is called InertiaPlugin since {v}",
	"gsap-bezier-plugin": "Use MotionPathPlugin instead of BezierPlugin",
	"gsap-bezier-key": "Use motionPath (MotionPathPlugin) instead of bezier",
	"gsap-add-callback": "Use .call() instead of timeline.addCallback(). The argument order is different",
	"gsap-gstransform": "Use gsap.getProperty() instead of _gsTransform",
	"gsap-ticker-events": "Use gsap.ticker.add(fn) and remove(fn) instead of ticker.addEventListener(). useRAF() has no replacement",
	"gsap-global-controls": "Use pause(), resume(), clear() or timeScale() on gsap.globalTimeline instead of pauseAll(), killAll() and similar",
	"gsap-static-defaults": "defaultEase and defaultOverwrite are silently ignored. Use gsap.defaults({ … })",
	"gsap-static-config": "Use gsap.config({ autoSleep, force3D, units }) instead of autoSleep, defaultForce3D and suffixMap",
	"gsap-selector": "Use document.querySelectorAll() instead of TweenLite.selector",
	"gsap-color-props": "Drop colorProps and animate the color properties directly",
	"gsap-skew-type": "Use the official compensatedSkew helper function instead of skewType",
	"gsap-on-overwrite": "Use onInterrupt instead of onOverwrite. It also fires when kill() stops the tween",
	"gsap-overwrite-mode": "Since {v}, overwrite only accepts \"auto\", true or false",
	"gsap-self-param": "Use this inside the callback instead of \"{self}\". In arrow functions, this is not the tween",
	"gsap-splittext-line-threshold": "Drop lineThreshold. Lines are detected differently now, so you don't need it",
	"gsap-splittext-position": "position: \"absolute\" is not supported anymore. Animate x and y instead of top and left",
	"gsap-splittext-special-chars": "Since {v}, specialChars can't be a function. Pass an array of characters",
	"gsap-yoyo-ease": "Use easeReverse instead of yoyoEase",
	"swiper-watch-visibility": "Use watchSlidesProgress instead of watchSlidesVisibility",
	"swiper-slides-per-column": "Use grid: { rows } with the Grid module instead of slidesPerColumn",
	"swiper-lazy": "Add loading=\"lazy\" to the images instead of using the lazy option",
	"swiper-modules-import": "Since {v}, modules must be imported from \"swiper/modules\"",
	"swiper-looped-slides": "Drop loopedSlides. If the loop misbehaves without it, try loopAdditionalSlides",
	"swiper-container-class": "Since {v}, the outer class is swiper, not swiper-container",
	"swiper-scss-import": "Import swiper/css instead of swiper/scss",
	"lenis-package": "Since {v}, the package is called \"lenis\". Install and import it under that name",
	"lenis-react-package": "Since {v}, import from \"lenis/react\"",
	"lenis-wheel-events-target": "Use eventsTarget instead of wheelEventsTarget",
	"lenis-naive-dimensions": "Since {v}, this option is called naiveDimensions",
	"jquery-bind": "Use .on() instead of .bind()",
	"jquery-unbind": "Use .off() instead of .unbind()",
	"jquery-delegate": "Use .on() instead of .delegate(). The arguments are events, selector, handler",
	"jquery-undelegate": "Use .off() instead of .undelegate()",
	"jquery-live": "Use .on() and .off() instead of .live() and .die()",
	"jquery-and-self": "Use .addBack() instead of .andSelf()",
	"jquery-size": "Use .length instead of .size()",
	"jquery-ajax-success": "Use .done(), .fail() and .always() instead of .success(), .error() and .complete() after $.ajax() (the success option still works)",
	"jquery-remove-attr-checked": "Since {v}, this no longer unchecks or deselects the element. Use .prop(\"checked\", false)",
	"jquery-ready-event": "Since {v}, the \"ready\" event silently never fires. Use $(handler)",
	"jquery-hash-selector": "Since {v}, $(\"#\") throws an error and stops the script. Use $() for an empty set",
	"jquery-browser": "Check for the feature itself instead of $.browser (e.g. \"IntersectionObserver\" in window)",
	"jquery-toggle-functions": "Use .on(\"click\") and keep your own state instead of .toggle(fn, fn)",
	"jquery-hover-event": "Use \"mouseenter mouseleave\" instead of the \"hover\" event name",
	"react-node-stream": "Use renderToPipeableStream() instead of renderToNodeStream()",
	"react-shallow-renderer": "Import it from the react-shallow-renderer package. The React team recommends moving to React Testing Library",
	"sass-map-keys": "Use map.keys() instead of the global map-keys() (needs @use \"sass:map\")",
	"sass-map-values": "Use map.values() instead of the global map-values() (needs @use \"sass:map\")",
	"sass-map-remove": "Use map.remove() instead of the global map-remove() (needs @use \"sass:map\")",
	"sass-slash-div": "Use math.div() instead of /. Since Sass 2, / is printed as is instead of dividing",
	"sass-if-function": "Use the CSS syntax if(sass($condition): a; else: b), or @if, instead of if($condition, a, b)",
	"sass-feature-exists": "Drop feature-exists() and use the feature directly",
	"swiper-framework-import": "Use Swiper Element (swiper/element) instead of the Angular, Svelte and Solid components",
	"jquery-load-shorthand": "Use .on(\"load\", handler) instead of the event shorthand",
	"jquery-event-shorthand": "Use .on(\"click\", handler) instead of shorthands such as .click(handler)",
	"jquery-hover": "Use .on(\"mouseenter\", …).on(\"mouseleave\", …) instead of .hover()",
	"jquery-is-array": "Use Array.isArray() instead of $.isArray()",
	"jquery-parse-json": "Use JSON.parse() instead of $.parseJSON()",
	"jquery-now": "Use Date.now() instead of $.now()",
	"jquery-trim": "Use the string's own .trim() instead of $.trim()",
	"jquery-is-function": "Use typeof x === \"function\" instead of $.isFunction(x)",
	"jquery-proxy": "Use the function's own .bind() instead of $.proxy()",
	"jquery-unique": "Use $.uniqueSort() instead of $.unique()",
	"jquery-is-numeric": "Use Number.isFinite() or your own check instead of $.isNumeric()",
	"jquery-is-window": "Use obj != null && obj === obj.window instead of $.isWindow(obj)",
	"jquery-type": "Use typeof, Array.isArray() or instanceof instead of $.type()",
	"jquery-node-name": "Use element.nodeName.toLowerCase() instead of $.nodeName()",
	"jquery-camel-case": "$.camelCase() was an undocumented internal function and has no replacement",
	"jquery-css-props": "Drop $.cssProps. Supported browsers don't need prefixes",
	"jquery-fx-interval": "Drop $.fx.interval. It isn't needed anymore",
	"jquery-toggle-class-boolean": "Since {v}, .toggleClass() needs the class names to toggle",
	"jquery-position-selector": "Use the .eq() or .first() methods instead of selectors such as :eq() and :first",
	"react-dom-render": "Use createRoot(el).render(<App />) from react-dom/client instead of ReactDOM.render()",
	"react-dom-render-import": "Use createRoot or hydrateRoot from react-dom/client instead of render or hydrate",
	"react-dom-hydrate": "Use hydrateRoot() from react-dom/client instead of ReactDOM.hydrate()",
	"react-unmount": "Use root.unmount() instead of unmountComponentAtNode()",
	"react-find-dom-node": "Use a ref (useRef) instead of findDOMNode()",
	"react-prop-types": "{v} silently ignores propTypes. Use TypeScript types",
	"react-default-props": "{v} ignores defaultProps on function components. Use default parameters, such as { size = 16 }",
	"react-legacy-context": "Use createContext() instead of contextTypes and getChildContext()",
	"react-string-ref": "Use useRef() or a ref callback instead of a string ref",
	"react-create-factory": "Use JSX instead of createFactory",
	"react-test-utils": "Import act from \"react\", not \"react-dom/test-utils\"",
	"react-forward-ref": "You don't need forwardRef in {v}. Accept ref as a prop",
	"sass-import": "Use @use or @forward instead of @import. It will be removed in Dart Sass 3",
	"sass-map-get": "Use map.get() instead of the global map-get() (requires @use \"sass:map\")",
	"sass-map-merge": "Use map.merge() instead of the global map-merge() (requires @use \"sass:map\")",
	"sass-map-has-key": "Use map.has-key() instead of the global map-has-key() (requires @use \"sass:map\")",
	"sass-color-channel": "Use color.channel($color, \"red\") instead of functions such as red() and hue()",
	"sass-elseif": "@elseif stopped working in Sass 2. Write @else if, with a space",
	"sass-color-functions": "Use color.scale() or color.adjust() instead of functions such as darken() and lighten()",
	"tailwind-opacity": "Put the opacity on the color, such as bg-black/50, instead of using bg-opacity-50",
	"tailwind-transition-transform": "Since {v}, listing only transform no longer transitions scale, rotate or translate. List them too, such as transition-[opacity,scale]",
	"tailwind-transform-none": "Since {v}, transform-none no longer resets scale, rotate or translate. Use scale-none, rotate-none or translate-none",
	"tailwind-apply-reference": "Since {v}, @apply in CSS modules and Vue or Svelte <style> blocks needs @reference \"path/to/main.css\". The build fails without it",
	"tailwind-sass": "Since {v}, Tailwind can't be used with Sass, Less or Stylus. Move the Tailwind parts to a .css file",
	"tailwind-config-options": "Since {v}, corePlugins, safelist and separator don't work in the config. Set the safelist with @source inline() in CSS",
	"tailwind-resolve-config": "Use CSS variables such as var(--color-blue-500), or getComputedStyle(), instead of resolveConfig",
	"tailwind-assembled-class": "Since {v}, shadow, blur and rounded sizes moved by one step (sm is now xs, the bare name is now sm). The official tool can't rename class names built at runtime, so fix these by hand",
	"tailwind-hidden-display": "Since {v}, the hidden attribute wins over classes such as flex and block. Remove it if the element should be visible",
	"next-sync-params": "Since {v}, params and searchParams are promises. Without await you get undefined. In client components, read them with use()",
	"next-sync-request-api": "Since {v}, cookies(), headers() and draftMode() return promises. Without await they throw at runtime",
	"next-image-quality": "Since {v}, image requests fail with a 400 error for values missing from images.qualities. Add this value in next.config. The default is [75]"
};
// ../src/lib/legacyText.ts
var LABEL = {
	swiper: "Swiper",
	gsap: "GSAP",
	lenis: "Lenis",
	jquery: "jQuery",
	sass: "Sass",
	react: "React",
	tailwind: "Tailwind CSS",
	next: "Next.js"
};
/** "3.0" → "3", "1.80.0" → "1.80" */
var short = (v) => v.replace(/(?:\.0)+$/, "");
var named = (rule, since) => `${LABEL[rule.library]} ${short(since)}`;
var sentence = (s) => /[.?!]$/.test(s) ? s : `${s}.`;
var REASON = {
	ko: {
		removed: (v) => `${v}에서 삭제됐습니다.`,
		deprecated: (v) => `${v}부터 사용을 권장하지 않습니다.`,
		legacy: (v) => `${v}부터는 옛 문법입니다.`
	},
	en: {
		removed: (v) => `Removed in ${v}.`,
		deprecated: (v) => `Deprecated since ${v}.`,
		legacy: (v) => `This is legacy syntax since ${v}.`
	}
};
var raw = (rule, lang) => lang === "en" ? LEGACY_EN[rule.id] : rule.message;
var legacyAdvice = (rule, since, lang) => sentence(raw(rule, lang).replace("{v}", named(rule, since)));
function legacyText(rule, { status, since }, lang) {
	const advice = legacyAdvice(rule, since, lang);
	return rule.hasReason || raw(rule, lang).includes("{v}") ? advice : `${advice} ${REASON[lang][status](named(rule, since))}`;
}
// src/messages.ts
var lang = "ko";
var isEnglish = () => lang === "en";
var tr = (ko, en) => lang === "en" ? en : ko;
// src/reactFix.ts
/** 객체, 배열은 렌더마다 새로 만들어져 제외 */
var LITERAL = /^(?:"[^"\n]*"|'[^'\n]*'|-?\d+(?:\.\d+)?|true|false|null)$/;
function closing$1(src, open) {
	let depth = 0;
	for (let i = open; i < src.length; i++) if ("{[(".includes(src[i])) depth++;
	else if ("}])".includes(src[i]) && --depth === 0) return i;
	return -1;
}
function parts(masked, open, close) {
	const out = [];
	let start = open + 1;
	let depth = 0;
	for (let i = start; i <= close; i++) if (i === close || masked[i] === "," && depth === 0) {
		if (masked.slice(start, i).trim()) out.push({
			start,
			end: i
		});
		start = i + 1;
	} else if ("{[(".includes(masked[i])) depth++;
	else if ("}])".includes(masked[i])) depth--;
	return out;
}
function defaultPropsEdits(text, name) {
	const masked = mask(text);
	const assigns = [...masked.matchAll(new RegExp(String.raw`\b${name}\.defaultProps\b`, "g"))];
	const heads = [...masked.matchAll(new RegExp(String.raw`(?:\bfunction\s+${name}|\bconst\s+${name}\s*=)\s*\(\s*\{`, "g"))];
	if (assigns.length !== 1 || heads.length !== 1) return void 0;
	const at = assigns[0].index;
	const lineStart = text.lastIndexOf("\n", at - 1) + 1;
	const open = /^\.defaultProps\s*=\s*\{/.exec(masked.slice(at + name.length));
	if (text.slice(lineStart, at).trim() || !open) return void 0;
	const bodyOpen = at + name.length + open[0].length - 1;
	const bodyClose = closing$1(masked, bodyOpen);
	const rest = /^[ \t]*;?[ \t]*(?:\r?\n|$)/.exec(text.slice(bodyClose + 1));
	if (bodyClose < 0 || !rest) return void 0;
	const patternOpen = heads[0].index + heads[0][0].length - 1;
	const patternClose = closing$1(masked, patternOpen);
	if (patternClose < 0) return void 0;
	const params = new Map(parts(masked, patternOpen, patternClose).map(({ start, end }) => [text.slice(start, end).trim(), start + text.slice(start, end).trimEnd().length]));
	const edits = [];
	for (const { start, end } of parts(masked, bodyOpen, bodyClose)) {
		const [, key, value] = /^\s*([A-Za-z_$][\w$]*)\s*:\s*([^]*?)\s*$/.exec(text.slice(start, end)) ?? [];
		const to = key && params.get(key);
		if (!to || !LITERAL.test(value)) return void 0;
		edits.push({
			start: to,
			end: to,
			text: ` = ${value}`
		});
	}
	if (!edits.length) return void 0;
	const blank = /\n(\r?\n)$/.exec(text.slice(0, lineStart))?.[1].length ?? 0;
	return [...edits, {
		start: lineStart - blank,
		end: bodyClose + 1 + rest[0].length,
		text: ""
	}].sort((a, b) => a.start - b.start);
}
// src/include.ts
var MAX_DEPTH = 3;
var MAX_FILES$1 = 40;
var MAX_UP$2 = 15;
var INCLUDE = /(?:<%@\s*include\s+file|<jsp:include\b[^>]*?\bpage|<c:import\b[^>]*?\burl)\s*=\s*(["'])([^"']+)\1/g;
var PHP_INCLUDE = /\b(?:include|require)(?:_once)?\b[^;'"\n]*(?:['"][A-Z_]+['"]\][^;'"\n]*)?(["'])([^"'\n]+)\1/g;
function includePaths(text) {
	const out = [];
	const php = [...text.matchAll(/<\?(?:php|=)?([\s\S]*?)(?:\?>|$)/g)].flatMap((b) => [...b[1].replace(/\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#).*$/gm, "").matchAll(PHP_INCLUDE)]);
	for (const m of [...text.replace(/<%--[\s\S]*?--%>/g, "").matchAll(INCLUDE), ...php]) {
		const path = m[2].split(/[?#]/)[0];
		if (path && !/<%|\$|:\/\//.test(path)) out.push(path);
	}
	return out;
}
async function includedTexts(fs, dir, text) {
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	const follow = async (from, source, depth) => {
		for (const path of includePaths(source)) {
			const parts = path.split("/").filter((p) => p && p !== ".");
			let d = from;
			for (let i = 0; d !== void 0 && i < MAX_UP$2 && out.length < MAX_FILES$1; i++, d = fs.parent(d)) {
				const at = fs.join(d, ...parts);
				const key = String(at);
				if (seen.has(key)) break;
				const found = await fs.readText(at);
				if (found === void 0) continue;
				seen.add(key);
				out.push(found);
				const up = fs.parent(at);
				if (depth < MAX_DEPTH && up !== void 0) await follow(up, found, depth + 1);
				break;
			}
		}
	};
	await follow(dir, text, 1);
	return out;
}
// src/vendor.ts
var MAJOR_ONLY = (major) => `${major}.999.999`;
var V = String.raw`v?(\d+(?:\.\d+){0,2})`;
/** jquery-ui-1.12.1 제외 */
var NAME_PATTERNS = [
	["jquery", new RegExp(String.raw`/libs/jquery/${V}/`, "i")],
	["gsap", new RegExp(String.raw`/libs/gsap/${V}/`, "i")],
	["swiper", new RegExp(String.raw`/libs/swiper/${V}/`, "i")],
	["jquery", new RegExp(String.raw`(?:^|[/@])jquery@${V}(?![\d.])`, "i")],
	["gsap", new RegExp(String.raw`(?:^|[/@])gsap@${V}(?![\d.])`, "i")],
	["swiper", new RegExp(String.raw`(?:^|[/@])swiper@${V}(?![\d.])`, "i")],
	["lenis", new RegExp(String.raw`(?:^|[/@])lenis@${V}(?![\d.])`, "i")],
	["jquery", new RegExp(String.raw`(?:^|/)jquery[-.]${V}(?:\.min|\.slim)*\.js`, "i")],
	["gsap", new RegExp(String.raw`(?:^|/)gsap[-.]${V}(?:\.min)?\.js`, "i")],
	["swiper", new RegExp(String.raw`(?:^|/)swiper(?:-bundle)?[-.]${V}(?:\.min)?\.js`, "i")]
];
function versionFromName(pathOrUrl) {
	const s = pathOrUrl.replace(/\\/g, "/").split(/[?#]/)[0];
	for (const [lib, re] of NAME_PATTERNS) {
		const v = re.exec(s)?.[1];
		if (v) return {
			lib,
			version: v.includes(".") ? v : MAJOR_ONLY(v)
		};
	}
}
var BANNERS = [
	["jquery", /\bjQuery (?:JavaScript Library )?v(\d+\.\d+\.\d+)\b/],
	["gsap", /\bGSAP (\d+\.\d+\.\d+)\b/],
	["swiper", /\bSwiper (\d+\.\d+\.\d+)\b/]
];
var GSAP2 = /\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b[\s\S]*?\bVERSION:\s*(\d+\.\d+\.\d+)|\bVERSION:\s*(\d+\.\d+\.\d+)[\s\S]*?\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/;
function versionFromBanner(head) {
	const comment = /^\s*\/\*[\s\S]*?\*\//.exec(head.slice(0, 2e3))?.[0];
	if (!comment) return void 0;
	for (const [lib, re] of BANNERS) {
		const v = re.exec(comment)?.[1];
		if (v) return {
			lib,
			version: v
		};
	}
	const m = GSAP2.exec(comment);
	if (m) return {
		lib: "gsap",
		version: m[1] ?? m[2]
	};
}
var isVendorCandidate = (name) => /\.js$/i.test(name) && /jquery|gsap|tween|swiper|lenis/i.test(name);
function scriptSrcsAt(markup) {
	return [...markup.matchAll(/<script\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/dgi)].map((m) => {
		const g = m[1] !== void 0 ? 1 : 2;
		const [start, end] = m.indices[g];
		return {
			src: m[g],
			start,
			end
		};
	});
}
var scriptSrcs = (markup) => scriptSrcsAt(markup).map((s) => s.src);
var isMinified = (text) => !/^﻿?\s*</.test(text) && text.length > 5e3 && text.length / text.split("\n").length > 500;
/** 저작권 표시만 있는 팀 파일 제외 */
function isExternalCode(text) {
	if (isMinified(text)) return true;
	const comment = /^﻿?\s*\/\*[\s\S]*?\*\//.exec(text.slice(0, 8e3))?.[0];
	if (!comment) return false;
	if (/^﻿?\s*\/\*!/.test(comment) && /\bv?\d+\.\d+\.\d+/.test(comment) && /https?:\/\/|\(c\)|Copyright/i.test(comment)) return true;
	if (/@license|Licensed under|MIT License|Apache License|BSD License|SPDX-License-Identifier|opensource\.org\/licenses|sheetjs\.com|\bSDK\b/i.test(comment)) return true;
	return /Ken Wheeler|bxSlider v\d|jQuery UI - v\d|Owl Carousel v\d|jQuery JavaScript Library v\d/i.test(comment);
}
/** swiper.js, gsap.js는 팀 코드에도 흔한 이름 */
var isLibraryFile = (path) => /(?:^|[\\/])(?:jquery(?:-\d[\d.]*)?|jquery-ui|jquery\.bxslider|owl\.carousel|swiper-bundle)(?:\.min)?\.js$/i.test(path);
var isThirdParty = (path, text, markup, vendorDirs) => isExternalCode(text) || isLibraryFile(path) || markup && isLibraryPage(path, vendorDirs);
function srcTail(src) {
	return src.split(/[?#]/)[0].replace(/\\/g, "/").replace(/<%[\s\S]*?%>|<[^>]*>|\$\{[^}]*\}|\{\{[^}]*\}\}/g, "").replace(/^[a-z]+:\/\/[^/]+/i, "").split("/").filter((p) => p && p !== "." && p !== "..").join("/").toLowerCase();
}
function isLibraryPage(path, vendorDirs) {
	const p = path.replace(/\\/g, "/").toLowerCase();
	const dir = p.slice(0, p.lastIndexOf("/"));
	if (vendorDirs.has(dir)) return true;
	const m = /\/(?:examples?|demos?|samples?|docs?)\//.exec(p);
	if (!m) return false;
	const above = p.slice(0, m.index);
	return LIB_DIR.test(above + "/") || [...vendorDirs].some((v) => above.startsWith(v));
}
var LIB_DIR = /\/(?:js|scripts?|libs?|vendors?|plugins?|components?|third[-_]?party|external|assets\/js)\//;
var vendorDirsOf = (vendors) => new Set([...vendors].map((v) => v.replace(/\\/g, "/").toLowerCase()).map((v) => v.slice(0, v.lastIndexOf("/"))));
var VENDOR_LIBS = [
	"jquery",
	"gsap",
	"swiper",
	"lenis"
];
var lower = (a, b) => !a || compareVersions(b.version, a.version) < 0 ? b : a;
function lowestPerLib(found) {
	const out = {};
	for (const f of found) out[f.lib] = lower(out[f.lib], f);
	return out;
}
/** 외부 예제 페이지 때문에 최저 버전 대신 최다 버전 사용 */
function pickVersions(evidence) {
	const out = {};
	for (const lib of VENDOR_LIBS) {
		const scripts = evidence.filter((e) => e.lib === lib && e.via === "script");
		if (scripts.length) {
			const count = /* @__PURE__ */ new Map();
			for (const e of scripts) {
				const c = count.get(e.version);
				count.set(e.version, {
					n: (c?.n ?? 0) + 1,
					e: c?.e ?? e
				});
			}
			out[lib] = [...count.values()].reduce((a, c) => c.n > a.n || c.n === a.n && compareVersions(c.e.version, a.e.version) < 0 ? c : a).e;
			continue;
		}
		const lowest = evidence.filter((e) => e.lib === lib).reduce(lower, void 0);
		if (lowest) out[lib] = lowest;
	}
	return out;
}
var keyOf$2 = (path) => "/" + path.replace(/\\/g, "/").toLowerCase();
function indexOf(input) {
	const pages = [];
	const includes = [];
	const scripts = [];
	for (const [path, text] of input.texts) {
		if (!input.isMarkup(path)) {
			scripts.push(path);
			continue;
		}
		pages.push([path, scriptSrcs(text)]);
		const paths = includePaths(text);
		if (paths.length) includes.push([path, paths]);
	}
	return {
		pages,
		includes,
		scripts,
		vendors: [...input.vendors].map(([p, f]) => [p, f ?? null]),
		roots: input.roots ?? []
	};
}
function versionsFromIndex(ix) {
	const vendors = new Map(ix.vendors.map(([p, f]) => [p, f ?? void 0]));
	const pages = new Map(ix.pages);
	const vendorKeys = [...vendors.keys()].map((path) => ({
		path,
		key: keyOf$2(path)
	}));
	const fileKeys = ix.scripts.map((path) => ({
		path,
		key: keyOf$2(path)
	}));
	const hitsByTail = (src, keys) => {
		const parts = srcTail(src).split("/");
		for (let i = 0; i <= parts.length - 2; i++) {
			const tail = "/" + parts.slice(i).join("/");
			const hits = keys.filter((k) => k.key.endsWith(tail));
			if (hits.length) return hits.map((h) => h.path);
		}
		return [];
	};
	const resolved = /* @__PURE__ */ new Map();
	const resolveSrc = (src) => {
		if (!resolved.has(src)) {
			const found = versionFromName(src) ?? Object.values(lowestPerLib(hitsByTail(src, vendorKeys).flatMap((p) => vendors.get(p) ?? [])))[0];
			resolved.set(src, found);
		}
		return resolved.get(src);
	};
	const targets = /* @__PURE__ */ new Map();
	const targetsOf = (src) => {
		let hits = targets.get(src);
		if (!hits) targets.set(src, hits = hitsByTail(src, fileKeys));
		return hits;
	};
	const evidence = [];
	const pageOwn = /* @__PURE__ */ new Map();
	const consumers = /* @__PURE__ */ new Map();
	for (const [path, srcs] of pages) {
		const own = [];
		for (const src of srcs) {
			const found = resolveSrc(src);
			if (found) {
				own.push(found);
				evidence.push({
					...found,
					via: "script",
					source: src
				});
			}
			for (const hit of targetsOf(src)) {
				const pagesOf = consumers.get(hit);
				if (pagesOf) pagesOf.push(path);
				else consumers.set(hit, [path]);
			}
		}
		pageOwn.set(path, own);
	}
	for (const [path, found] of vendors) if (found) evidence.push({
		...found,
		via: "file",
		source: path
	});
	const fallback = pickVersions(evidence);
	const base = Object.fromEntries(Object.values(fallback).map((e) => [e.lib, e.version]));
	const asMap = (found) => Object.fromEntries(Object.values(lowestPerLib(found)).map((f) => [f.lib, f.version]));
	const roots = ix.roots.map((r) => keyOf$2(r).replace(/\/$/, ""));
	const dirOf = (key) => key.slice(0, key.lastIndexOf("/"));
	const isRootOrAbove = (dir) => dir === "" || roots.some((r) => r === dir || r.startsWith(dir + "/"));
	const underDir = /* @__PURE__ */ new Map();
	for (const [path, found] of vendors) {
		if (!found) continue;
		for (let d = dirOf(keyOf$2(path)); !isRootOrAbove(d); d = dirOf(d)) underDir.set(d, [...underDir.get(d) ?? [], found]);
	}
	const loadedUnder = /* @__PURE__ */ new Map();
	for (const [path, own] of pageOwn) for (let d = dirOf(keyOf$2(path)); own.length && !isRootOrAbove(d); d = dirOf(d)) {
		const libs = loadedUnder.get(d) ?? /* @__PURE__ */ new Map();
		loadedUnder.set(d, libs);
		for (const { lib, version } of own) {
			const count = libs.get(lib) ?? /* @__PURE__ */ new Map();
			libs.set(lib, count.set(version, (count.get(version) ?? 0) + 1));
		}
	}
	const mostUsed = (count) => [...count].reduce((x, y) => y[1] > x[1] || y[1] === x[1] && compareVersions(y[0], x[0]) < 0 ? y : x)[0];
	const nearestFiles = (path) => {
		for (let d = dirOf(keyOf$2(path)); !isRootOrAbove(d); d = dirOf(d)) {
			const hit = underDir.get(d);
			if (hit) return asMap(hit);
		}
		return {};
	};
	const nearestPages = (path) => {
		const out = {};
		for (let d = dirOf(keyOf$2(path)); !isRootOrAbove(d); d = dirOf(d)) {
			const files = asMap(underDir.get(d) ?? []);
			const loaded = loadedUnder.get(d);
			for (const lib of VENDOR_LIBS) {
				const count = loaded?.get(lib);
				out[lib] ??= count ? mostUsed(count) : files[lib];
			}
		}
		return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
	};
	const pageKeys = [...pages.keys()].map((path) => ({
		path,
		key: keyOf$2(path)
	}));
	const sharedDirs = (x, y) => {
		const [p, q] = [keyOf$2(x).split("/"), keyOf$2(y).split("/")];
		let i = 0;
		while (i < p.length && p[i] === q[i]) i++;
		return i;
	};
	const parts = /* @__PURE__ */ new Map();
	const includers = /* @__PURE__ */ new Map();
	for (const [path, targets] of ix.includes ?? []) for (const target of targets) {
		const hits = hitsByTail(target.includes("/") ? target : `${dirOf(keyOf$2(path)).split("/").pop()}/${target}`, pageKeys).filter((h) => h !== path);
		if (!hits.length) continue;
		const hit = hits.reduce((x, y) => sharedDirs(path, y) > sharedDirs(path, x) ? y : x);
		parts.set(path, [...parts.get(path) ?? [], hit]);
		includers.set(hit, [...includers.get(hit) ?? [], path]);
	}
	const loadedBy = (path, seen = /* @__PURE__ */ new Set()) => {
		if (seen.has(path)) return [];
		seen.add(path);
		return [...pageOwn.get(path) ?? [], ...(parts.get(path) ?? []).flatMap((p) => loadedBy(p, seen))];
	};
	const loadedAround = (path, seen = /* @__PURE__ */ new Set()) => {
		if (seen.has(path)) return [];
		seen.add(path);
		return (includers.get(path) ?? []).flatMap((p) => [...loadedBy(p), ...loadedAround(p, seen)]);
	};
	const finalPages = (path) => {
		const out = /* @__PURE__ */ new Set();
		const seen = /* @__PURE__ */ new Set();
		const todo = pages.has(path) ? [path] : [...consumers.get(path) ?? []];
		for (let p = todo.pop(); p !== void 0; p = todo.pop()) {
			if (seen.has(p)) continue;
			seen.add(p);
			const up = includers.get(p);
			if (up?.length) todo.push(...up);
			else out.add(p);
		}
		return out;
	};
	const finals = /* @__PURE__ */ new Map();
	const finalOf = (page) => {
		let found = finals.get(page);
		if (!found) finals.set(page, found = asMap(loadedBy(page)));
		return found;
	};
	const mixedCache = /* @__PURE__ */ new Map();
	const mixedFor = (path) => {
		const byLib = /* @__PURE__ */ new Map();
		for (const page of finalPages(path)) for (const [lib, version] of Object.entries(finalOf(page))) {
			const uses = byLib.get(lib) ?? /* @__PURE__ */ new Map();
			byLib.set(lib, uses);
			const example = page.replace(/\\/g, "/");
			const use = uses.get(version);
			if (use) {
				use.pages++;
				if (example < use.example) use.example = example;
			} else uses.set(version, {
				version,
				pages: 1,
				example
			});
		}
		return Object.fromEntries([...byLib].filter(([, uses]) => uses.size > 1).map(([lib, uses]) => [lib, [...uses.values()].sort((a, b) => compareVersions(a.version, b.version))]));
	};
	const linkedPages = (path) => {
		const out = [];
		const todo = pages.has(path) ? [path] : [...consumers.get(path) ?? []];
		for (let p = todo.shift(); p !== void 0; p = todo.shift()) {
			if (out.includes(p)) continue;
			out.push(p);
			todo.push(...parts.get(p) ?? [], ...includers.get(p) ?? []);
		}
		return out;
	};
	return {
		fallback,
		resolveSrc,
		originOf(path, lib, version, liveSrcs) {
			const loads = (src) => {
				const found = resolveSrc(src);
				return found?.lib === lib && found.version === version;
			};
			const live = liveSrcs?.find(loads);
			if (live !== void 0) return {
				file: path,
				src: live
			};
			const near = [...pages.keys()].sort((a, b) => sharedDirs(path, b) - sharedDirs(path, a));
			for (const file of [...linkedPages(path), ...near]) {
				const src = pages.get(file)?.find(loads);
				if (src !== void 0) return {
					file,
					src
				};
			}
			const file = ix.vendors.find(([, f]) => f?.lib === lib && f.version === version)?.[0];
			return file === void 0 ? void 0 : { file };
		},
		pagesOf: (path) => [...finalPages(path)].map((page) => ({
			page,
			versions: finalOf(page)
		})),
		mixedOf(path) {
			let found = mixedCache.get(path);
			if (!found) mixedCache.set(path, found = mixedFor(path));
			return found;
		},
		versionsOf(path, liveSrcs) {
			const isPage = !!liveSrcs || pages.has(path);
			const users = isPage ? [] : consumers.get(path) ?? [];
			const own = isPage ? liveSrcs ? liveSrcs.flatMap((src) => resolveSrc(src) ?? []) : pageOwn.get(path) ?? [] : users.flatMap((p) => pageOwn.get(p) ?? []);
			const inside = isPage ? (parts.get(path) ?? []).flatMap((p) => loadedBy(p)) : users.flatMap((p) => loadedBy(p));
			const around = (isPage ? [path] : users).flatMap((p) => loadedAround(p));
			return {
				...base,
				...isPage ? nearestPages(path) : nearestFiles(path),
				...asMap(around),
				...asMap(inside),
				...asMap(own)
			};
		}
	};
}
// src/lint.ts
var LIB_LABEL = {
	swiper: "Swiper",
	gsap: "GSAP",
	lenis: "Lenis",
	jquery: "jQuery",
	react: "React",
	sass: "Sass",
	tailwind: "Tailwind CSS",
	next: "Next.js"
};
var USES = {
	swiper: /swiper/i,
	gsap: /\b(?:gsap|TweenMax|TweenLite|TimelineMax|TimelineLite|ScrollTrigger)\b/,
	lenis: /lenis/i,
	jquery: /\bjQuery\b|\$\s*\(|\$\.[a-z]/,
	react: /["']react(?:-dom)?(?:\/[\w-]+)?["']|\bReact\b/,
	sass: /[\s\S]/,
	tailwind: /\bclass(?:Name|List)?\b|@apply\b|@tailwind\b|tailwindcss|corePlugins|safelist/,
	next: /["']next(?:\/[\w-]+)*["']/
};
/** React 17+는 import 없이 JSX 사용 */
function usesLibrary(lib, text, { lang, installed }) {
	if (lib === "sass") return lang === "scss";
	return USES[lib].test(text) || lib === "react" && lang === "jsx" && installed?.react !== void 0;
}
var replaceTitle = (to) => tr(`'${to}'로 바꾸기`, `Replace with '${to}'`);
var libOfScope = (scope) => scope.split(".")[0];
function applies$1(rule, env, text) {
	if (env.lang === "css" || rule.upgradeOnly && !env.upgrading) return false;
	if (rule.library === "sass" !== (env.lang === "scss")) return false;
	if (rule.jsxOnly && env.lang !== "jsx") return false;
	if (!usesLibrary(rule.library, text, env)) return false;
	const v = env.installed?.[rule.library];
	return v === void 0 || compareVersions(v, rule.since) >= 0;
}
function ruleFinding(rule, start, end, fixText, env) {
	const { status, since } = effectiveRule(rule, env?.installed?.[rule.library]);
	return {
		start,
		end,
		severity: status === "removed" ? "warning" : "info",
		code: rule.id,
		message: legacyText(rule, {
			status,
			since
		}, isEnglish() ? "en" : "ko"),
		deprecated: status !== "removed",
		quiet: status !== "removed",
		docsUrl: rule.docsUrl,
		library: rule.library,
		version: env?.installed?.[rule.library],
		fix: fixText === void 0 ? void 0 : {
			title: replaceTitle(fixText),
			text: fixText
		}
	};
}
var isRemoved = (rule, env) => {
	const v = env.installed?.[rule.library];
	return !!v && !!rule.removedIn && compareVersions(v, rule.removedIn) >= 0;
};
var isCodeRule = (rule) => "code" in rule.find;
function ruleMatches(rule, src, text, env, context) {
	if (!applies$1(rule, env, context)) return [];
	const re = new RegExp(rule.find.code.source, rule.find.code.flags.replace(/[gd]/g, "") + "gd");
	return [...src.matchAll(re)].filter((m) => (!rule.test || rule.test(m, text)) && !(isRemoved(rule, env) && !env.upgrading && rule.validAfterRemoval?.(m, text))).map((m) => {
		const [start, end] = m.indices?.groups?.hit ?? [m.index, m.index + m[0].length];
		const found = ruleFinding(rule, start, end, typeof rule.fix === "function" ? rule.fix(m, text) : rule.fix, env);
		const edits = rule.id === "react-default-props" ? defaultPropsEdits(text, m.groups.name) : void 0;
		if (edits) {
			const moved = edits.flatMap((e) => e.text ? [text.slice(0, e.start).match(/[\w$]+$/)[0] + e.text] : []);
			found.fix = {
				title: tr("매개변수 기본값으로 옮기기", "Move to default parameters"),
				text: `{ ${moved.join(", ")} }`,
				edits
			};
		}
		return found;
	});
}
function codeFindings(text, env) {
	const masked = mask(text);
	const withStrings = mask(text, true);
	return legacyRules.filter(isCodeRule).flatMap((rule) => ruleMatches(rule, rule.find.strings ? withStrings : masked, text, env, withStrings));
}
/** https://가 주석으로 처리되어 mask() 사용 불가 */
function markupFindings(text, env) {
	const blank = (s) => s.replace(/[^\n]/g, " ");
	const src = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, blank);
	return legacyRules.filter(isCodeRule).filter((rule) => rule.find.markup).flatMap((rule) => ruleMatches(rule, src, text, env, src));
}
function distance(a, b) {
	const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0));
	for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
		const cost = a[i - 1] === b[j - 1] ? 0 : 1;
		d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
		if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
	}
	return d[a.length][b.length];
}
/** 4글자 이하는 실제 옵션과 헷갈림 */
function closest(key, candidates) {
	const lower = key.toLowerCase();
	let best;
	let bestD = 1e400;
	for (const c of candidates) {
		if (c === key) return void 0;
		if (c.toLowerCase() === lower) return c;
		if (key.length < 5) continue;
		const d = distance(lower, c.toLowerCase());
		if (d < bestD) [best, bestD] = [c, d];
	}
	const limit = key.length >= 8 ? 2 : 1;
	return bestD <= limit ? best : void 0;
}
var TYPO_SCOPES = (scope) => scope !== "gsap";
function keyFindings(text, env) {
	if (env.lang === "scss") return [];
	const typeScopes = (scope) => env.types?.[libOfScope(scope)]?.get(scope);
	const known = (scope) => OPTION_SCOPES.has(scope) || typeScopes(scope) !== void 0;
	const withStrings = mask(text, true);
	const keyRules = legacyRules.filter((r) => "scope" in r.find && applies$1(r, env, withStrings));
	const out = [];
	for (const obj of scanObjects(mask(text), known)) {
		const lib = libOfScope(obj.scope);
		const entries = OPTION_SCOPES.get(obj.scope) ?? [];
		const typed = typeScopes(obj.scope);
		const installed = env.installed?.[lib];
		for (const key of obj.keys) {
			const rule = keyRules.find((r) => r.find.scope === obj.scope && r.find.key === key.name);
			if (rule) {
				out.push(ruleFinding(rule, key.start, key.end, typeof rule.fix === "string" ? rule.fix : void 0, env));
				continue;
			}
			const entry = entries.find((e) => e.key === key.name);
			if (entry) {
				const f = versionFinding(entry, key, lib, installed);
				if (f) out.push(typed && !env.typeNotes?.[lib] ? {
					...f,
					fromInstalledTypes: true
				} : f);
				continue;
			}
			if (typed) {
				if (!typed.has(key.name)) out.push(unknownFinding(key, obj.scope, lib, installed, typed, env.typeNotes?.[lib]));
				continue;
			}
			if (!TYPO_SCOPES(obj.scope)) continue;
			const near = closest(key.name, entries.map((e) => e.key));
			if (near) out.push({
				start: key.start,
				end: key.end,
				severity: "info",
				code: "typo",
				message: tr(`혹시 ${near}인가요? 설치된 ${LIB_LABEL[lib]} 타입을 읽지 못해 자주 쓰는 옵션과 비교했습니다.`, `Did you mean '${near}'? The installed ${LIB_LABEL[lib]} types couldn't be read, so this was compared with commonly used options.`),
				fix: {
					title: replaceTitle(near),
					text: near
				}
			});
		}
	}
	return out;
}
function versionFinding(e, key, lib, installed) {
	const since = e.item.since?.replace(/^v/, "");
	if (!installed || !since || compareVersions(installed, since) >= 0) return void 0;
	return {
		start: key.start,
		end: key.end,
		severity: "warning",
		code: "version",
		message: tr(`${LIB_LABEL[lib]} ${shownVersion(installed)}에는 없는 옵션입니다. ${since}부터 쓸 수 있습니다.`, `${LIB_LABEL[lib]} ${shownVersion(installed)} doesn't have this option. It was added in ${since}.`),
		docsUrl: e.item.docsUrl,
		library: lib,
		version: installed
	};
}
function unknownFinding(key, scope, lib, installed, typed, note) {
	const near = closest(key.name, typed);
	const later = note?.later?.(scope, key.name);
	if (later) return {
		start: key.start,
		end: key.end,
		severity: note.severity,
		code: "unknown-option",
		message: `${note.label} ${later}`,
		library: lib,
		version: installed
	};
	const name = `${LIB_LABEL[lib]}${installed ? ` ${installed}` : ""}`;
	const what = note ? note.label : tr(`설치된 ${name}에는 없는 옵션입니다.`, `The installed ${name} doesn't have this option.`);
	return {
		start: key.start,
		end: key.end,
		severity: note?.severity ?? "warning",
		code: "unknown-option",
		fromInstalledTypes: !note,
		library: lib,
		version: installed,
		message: `${what}${near ? tr(` 혹시 ${near}인가요?`, ` Did you mean '${near}'?`) : ""}`,
		fix: near ? {
			title: replaceTitle(near),
			text: near
		} : void 0
	};
}
function lint(text, env) {
	const all = [...keyFindings(text, env), ...codeFindings(text, env)].sort((a, b) => a.start - b.start || b.end - a.end);
	return all.filter((f, i) => i === 0 || f.start >= all[i - 1].end || f.start !== all[i - 1].start);
}
function scriptOnly(text) {
	let out = "";
	let at = 0;
	for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
		const bodyStart = m.index + m[0].indexOf(">") + 1;
		out += blankOut(text.slice(at, bodyStart)) + m[1];
		at = bodyStart + m[1].length;
	}
	return out + blankOut(text.slice(at));
}
var blankOut = (s) => s.replace(/[^\n]/g, " ");
// src/basis.ts
/** 지적에 쓴 버전을 어디에서 찾았는지 */
async function basisOf(f, { path, project, pages, liveSrcs, readText }) {
	const { library, version } = f;
	if (!library || !version) return void 0;
	const source = project.sources?.[library];
	if (source && project.installed?.[library] === version) return {
		library,
		version,
		file: source.file,
		how: source.declared ? "declared" : "installed"
	};
	if (!VENDOR_LIBS.includes(library)) return void 0;
	const origin = pages?.originOf(path, library, version, liveSrcs);
	if (!origin) return void 0;
	if (origin.src === void 0) return {
		library,
		version,
		file: origin.file,
		how: "file"
	};
	const text = await readText(origin.file);
	const at = text === void 0 ? void 0 : scriptSrcsAt(text).find((s) => s.src === origin.src);
	if (!at) return {
		library,
		version,
		file: origin.file,
		how: "script"
	};
	const before = text.slice(0, at.start).split("\n");
	return {
		library,
		version,
		file: origin.file,
		how: "script",
		line: before.length,
		column: before.at(-1).length + 1,
		length: at.end - at.start
	};
}
/** 파일마다 같은 버전은 한 번만 찾음 */
function basisFinder(input) {
	const seen = /* @__PURE__ */ new Map();
	return (f) => {
		const key = `${f.library} ${f.version}`;
		let found = seen.get(key);
		if (!found) seen.set(key, found = basisOf(f, input));
		return found;
	};
}
// src/a11y.ts
var A11Y_RULE_IDS = ["a11y-motion-stop"];
var PAUSE_STOP_HIDE = "https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html";
function valueAfter(masked, end) {
	return /^\s*:\s*(-?[\w$.]+|\{)/.exec(masked.slice(end))?.[1] ?? "";
}
var PAUSE_WORD = /정지|일시\s*정지|멈춤|멈추기|중지|재생|\bpause\b|\bstop\b|\bplay\b/i;
var STOP_CALL = /\.\s*(?:autoplay\s*\.\s*(?:stop|pause)|pause|stop|stopAuto)\s*\(|\bclearInterval\s*\(/g;
var SLICK_PAUSE = /\.slick\([^;]{0,120}?["']slickPause["']/g;
/** 마우스 올림, 포커스로만 멈추는 건 인정 안 함 */
function hasPauseControl(text, masked, withStrings) {
	for (const m of text.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
		const attr = (name) => new RegExp(`${name}\\s*=\\s*["']([^"']*)`, "i").exec(m[2])?.[1];
		const alts = [...m[3].matchAll(/<img\b[^>]*\balt\s*=\s*["']([^"']*)/gi)].map((x) => x[1]).join(" ");
		const label = `${attr("aria-label") ?? ""} ${attr("title") ?? ""} ${m[3].replace(/<[^>]+>/g, "")} ${alts}`;
		if (PAUSE_WORD.test(label)) return true;
		if (/\bonclick\s*=\s*["'][^"']*\.(?:pause|stop|stopAuto)\s*\(/i.test(m[2])) return true;
	}
	if (/aria-label=\{[^}]*(?:정지|일시정지|재생|pause|play)/i.test(text)) return true;
	const stops = [...masked.matchAll(STOP_CALL), ...withStrings.matchAll(SLICK_PAUSE)];
	if (!stops.length) return false;
	for (const m of stops) {
		const last = [...withStrings.slice(Math.max(0, m.index - 400), m.index).matchAll(/\b(click|onclick|onClick|mouseenter|mouseover|mouseleave|focusin|focus|hover|matches|change)\b/g)].at(-1)?.[1];
		if (last === "click" || last === "onclick" || last === "onClick") return true;
	}
	return /(?:['"][^'"]*(?:play|stop|pause|toggle)[^'"]*['"]\s*\)|\b\w*(?:play|stop|pause|toggle)\w*)\s*\.\s*(?:on\(\s*['"]click|click\(|addEventListener\(\s*['"]click|onclick\s*=)/i.test(withStrings);
}
/** 다른 파일에서 정지 버튼을 붙이는 구조 */
var HANDS_OFF_SWIPER = /\binit\s*(?::\s*function\s*)?\([^)]*\)\s*\{[^}]*\b\w+\s*\([^)]*\bthis\b/;
function closeOf$1(src, open) {
	let depth = 0;
	for (let i = open; i < src.length; i++) if (src[i] === "{") depth++;
	else if (src[i] === "}" && --depth === 0) return i;
	return -1;
}
/** controller, scroll 제외 */
var ROLLING = /(?<![a-zA-Z])[rR]oll|(?<=[a-z\d])Roll|slide(?!down|up|toggle|Down|Up|Toggle)|Slide(?!down|up|toggle|Down|Up|Toggle)|[tT]icker|[cC]arousel|[bB]anner|[aA]uto[rR]otat|[rR]otat(?:or|ing)|[mM]arquee|ROLL|SLIDE|TICKER|CAROUSEL|BANNER|MARQUEE/;
function motions(text, masked) {
	const out = [];
	if (/swiper/i.test(text) || /gsap|TweenMax|TimelineMax/.test(text)) {
		const known = (scope) => OPTION_SCOPES.has(scope) || scope === "swiper" || scope === "swiper.autoplay";
		const objs = scanObjects(masked, known);
		for (const obj of objs) {
			if (obj.scope === "swiper" && !HANDS_OFF_SWIPER.test(masked)) {
				const key = obj.keys.find((k) => k.name === "autoplay");
				if (!key || valueAfter(masked, key.end) === "false") continue;
				const noInteract = objs.find((o) => o.scope === "swiper.autoplay" && o.keys.some((k) => k.start > key.end && k.start < key.end + 400))?.keys.some((k) => k.name === "disableOnInteraction" && valueAfter(masked, k.end) === "false");
				out.push({
					start: key.start,
					end: key.end,
					what: tr("자동재생 슬라이드", "autoplaying slider"),
					extra: noInteract ? tr("disableOnInteraction이 false라 사용자가 직접 넘겨도 계속 움직입니다.", "It keeps moving after user interaction because disableOnInteraction is false.") : void 0
				});
			}
			if (obj.scope.startsWith("gsap")) {
				const key = obj.keys.find((k) => k.name === "repeat");
				if (key && valueAfter(masked, key.end) === "-1") out.push({
					start: key.start,
					end: key.end,
					what: tr("끝없이 반복하는 애니메이션", "endless animation")
				});
			}
		}
	}
	for (const call of masked.matchAll(/\.(slick|bxSlider)\s*\(\s*\{/g)) {
		const open = call.index + call[0].length - 1;
		const close = closeOf$1(masked, open);
		const body = masked.slice(open, close < 0 ? masked.length : close);
		if (call[1] === "slick") {
			const key = /\bautoplay\s*:\s*true\b/.exec(body);
			if (key) out.push({
				start: open + key.index,
				end: open + key.index + 8,
				what: tr("자동재생 슬라이드", "autoplaying slider"),
				extra: tr("pauseOnHover와 pauseOnFocus는 마우스나 포커스가 있는 동안만 멈춥니다.", "pauseOnHover and pauseOnFocus only pause it for a moment.")
			});
		} else {
			const key = /\bauto\s*:\s*true\b/.exec(body);
			if (key && !/\bautoControls\s*:\s*true\b/.test(body) && !/\bautoStart\s*:\s*false\b/.test(body)) out.push({
				start: open + key.index,
				end: open + key.index + 4,
				what: tr("자동재생 슬라이드", "autoplaying slider"),
				extra: tr("autoControls: true를 넣으면 시작, 정지 버튼이 생깁니다.", "Setting autoControls: true adds start and stop buttons.")
			});
		}
	}
	for (const m of masked.matchAll(/\bsetInterval\s*\(/g)) {
		let from = Math.max(0, m.index - 300);
		let to = Math.min(masked.length, m.index + 200);
		while (from > 0 && /\w/.test(masked[from - 1])) from--;
		while (to < masked.length && /\w/.test(masked[to])) to++;
		const around = masked.slice(from, to);
		if (ROLLING.test(around)) out.push({
			start: m.index,
			end: m.index + 11,
			what: tr("자동으로 넘어가는 배너", "auto-rotating banner")
		});
	}
	const markup = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
	for (const m of markup.matchAll(/<video\b[^>]*\bautoplay\b[^>]*>/gi)) {
		if (/\bcontrols\b/i.test(m[0])) continue;
		const at = m.index + m[0].search(/autoplay/i);
		out.push({
			start: at,
			end: at + 8,
			what: tr("자동재생 동영상", "autoplaying video")
		});
	}
	return out;
}
function motionStop(text, masked, withStrings, included) {
	const list = motions(text, masked);
	if (!list.length || hasPauseControl(text, masked, withStrings)) return [];
	if (included.some((t) => hasPauseControl(t, mask(scriptOnly(t)), mask(scriptOnly(t), true)))) return [];
	return list.map((m) => ({
		start: m.start,
		end: m.end,
		severity: "info",
		code: "a11y-motion-stop",
		message: tr(`${m.what}에 정지 버튼이 없습니다.${m.extra ? ` ${m.extra}` : ""} 키보드나 스크린리더로도 멈출 수 있게 정지 버튼을 넣어 주세요(WCAG 2.2.2).`, `This ${m.what} has no pause button.${m.extra ? ` ${m.extra}` : ""} Add one so that keyboard and screen reader users can stop it (WCAG 2.2.2).`),
		docsUrl: PAUSE_STOP_HIDE
	}));
}
function a11yFindings(text, script = text, included = []) {
	return motionStop(text, mask(script), mask(script, true), included);
}
// src/builtin.ts
var TABLE = { swiper: /*#__PURE__*/ JSON.parse("{\"6\":{\"version\":\"6.8.4\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"freeModeMinimumVelocity\",\"freeModeMomentum\",\"freeModeMomentumBounce\",\"freeModeMomentumBounceRatio\",\"freeModeMomentumRatio\",\"freeModeMomentumVelocityRatio\",\"freeModeSticky\",\"grabCursor\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"keyboard\",\"lazy\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAdditionalSlides\",\"loopFillGroupWithBlank\",\"loopPreventsSlide\",\"loopedSlides\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"pagination\",\"parallax\",\"passiveListeners\",\"preloadImages\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideDuplicateActiveClass\",\"slideDuplicateClass\",\"slideDuplicateNextClass\",\"slideDuplicatePrevClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerColumn\",\"slidesPerColumnFill\",\"slidesPerGroup\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnImagesReady\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"watchSlidesVisibility\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"slideShadows\",\"stretch\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.hashNavigation\":[\"replaceState\",\"watchState\"],\"swiper.history\":[\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.lazy\":[\"checkInView\",\"elementClass\",\"loadOnTransitionStart\",\"loadPrevNext\",\"loadPrevNextAmount\",\"loadedClass\",\"loadingClass\",\"preloaderClass\",\"scrollingElement\"],\"swiper.mousewheel\":[\"eventsTarget\",\"forceToAxis\",\"invert\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"modifierClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"hide\",\"lockClass\",\"snapOnRelease\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"maxRatio\",\"minRatio\",\"toggle\",\"zoomedSlideClass\"]}},\"7\":{\"version\":\"7.4.1\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"keyboard\",\"lazy\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAdditionalSlides\",\"loopFillGroupWithBlank\",\"loopPreventsSlide\",\"loopedSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"pagination\",\"parallax\",\"passiveListeners\",\"preloadImages\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideDuplicateActiveClass\",\"slideDuplicateClass\",\"slideDuplicateNextClass\",\"slideDuplicatePrevClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnImagesReady\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\",\"transformEl\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\",\"transformEl\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\",\"transformEl\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\",\"transformEl\"],\"swiper.cardsEffect\":[\"slideShadows\",\"transformEl\"],\"swiper.hashNavigation\":[\"replaceState\",\"watchState\"],\"swiper.history\":[\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.lazy\":[\"checkInView\",\"elementClass\",\"loadOnTransitionStart\",\"loadPrevNext\",\"loadPrevNextAmount\",\"loadedClass\",\"loadingClass\",\"preloaderClass\",\"scrollingElement\"],\"swiper.mousewheel\":[\"eventsTarget\",\"forceToAxis\",\"invert\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"hide\",\"lockClass\",\"snapOnRelease\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"maxRatio\",\"minRatio\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"8\":{\"version\":\"8.4.7\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"keyboard\",\"lazy\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAdditionalSlides\",\"loopFillGroupWithBlank\",\"loopPreventsSlide\",\"loopedSlides\",\"loopedSlidesLimit\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"pagination\",\"parallax\",\"passiveListeners\",\"preloadImages\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideDuplicateActiveClass\",\"slideDuplicateClass\",\"slideDuplicateNextClass\",\"slideDuplicatePrevClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnImagesReady\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\",\"transformEl\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\",\"transformEl\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\",\"transformEl\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\",\"transformEl\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\",\"transformEl\"],\"swiper.hashNavigation\":[\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.lazy\":[\"checkInView\",\"elementClass\",\"enabled\",\"loadOnTransitionStart\",\"loadPrevNext\",\"loadPrevNextAmount\",\"loadedClass\",\"loadingClass\",\"preloaderClass\",\"scrollingElement\"],\"swiper.mousewheel\":[\"eventsTarget\",\"forceToAxis\",\"invert\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"maxRatio\",\"minRatio\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"9\":{\"version\":\"9.4.1\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"injectStyles\",\"injectStylesUrls\",\"keyboard\",\"lazyPreloadPrevNext\",\"lazyPreloaderClass\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopPreventsSliding\",\"loopedSlides\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"oneWayMovement\",\"pagination\",\"parallax\",\"passiveListeners\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\"],\"swiper.hashNavigation\":[\"getSlideIndex\",\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.mousewheel\":[\"eventsTarget\",\"forceToAxis\",\"invert\",\"noMousewheelClass\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"maxRatio\",\"minRatio\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"10\":{\"version\":\"10.3.1\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"injectStyles\",\"injectStylesUrls\",\"keyboard\",\"lazyPreloadPrevNext\",\"lazyPreloaderClass\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopPreventsSliding\",\"loopedSlides\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"oneWayMovement\",\"pagination\",\"parallax\",\"passiveListeners\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\"],\"swiper.hashNavigation\":[\"getSlideIndex\",\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.mousewheel\":[\"eventsTarget\",\"forceToAxis\",\"invert\",\"noMousewheelClass\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"maxRatio\",\"minRatio\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"11\":{\"version\":\"11.2.10\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"eventsPrefix\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"injectStyles\",\"injectStylesUrls\",\"keyboard\",\"lazyPreloadPrevNext\",\"lazyPreloaderClass\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAddBlankSlides\",\"loopAdditionalSlides\",\"loopPreventsSliding\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"oneWayMovement\",\"pagination\",\"parallax\",\"passiveListeners\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideFullyVisibleClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"swiperElementNodeName\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRole\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"scrollOnFocus\",\"slideLabelMessage\",\"slideRole\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\"],\"swiper.hashNavigation\":[\"getSlideIndex\",\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\"],\"swiper.mousewheel\":[\"enabled\",\"eventsTarget\",\"forceToAxis\",\"invert\",\"noMousewheelClass\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\"],\"swiper.zoom\":[\"containerClass\",\"limitToOriginalSize\",\"maxRatio\",\"minRatio\",\"panOnMouseMove\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"12\":{\"version\":\"12.2.0\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"eventsPrefix\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"injectStyles\",\"injectStylesUrls\",\"keyboard\",\"lazyPreloadPrevNext\",\"lazyPreloaderClass\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAddBlankSlides\",\"loopAdditionalSlides\",\"loopPreventsSliding\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"oneWayMovement\",\"pagination\",\"parallax\",\"passiveListeners\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideFullyVisibleClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"snapToSlideEdge\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"swiperElementNodeName\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRole\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"scrollOnFocus\",\"slideLabelMessage\",\"slideRole\",\"wrapperLiveRegion\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\"],\"swiper.hashNavigation\":[\"getSlideIndex\",\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\",\"speed\"],\"swiper.mousewheel\":[\"enabled\",\"eventsTarget\",\"forceToAxis\",\"invert\",\"noMousewheelClass\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"addIcons\",\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\",\"slidesPerViewAutoSlideSize\"],\"swiper.zoom\":[\"containerClass\",\"limitToOriginalSize\",\"maxRatio\",\"minRatio\",\"panOnMouseMove\",\"toggle\",\"zoomedSlideClass\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"]}},\"14\":{\"version\":\"14.5.0\",\"scopes\":{\"swiper\":[\"_emitClasses\",\"_loopSwapReset\",\"a11y\",\"allowSlideNext\",\"allowSlidePrev\",\"allowTouchMove\",\"autoHeight\",\"autoplay\",\"breakpoints\",\"breakpointsBase\",\"cardsEffect\",\"centerInsufficientSlides\",\"centeredSlides\",\"centeredSlidesBounds\",\"containerModifierClass\",\"controller\",\"coverflowEffect\",\"createElements\",\"creativeEffect\",\"cssMode\",\"cubeEffect\",\"direction\",\"edgeSwipeDetection\",\"edgeSwipeThreshold\",\"effect\",\"enabled\",\"eventsPrefix\",\"fadeEffect\",\"flipEffect\",\"focusableElements\",\"followFinger\",\"freeMode\",\"grabCursor\",\"grid\",\"hashNavigation\",\"height\",\"history\",\"init\",\"initialSlide\",\"injectStyles\",\"injectStylesUrls\",\"keyboard\",\"lazyPreload\",\"lazyPreloadPrevNext\",\"lazyPreloaderClass\",\"longSwipes\",\"longSwipesMs\",\"longSwipesRatio\",\"loop\",\"loopAddBlankSlides\",\"loopAdditionalSlides\",\"loopPreventsSliding\",\"maxBackfaceHiddenSlides\",\"modules\",\"mousewheel\",\"navigation\",\"nested\",\"noSwiping\",\"noSwipingClass\",\"noSwipingSelector\",\"normalizeSlideIndex\",\"observeParents\",\"observeSlideChildren\",\"observer\",\"on\",\"onAny\",\"oneWayMovement\",\"pagination\",\"parallax\",\"passiveListeners\",\"preventClicks\",\"preventClicksPropagation\",\"preventInteractionOnTransition\",\"resistance\",\"resistanceRatio\",\"resizeObserver\",\"rewind\",\"roundLengths\",\"runCallbacksOnInit\",\"scrollbar\",\"setWrapperSize\",\"shortSwipes\",\"simulateTouch\",\"slideActiveClass\",\"slideBlankClass\",\"slideClass\",\"slideFullyVisibleClass\",\"slideNextClass\",\"slidePrevClass\",\"slideToClickedSlide\",\"slideVisibleClass\",\"slidesOffsetAfter\",\"slidesOffsetBefore\",\"slidesPerGroup\",\"slidesPerGroupAuto\",\"slidesPerGroupSkip\",\"slidesPerView\",\"snapToSlideEdge\",\"spaceBetween\",\"speed\",\"swipeHandler\",\"swiperElementNodeName\",\"threshold\",\"thumbs\",\"touchAngle\",\"touchEventsTarget\",\"touchMoveStopPropagation\",\"touchRatio\",\"touchReleaseOnEdges\",\"touchStartForcePreventDefault\",\"touchStartPreventDefault\",\"uniqueNavElements\",\"updateOnWindowResize\",\"url\",\"userAgent\",\"virtual\",\"virtualTranslate\",\"watchOverflow\",\"watchSlidesProgress\",\"width\",\"wrapperClass\",\"zoom\"],\"swiper.a11y\":[\"containerMessage\",\"containerRole\",\"containerRoleDescriptionMessage\",\"enabled\",\"firstSlideMessage\",\"id\",\"itemRoleDescriptionMessage\",\"lastSlideMessage\",\"nextSlideMessage\",\"notificationClass\",\"paginationBulletMessage\",\"prevSlideMessage\",\"scrollOnFocus\",\"slideLabelMessage\",\"slideRole\",\"wrapperLiveRegion\"],\"swiper.autoplay\":[\"delay\",\"disableOnInteraction\",\"enabled\",\"pauseOnMouseEnter\",\"reverseDirection\",\"stopOnLastSlide\",\"waitForTransition\"],\"swiper.controller\":[\"by\",\"control\",\"inverse\"],\"swiper.cardsEffect\":[\"perSlideOffset\",\"perSlideRotate\",\"rotate\",\"slideShadows\"],\"swiper.coverflowEffect\":[\"depth\",\"modifier\",\"rotate\",\"scale\",\"slideShadows\",\"stretch\"],\"swiper.creativeEffect\":[\"limitProgress\",\"next\",\"perspective\",\"prev\",\"progressMultiplier\",\"shadowPerProgress\"],\"swiper.cubeEffect\":[\"shadow\",\"shadowOffset\",\"shadowScale\",\"slideShadows\"],\"swiper.fadeEffect\":[\"crossFade\",\"mode\"],\"swiper.flipEffect\":[\"limitRotation\",\"slideShadows\"],\"swiper.freeMode\":[\"enabled\",\"minimumVelocity\",\"momentum\",\"momentumBounce\",\"momentumBounceRatio\",\"momentumRatio\",\"momentumVelocityRatio\",\"sticky\"],\"swiper.grid\":[\"fill\",\"rows\"],\"swiper.hashNavigation\":[\"enabled\",\"getSlideIndex\",\"replaceState\",\"watchState\"],\"swiper.history\":[\"enabled\",\"keepQuery\",\"key\",\"replaceState\",\"root\"],\"swiper.keyboard\":[\"enabled\",\"onlyInViewport\",\"pageUpDown\",\"speed\"],\"swiper.mousewheel\":[\"enabled\",\"eventsTarget\",\"forceToAxis\",\"invert\",\"noMousewheelClass\",\"releaseOnEdges\",\"sensitivity\",\"thresholdDelta\",\"thresholdTime\"],\"swiper.navigation\":[\"addIcons\",\"disabledClass\",\"enabled\",\"hiddenClass\",\"hideOnClick\",\"lockClass\",\"navigationDisabledClass\",\"nextEl\",\"prevEl\"],\"swiper.pagination\":[\"bulletActiveClass\",\"bulletClass\",\"bulletElement\",\"clickable\",\"clickableClass\",\"currentClass\",\"dynamicBullets\",\"dynamicMainBullets\",\"el\",\"enabled\",\"formatFractionCurrent\",\"formatFractionTotal\",\"hiddenClass\",\"hideOnClick\",\"horizontalClass\",\"lockClass\",\"modifierClass\",\"paginationDisabledClass\",\"progressbarFillClass\",\"progressbarOpposite\",\"progressbarOppositeClass\",\"renderBullet\",\"renderCustom\",\"renderFraction\",\"renderProgressbar\",\"totalClass\",\"type\",\"verticalClass\"],\"swiper.parallax\":[\"enabled\"],\"swiper.scrollbar\":[\"dragClass\",\"dragSize\",\"draggable\",\"el\",\"enabled\",\"hide\",\"horizontalClass\",\"lockClass\",\"scrollbarDisabledClass\",\"snapOnRelease\",\"verticalClass\"],\"swiper.thumbs\":[\"autoScrollOffset\",\"multipleActiveThumbs\",\"slideThumbActiveClass\",\"swiper\",\"thumbsContainerClass\"],\"swiper.virtual\":[\"addSlidesAfter\",\"addSlidesBefore\",\"cache\",\"enabled\",\"renderExternal\",\"renderExternalUpdate\",\"renderSlide\",\"slides\",\"slidesPerViewAutoSlideSize\"],\"swiper.zoom\":[\"containerClass\",\"enabled\",\"limitToOriginalSize\",\"maxRatio\",\"minRatio\",\"panOnMouseMove\",\"toggle\",\"zoomedSlideClass\"]}}}") };
var builtinMajors = (lib) => Object.keys(TABLE[lib] ?? {}).map(Number).sort((a, b) => a - b);
var toKeys = (scopes) => new Map(Object.entries(scopes).map(([s, keys]) => [s, new Set(keys)]));
function unionOf(lib) {
	const out = /* @__PURE__ */ new Map();
	for (const { scopes } of Object.values(TABLE[lib] ?? {})) for (const [s, keys] of Object.entries(scopes)) out.set(s, /* @__PURE__ */ new Set([...out.get(s) ?? [], ...keys]));
	return out;
}
function laterMajor(lib, after, scope, key) {
	const m = builtinMajors(lib).find((x) => x > after && TABLE[lib][x].scopes[scope]?.includes(key));
	return m === void 0 ? void 0 : tr(`${LIB_LABEL[lib]} ${m}부터 쓸 수 있습니다.`, `It was added in ${LIB_LABEL[lib]} ${m}.`);
}
function builtinTypes(lib, version) {
	const majors = builtinMajors(lib);
	if (!majors.length) return void 0;
	const name = LIB_LABEL[lib];
	if (version === void 0) return {
		keys: unionOf(lib),
		label: tr(`${name}에는 없는 옵션입니다(${majors[0]}~${majors.at(-1)} 버전 확인).`, `${name} doesn't have this option (checked versions ${majors[0]}–${majors.at(-1)}).`),
		severity: "info"
	};
	const major = version.split(".")[0];
	const hit = TABLE[lib][major];
	if (!hit) return void 0;
	return {
		keys: toKeys(hit.scopes),
		label: tr(`${name} ${major}에는 없는 옵션입니다.`, `${name} ${major} doesn't have this option.`),
		severity: "warning",
		later: (scope, key) => laterMajor(lib, Number(major), scope, key)
	};
}
function withBuiltinTypes(env) {
	const types = { ...env.types };
	const typeNotes = { ...env.typeNotes };
	for (const lib of Object.keys(TABLE)) {
		if (types[lib]) continue;
		const b = builtinTypes(lib, env.installed?.[lib]);
		if (!b) continue;
		types[lib] = b.keys;
		typeNotes[lib] = {
			label: b.label,
			severity: b.severity,
			later: b.later
		};
	}
	return {
		...env,
		types,
		typeNotes
	};
}
// src/config.ts
var CONFIG_FILE = "keydocs.json";
var LEVELS = [
	"off",
	"info",
	"warning"
];
var LIBS = Object.keys(LIB_LABEL);
var RULE_IDS = [
	...legacyRules.map((r) => r.id),
	"unknown-option",
	"typo",
	"version",
	"version-behind",
	"vulnerable-version",
	...A11Y_RULE_IDS
];
var VERSION = /^\d+(?:\.\d+){0,2}$/;
var MAX_UP$1 = 30;
var emptyConfig = () => ({
	baseline: {},
	rules: {}
});
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseConfig(raw) {
	const config = emptyConfig();
	const errors = [];
	if (!isObject(raw)) return {
		config,
		errors: [tr("맨 바깥은 { } 객체여야 합니다", "The top level must be a { } object")]
	};
	for (const key of Object.keys(raw)) if (key !== "baseline" && key !== "rules" && key !== "$schema") errors.push(tr(`"${key}"는 쓸 수 없는 항목입니다. baseline과 rules만 쓸 수 있습니다`, `Unknown key "${key}" (only baseline and rules)`));
	if (raw.baseline !== void 0) {
		if (!isObject(raw.baseline)) errors.push(tr("baseline은 { \"swiper\": \"14\" } 처럼 객체로 적으세요", "baseline must be an object like { \"swiper\": \"14\" }"));
		else for (const [lib, v] of Object.entries(raw.baseline)) if (!LIBS.includes(lib)) errors.push(tr(`baseline: "${lib}"는 지원하지 않는 라이브러리입니다 (${LIBS.join(", ")})`, `baseline: unknown library "${lib}" (${LIBS.join(", ")})`));
		else if (typeof v !== "string" || !VERSION.test(v)) errors.push(tr(`baseline.${lib}: "14", "3.7", "3.7.1"처럼 적으세요`, `baseline.${lib}: use a version string like "14", "3.7" or "3.7.1"`));
		else config.baseline[lib] = v;
	}
	if (raw.rules !== void 0) {
		if (!isObject(raw.rules)) errors.push(tr("rules는 { \"version-behind\": \"off\" } 처럼 객체로 적으세요", "rules must be an object like { \"version-behind\": \"off\" }"));
		else for (const [id, v] of Object.entries(raw.rules)) if (!RULE_IDS.includes(id)) errors.push(tr(`rules: 모르는 규칙 "${id}"`, `rules: unknown rule "${id}"`));
		else if (!LEVELS.includes(v)) errors.push(tr(`rules.${id}: off, info, warning 중 하나로 적으세요`, `rules.${id}: must be off, info or warning`));
		else config.rules[id] = v;
	}
	return {
		config,
		errors
	};
}
function parseConfigText(text) {
	try {
		return parseConfig(JSON.parse(text.charCodeAt(0) === 65279 ? text.slice(1) : text));
	} catch (e) {
		return {
			config: emptyConfig(),
			errors: [tr("JSON 형식 오류", "Invalid JSON") + `: ${e instanceof Error ? e.message : String(e)}`]
		};
	}
}
async function findConfig(fs, dir) {
	let d = dir;
	for (let i = 0; d !== void 0 && i < MAX_UP$1; i++, d = fs.parent(d)) {
		const at = fs.join(d, CONFIG_FILE);
		const text = await fs.readText(at);
		if (text === void 0) continue;
		const { config, errors } = parseConfigText(text);
		return {
			...config,
			errors,
			at
		};
	}
	return {
		...emptyConfig(),
		errors: []
	};
}
/** "11" → 11.999.999 */
function asVersion(v) {
	const parts = v.split(".");
	while (parts.length < 3) parts.push("999");
	return parts.join(".");
}
var baselineVersions = (baseline) => Object.fromEntries(Object.entries(baseline).map(([lib, v]) => [lib, asVersion(v)]));
function applyRules(list, rules) {
	const out = [];
	for (const f of list) {
		const level = rules[f.code];
		if (level === "off") continue;
		out.push(level ? {
			...f,
			severity: level,
			...f.quiet ? { quiet: false } : {}
		} : f);
	}
	return out;
}
// src/disable.ts
var DIRECTIVE = /(?:\/\/|\/\*|<!--|<%--)[ \t]*keydocs-disable(-next-line|-line)?(?![\w-])([^\n]*)/g;
function lineOf$1(starts, offset) {
	let lo = 0;
	let hi = starts.length - 1;
	while (lo < hi) {
		const mid = lo + hi + 1 >> 1;
		if (starts[mid] <= offset) lo = mid;
		else hi = mid - 1;
	}
	return lo;
}
function withoutDisabled(text, findings) {
	if (!findings.length || !text.includes("keydocs-disable")) return findings;
	const starts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
	const directives = [...text.matchAll(DIRECTIVE)].map((m) => {
		const line = lineOf$1(starts, m.index);
		const rules = m[2].split("--")[0].replace(/\*\/.*$/, "").split(/[\s,]+/).filter((r) => /^[a-z][\w-]*$/i.test(r));
		return {
			scope: m[1] === "-next-line" ? line + 1 : m[1] === "-line" ? line : "file",
			rules
		};
	});
	const covers = (d, f) => (d.scope === "file" || d.scope === lineOf$1(starts, f.start)) && (!d.rules.length || d.rules.includes(f.code));
	return findings.filter((f) => !directives.some((d) => covers(d, f)));
}
// src/mixed.ts
var MAX_VERSIONS = 6;
/** 대체 코드가 동작하기 시작한 버전 */
var REPLACEMENT_SINCE = {
	"jquery-bind": "1.7",
	"jquery-unbind": "1.7",
	"jquery-delegate": "1.7",
	"jquery-undelegate": "1.7",
	"jquery-live": "1.7",
	"jquery-event-shorthand": "1.7",
	"jquery-load-shorthand": "1.7",
	"jquery-hover": "1.7",
	"jquery-toggle-functions": "1.7",
	"jquery-and-self": "1.8",
	"jquery-remove-attr-checked": "1.6",
	"jquery-ajax-success": "1.6",
	"jquery-size": "1.0",
	"jquery-ready-event": "1.0",
	"jquery-hash-selector": "1.4",
	"jquery-hover-event": "1.7",
	"jquery-browser": "1.0",
	"jquery-is-array": "1.0",
	"jquery-parse-json": "1.0",
	"jquery-now": "1.0",
	"jquery-trim": "1.0",
	"jquery-is-function": "1.0",
	"react-default-props": "0.14",
	"react-prop-types": "0.14",
	"react-dom-render": "18.0",
	"react-dom-render-import": "18.0",
	"react-dom-hydrate": "18.0",
	"react-unmount": "18.0",
	"react-string-ref": "16.8",
	"react-find-dom-node": "16.8",
	"react-legacy-context": "16.3",
	"react-create-factory": "0.14",
	"react-test-utils": "18.3.1",
	"react-shallow-renderer": "18.0",
	"react-node-stream": "18.0",
	"sass-import": "1.23.0",
	"sass-map-get": "1.23.0",
	"sass-map-merge": "1.23.0",
	"sass-map-has-key": "1.23.0",
	"sass-map-keys": "1.23.0",
	"sass-map-values": "1.23.0",
	"sass-map-remove": "1.23.0",
	"sass-color-functions": "1.23.0",
	"sass-color-channel": "1.79.0",
	"sass-elseif": "1.0.0",
	"sass-slash-div": "1.33.0",
	"sass-feature-exists": "1.0.0",
	"tailwind-opacity": "3.0.0",
	"next-sync-request-api": "13.0",
	"gsap-tweenmax-call": "3.0.0",
	"gsap-timeline-new": "3.0.0",
	"gsap-old-class": "3.0.0",
	"gsap-ease": "3.0.0",
	"gsap-ease-linear": "3.0.0",
	"gsap-stagger-methods": "3.0.0",
	"gsap-cycle": "3.0.0",
	"gsap-classname": "3.0.0",
	"gsap-throwprops": "3.0.0",
	"gsap-bezier-plugin": "3.0.0",
	"gsap-bezier-key": "3.0.0",
	"gsap-add-callback": "3.0.0",
	"gsap-gstransform": "3.0.0",
	"gsap-ticker-events": "3.0.0",
	"gsap-global-controls": "3.0.0",
	"gsap-static-defaults": "3.0.0",
	"gsap-static-config": "3.0.0",
	"gsap-selector": "3.0.0",
	"gsap-color-props": "3.0.0",
	"gsap-skew-type": "3.0.0",
	"gsap-on-overwrite": "3.0.0",
	"gsap-overwrite-mode": "3.0.0",
	"gsap-self-param": "3.0.0",
	"gsap-yoyo-ease": "3.15.0",
	"gsap-onStartScope": "3.0.0",
	"gsap-onUpdateScope": "3.0.0",
	"gsap-onCompleteScope": "3.0.0",
	"gsap-onReverseCompleteScope": "3.0.0"
};
var LIB_OF$1 = new Map(legacyRules.map((r) => [r.id, r.library]));
var keyOf$1 = (f) => `${f.code}@${f.start}`;
var mixedWithout = (mixed, installed = {}) => Object.fromEntries(Object.entries(mixed).filter(([lib]) => !installed[lib]));
function whereText(lib, hit, all) {
	const sum = (list) => list.reduce((n, u) => n + u.pages, 0);
	const versions = `${LIB_LABEL[lib]} ${hit.map((u) => shownVersion(u.version)).join(", ")}`;
	const file = hit[0].example.split("/").pop();
	return tr(` 이 파일을 쓰는 페이지 ${sum(all)}곳 중 ${sum(hit)}곳(${versions})에서 문제가 됩니다. 예: ${file}`, ` This affects ${sum(hit)} of the ${sum(all)} pages that use this file (${versions}), such as ${file}.`);
}
function checkMixed(base, mixed, run) {
	const out = new Map(base.map((f) => [keyOf$1(f), f]));
	for (const [lib, every] of Object.entries(mixed)) {
		const uses = [...every].sort((a, b) => b.pages - a.pages).slice(0, MAX_VERSIONS).sort((a, b) => compareVersions(a.version, b.version));
		const found = /* @__PURE__ */ new Map();
		for (const use of uses) for (const finding of run(lib, use.version)) {
			const seen = found.get(keyOf$1(finding));
			if (!seen || finding.severity === "warning" && seen.finding.severity !== "warning") found.set(keyOf$1(finding), {
				finding,
				hit: [use]
			});
			else if (finding.severity === seen.finding.severity) seen.hit.push(use);
		}
		for (const [key, { finding, hit }] of found) {
			const partly = hit.length < uses.length;
			if (partly ? finding.severity !== "warning" : LIB_OF$1.get(finding.code) !== lib) continue;
			const since = REPLACEMENT_SINCE[finding.code];
			const safe = since !== void 0 && compareVersions(uses[0].version, since) >= 0;
			out.set(key, {
				...finding,
				message: finding.message + (partly ? whereText(lib, hit, uses) : ""),
				fix: safe ? finding.fix : void 0
			});
		}
	}
	return [...out.values()].sort((a, b) => a.start - b.start);
}
// src/next.ts
var RULES$3 = new Map(legacyRules.filter((r) => r.library === "next").map((r) => [r.id, r]));
var OPEN = "([{";
var CLOSE = ")]}";
function closing(code, open) {
	let depth = 0;
	for (let i = open; i < code.length; i++) if (OPEN.includes(code[i])) depth++;
	else if (CLOSE.includes(code[i]) && --depth === 0) return i;
	return -1;
}
function split(code, from, to) {
	const out = [];
	let depth = 0;
	let start = from;
	for (let i = from; i < to; i++) if (OPEN.includes(code[i])) depth++;
	else if (CLOSE.includes(code[i])) depth--;
	else if (code[i] === "," && depth === 0) {
		out.push({
			start,
			end: i
		});
		start = i + 1;
	}
	return code.slice(start, to).trim() ? [...out, {
		start,
		end: to
	}] : out;
}
/** 반환 타입의 { } 건너뛰기 */
function bodyAfter(code, paramsEnd) {
	for (let i = paramsEnd + 1; i < code.length; i++) {
		if (code.startsWith("=>", i)) {
			const start = i + 2 + /^\s*/.exec(code.slice(i + 2))[0].length;
			if (OPEN.includes(code[start])) return {
				start,
				end: closing(code, start)
			};
			const end = code.indexOf("\n", start);
			return {
				start,
				end: end < 0 ? code.length : end
			};
		}
		if (code[i] !== "{") continue;
		const end = closing(code, i);
		if (end < 0) return void 0;
		if (!/[:|&<,(]\s*$/.test(code.slice(paramsEnd + 1, i))) return {
			start: i,
			end
		};
		i = end;
	}
}
function maskKeepingTemplates(text) {
	const masked = mask(text);
	let out = masked;
	for (const m of masked.matchAll(/`\s*`/g)) {
		const end = m.index + m[0].length - 1;
		for (let i = text.indexOf("${", m.index); i >= 0 && i < end; i = text.indexOf("${", i + 2)) {
			const close = closing(mask(text.slice(i + 1, end)), 0);
			if (close > 0) out = out.slice(0, i + 2) + mask(text.slice(i + 2, i + 1 + close)) + out.slice(i + 1 + close);
		}
	}
	return out;
}
var HANDLERS = "GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";
/** route handler는 두 번째 인자 */
function entryFunctions(code) {
	const names = [...code.matchAll(/export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$/gm)].map((m) => m[1]).filter((n) => n !== "async" && n !== "function");
	const own = `generateMetadata|generateViewport|${HANDLERS}`;
	return [
		String.raw`export\s+default\s+(?:async\s+)?function\s*[\w$]*\s*\(`,
		String.raw`export\s+default\s+(?:async\s*)?\(`,
		String.raw`export\s+(?:async\s+)?function\s+(?<name>${own})\s*\(`,
		String.raw`export\s+const\s+(?<name>${own})\s*=\s*(?:async\s*)?\(`,
		...names.flatMap((n) => [String.raw`function\s+${n.replace(/\$/g, "\\$&")}\s*\(`, String.raw`const\s+${n.replace(/\$/g, "\\$&")}\s*=\s*(?:async\s*)?\(`])
	].flatMap((p) => [...code.matchAll(new RegExp(p, "g"))].flatMap((m) => {
		const open = m.index + m[0].length - 1;
		const end = closing(code, open);
		const body = end < 0 ? void 0 : bodyAfter(code, end);
		const arg = end < 0 ? void 0 : split(code, open + 1, end)[new RegExp(`^(?:${HANDLERS})$`).test(m.groups?.name ?? "") ? 1 : 0];
		return body && body.end > 0 && arg ? [{
			arg,
			body
		}] : [];
	}));
}
var PROPS = ["params", "searchParams"];
var escaped = (s) => s.replace(/[$.]/g, "\\$&");
function firstSyncUse(code, body, expr) {
	const src = code.slice(body.start, body.end);
	const name = `(?<![\\w$.])${escaped(expr)}(?![\\w$])`;
	if ([
		String.raw`\bawait\s+${name}`,
		String.raw`\buse\s*\(\s*${name}`,
		String.raw`${name}\s*\.\s*(?:then|catch|finally)\b`,
		String.raw`\bPromise\s*\.\s*all\w*\s*\(`,
		String.raw`${name}\s*=[^=]`
	].some((re) => new RegExp(re).test(src))) return void 0;
	const use = new RegExp(String.raw`${name}(?=\s*(?:\?\.|\.|\[))|(?<=\}\s*=\s*)${name}`).exec(src);
	return use ? {
		start: body.start + use.index,
		end: body.start + use.index + expr.length
	} : void 0;
}
function destructured(code, open) {
	const locals = [];
	const nested = [];
	for (const piece of split(code, open + 1, closing(code, open))) {
		const m = /^\s*(\w+)\s*(?::\s*(?:([A-Za-z_$][\w$]*)|(\{)))?/.exec(code.slice(piece.start, piece.end));
		if (!m || !PROPS.includes(m[1])) continue;
		const start = piece.start + m[0].indexOf(m[1]);
		if (m[3]) nested.push({
			start,
			end: start + m[1].length
		});
		else locals.push(m[2] ?? m[1]);
	}
	return {
		locals,
		nested
	};
}
/** getPost(params) */
function helperUses(code, body, expr) {
	return [...code.slice(body.start, body.end).matchAll(new RegExp(String.raw`(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(\s*${escaped(expr)}\s*\)`, "g"))].flatMap((call) => {
		const at = new RegExp(String.raw`function\s+${escaped(call[1])}\s*\(`).exec(code);
		if (!at) return [];
		const open = at.index + at[0].length - 1;
		const end = closing(code, open);
		const own = end < 0 ? void 0 : bodyAfter(code, end);
		const name = /^\s*([A-Za-z_$][\w$]*)/.exec(code.slice(open + 1, end))?.[1];
		return own && name ? firstSyncUse(code, own, name) ?? [] : [];
	});
}
function syncParams(code) {
	const hits = entryFunctions(code).flatMap(({ arg, body }) => {
		const start = arg.start + /^\s*/.exec(code.slice(arg.start))[0].length;
		const find = (exprs) => exprs.flatMap((e) => firstSyncUse(code, body, e) ?? helperUses(code, body, e));
		if (code[start] === "{") {
			const { locals, nested } = destructured(code, start);
			const shadowed = (n) => new RegExp(String.raw`\b(?:const|let)\s+(?:\{[^}]*)?\b${escaped(n)}\b`).test(code.slice(body.start, body.end));
			return [...nested, ...find(locals.filter((n) => !shadowed(n)))];
		}
		const props = /^[A-Za-z_$][\w$]*/.exec(code.slice(start))?.[0];
		if (!props) return [];
		const taken = new RegExp(String.raw`\{(?=[^{}]*\}\s*=\s*${escaped(props)}\s*[;\n])`).exec(code.slice(body.start, body.end));
		const { locals, nested } = taken ? destructured(code, body.start + taken.index) : {
			locals: [],
			nested: []
		};
		return [...nested, ...find([...PROPS.map((p) => `${props}.${p}`), ...locals])];
	});
	return hits.filter((h, i) => hits.findIndex((x) => x.start === h.start) === i);
}
var REQUEST_API = "cookies|headers|draftMode";
function syncRequestApis(text, code) {
	const strings = mask(text, true);
	const calls = [];
	for (const m of strings.matchAll(/import\s*(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))\s*from\s*["']next\/headers["']/g)) {
		if (m[2]) calls.push(String.raw`${escaped(m[2])}\s*\.\s*(?:${REQUEST_API})`);
		for (const n of (m[1] ?? "").split(",")) {
			const [, name, alias] = new RegExp(String.raw`^\s*(${REQUEST_API})(?:\s+as\s+([\w$]+))?\s*$`).exec(n) ?? [];
			if (name) calls.push(escaped(alias ?? name));
		}
	}
	return calls.flatMap((call) => [...code.matchAll(new RegExp(String.raw`(?<![\w$.])(?:${call})\s*\(\s*\)`, "g"))].flatMap((m) => {
		const before = code.slice(Math.max(0, m.index - 200), m.index);
		const after = code.slice(m.index + m[0].length);
		if (/\b(?:await|use\s*\()\s*\(?\s*$/.test(before)) return [];
		const hit = {
			start: m.index,
			end: m.index + m[0].length
		};
		if (/^\s*\??\.\s*(?!then\b|catch\b|finally\b)/.test(after)) return [hit];
		if (/\}\s*=\s*$/.test(before)) return [hit];
		const name = /\b(?:const|let)\s+([\w$]+)\s*=\s*$/.exec(before)?.[1];
		if (!name) return [];
		return new RegExp(String.raw`(?<![\w$.])${escaped(name)}\s*\??\.\s*(?:get|getAll|has|set|delete|entries|forEach|isEnabled|enable|disable)\b`).test(after) && !new RegExp(String.raw`\bawait\s+${escaped(name)}\b`).test(after) ? [hit] : [];
	}));
}
function tagEnd(code, start) {
	let depth = 0;
	for (let i = start; i < code.length; i++) if (code[i] === "{") depth++;
	else if (code[i] === "}") depth--;
	else if (code[i] === ">" && depth <= 0) return i;
	return code.length;
}
function allowedQualities(config) {
	const code = mask(config);
	if (!/\bqualities\b/.test(code)) return ["75"];
	return /\bqualities\s*:\s*\[([\d,\s]*)\]/.exec(code)?.[1].match(/\d+/g) ?? void 0;
}
function imageQuality(text, code, config) {
	const allowed = allowedQualities(config);
	if (!allowed) return [];
	const name = /import\s+([\w$]+)[^;\n]*from\s*["']next\/image["']/.exec(mask(text, true))?.[1];
	if (!name) return [];
	return [...code.matchAll(new RegExp(String.raw`<${escaped(name)}(?=[\s/>])`, "g"))].flatMap((m) => {
		const tag = code.slice(m.index, tagEnd(code, m.index));
		const q = /(?<=\s)quality\s*=\s*\{\s*(\d+)\s*\}/.exec(tag);
		return q && !allowed.includes(q[1]) ? [{
			start: m.index + q.index,
			end: m.index + q.index + q[0].length
		}] : [];
	});
}
function nextFindings(text, kind, version, config = "") {
	if (!version || kind.lang !== "js" && kind.lang !== "jsx" || kind.markup) return [];
	const code = mask(text);
	const out = [];
	const add = (id, hits) => {
		const rule = RULES$3.get(id);
		if (compareVersions(version, rule.since) >= 0) for (const h of hits) out.push(ruleFinding(rule, h.start, h.end, void 0, {
			lang: kind.lang,
			installed: { next: version }
		}));
	};
	if (kind.role === "app") add("next-sync-params", syncParams(maskKeepingTemplates(text)));
	add("next-sync-request-api", syncRequestApis(text, code));
	add("next-image-quality", imageQuality(text, code, config));
	return out.sort((a, b) => a.start - b.start);
}
// src/tailwind.ts
var RULES$2 = new Map(legacyRules.filter((r) => r.library === "tailwind").map((r) => [r.id, r]));
var blank$1 = (s) => s.replace(/[^\n]/g, " ");
var HEAD = String.raw`(?<![\w\-./[])`;
var TAIL = String.raw`(?![\w\-/.])`;
var OPACITY = new RegExp(String.raw`${HEAD}(?:bg|text|border|divide|ring|placeholder)-opacity-(?:\d+${TAIL}|\[[^\]\s]+\])`, "g");
var TRANSFORM_NONE = new RegExp(`${HEAD}transform-none${TAIL}`, "g");
var TRANSITION = new RegExp(String.raw`${HEAD}transition-\[([^\]\s]*)\]`, "g");
var INDIVIDUAL = new RegExp(String.raw`${HEAD}-?(?:scale|rotate|translate)-[\w[(]`);
/** 3과 4에서 크기가 다름 */
var RESIZED = String.raw`(?:drop-shadow|shadow|backdrop-blur|blur|rounded(?:-[trblse]{1,2})?)-`;
var DISPLAY = /(?<![\w\-:[])(?:inline-flex|inline-block|inline-grid|flex|block|grid|inline|table|contents|flow-root)(?![\w\-/])/;
var LOADED = /@reference\b|@import\s+(?:url\(\s*)?["'][^"']*tailwind/;
function strings(text) {
	return [...mask(text).matchAll(/(["'`])(\s*)\1/g)].map((m) => ({
		start: m.index + 1,
		text: text.slice(m.index + 1, m.index + 1 + m[2].length)
	}));
}
function classAttributes(html) {
	return [...html.matchAll(/(?<=[\s:])class(?:Name)?\s*=\s*(["'])/g)].map((m) => {
		const start = m.index + m[0].length;
		let i = start;
		while (i < html.length && html[i] !== m[1]) {
			const close = html.startsWith("${", i) ? "}" : html.startsWith("<%", i) ? "%>" : void 0;
			const end = close ? html.indexOf(close, i) : -1;
			i = end < 0 ? i + 1 : end + close.length;
		}
		return {
			start,
			text: html.slice(start, i)
		};
	});
}
var applies = (css, offset = 0) => [...css.matchAll(/@apply\s+([^;}]+)/g)].map((m) => ({
	start: offset + m.index + m[0].length - m[1].length,
	text: m[1]
}));
var withoutCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, blank$1);
var all = (region, re, keep = () => true) => [...region.text.matchAll(re)].filter(keep).map((m) => ({
	start: region.start + m.index,
	end: region.start + m.index + m[0].length
}));
var first = (text, re, offset = 0) => {
	const m = re.exec(text);
	return m ? [{
		start: offset + m.index,
		end: offset + m.index + m[0].length
	}] : [];
};
function configKeys(text) {
	const code = mask(text);
	let depth = 0;
	const out = [];
	for (const m of code.matchAll(/[{}]|(?<![\w$.])(?:corePlugins|safelist|separator)(?=\s*:)/g)) if (m[0] === "{") depth++;
	else if (m[0] === "}") depth--;
	else if (depth === 1) out.push({
		start: m.index,
		end: m.index + m[0].length
	});
	return out;
}
function hiddenTags(text) {
	return [...text.matchAll(/<[a-zA-Z][^<>]*>/g)].flatMap((tag) => {
		const attr = /(?<=\s)hidden(?=[\s=/>])/.exec(tag[0].replace(/"[^"]*"|'[^']*'/g, blank$1));
		if (!attr || /^hidden\s*=\s*(?:\{\s*false\s*\}|["']until-found)/.test(tag[0].slice(attr.index))) return [];
		if (!classAttributes(tag[0]).some((r) => DISPLAY.test(r.text))) return [];
		return [{
			start: tag.index + attr.index,
			end: tag.index + attr.index + attr[0].length
		}];
	});
}
var MAX_TAG = 3e3;
function tagAround(text, at) {
	const before = text.slice(Math.max(0, at - MAX_TAG), at);
	const open = [...before.matchAll(/<[A-Za-z]/g)].pop();
	if (!open) return "";
	const start = at - before.length + open.index;
	let quote = "";
	let depth = 0;
	for (let i = start; i < text.length && i < start + MAX_TAG; i++) {
		const c = text[i];
		if (quote) quote = c === quote ? "" : quote;
		else if (c === "\"" || c === "'" || c === "`") quote = c;
		else if (c === "{") depth++;
		else if (c === "}") depth--;
		else if (c === ">" && depth <= 0) return i > at ? text.slice(start, i) : "";
	}
	return "";
}
var assembled = (text, region) => [...all(region, new RegExp(String.raw`${HEAD}${RESIZED}(?=\$\{)`, "g")), .../^["'`]\s*\+/.test(text.slice(region.start + region.text.length)) ? all(region, new RegExp(`${HEAD}${RESIZED}$`, "g")) : []];
function tailwindFindings(text, kind, version, upgrading = false) {
	if (!version || compareVersions(version, "4.0") < 0) return [];
	const out = [];
	const add = (id, hits) => {
		const rule = RULES$2.get(id);
		if (!rule.upgradeOnly || upgrading) for (const h of hits) out.push(ruleFinding(rule, h.start, h.end, void 0, {
			lang: kind.lang,
			installed: { tailwind: version }
		}));
	};
	const regions = [];
	if (kind.lang === "scss" || kind.lang === "css") {
		const css = kind.lang === "scss" ? mask(text, true) : withoutCssComments(text);
		regions.push(...applies(css));
		if (kind.lang === "scss") add("tailwind-sass", first(css, /@tailwind\b|@apply\b|@(?:use|import|forward)\s+["']tailwindcss/));
		else if (kind.role === "module" && !LOADED.test(css)) add("tailwind-apply-reference", first(css, /@apply\b/));
	} else {
		const script = kind.markup ? scriptOnly(text) : text;
		const literals = strings(script);
		regions.push(...literals);
		add("tailwind-resolve-config", literals.flatMap((r) => all(r, /^tailwindcss\/resolveConfig(?:\.js)?$/g)));
		for (const r of literals) add("tailwind-assembled-class", assembled(script, r));
		if (kind.role === "config") add("tailwind-config-options", configKeys(text));
		const html = kind.markup ? text.replace(/<!--[\s\S]*?-->|<%--[\s\S]*?--%>/g, blank$1) : mask(text, true);
		add("tailwind-hidden-display", hiddenTags(html));
		if (kind.markup) {
			const outside = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, blank$1);
			const attributes = classAttributes(outside);
			regions.push(...attributes);
			for (const r of attributes) add("tailwind-assembled-class", assembled(outside, r));
			if (kind.role === "component") for (const m of html.matchAll(/(<style\b([^>]*)>)([\s\S]*?)<\/style\s*>/gi)) {
				const at = m.index + m[1].length;
				const css = withoutCssComments(m[3]);
				regions.push(...applies(css, at));
				if (/\blang\s*=\s*["'](?:scss|sass|less|stylus|styl)["']/.test(m[2])) add("tailwind-sass", first(css, /@tailwind\b|@apply\b/, at));
				else if (!LOADED.test(css)) add("tailwind-apply-reference", first(css, /@apply\b/, at));
			}
		}
	}
	for (const r of regions) {
		add("tailwind-opacity", all(r, OPACITY));
		if (!/transform/.test(r.text) || !(INDIVIDUAL.test(r.text) || (kind.markup || kind.lang === "jsx" ? INDIVIDUAL.test(tagAround(text, r.start)) : false))) continue;
		add("tailwind-transform-none", all(r, TRANSFORM_NONE));
		add("tailwind-transition-transform", all(r, TRANSITION, (m) => {
			const props = m[1].split(",");
			return props.includes("transform") && !props.some((p) => [
				"scale",
				"rotate",
				"translate",
				"all"
			].includes(p));
		}));
	}
	return out.sort((a, b) => a.start - b.start);
}
var advisories_default = {
	checkedAt: "2026-12-30",
	items: [
		{
			"id": "GHSA-2m3v-v2m8-q956",
			"cve": "CVE-2025-55184",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "Denial of Service Vulnerability in React Server Components",
			"ranges": [
				["19.0.0", "19.0.2"],
				["19.1.0", "19.1.3"],
				["19.2.0", "19.2.2"]
			]
		},
		{
			"id": "GHSA-2pqj-h3vj-pqgw",
			"cve": "CVE-2012-6708",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "Cross-Site Scripting in jquery",
			"ranges": [["0.0.0", "1.9.0"]]
		},
		{
			"id": "GHSA-479c-33wc-g2pg",
			"cve": "CVE-2026-23869",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "React Server Components have a Denial of Service Vulnerability",
			"ranges": [
				["19.0.0", "19.0.5"],
				["19.1.0", "19.1.6"],
				["19.2.0", "19.2.5"]
			]
		},
		{
			"id": "GHSA-579v-mp3v-rrw5",
			"cve": "CVE-2011-4969",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "jQuery vulnerable to Cross-Site Scripting (XSS)",
			"ranges": [["0.0.0", "1.6.3"]]
		},
		{
			"id": "GHSA-6c3j-c64m-qhgq",
			"cve": "CVE-2019-11358",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "XSS in jQuery as used in Drupal, Backdrop CMS, and other products",
			"ranges": [["1.1.4", "3.4.0"]]
		},
		{
			"id": "GHSA-6g8v-hpgw-h2v7",
			"cve": "CVE-2020-28478",
			"library": "gsap",
			"package": "gsap",
			"severity": "high",
			"type": "prototype",
			"summary": "Prototype pollution in gsap",
			"ranges": [["0.0.0", "3.6.0"]]
		},
		{
			"id": "GHSA-7gmr-mq3h-m5h9",
			"cve": "CVE-2025-67779",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "Denial of Service Vulnerability in React Server Components",
			"ranges": [
				["19.0.2", "19.0.3"],
				["19.1.3", "19.1.4"],
				["19.2.2", "19.2.3"]
			]
		},
		{
			"id": "GHSA-83fc-fqcc-2hmg",
			"cve": "CVE-2026-23864",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "React Server Components have multiple Denial of Service Vulnerabilities",
			"ranges": [
				["19.2.0", "19.2.4"],
				["19.1.0", "19.1.5"],
				["19.0.0", "19.0.4"]
			]
		},
		{
			"id": "GHSA-925w-6v3x-g4j4",
			"cve": "CVE-2025-55183",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "moderate",
			"type": "exposure",
			"summary": "Source Code Exposure Vulnerability in React Server Components",
			"ranges": [
				["19.0.0", "19.0.2"],
				["19.1.0", "19.1.3"],
				["19.2.0", "19.2.2"]
			]
		},
		{
			"id": "GHSA-fv66-9v8q-g76r",
			"cve": "CVE-2025-55182",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "critical",
			"type": "rce",
			"summary": "React Server Components are Vulnerable to RCE",
			"ranges": [
				["19.0.0", "19.0.1"],
				["19.1.0", "19.1.2"],
				["19.2.0", "19.2.1"]
			]
		},
		{
			"id": "GHSA-g53w-52xc-2j85",
			"cve": "CVE-2013-7035",
			"library": "react",
			"package": "react",
			"severity": "moderate",
			"type": "xss",
			"summary": "Cross-Site Scripting in react",
			"ranges": [["0.4.0", "0.4.2"], ["0.5.0", "0.5.2"]]
		},
		{
			"id": "GHSA-gxr4-xjj5-5px2",
			"cve": "CVE-2020-11022",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "Potential XSS vulnerability in jQuery",
			"ranges": [["1.12.0", "3.5.0"]]
		},
		{
			"id": "GHSA-hg79-j56m-fxgv",
			"library": "react",
			"package": "react",
			"severity": "high",
			"type": "xss",
			"summary": "Cross-Site Scripting in react",
			"ranges": [["0.0.1", "0.14.0"]]
		},
		{
			"id": "GHSA-hmx5-qpq5-p643",
			"cve": "CVE-2026-27212",
			"library": "swiper",
			"package": "swiper",
			"severity": "critical",
			"type": "prototype",
			"summary": "Prototype pollution in swiper",
			"ranges": [["6.5.1", "12.1.2"]]
		},
		{
			"id": "GHSA-jpcq-cgw6-v4j6",
			"cve": "CVE-2020-11023",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "Potential XSS vulnerability in jQuery",
			"ranges": [["1.0.3", "3.5.0"]]
		},
		{
			"id": "GHSA-mvjj-gqq2-p4hw",
			"cve": "CVE-2018-6341",
			"library": "react",
			"package": "react-dom",
			"severity": "moderate",
			"type": "xss",
			"summary": "Cross-Site Scripting in react-dom",
			"ranges": [
				["16.0.0", "16.0.1"],
				["16.1.0", "16.1.2"],
				["16.2.0", "16.2.1"],
				["16.3.0", "16.3.3"],
				["16.4.0", "16.4.2"]
			]
		},
		{
			"id": "GHSA-p3hc-fv2j-rp68",
			"cve": "CVE-2021-23370",
			"library": "swiper",
			"package": "swiper",
			"severity": "critical",
			"type": "prototype",
			"summary": "Prototype Pollution in swiper",
			"ranges": [["0.0.0", "6.5.1"]]
		},
		{
			"id": "GHSA-q4m3-2j7h-f7xw",
			"cve": "CVE-2020-7656",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "Cross-Site Scripting in jquery",
			"ranges": [["1.2.1", "1.9.0"]]
		},
		{
			"id": "GHSA-rmxg-73gg-4p98",
			"cve": "CVE-2015-9251",
			"library": "jquery",
			"package": "jquery",
			"severity": "moderate",
			"type": "xss",
			"summary": "Cross-Site Scripting (XSS) in jquery",
			"ranges": [["0.0.0", "1.12.2"], ["1.12.3", "3.0.0"]]
		},
		{
			"id": "GHSA-rv78-f8rc-xrxh",
			"cve": "CVE-2026-23870",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "Facebook React has a Denial of Service Vulnerability in React Server Components",
			"ranges": [
				["19.0.0", "19.0.6"],
				["19.1.0", "19.1.7"],
				["19.2.0", "19.2.6"]
			]
		},
		{
			"id": "GHSA-wx67-qw84-cm4g",
			"cve": "CVE-2026-44907",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "high",
			"type": "dos",
			"summary": "react-server-dom: Denial of Service in Server Functions",
			"ranges": [
				["19.0.0", "19.0.8"],
				["19.1.0", "19.1.9"],
				["19.2.0", "19.2.8"]
			]
		},
		{
			"id": "GHSA-xqc2-xf4c-x3h3",
			"cve": "CVE-2026-126187",
			"library": "react",
			"package": "react-server-dom-webpack",
			"severity": "critical",
			"type": "rce",
			"summary": "React: Unauthenticated Remote Code Execution in React Server Components",
			"ranges": [
				["19.0.0", "19.0.9"],
				["19.1.0", "19.1.10"],
				["19.2.0", "19.2.9"],
				["19.3.0", "19.3.1"]
			]
		}
	]
};
// ../src/lib/advisories.ts
var ADVISORIES = advisories_default.items;
advisories_default.checkedAt;
var SEVERITY = [
	"critical",
	"high",
	"moderate",
	"low"
];
var bySeverity = (a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity);
var affects = (a, version) => a.ranges.find(([from, fixed]) => compareVersions(version, from) >= 0 && (fixed === null || compareVersions(version, fixed) < 0));
/** safe: 취약점이 하나도 없는 가장 가까운 다음 버전 */
function vulnerabilitiesOf(library, version) {
	const all = ADVISORIES.filter((a) => a.library === library);
	const advisories = all.filter((a) => affects(a, version)).sort(bySeverity);
	if (!advisories.length) return void 0;
	let safe = version;
	for (;;) {
		const range = all.map((a) => affects(a, safe)).find((r) => r !== void 0);
		if (!range) return {
			advisories,
			safe
		};
		if (range[1] === null) return { advisories };
		safe = range[1];
	}
}
// src/vulnerable.ts
var VULNERABLE = "vulnerable-version";
var TYPE_NAME = (a) => ({
	rce: tr("원격 코드 실행", "remote code execution"),
	dos: tr("서비스 거부", "denial of service"),
	prototype: tr("프로토타입 오염", "prototype pollution"),
	xss: "XSS",
	exposure: tr("소스 코드 노출", "source code exposure")
})[a.type] ?? a.summary;
var blank = (s) => s.replace(/[^\n]/g, " ");
var withoutMarkupComments = (text) => text.replace(/<!--[\s\S]*?-->|<%--[\s\S]*?--%>/g, blank);
var withoutCodeComments = (text) => text.replace(/\/\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gm, blank);
function cdnImportsAt(script) {
	return [...withoutCodeComments(script).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|"[^"\n]+"\s*:\s*)(["'])(https?:\/\/[^"'\n]+)\1/dg)].map((m) => {
		const [start, end] = m.indices[2];
		return {
			src: m[2],
			start,
			end
		};
	});
}
/** CDN의 swiper@12.1은 12.1의 마지막 패치 */
var servedVersion = (src, version) => /@v?\d+\.\d+(?![\d.])/.test(src) && version.split(".").length === 2 ? `${version}.999` : version;
function vulnerableFindings(text, script, markup, resolveSrc = versionFromName) {
	return [...markup ? scriptSrcsAt(withoutMarkupComments(text)).map((s) => ({
		...s,
		found: resolveSrc(s.src)
	})) : [], ...cdnImportsAt(markup ? withoutMarkupComments(script) : script).map((s) => ({
		...s,
		found: versionFromName(s.src)
	}))].flatMap(({ src, start, end, found }) => {
		const hit = found && vulnerabilitiesOf(found.lib, servedVersion(src, found.version));
		if (!hit) return [];
		const [worst] = hit.advisories;
		const n = hit.advisories.length;
		const lib = `${LIB_LABEL[found.lib]} ${shownVersion(found.version)}`;
		const kinds = [...new Set(hit.advisories.map(TYPE_NAME))].join(", ");
		const update = hit.safe ? tr(` ${hit.safe} 이상으로 올리세요.`, ` Update to ${hit.safe} or later.`) : tr(" 아직 수정된 버전이 없습니다.", " There is no fixed version yet.");
		return [{
			start,
			end,
			severity: worst.severity === "critical" || worst.severity === "high" ? "warning" : "info",
			code: VULNERABLE,
			message: tr(`${lib}에는 알려진 보안 취약점이 ${n}건 있습니다(${kinds}).${update}`, `${lib} has ${n} known ${n === 1 ? "vulnerability" : "vulnerabilities"} (${kinds}).${update}`),
			docsUrl: `https://github.com/advisories/${worst.id}`
		}];
	});
}
// src/check.ts
var EXT = {
	".js": { lang: "js" },
	".mjs": { lang: "js" },
	".cjs": { lang: "js" },
	".ts": {
		lang: "js",
		ts: true
	},
	".mts": {
		lang: "js",
		ts: true
	},
	".cts": {
		lang: "js",
		ts: true
	},
	".jsx": { lang: "jsx" },
	".tsx": {
		lang: "jsx",
		ts: true
	},
	".scss": { lang: "scss" },
	".css": { lang: "css" },
	".html": {
		lang: "js",
		markup: true
	},
	".htm": {
		lang: "js",
		markup: true
	},
	".vue": {
		lang: "js",
		markup: true,
		role: "component"
	},
	".svelte": {
		lang: "js",
		markup: true,
		role: "component"
	},
	".jsp": {
		lang: "js",
		markup: true
	},
	".php": {
		lang: "js",
		markup: true
	}
};
Object.keys(EXT);
function langOf(path) {
	const name = path.toLowerCase();
	if (/\.min\.(js|css)$/.test(name) || name.endsWith(".d.ts")) return void 0;
	const ext = name.match(/\.[a-z]+$/)?.[0];
	const kind = ext ? EXT[ext] : void 0;
	if (name.endsWith(".module.css")) return {
		lang: "css",
		role: "module"
	};
	if (/(?:^|[\\/])tailwind\.config\.[cm]?[jt]s$/.test(name)) return {
		lang: "js",
		role: "config"
	};
	if (kind && /(?:^|[\\/])app[\\/](?:.*[\\/])?(?:page|layout|default|route)\.[jt]sx?$/.test(name)) return {
		...kind,
		role: "app"
	};
	return kind;
}
function positioner(text) {
	const starts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
	return (offset) => {
		let lo = 0;
		let hi = starts.length - 1;
		while (lo < hi) {
			const mid = lo + hi + 1 >> 1;
			if (starts[mid] <= offset) lo = mid;
			else hi = mid - 1;
		}
		return {
			line: lo + 1,
			column: offset - starts[lo] + 1
		};
	};
}
var DATA_BASELINE = (() => {
	const out = {};
	for (const i of allItems) {
		if (!("library" in i) || !i.library || !VENDOR_LIBS.includes(i.library.name)) continue;
		const min = parseRange(i.library.versionRange)?.min;
		const lib = i.library.name;
		if (min && !out[lib]) out[lib] = min;
	}
	return out;
})();
function behindFindings(text, resolveSrc, config, ownBaselineOnly = false) {
	const out = [];
	for (const { src, start, end } of scriptSrcsAt(withoutMarkupComments(text))) {
		const found = resolveSrc(src);
		if (!found) continue;
		const own = config?.baseline[found.lib];
		const base = own ?? (ownBaselineOnly ? void 0 : DATA_BASELINE[found.lib]);
		if (!base || compareVersions(found.version, base) >= 0) continue;
		const loaded = `${LIB_LABEL[found.lib]} ${shownVersion(found.version)}`;
		out.push({
			start,
			end,
			severity: "info",
			code: "version-behind",
			quiet: !own,
			message: own ? tr(`불러오는 버전(${loaded})이 keydocs.json에 정한 ${base}보다 낮습니다.`, `This page loads ${loaded}, which is older than the ${base} set in keydocs.json.`) : tr(`불러오는 버전(${loaded})이 keydocs 기준인 ${base}보다 낮습니다. 다른 버전을 기준으로 하려면 keydocs.json의 baseline에 적으세요.`, `This page loads ${loaded}, which is older than the keydocs baseline ${base}. To use another version, set baseline in keydocs.json.`)
		});
	}
	return out;
}
var TYPE_CAUGHT = new Set(legacyRules.filter((r) => r.caughtByTypes).map((r) => r.id));
var LIB_OF = new Map(legacyRules.map((r) => [r.id, r]));
function shownByTypes(f, typed = {}) {
	if (f.fromInstalledTypes) return true;
	const rule = TYPE_CAUGHT.has(f.code) ? LIB_OF.get(f.code) : void 0;
	const version = rule && typed[rule.library];
	return !!version && compareVersions(version, rule.removedIn ?? rule.since) >= 0;
}
function analyze(text, kind, project = {}, opts = {}) {
	const installed = {
		...baselineVersions(opts.config?.baseline ?? {}),
		...project.installed
	};
	const script = kind.markup ? scriptOnly(text) : text;
	const lintWith = (versions) => [
		...kind.lang === "css" ? [] : lint(script, withBuiltinTypes({
			lang: kind.lang,
			...project,
			installed: versions,
			upgrading: opts.upgrading
		})),
		...kind.markup ? markupFindings(text, {
			lang: kind.lang,
			installed: versions
		}) : [],
		...tailwindFindings(text, kind, versions.tailwind, opts.upgrading),
		...nextFindings(text, kind, versions.next, project.nextConfig)
	];
	const checked = checkMixed(lintWith(installed), opts.mixed ?? {}, (lib, version) => lintWith({
		...installed,
		[lib]: version
	}));
	const findings = kind.ts && opts.upgrading === void 0 ? checked.filter((f) => !shownByTypes(f, project.typed)) : checked;
	if (kind.lang === "js" || kind.lang === "jsx") findings.push(...a11yFindings(text, script, opts.included));
	if (kind.lang !== "css" && kind.lang !== "scss" && opts.upgrading === void 0) findings.push(...vulnerableFindings(text, script, !!kind.markup, opts.resolveSrc));
	if (kind.markup && opts.resolveSrc) {
		const vulnerable = new Set(findings.filter((f) => f.code === VULNERABLE).map((f) => f.start));
		findings.push(...behindFindings(text, opts.resolveSrc, opts.config, opts.ownBaselineOnly).filter((f) => !f.quiet || !vulnerable.has(f.start)));
	}
	return withoutDisabled(text, applyRules(findings, opts.config?.rules ?? {}));
}
function checkText(file, raw, project = {}, opts = {}) {
	const kind = langOf(file);
	if (!kind) return [];
	const text = raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw;
	const at = positioner(text);
	return analyze(text, kind, project, opts).map((f) => {
		const s = at(f.start);
		const e = at(f.end);
		return {
			file,
			line: s.line,
			column: s.column,
			endLine: e.line,
			endColumn: e.column,
			severity: f.severity,
			code: f.code,
			message: f.message,
			docsUrl: f.docsUrl,
			fix: f.fix?.text,
			...f.quiet ? { deprecated: true } : {},
			...f.library && f.version ? {
				library: f.library,
				version: f.version
			} : {}
		};
	}).sort((a, b) => a.line - b.line || a.column - b.column);
}
function summarize(results, files, skipped = [], hidden = 0) {
	return {
		files,
		warnings: results.filter((r) => r.severity === "warning").length,
		infos: results.filter((r) => r.severity === "info").length,
		...hidden ? { hidden } : {},
		...skipped.length ? { skipped } : {}
	};
}
function versionLine(detected = {}) {
	const parts = Object.values(detected).map((e) => `${LIB_LABEL[e.lib]} ${shownVersion(e.version)}`);
	return parts.length ? `찾은 버전: ${parts.join(" · ")} (페이지에서 불러오는 버전을 못 찾은 파일용 기본값. 페이지별 <script> · node_modules가 우선)` : "";
}
function configLine(c) {
	const base = Object.entries(c.baseline).map(([lib, v]) => `${LIB_LABEL[lib]} ${v}`);
	const off = Object.entries(c.rules).filter(([, v]) => v === "off").map(([id]) => id);
	const changed = Object.entries(c.rules).filter(([, v]) => v !== "off").map(([id, v]) => `${id}=${v}`);
	const parts = [
		base.length ? `기준 ${base.join(" · ")}` : "",
		off.length ? `규칙 끔 ${off.join(" · ")}` : "",
		changed.length ? `규칙 세기 ${changed.join(" · ")}` : ""
	].filter(Boolean);
	return `${c.file}: ${parts.join(" / ") || "설정 없음"}`;
}
function headLines(detected, configs) {
	const head = versionLine(detected);
	return [...configs.map(configLine), ...head ? [head] : []];
}
function tailLines(sum) {
	const out = [sum.warnings + sum.infos === 0 ? `✓ 파일 ${sum.files}개 검사, 문제 없음` : `파일 ${sum.files}개 검사: 경고 ${sum.warnings}개 · 정보 ${sum.infos}개`];
	if (sum.hidden) out.push(`아직 동작하는 옛 문법 · 낮은 버전 ${sum.hidden}곳 숨김 (보기: --deprecated)`);
	if (sum.skipped?.length) {
		const shown = sum.skipped.slice(0, 5).join(", ");
		out.push(`외부 라이브러리로 보고 건너뜀 ${sum.skipped.length}개 (라이선스 주석 · 라이브러리 예제 페이지): ${shown}${sum.skipped.length > 5 ? " …" : ""}`);
	}
	return out;
}
var GROUP_MIN = 10;
var GROUP_EXAMPLES = 3;
var severityText = (r) => r.severity === "warning" ? "경고" : "정보";
var position = (r) => `${r.file}:${r.line}:${r.column}`;
var basisSuffix = (r) => r.basis ? ` (${r.basis.version}: ${r.basis.file}${r.basis.line ? `:${r.basis.line}` : ""})` : "";
var fixText$1 = (r) => r.fix !== void 0 ? ` → ${r.fix}` : "";
function textLines(results, all) {
	const groups = /* @__PURE__ */ new Map();
	for (const r of results) {
		const key = `${r.severity}|${r.code}|${r.message}`;
		const list = groups.get(key);
		if (list) list.push(r);
		else groups.set(key, [r]);
	}
	const many = all ? [] : [...groups.values()].filter((g) => g.length >= GROUP_MIN);
	const grouped = new Set(many.flat());
	const lines = results.filter((r) => !grouped.has(r)).map((r) => `${position(r)}  ${severityText(r)}  ${r.message}${fixText$1(r)}${basisSuffix(r)}  [${r.code}]`);
	many.sort((a, b) => Number(b[0].severity === "warning") - Number(a[0].severity === "warning") || b.length - a.length);
	for (const g of many) {
		const first = g[0];
		const byFile = /* @__PURE__ */ new Map();
		for (const r of g) if (!byFile.has(r.file)) byFile.set(r.file, r);
		const fix = g.every((r) => r.fix === first.fix) ? fixText$1(first) : "";
		const examples = [...byFile.values()].slice(0, GROUP_EXAMPLES);
		lines.push(`${severityText(first)}  ${first.message}${fix}  [${first.code}]  ${g.length}곳 · 파일 ${byFile.size}개`);
		lines.push(...examples.map((r) => `    ${position(r)}`));
		lines.push(`    외 ${g.length - examples.length}곳`);
	}
	if (many.length) lines.push(`같은 내용 ${GROUP_MIN}곳 이상은 묶음 (전부 보기: --all)`);
	return lines;
}
function formatText(results, sum, detected = {}, configs = [], { all = false } = {}) {
	const lines = textLines(results, all);
	return [
		...headLines(detected, configs),
		...lines,
		...tailLines(sum)
	].join("\n") + "\n";
}
var formatJson = (results, sum, detected = {}, configs = []) => JSON.stringify({
	summary: sum,
	...configs.length ? { configs } : {},
	versions: detected,
	results
}, null, 2) + "\n";
/** 속성 값은 콜론, 쉼표도 이스케이프 */
var ghText = (s) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
var ghProp = (s) => ghText(s).replace(/:/g, "%3A").replace(/,/g, "%2C");
function formatGithub(results, sum, detected = {}, configs = []) {
	const lines = results.map((r) => {
		const props = [
			`file=${ghProp(r.file)}`,
			`line=${r.line}`,
			`col=${r.column}`,
			`endLine=${r.endLine}`,
			`endColumn=${r.endColumn}`,
			`title=${ghProp(`keydocs ${r.code}`)}`
		];
		const fix = r.fix !== void 0 ? ` → ${r.fix}` : "";
		const docs = r.docsUrl ? ` (${r.docsUrl})` : "";
		return `::${r.severity === "warning" ? "warning" : "notice"} ${props.join(",")}::${ghText(r.message + fix + basisSuffix(r) + docs)}`;
	});
	return [
		...headLines(detected, configs),
		...lines,
		...tailLines(sum)
	].join("\n") + "\n";
}
// src/types.ts
var TYPED_ROOT = {
	swiper: "SwiperOptions",
	lenis: "LenisOptions"
};
/** 이보다 적으면 읽기 실패 */
var MIN_ROOT_KEYS = 10;
var stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
function closeOf(src, open) {
	let depth = 0;
	for (let i = open; i < src.length; i++) if (src[i] === "{") depth++;
	else if (src[i] === "}" && --depth === 0) return i;
	return -1;
}
function membersOf(body) {
	const out = [];
	let depth = 0;
	let start = 0;
	const flush = (end) => {
		const part = body.slice(start, end);
		const m = /^\s*(?:readonly\s+)?(?:["']([^"']+)["']|([A-Za-z_$][\w$]*))\s*\??\s*([:(<])([\s\S]*)$/.exec(part);
		if (m) out.push({
			name: m[1] ?? m[2],
			type: m[3] === ":" ? m[4] : ""
		});
		start = end + 1;
	};
	for (let i = 0; i < body.length; i++) {
		const c = body[i];
		if (c === "{" || c === "(" || c === "[" || c === "<") depth++;
		else if (c === "}" || c === ")" || c === "]" || c === ">" && body[i - 1] !== "=") depth--;
		else if (depth === 0 && (c === ";" || c === "," || c === "\n")) flush(i);
	}
	flush(body.length);
	return out;
}
function blocksOf(files) {
	const blocks = /* @__PURE__ */ new Map();
	const alias = /* @__PURE__ */ new Map();
	for (const raw of files) {
		const src = stripComments(raw);
		for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)/g)) alias.set(m[2], m[1]);
		for (const m of src.matchAll(/\b(?:interface\s+([A-Za-z_$][\w$]*)(?:<[^>{]*>)?(?:\s+extends\s+([^{]+))?|type\s+([A-Za-z_$][\w$]*)(?:<[^>=]*>)?\s*=)\s*\{/g)) {
			const open = m.index + m[0].length - 1;
			const close = closeOf(src, open);
			if (close < 0) continue;
			const name = m[1] ?? m[3];
			const ext = (m[2] ?? "").split(",").map((s) => s.trim().replace(/<.*$/, "")).filter(Boolean);
			const list = blocks.get(name) ?? [];
			list.push({
				members: membersOf(src.slice(open + 1, close)),
				extends: ext
			});
			blocks.set(name, list);
		}
	}
	return {
		blocks,
		alias
	};
}
function membersFor(name, data, seen = /* @__PURE__ */ new Set()) {
	const real = data.alias.get(name) ?? name;
	if (seen.has(real)) return [];
	seen.add(real);
	return (data.blocks.get(real) ?? []).flatMap((b) => [...b.members, ...b.extends.flatMap((e) => membersFor(e, data, seen))]);
}
function typeKeys(lib, files, known = []) {
	const data = blocksOf(files);
	const root = membersFor(TYPED_ROOT[lib], data);
	const rootKeys = new Set(root.map((m) => m.name));
	if (rootKeys.size < MIN_ROOT_KEYS) return void 0;
	if (known.length && known.filter((k) => rootKeys.has(k)).length < known.length * .8) return void 0;
	const out = /* @__PURE__ */ new Map([[lib, rootKeys]]);
	for (const m of root) {
		const ref = /\b([A-Z][\w$]*Options)\b/.exec(m.type)?.[1];
		if (!ref || ref === TYPED_ROOT[lib]) continue;
		const keys = membersFor(ref, data).map((x) => x.name);
		if (keys.length) out.set(`${lib}.${m.name}`, /* @__PURE__ */ new Set([...out.get(`${lib}.${m.name}`) ?? [], ...keys]));
	}
	return out;
}
var SKIP_TYPE_DIRS = /* @__PURE__ */ new Set([
	"react",
	"vue",
	"element",
	"angular",
	"svelte",
	"solid",
	"node_modules"
]);
// src/project.ts
/** scripts/check-versions.mjs와 함께 수정 */
var NPM = {
	swiper: "swiper",
	gsap: "gsap",
	lenis: "lenis",
	jquery: "jquery",
	react: "react",
	sass: "sass",
	tailwind: "tailwindcss",
	next: "next"
};
var MAX_DTS = 400;
var MAX_UP = 30;
var TYPES_PACKAGE = {
	react: "@types/react",
	jquery: "@types/jquery"
};
async function findPackage(fs, dir, name) {
	let d = dir;
	for (let i = 0; d !== void 0 && i < MAX_UP; i++, d = fs.parent(d)) {
		const root = fs.join(d, "node_modules", name);
		const pkg = await fs.readText(fs.join(root, "package.json"));
		if (pkg === void 0) continue;
		try {
			const version = JSON.parse(pkg).version;
			if (typeof version === "string") return {
				root,
				version
			};
		} catch {}
	}
}
/** "^3.3.3" → 3.999.999 */
function versionOfRange(range) {
	const m = /^\s*([\^~]|>=)?\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-[\w.]+)?\s*$/.exec(range);
	if (!m) return void 0;
	const [, mark, major, minor, patch] = m;
	if (mark === ">=") return void 0;
	if (mark === "^" || minor === void 0) return `${major}.999.999`;
	return mark === "~" || patch === void 0 ? `${major}.${minor}.999` : `${major}.${minor}.${patch}`;
}
/** npm install 전에도 버전을 알기 위해 사용 */
async function declaredVersions(fs, dir) {
	const out = {};
	let d = dir;
	for (let i = 0; d !== void 0 && i < MAX_UP; i++, d = fs.parent(d)) {
		const at = fs.join(d, "package.json");
		const text = await fs.readText(at);
		if (text === void 0) continue;
		try {
			const pkg = JSON.parse(text);
			for (const [name, range] of Object.entries({
				...pkg.peerDependencies,
				...pkg.devDependencies,
				...pkg.dependencies
			})) {
				const version = typeof range === "string" ? versionOfRange(range) : void 0;
				if (version) out[name] ??= {
					version,
					file: String(at)
				};
			}
		} catch {
			continue;
		}
	}
	return out;
}
async function nearestNextConfig(fs, dir) {
	let d = dir;
	for (let i = 0; d !== void 0 && i < MAX_UP; i++, d = fs.parent(d)) for (const ext of [
		"ts",
		"js",
		"mjs",
		"cjs",
		"mts"
	]) {
		const text = await fs.readText(fs.join(d, `next.config.${ext}`));
		if (text !== void 0) return text;
	}
}
async function readDts(fs, root) {
	const out = [];
	const walk = async (dir) => {
		const entries = await fs.readDir(dir);
		for (const [name, isDir] of entries ?? []) {
			if (out.length >= MAX_DTS) return;
			const at = fs.join(dir, name);
			if (isDir) {
				if (!SKIP_TYPE_DIRS.has(name)) await walk(at);
			} else if (name.endsWith(".d.ts")) {
				const text = await fs.readText(at);
				if (text !== void 0) out.push(text);
			}
		}
	};
	await walk(root);
	return out;
}
async function installedVersions(fs, dir) {
	const installed = {};
	await Promise.all(Object.keys(NPM).map(async (lib) => {
		const found = await findPackage(fs, dir, NPM[lib]);
		if (found) installed[lib] = found.version;
	}));
	return installed;
}
async function loadProject(fs, dir) {
	const installed = {};
	const types = {};
	const typed = {};
	const sources = {};
	const declared = await declaredVersions(fs, dir);
	await Promise.all(Object.keys(NPM).map(async (lib) => {
		const found = await findPackage(fs, dir, NPM[lib]);
		const range = declared[NPM[lib]];
		const version = found?.version ?? range?.version;
		if (!version) return;
		installed[lib] = version;
		sources[lib] = found ? { file: String(fs.join(found.root, "package.json")) } : {
			file: range.file,
			declared: true
		};
		const own = TYPES_PACKAGE[lib];
		const typesVersion = own ? (await findPackage(fs, dir, own))?.version ?? declared[own]?.version : version;
		if (typesVersion) typed[lib] = typesVersion;
		if (found && lib in TYPED_ROOT) {
			const known = (OPTION_SCOPES.get(lib) ?? []).map((e) => e.key);
			const keys = typeKeys(lib, await readDts(fs, found.root), known);
			if (keys) types[lib] = keys;
		}
	}));
	return {
		installed,
		types,
		typed,
		sources,
		...installed.next ? { nextConfig: await nearestNextConfig(fs, dir) } : {}
	};
}
var releases_default = {
	swiper: {
		"latest": "14.5.0",
		"minors": [
			"2.7.6",
			"3.0.8",
			"3.1.7",
			"3.2.7",
			"3.3.1",
			"3.4.2",
			"4.0.7",
			"4.1.6",
			"4.2.6",
			"4.3.5",
			"4.4.6",
			"4.5.1",
			"5.0.4",
			"5.1.0",
			"5.2.1",
			"5.3.8",
			"5.4.5",
			"6.0.4",
			"6.1.3",
			"6.2.0",
			"6.3.5",
			"6.4.15",
			"6.5.9",
			"6.6.2",
			"6.7.5",
			"6.8.4",
			"7.0.9",
			"7.1.0",
			"7.2.0",
			"7.3.4",
			"7.4.1",
			"8.0.7",
			"8.1.6",
			"8.2.6",
			"8.3.2",
			"8.4.7",
			"9.0.5",
			"9.1.1",
			"9.2.4",
			"9.3.2",
			"9.4.1",
			"10.0.4",
			"10.1.0",
			"10.2.0",
			"10.3.1",
			"11.0.7",
			"11.1.15",
			"11.2.10",
			"12.0.3",
			"12.1.4",
			"12.2.0",
			"14.0.7",
			"14.1.0",
			"14.2.0",
			"14.3.0",
			"14.4.0",
			"14.5.0"
		]
	},
	gsap: {
		"latest": "3.15.1",
		"minors": [
			"1.13.2",
			"1.14.2",
			"1.15.1",
			"1.16.1",
			"1.17.0",
			"1.18.5",
			"1.19.1",
			"1.20.6",
			"2.0.2",
			"2.1.3",
			"3.0.5",
			"3.1.1",
			"3.2.6",
			"3.3.4",
			"3.4.2",
			"3.5.1",
			"3.6.1",
			"3.7.1",
			"3.8.0",
			"3.9.1",
			"3.10.4",
			"3.11.5",
			"3.12.7",
			"3.13.0",
			"3.14.2",
			"3.15.1"
		]
	},
	lenis: {
		"latest": "1.3.32",
		"minors": [
			"0.0.12",
			"0.1.18",
			"0.2.28",
			"1.0.45",
			"1.1.22",
			"1.2.3",
			"1.3.32"
		]
	},
	jquery: {
		"latest": "4.1.0",
		"minors": [
			"1.5.1",
			"1.6.3",
			"1.7.3",
			"1.8.3",
			"1.9.1",
			"1.11.3",
			"1.12.4",
			"2.1.4",
			"2.2.4",
			"3.0.0",
			"3.1.1",
			"3.2.1",
			"3.3.1",
			"3.4.1",
			"3.5.1",
			"3.6.4",
			"3.7.1",
			"3.8.0",
			"4.0.0",
			"4.1.0"
		]
	},
	react: {
		"latest": "19.3.1",
		"minors": [
			"0.0.3",
			"0.1.2",
			"0.2.6",
			"0.3.5",
			"0.5.2",
			"0.6.3",
			"0.7.1",
			"0.8.0",
			"0.9.0",
			"0.10.0",
			"0.11.2",
			"0.12.2",
			"0.13.3",
			"0.14.10",
			"15.0.2",
			"15.1.0",
			"15.2.1",
			"15.3.2",
			"15.4.2",
			"15.5.4",
			"15.6.2",
			"15.7.0",
			"16.0.0",
			"16.1.1",
			"16.2.0",
			"16.3.2",
			"16.4.2",
			"16.5.2",
			"16.6.3",
			"16.7.0",
			"16.8.6",
			"16.9.0",
			"16.10.2",
			"16.11.0",
			"16.12.0",
			"16.13.1",
			"16.14.0",
			"17.0.2",
			"18.0.0",
			"18.1.0",
			"18.2.0",
			"18.3.1",
			"19.0.9",
			"19.1.10",
			"19.2.9",
			"19.3.1"
		]
	},
	sass: {
		"latest": "2.3.0",
		"minors": [
			"0.4.3",
			"0.5.0",
			"1.0.0",
			"1.1.1",
			"1.2.1",
			"1.3.2",
			"1.4.0",
			"1.5.1",
			"1.6.2",
			"1.7.3",
			"1.8.0",
			"1.9.2",
			"1.10.4",
			"1.11.0",
			"1.12.0",
			"1.13.4",
			"1.14.3",
			"1.15.3",
			"1.16.1",
			"1.17.4",
			"1.18.0",
			"1.19.0",
			"1.20.3",
			"1.21.0",
			"1.22.12",
			"1.23.7",
			"1.24.5",
			"1.25.0",
			"1.26.12",
			"1.27.2",
			"1.28.0",
			"1.29.0",
			"1.30.0",
			"1.32.13",
			"1.33.0",
			"1.34.1",
			"1.35.2",
			"1.36.0",
			"1.37.5",
			"1.38.2",
			"1.39.2",
			"1.40.1",
			"1.41.1",
			"1.42.1",
			"1.43.5",
			"1.44.0",
			"1.45.2",
			"1.46.0",
			"1.47.0",
			"1.48.0",
			"1.49.11",
			"1.50.1",
			"1.51.0",
			"1.52.3",
			"1.53.0",
			"1.54.9",
			"1.55.0",
			"1.56.2",
			"1.57.1",
			"1.58.3",
			"1.59.3",
			"1.60.0",
			"1.61.0",
			"1.62.1",
			"1.63.6",
			"1.64.2",
			"1.65.1",
			"1.66.1",
			"1.67.0",
			"1.68.0",
			"1.69.7",
			"1.70.0",
			"1.71.1",
			"1.72.0",
			"1.74.1",
			"1.75.0",
			"1.76.0",
			"1.77.8",
			"1.78.0",
			"1.79.6",
			"1.80.7",
			"1.81.1",
			"1.82.0",
			"1.83.4",
			"1.84.0",
			"1.85.1",
			"1.86.3",
			"1.87.0",
			"1.88.0",
			"1.89.2",
			"1.90.0",
			"1.91.0",
			"1.92.1",
			"1.93.3",
			"1.94.3",
			"1.95.1",
			"1.96.0",
			"1.97.3",
			"1.98.0",
			"1.99.0",
			"1.100.0",
			"1.101.7",
			"1.102.0",
			"1.103.1",
			"1.104.1",
			"1.105.2",
			"1.106.1",
			"1.107.1",
			"1.108.2",
			"1.109.0",
			"2.0.1",
			"2.1.0",
			"2.2.0",
			"2.3.0"
		]
	}
};
// src/rules.ts
var LIBRARIES = [
	"swiper",
	"gsap",
	"lenis",
	"jquery",
	"react",
	"sass",
	"tailwind",
	"next"
];
var CONVENTIONS = {
	jquery: {
		label: "jQuery 팀 컨벤션",
		description: "IIFE + SEL · CLS · NS · CONFIG 상수 + .init()",
		lines: [
			"파일마다 IIFE로 감싸서 전역 오염 방지",
			"선택자는 `SEL`, 클래스 이름은 `CLS`, 이벤트 네임스페이스는 `NS`, 설정값은 `CONFIG` 상수 객체에 모으기",
			"모듈은 객체 리터럴 + `.init()`에서 시작, 메서드는 축약 문법(`init() {}`)",
			"이벤트에 네임스페이스 붙이기(`\"click.gnb\"` 꼴, 이름은 `NS`에) → `.off(\".gnb\")`로 한 번에 해제 · 중복 바인딩 방지",
			"jQuery 객체 변수는 `$` 접두어(`const $btn = $(SEL.btn)`), `var` 대신 `const` · `let`"
		]
	},
	a11y: {
		label: "접근성 (KWCAG 2.2)",
		description: "정지 버튼 · 포커스 링 · 숨김 텍스트 · aria-label",
		lines: [
			"자동으로 움직이는 콘텐츠(Swiper autoplay 등)는 재생 · 정지 버튼 필수",
			"`outline: none`만 쓰기 금지. `:focus-visible` 포커스 링 같이",
			"스크린리더용 숨김 텍스트는 `.blind` (`display: none`은 스크린리더도 못 읽음)",
			"아이콘만 있는 버튼은 `aria-label`, 클릭 요소는 `button` · `a`",
			"Swiper는 `a11y` 안내 문구(prevSlideMessage 등)를 한국어로"
		]
	}
};
var START = /<!-- keydocs:start([^>]*)-->/;
var END = "<!-- keydocs:end -->";
function baseline(lib) {
	for (const item of allItems) if (item.kind !== "shortcut" && item.library?.name === lib) return versionLabel(item.library.versionRange);
}
function rulesFor(lib, version) {
	return legacyRules.filter((r) => r.library === lib && !r.upgradeOnly && (!version || compareVersions(version, r.since) >= 0));
}
function ruleLine(r, version) {
	const old = "key" in r.find ? r.find.key : r.old;
	return `- ${old ? `\`${old}\` → ` : ""}${legacyText(r, effectiveRule(r, version), "ko")}`;
}
function libTitle({ lib, version }) {
	if (version) return `${LIB_LABEL[lib]} ${shownVersion(version)}`;
	const base = baseline(lib);
	return `${LIB_LABEL[lib]} (설치 정보 없음${base ? `, v${base} 기준` : ""})`;
}
function rulesBlock({ libs, conventions }) {
	const order = (l) => LIBRARIES.indexOf(l);
	const sorted = [...libs].sort((a, b) => order(a.lib) - order(b.lib));
	const conv = Object.keys(CONVENTIONS).filter((c) => conventions.includes(c));
	const out = [
		`<!-- keydocs:start libs="${sorted.map((l) => l.lib).join(",")}" conventions="${conv.join(",")}" -->`,
		"## 라이브러리 버전 · 옛 문법",
		"",
		"> keydocs가 만든 구간. 직접 고치면 다시 만들 때 덮어씀 (VS Code 명령 \"keydocs: AI 규칙 파일 만들기\" · npx keydocs init)",
		"",
		"- 아래 버전 문법으로 작성. 예전 버전 예제(오래된 블로그 · 답변) 문법 금지",
		"- 새로 넣는 <script src> · import · CDN 주소의 버전은 아래 버전 그대로. 올리거나 내려야 하면 먼저 묻기",
		"- 옵션 · 메서드 이름은 설치된 패키지 타입(.d.ts) · 공식 문서에 있는 것만. 모르면 지어내지 말고 확인"
	];
	for (const l of sorted) {
		const rules = rulesFor(l.lib, l.version);
		out.push("", `### ${libTitle(l)}`, "");
		if (rules.length === 0) {
			out.push("- 이 버전 기준 옛 문법 규칙 없음");
			continue;
		}
		out.push("쓰지 말 것:", "");
		const seen = /* @__PURE__ */ new Set();
		for (const r of rules) {
			const line = ruleLine(r, l.version);
			if (!seen.has(line)) out.push(line);
			seen.add(line);
		}
	}
	for (const c of conv) out.push("", `### ${CONVENTIONS[c].label}`, "", ...CONVENTIONS[c].lines.map((t) => `- ${t}`));
	out.push(END);
	return out.join("\n");
}
function upsertBlock(existing, block) {
	if (!existing?.trim()) return `${block}\n`;
	const start = START.exec(existing);
	const end = start ? existing.indexOf(END, start.index) : -1;
	if (start && end >= 0) return existing.slice(0, start.index) + block + existing.slice(end + 20);
	return `${existing.replace(/\s*$/, "")}\n\n${block}\n`;
}
function previousChoices(agents) {
	const attrs = agents && START.exec(agents)?.[1];
	if (!attrs) return {};
	const list = (name) => (new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1] ?? "").split(",").filter(Boolean);
	return {
		libs: list("libs").filter((l) => LIBRARIES.includes(l)),
		conventions: list("conventions").filter((c) => c in CONVENTIONS)
	};
}
// src/session.ts
function projectLibs(ix, installed = {}) {
	const v = versionsFromIndex(ix);
	const counts = /* @__PURE__ */ new Map();
	for (const [, srcs] of ix.pages) {
		const seen = /* @__PURE__ */ new Set();
		for (const src of srcs) {
			const f = v.resolveSrc(src);
			if (!f || seen.has(`${f.lib}@${f.version}`)) continue;
			seen.add(`${f.lib}@${f.version}`);
			const m = counts.get(f.lib) ?? /* @__PURE__ */ new Map();
			m.set(f.version, (m.get(f.version) ?? 0) + 1);
			counts.set(f.lib, m);
		}
	}
	const out = [];
	for (const lib of VENDOR_LIBS) {
		const npm = installed[lib];
		const e = v.fallback[lib];
		const pages = counts.get(lib);
		if (npm) {
			out.push({
				lib,
				version: npm,
				where: "node_modules",
				others: pages ? [...pages].filter(([ver]) => ver !== npm) : void 0
			});
			continue;
		}
		if (!e) continue;
		const n = pages?.get(e.version);
		const others = pages ? [...pages].filter(([ver]) => ver !== e.version) : [];
		out.push({
			lib,
			version: e.version,
			where: e.via === "script" && n ? `<script src> ${n}개 페이지` : "라이브러리 파일",
			others: others.length ? others : void 0
		});
	}
	for (const lib of [
		"next",
		"react",
		"sass",
		"tailwind"
	]) if (installed[lib]) out.push({
		lib,
		version: installed[lib],
		where: "node_modules"
	});
	return out.map((l) => l.others?.length ? l : {
		...l,
		others: void 0
	});
}
var MAX = 6e3;
var RELEASES = releases_default;
/** jQuery는 데이터가 3.x 기준 */
function safeVersion(lib) {
	const { latest, minors } = RELEASES[lib];
	return lib === "jquery" ? minors.filter((v) => compareVersions(v, "4.0") < 0).at(-1) : latest;
}
function vulnerableLines(libs) {
	return libs.flatMap((l) => {
		if (l.where === "node_modules" && !l.others?.length) return [];
		return [.../* @__PURE__ */ new Set([l.version, ...(l.others ?? []).map(([v]) => v)])].sort(compareVersions).flatMap((v) => {
			const hit = vulnerabilitiesOf(l.lib, v);
			return hit ? [`- ${LIB_LABEL[l.lib]} ${shownVersion(v)}: 알려진 보안 취약점 ${hit.advisories.length}건${hit.safe ? `. ${hit.safe}부터 수정됨` : ""}`] : [];
		});
	});
}
function sessionContext(libs, config) {
	const base = Object.entries(config?.baseline ?? {});
	if (!libs.length && !base.length) return "";
	const vulnerable = vulnerableLines(libs);
	const missing = VENDOR_LIBS.filter((lib) => !libs.some((l) => l.lib === lib));
	const lines = ["keydocs: 이 프로젝트의 프론트엔드 라이브러리 버전 (코드를 짜기 전에 확인)", ""];
	for (const l of libs) {
		if (!l.others?.length) {
			lines.push(`- ${LIB_LABEL[l.lib]} ${shownVersion(l.version)} (${l.where})`);
			continue;
		}
		const main = l.where === "node_modules" ? `${shownVersion(l.version)} (node_modules)` : void 0;
		const pages = [...main ? [] : [[l.version, Number(/(\d+)개 페이지/.exec(l.where)?.[1] ?? 0)]], ...l.others].sort((a, b) => b[1] - a[1]);
		const shown = pages.slice(0, 3).map(([ver, n]) => `${shownVersion(ver)} ${n}개 페이지`);
		const rest = pages.length - shown.length;
		lines.push(`- ${LIB_LABEL[l.lib]}: 페이지마다 다름 (${[...main ? [main] : [], ...shown].join(" · ")}${rest > 0 ? ` 외 ${rest}개 버전` : ""})`);
	}
	if (base.length) lines.push(`- 기준 버전 (keydocs.json): ${base.map(([lib, ver]) => `${LIB_LABEL[lib]} ${ver}`).join(" · ")}`);
	lines.push("", "지킬 것", "- 새로 넣는 <script src> · import · CDN 주소의 버전은 위 버전 그대로. 기억하는 다른 버전으로 바꾸지 말 것", ...libs.some((l) => l.others?.length) ? ["- 버전이 페이지마다 다른 라이브러리는 고치는 페이지가 불러오는 버전을 따르기. 새 페이지에 쓸 버전은 사용자에게 확인"] : [], "- 버전을 올리거나 내려야 하면 먼저 사용자에게 묻기", "- 옵션 · 메서드 이름은 위 버전 공식 문서에 있는 것만. 모르면 지어내지 말 것", ...missing.length ? [`- 프로젝트에 없는 라이브러리를 새로 추가할 때의 버전: ${missing.map((lib) => `${LIB_LABEL[lib]} ${safeVersion(lib)}`).join(", ")}. 기억하는 옛 버전에는 보안 취약점이 있을 수 있음`] : [], "- 자동으로 움직이는 슬라이드, 배너, 반복 애니메이션, 동영상을 만들 때는 정지 버튼을 같이 만들기 (WCAG 2.2.2). 마우스를 올리면 멈추는 것으로는 부족함");
	if (vulnerable.length) lines.push("", "보안 취약점이 있는 버전", ...vulnerable, "- 이 버전을 쓰는 코드를 고치거나 추가했으면, 작업을 마칠 때 취약점과 안전한 버전을 사용자에게 알리기. 메이저가 바뀌면 깨지는 코드가 있을 수 있으니 묻지 않고 올리지 말 것");
	const ruleLines = [];
	for (const l of libs) {
		const seen = /* @__PURE__ */ new Set();
		const rules = rulesFor(l.lib, l.version).filter((r) => effectiveRule(r, l.version).status === "removed").map((r) => ruleLine(r, l.version)).filter((r) => !seen.has(r) && seen.add(r));
		if (rules.length) ruleLines.push("", `${LIB_LABEL[l.lib]} ${shownVersion(l.version)}에서 쓰지 말 것`, ...rules);
	}
	let text = lines.join("\n");
	for (const line of ruleLines) {
		if (text.length + line.length + 1 > MAX) {
			text += "\n- (이하 생략: keydocs check로 확인)";
			break;
		}
		text += "\n" + line;
	}
	return text;
}
// src/scan.ts
var MAX_CHARS = 1e6;
var PARALLEL = 32;
var isPage = (path) => /\.(?:html?|jsp|php)$/i.test(path);
var isScript = (path) => {
	const kind = langOf(path.replace(/\.min\.js$/i, ".js"));
	return !!kind && !kind.markup && kind.lang !== "scss" && kind.lang !== "css";
};
var nameOf = (path) => path.slice(path.lastIndexOf("/") + 1);
async function mapLimit(items, fn) {
	const out = new Array(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const i = next++;
			out[i] = await fn(items[i]);
		}
	};
	await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker));
	return out;
}
async function vendorEntry(path, read) {
	const byName = versionFromName(path);
	if (byName) return [path, byName];
	const text = await read(path);
	return [path, text !== void 0 && versionFromBanner(text) || null];
}
async function readPage(path, read, vendorDirs) {
	const text = await read(path);
	if (text === void 0 || text.length > MAX_CHARS || isThirdParty(path, text, true, vendorDirs)) return [];
	return [{
		path,
		srcs: scriptSrcs(text),
		includes: includePaths(text)
	}];
}
var pagesOf = (list) => list.map((p) => [p.path, p.srcs]);
var includesOf = (list) => list.flatMap((p) => p.includes.length ? [[p.path, p.includes]] : []);
async function indexFiles(paths, read, roots) {
	const vendors = await mapLimit(paths.filter((p) => isVendorCandidate(nameOf(p))), (p) => vendorEntry(p, read));
	const vendorDirs = vendorDirsOf(vendors.map(([p]) => p));
	const pages = (await mapLimit(paths.filter(isPage), (p) => readPage(p, read, vendorDirs))).flat();
	return {
		pages: pagesOf(pages),
		includes: includesOf(pages),
		scripts: paths.filter(isScript),
		vendors,
		roots
	};
}
// src/baseline.ts
var SKIP_DIRS = /* @__PURE__ */ new Set([
	"node_modules",
	"dist",
	"build",
	"out",
	"coverage",
	"vendor",
	"target",
	"fixtures",
	"__fixtures__"
]);
async function detectLibs(fs, root, path) {
	const files = /* @__PURE__ */ new Map();
	const walk = async (dir) => {
		for (const [name, isDir] of await fs.readDir(dir) ?? []) {
			if (files.size >= 3e4) return;
			const at = fs.join(dir, name);
			if (!isDir) {
				if (isVendorCandidate(name) || langOf(name) && !name.endsWith(".css")) files.set(path(at), at);
			} else if (!SKIP_DIRS.has(name) && !name.startsWith(".")) await walk(at);
		}
	};
	await walk(root);
	return projectLibs(await indexFiles([...files.keys()], (p) => fs.readText(files.get(p)), [path(root)]), await fs.readText(fs.join(root, "package.json")) !== void 0 ? await installedVersions(fs, root) : {});
}
function baselineValue(version) {
	const v = shownVersion(version).replace(/(\.x)+$/, "");
	return /^\d+(\.\d+){0,2}$/.test(v) ? v : void 0;
}
var covers = (current, found) => current.split(".").every((part, i) => part === found.split(".")[i]);
function compareBaseline(libs, current) {
	return libs.flatMap((info) => {
		const found = baselineValue(info.version);
		if (!found) return [];
		const now = current[info.lib];
		const status = now === void 0 ? "add" : covers(now, found) ? "same" : "differs";
		return [{
			lib: info.lib,
			current: now,
			found,
			status,
			info
		}];
	});
}
function readBaseline(text) {
	if (text === void 0) return {
		baseline: {},
		errors: []
	};
	const { config, errors } = parseConfigText(text);
	return {
		baseline: config.baseline,
		errors
	};
}
function applyBaseline(text, rows) {
	const json = text === void 0 ? {} : JSON.parse(text.charCodeAt(0) === 65279 ? text.slice(1) : text);
	const baseline = { ...json.baseline ?? {} };
	for (const r of rows) baseline[r.lib] = r.found;
	return JSON.stringify({
		...json,
		baseline
	}, null, 2) + "\n";
}
// src/fix.ts
var always = () => true;
/** d3의 .select() 등 제외 */
var onlyJquery = (text, f) => onJquery(text, f.start - 1);
/** import한 이름은 호출만 바꾸면 오류 */
var notImported = (text) => !/\bimport\b[^;]*\b(?:TweenMax|TweenLite|TimelineMax|TimelineLite)\b/.test(text);
var withSassMap = (text) => /@use\s+["']sass:map["']\s*;/.test(text);
var SAFE = {
	"gsap-tweenmax-call": notImported,
	"gsap-timeline-new": notImported,
	"gsap-ease": always,
	"gsap-ease-linear": always,
	"gsap-global-controls": notImported,
	"swiper-watch-visibility": (text) => !text.includes("watchSlidesProgress"),
	"swiper-modules-import": always,
	"swiper-scss-import": always,
	"lenis-wheel-events-target": always,
	"lenis-naive-dimensions": always,
	"jquery-bind": onlyJquery,
	"jquery-unbind": onlyJquery,
	"jquery-and-self": onlyJquery,
	"jquery-size": onlyJquery,
	"jquery-load-shorthand": onlyJquery,
	"jquery-event-shorthand": onlyJquery,
	"jquery-ajax-success": always,
	"jquery-remove-attr-checked": onlyJquery,
	"jquery-hover-event": always,
	"jquery-is-array": always,
	"jquery-parse-json": always,
	"jquery-now": always,
	"jquery-unique": always,
	"react-default-props": always,
	"sass-map-get": withSassMap,
	"sass-map-merge": withSassMap,
	"sass-map-has-key": withSassMap,
	"sass-map-keys": withSassMap,
	"sass-map-values": withSassMap,
	"sass-map-remove": withSassMap,
	"sass-elseif": always
};
var editsOf = (f) => f.fix ? f.fix.edits ?? [{
	start: f.start,
	end: f.end,
	text: f.fix.text
}] : [];
function fixable(text, findings) {
	const out = [];
	const taken = [];
	for (const f of [...findings].sort((a, b) => a.start - b.start)) {
		const edits = editsOf(f);
		if (!edits.length || !SAFE[f.code]?.(text, f) || edits.some((e) => taken.some((t) => e.start < t.end && t.start < e.end))) continue;
		taken.push(...edits);
		out.push(f);
	}
	return out;
}
var fixEdits = (text, findings) => fixable(text, findings).flatMap(editsOf).sort((a, b) => a.start - b.start);
function applyEdits(text, edits) {
	let out = "";
	let at = 0;
	for (const e of edits) {
		out += text.slice(at, e.start) + e.text;
		at = e.end;
	}
	return out + text.slice(at);
}
function fixText(text, check) {
	let count = 0;
	for (let pass = 0; pass < 5; pass++) {
		const found = fixable(text, check(text));
		if (!found.length) break;
		text = applyEdits(text, fixEdits(text, found));
		count += found.length;
	}
	return {
		text,
		count
	};
}
// src/hook.ts
function editedRanges(input, text) {
	const ti = input.tool_input ?? {};
	const pieces = ti.edits ? ti.edits.map((e) => e.new_string ?? "") : ti.new_string !== void 0 ? [ti.new_string] : void 0;
	if (!pieces) return "all";
	const out = [];
	for (const piece of pieces) {
		if (!piece.trim()) continue;
		for (let at = text.indexOf(piece); at !== -1; at = text.indexOf(piece, at + piece.length)) out.push({
			start: at,
			end: at + piece.length
		});
	}
	return out;
}
var lineAt = (text, offset) => {
	let line = 1;
	for (let i = 0; i < offset && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
	return line;
};
function onlyEdited(results, text, edited) {
	if (edited === "all") return results;
	const body = text.charCodeAt(0) === 65279 ? text.slice(1) : text;
	const shift = body === text ? 0 : 1;
	const lines = edited.map((r) => ({
		from: lineAt(body, r.start - shift),
		to: lineAt(body, Math.max(r.start, r.end - 1) - shift)
	}));
	return results.filter((r) => lines.some((l) => r.line <= l.to && r.endLine >= l.from));
}
function hookMessage(file, results) {
	const lines = results.map((r) => {
		const fix = r.fix !== void 0 ? ` → ${r.fix}` : "";
		const docs = r.docsUrl ? ` (${r.docsUrl})` : "";
		return `- ${r.line}:${r.column} ${r.message}${fix}${basisSuffix(r)} [${r.code}]${docs}`;
	});
	return [
		`keydocs 검수: ${file}에서 방금 고친 부분에 ${results.length}개. 근거는 공식 마이그레이션 문서 · 프로젝트에서 쓰는 라이브러리 버전 · 기준 버전(keydocs.json)`,
		...lines,
		"해당 줄만 고치기 (다른 줄의 옛 코드는 건드리지 않기). 의도한 것이면 그대로 둬도 됨"
	].join("\n");
}
// src/minified.ts
var RULES$1 = [
	{
		code: "jquery-and-self",
		find: /\.andSelf\(/
	},
	{
		code: "jquery-browser",
		find: /(?<![.\w$])(?:\$|jQuery|[A-Za-z])\.browser\.(?:msie|mozilla|webkit|opera)\b/,
		unless: /\.browser\s*=[^=]/
	},
	{
		code: "jquery-live",
		find: /\)\.(?:live|die)\(["']/
	},
	{
		code: "jquery-load-shorthand",
		find: /\)\.(?:load|unload|error)\(function\b/,
		unless: /\.success\(function\b/
	},
	{
		code: "jquery-ajax-success",
		find: /\.success\(function\b[^]*?\)\.error\(function\b/,
		unless: /\$http\b/
	},
	{
		code: "jquery-size",
		find: /\)\.size\(\)/,
		unless: /\bsize\s*[:=]\s*function/
	},
	{
		code: "jquery-remove-attr-checked",
		find: /\.removeAttr\(["'](?:checked|selected)["']\)/
	},
	{
		code: "jquery-ready-event",
		find: /\(document\)\.(?:on|bind)\(["']ready["']/
	},
	{
		code: "jquery-hover-event",
		find: /\.(?:on|off|bind|unbind|live|delegate)\((?:["'][^"']*["'],)?["']hover["']/
	},
	{
		code: "jquery-toggle-functions",
		find: /\)\.toggle\(function\b/
	},
	{
		code: "jquery-toggle-class-boolean",
		find: /\.toggleClass\((?:!0|!1|true|false)?\)/
	}
];
var STATIC = {
	"jquery-is-array": "isArray",
	"jquery-parse-json": "parseJSON",
	"jquery-now": "now",
	"jquery-trim": "trim",
	"jquery-is-function": "isFunction",
	"jquery-unique": "unique",
	"jquery-is-numeric": "isNumeric",
	"jquery-is-window": "isWindow",
	"jquery-type": "type",
	"jquery-node-name": "nodeName",
	"jquery-camel-case": "camelCase"
};
var jqueryNames = (text) => [...new Set([...text.matchAll(/(?<![.\w$])([\w$]+)\.(?:fn\b|(?:Deferred|inArray)\()/g)].map((m) => m[1]).concat("$", "jQuery"))].map((n) => n.replace(/\$/g, "\\$&")).join("|");
function staticRules(text) {
	const names = jqueryNames(text);
	return Object.entries(STATIC).map(([code, name]) => ({
		code,
		find: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}\(${name === "now" ? "" : String.raw`(?!\))`}`),
		unless: new RegExp(String.raw`(?<![.\w$])(?:${names})\.${name}=[^=]`)
	}));
}
/** jQuery Migrate는 옛 이름을 일부러 포함 */
var isMinifiedPlugin = (path, text) => /\.min\.js$/i.test(path) && /\.fn\b/.test(text) && !/migrate/i.test(path.split(/[\\/]/).pop());
/** 합쳐진 파일은 다른 라이브러리 주석이 먼저 나옴 */
function pluginVersion(path, text) {
	const [, before, version] = /^\s*\/\*([^]{0,200}?)\bv?(\d+\.\d+(?:\.\d+)?)/i.exec(text) ?? [];
	const letters = (s) => s.toLowerCase().replace(/[^a-z]/g, "");
	const name = letters(path.split(/[\\/]/).pop().replace(/\.js$/i, "").replace(/\b(?:jquery|min|concat|pkgd|custom)\b/gi, ""));
	return version && name && letters(before).includes(name) ? version : void 0;
}
function minifiedFindings(text, from, to, lang) {
	return [...RULES$1, ...staticRules(text)].flatMap(({ code, find, unless }) => {
		const rule = legacyRules.find((r) => r.id === code);
		const { status, since } = effectiveRule(rule, to);
		if (status !== "removed" || from !== void 0 && compareVersions(since, from) <= 0 || compareVersions(since, to) > 0 || !find.test(text) || unless?.test(text)) return [];
		return [{
			code,
			message: legacyText(rule, {
				status,
				since
			}, lang),
			docsUrl: rule.docsUrl
		}];
	});
}
// src/upgrade.ts
/** GSAP 4는 아직 베타 */
var notReleased = (lib, to) => lib === "gsap" && compareVersions(to, "4.0") >= 0;
var RULES = new Map(legacyRules.map((r) => [r.id, r]));
var keyOf = (f) => `${f.code}@${f.start}`;
function lineOf(text, offset) {
	let n = 1;
	for (let i = text.indexOf("\n"); i >= 0 && i < offset; i = text.indexOf("\n", i + 1)) n++;
	return n;
}
var worksNow = (code, lowest) => {
	const since = REPLACEMENT_SINCE[code];
	return since !== void 0 && compareVersions(lowest, since) >= 0;
};
var lowestOf = (versions) => versions.reduce((a, b) => compareVersions(b, a) < 0 ? b : a);
function diff(f, lib, to) {
	const kind = langOf(f.file);
	const at = (version, upgrading = false) => analyze(f.text, kind, {
		...f.project,
		installed: {
			...f.project.installed,
			[lib]: version
		},
		types: void 0
	}, {
		...f.opts,
		mixed: void 0,
		upgrading
	});
	const now = new Map(at(lowestOf(f.current)).map((x) => [keyOf(x), x]));
	const next = at(to, true);
	return {
		fresh: next.filter((x) => {
			const before = now.get(keyOf(x));
			return x.code !== "version-behind" && (!before || before.severity !== "warning" && x.severity === "warning");
		}),
		brokenNow: next.filter((x) => now.get(keyOf(x))?.severity === "warning" && x.severity === "warning" && RULES.get(x.code)?.library === lib).length
	};
}
function planUpgrade(files, lib, to) {
	const items = [];
	const from = /* @__PURE__ */ new Map();
	const brokenPlugins = [];
	let brokenNow = 0;
	let looked = 0;
	for (const f of files) {
		const kind = langOf(f.file);
		const current = f.current.filter((v) => compareVersions(v, to) < 0);
		if (f.minified) {
			if (lib !== "jquery") continue;
			const version = pluginVersion(f.file, f.text);
			const gone = current.length ? minifiedFindings(f.text, lowestOf(current), to, isEnglish() ? "en" : "ko") : [];
			if (f.current.length) {
				const highest = f.current.reduce((x, y) => compareVersions(y, x) > 0 ? y : x);
				for (const x of minifiedFindings(f.text, void 0, highest, isEnglish() ? "en" : "ko")) brokenPlugins.push({
					file: f.file,
					version,
					message: x.message
				});
			}
			if (!gone.length) continue;
			looked++;
			for (const v of current) from.set(v, (from.get(v) ?? 0) + 1);
			for (const x of gone) items.push({
				file: f.file,
				line: 1,
				...x,
				phase: "together",
				auto: false,
				shared: !!f.shared,
				external: true,
				version
			});
			continue;
		}
		if (!kind || !current.length) continue;
		const uses = usesLibrary(lib, f.text, {
			lang: kind.lang,
			installed: f.project.installed
		});
		if (!uses && lib !== "tailwind" && lib !== "next") continue;
		const { fresh, brokenNow: broken } = diff({
			...f,
			current
		}, lib, to);
		if (!uses && !fresh.length) continue;
		looked++;
		for (const v of current) from.set(v, (from.get(v) ?? 0) + 1);
		brokenNow += broken;
		const auto = new Set(f.external ? [] : fixable(f.text, fresh).map(keyOf));
		for (const x of fresh) items.push({
			file: f.file,
			line: lineOf(f.text, x.start),
			code: x.code,
			message: x.message,
			phase: x.severity !== "warning" ? "later" : worksNow(x.code, lowestOf([...current, ...f.keep ?? []])) ? "before" : "together",
			auto: auto.has(keyOf(x)),
			docsUrl: x.docsUrl,
			shared: !!f.shared,
			external: !!f.external
		});
	}
	return {
		lib,
		to,
		from: [...from].sort((a, b) => compareVersions(a[0], b[0])),
		files: looked,
		items,
		brokenNow,
		brokenPlugins
	};
}
function prepare(f, lib, to) {
	const current = f.current.filter((v) => compareVersions(v, to) < 0);
	if (notReleased(lib, to) || f.external || f.minified || !langOf(f.file) || !current.length) return {
		text: f.text,
		count: 0
	};
	let text = f.text;
	let count = 0;
	for (let pass = 0; pass < 5; pass++) {
		const { fresh } = diff({
			...f,
			text,
			current
		}, lib, to);
		const ready = fixable(text, fresh.filter((x) => x.severity === "warning" && worksNow(x.code, lowestOf([...current, ...f.keep ?? []]))));
		if (!ready.length) break;
		text = applyEdits(text, fixEdits(text, ready));
		count += ready.length;
	}
	return {
		text,
		count
	};
}
var BY_HAND = {
	jquery: [
		{
			from: "1.9",
			ko: "`.attr(\"checked\")` · `.attr(\"value\")`로 지금 상태를 읽는 곳: `.prop()` · `.val()`이어야 함",
			en: "Code that reads the current state with `.attr(\"checked\")` or `.attr(\"value\")` needs `.prop()` or `.val()`",
			url: "https://jquery.com/upgrade-guide/1.9/#attr-versus-prop-"
		},
		{
			from: "3.0",
			ko: "`$(함수)` 안의 코드가 항상 나중에 실행됨: 바로 실행된다고 믿은 순서가 있는지",
			en: "Code in `$(handler)` always runs later: check for code that relied on it running immediately",
			url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-document-ready-handlers-are-now-asynchronous"
		},
		{
			from: "3.0",
			ko: "`.width()` · `.height()`가 소수를 돌려줄 수 있음: 정수로 계산하는 레이아웃",
			en: "`.width()` and `.height()` can return decimals: check layout maths that expects integers",
			url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-width-height-css-quot-width-quot-and-css-quot-height-quot-can-return-non-integer-values"
		},
		{
			from: "3.0",
			ko: "아무것도 안 고른 여러 개 선택 상자의 `.val()`이 `null` 대신 `[]`",
			en: "`.val()` on an empty multiple select returns `[]` instead of `null`",
			url: "https://jquery.com/upgrade-guide/3.0/#breaking-change-select-multiple-with-nothing-selected-returns-an-empty-array"
		},
		{
			from: "3.5",
			ko: "`<div/>`처럼 닫은 태그를 넣는 HTML 글자: `<div></div>`로",
			en: "HTML strings with self-closed tags such as `<div/>` need `<div></div>`",
			url: "https://jquery.com/upgrade-guide/3.5/"
		}
	],
	react: [
		{
			from: "18.0",
			ko: "같은 순간의 setState 여러 번이 한 번에 처리됨 (자동 배칭): 중간 상태를 바로 읽는 코드",
			en: "Multiple setState calls are batched automatically: check code that reads state in between",
			url: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#automatic-batching"
		},
		{
			from: "18.0",
			ko: "개발 중 StrictMode에서 effect가 두 번 실행됨: 정리 함수가 빠진 useEffect",
			en: "Effects run twice in development with StrictMode: look for useEffect without a cleanup function",
			url: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#updates-to-strict-mode"
		},
		{
			from: "19.0",
			ko: "`<script>`로 불러오는 UMD 파일이 없어짐: CDN으로 쓰는 페이지는 ESM 주소로",
			en: "UMD builds are gone: pages that load React with a script tag need an ESM CDN",
			url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#umd-builds-removed"
		},
		{
			from: "19.0",
			ko: "TypeScript 타입 변화 (useRef 인자 필수 등): `npx types-react-codemod@latest preset-19 ./src`",
			en: "TypeScript type changes, such as the required useRef argument: `npx types-react-codemod@latest preset-19 ./src`",
			url: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#typescript-changes"
		}
	],
	swiper: [
		{
			from: "9.0",
			ko: "`loop`가 슬라이드를 복제하지 않고 순서를 바꿈: 복제된 슬라이드를 직접 다루는 코드, 슬라이드 수가 적은 곳",
			en: "`loop` rearranges slides instead of duplicating them: check code that touches duplicates and sliders with few slides",
			url: "https://swiperjs.com/migration-guide-v9"
		},
		{
			from: "12.0",
			ko: "이전 · 다음 화살표가 글꼴에서 SVG로 바뀜: `.swiper-button-next::after`로 모양을 바꾼 CSS",
			en: "Navigation arrows are now SVG instead of a font: check CSS that styles `.swiper-button-next::after`",
			url: "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md"
		},
		{
			from: "14.0",
			ko: "Chrome · Edge 110, Safari 16.4, Firefox 110 이상만 지원",
			en: "Requires Chrome or Edge 110, Safari 16.4 or Firefox 110",
			url: "https://github.com/nolimits4web/swiper/blob/master/CHANGELOG.md"
		}
	],
	gsap: [
		{
			from: "3.0",
			ko: "`overwrite` 기본값이 `\"auto\"`에서 `false`로 바뀜: 같은 요소에 트윈이 겹치는 곳(hover 등). 예전처럼 하려면 `gsap.defaults({ overwrite: \"auto\" })` 한 번",
			en: "The default `overwrite` changed from `\"auto\"` to `false`: check tweens that overlap on the same element, such as hover effects. Call `gsap.defaults({ overwrite: \"auto\" })` once to keep the old behavior",
			url: "https://gsap.com/resources/3-migration/#overwriting"
		},
		{
			from: "3.0",
			ko: "플러그인 파일도 3용으로 같이 바꾸고 `gsap.registerPlugin()`으로 등록",
			en: "Replace plugin files with their GSAP 3 versions too, and register them with `gsap.registerPlugin()`",
			url: "https://gsap.com/resources/3-migration/#loading-plugins"
		},
		{
			from: "3.0",
			ko: "`RoughEase` · `SlowMo` · `ExpoScaleEase`는 EasePack 파일을 따로 불러와야 함",
			en: "`RoughEase`, `SlowMo` and `ExpoScaleEase` need the separate EasePack file",
			url: "https://gsap.com/resources/3-migration/#easing-optional"
		},
		{
			from: "3.0",
			ko: "콜백 안의 `this.target`은 `this.targets()`(배열)로",
			en: "`this.target` inside callbacks is now `this.targets()`, an array",
			url: "https://gsap.com/resources/3-migration/#callback-scope"
		},
		{
			from: "3.0",
			ko: "`timeScale()`과 `reversed()`가 연결됨: `reverse()`하면 timeScale이 음수가 됨",
			en: "`timeScale()` and `reversed()` are linked: `reverse()` makes timeScale negative",
			url: "https://gsap.com/resources/3-migration/#timescale-and-reversed"
		},
		{
			from: "3.8",
			ko: "ScrollTrigger `snap`이 가장 가까운 곳 대신 마지막으로 스크롤한 방향으로 붙음",
			en: "ScrollTrigger `snap` follows the last scroll direction instead of going to the closest value",
			url: "https://gsap.com/blog/3-8/#directional-snapping"
		},
		{
			from: "3.13",
			ko: "SplitText `wordsClass: \"word++\"` 번호가 요소마다 1부터 다시 시작: 그 클래스를 쓰는 CSS · 선택자",
			en: "SplitText numbering such as `wordsClass: \"word++\"` restarts for each element: check CSS and selectors that use those classes",
			url: "https://gsap.com/blog/3-13/#a-few-very-uncommon-breaking-changes-in-splittext-v313"
		}
	],
	next: [
		{
			from: "15.0",
			ko: "`fetch`와 Route Handler의 `GET`이 기본으로 캐시되지 않음: 캐시에 의존하던 페이지의 속도 · 요청 수",
			en: "`fetch` and Route Handler `GET` are no longer cached by default: check pages that relied on caching",
			url: "https://nextjs.org/docs/app/guides/upgrading/version-15#fetch-requests"
		},
		{
			from: "16.0",
			ko: "Turbopack이 기본: `webpack` 설정이 있으면 `next build`가 실패",
			en: "Turbopack is the default: `next build` fails if you have a custom `webpack` config",
			url: "https://nextjs.org/docs/app/guides/upgrading/version-16#turbopack-by-default"
		},
		{
			from: "16.0",
			ko: "이미지 캐시 시간(`minimumCacheTTL`) 기본값이 60초에서 4시간으로 늘어남",
			en: "The default image cache time (`minimumCacheTTL`) went from 60 seconds to 4 hours",
			url: "https://nextjs.org/docs/app/guides/upgrading/version-16#minimumcachettl-default-breaking-change"
		},
		{
			from: "16.0",
			ko: "페이지를 이동할 때 `scroll-behavior: smooth`를 자동으로 끄지 않음",
			en: "Next.js no longer overrides `scroll-behavior: smooth` during navigation",
			url: "https://nextjs.org/docs/app/guides/upgrading/version-16#scroll-behavior-override"
		}
	],
	tailwind: [
		{
			from: "4.0",
			ko: "Safari 16.4 · Chrome 111 · Firefox 128 이상만 지원: 더 옛 브라우저를 지원해야 하면 3.4에 머무르기",
			en: "Requires Safari 16.4, Chrome 111 or Firefox 128. Stay on 3.4 if you support older browsers",
			url: "https://tailwindcss.com/docs/upgrade-guide#browser-requirements"
		},
		{
			from: "4.0",
			ko: "버튼 커서가 손 모양에서 기본 화살표로 바뀜",
			en: "Buttons use the default cursor instead of a pointer",
			url: "https://tailwindcss.com/docs/upgrade-guide#buttons-use-the-default-cursor"
		},
		{
			from: "4.0",
			ko: "`hover:`가 마우스를 쓸 수 있는 기기에서만 적용됨: 터치 화면에서 탭으로 열리던 것",
			en: "`hover:` only applies on devices that can hover: check anything that relied on tap on touch screens",
			url: "https://tailwindcss.com/docs/upgrade-guide#hover-styles-on-mobile"
		},
		{
			from: "4.0",
			ko: "`space-y-*` · `divide-*` 여백과 선이 다음 요소의 위가 아니라 앞 요소의 아래에 붙음: 자식에 여백을 따로 준 곳",
			en: "`space-y-*` and `divide-*` now style the bottom of each item instead of the top of the next: check children with their own margins",
			url: "https://tailwindcss.com/docs/upgrade-guide#space-between-selector"
		}
	],
	sass: [
		{
			from: "1.92.0",
			ko: "중첩 규칙 뒤에 쓴 속성이 앞으로 당겨지지 않고 쓴 순서대로 나옴: 덮어쓰는 순서가 달라질 수 있음",
			en: "Declarations after nested rules stay in the order you wrote them, so what overrides what can change",
			url: "https://sass-lang.com/documentation/breaking-changes/mixed-decls/"
		},
		{
			from: "2.0.0",
			ko: "`15px -$size`처럼 앞만 띄운 - · +는 컴파일 오류: 양쪽을 띄우거나 괄호로",
			en: "`15px -$size`, with a space only before the operator, no longer compiles: add spaces on both sides or use parentheses",
			url: "https://sass-lang.com/documentation/breaking-changes/strict-unary/"
		},
		{
			from: "2.0.0",
			ko: "옛 JavaScript API(`sass.render()`)와 `import sass from \"sass\"`가 삭제됨: 빌드 도구와 플러그인도 새 버전으로",
			en: "The legacy JavaScript API (`sass.render()`) and `import sass from \"sass\"` were removed: update build tools and plugins too",
			url: "https://sass-lang.com/documentation/breaking-changes/legacy-js-api/"
		}
	]
};
var GUIDE = {
	jquery: "https://jquery.com/upgrade-guide/",
	react: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide",
	gsap: "https://gsap.com/resources/3-migration/",
	swiper: "https://swiperjs.com/changelog",
	sass: "https://sass-lang.com/documentation/breaking-changes/",
	tailwind: "https://tailwindcss.com/docs/upgrade-guide",
	next: "https://nextjs.org/docs/app/guides/upgrading/version-16"
};
var MAX_PLACES = 5;
var plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
function section(items, { all, linkOf }) {
	const groups = /* @__PURE__ */ new Map();
	for (const i of items) groups.set(i.message, [...groups.get(i.message) ?? [], i]);
	return [...groups.values()].sort((a, b) => b.length - a.length).flatMap((g) => {
		const files = new Set(g.map((i) => i.file)).size;
		const auto = g.filter((i) => i.auto).length;
		const how = auto && g[0].phase === "together" ? tr("버전을 올린 뒤 자동으로 고칠 수 있음", "auto-fix after the upgrade") : auto === g.length ? tr("자동 수정", "auto-fix") : auto ? tr(`자동 수정 ${auto}곳`, `${auto} auto-fix`) : tr("직접 수정", "by hand");
		const link = g[0].docsUrl ? ` ([${tr("공식 문서", "docs")}](${g[0].docsUrl}))` : "";
		const places = all ? g : g.slice(0, MAX_PLACES);
		const where = (i) => linkOf ? `[${i.file}:${i.line}](${linkOf(i.file, i.line)})` : `${i.file}:${i.line}`;
		return [
			`- **${tr(`${g.length}곳 · 파일 ${files}개`, `${plural(g.length, "place")} in ${plural(files, "file")}`)}** · ${how} · ${g[0].message}${link}`,
			...places.map((i) => `  - ${where(i)}${i.version ? tr(` (지금 v${i.version})`, ` (now v${i.version})`) : ""}${i.shared ? tr(" (안 올리는 페이지도 같이 씀)", " (also used by pages you are not upgrading)") : ""}`),
			...places.length < g.length ? [`  - ${tr(`외 ${g.length - places.length}곳`, `and ${g.length - places.length} more`)}`] : []
		];
	});
}
function formatPlan(plan, options = {}) {
	const { lib, to, items } = plan;
	const name = LIB_LABEL[lib];
	const from = plan.from.map(([v, n]) => `${shownVersion(v)} (${tr(`파일 ${n}개`, plural(n, "file"))})`).join(", ");
	const own = items.filter((i) => !i.external);
	const external = items.filter((i) => i.external && i.phase !== "later");
	const by = (phase) => own.filter((i) => i.phase === phase);
	const [before, together, later] = [
		by("before"),
		by("together"),
		by("later")
	];
	const split = together.filter((i) => i.shared);
	const lines = [`# ${tr(`${name} ${shownVersion(to)}로 올리기 계획`, `Upgrade plan: ${name} ${shownVersion(to)}`)}`, ""];
	if (notReleased(lib, to)) return [
		...lines,
		tr("GSAP 4는 아직 베타라서 계획을 만들지 않았습니다.", "GSAP 4 is still in beta, so keydocs does not plan this upgrade yet"),
		"",
		`- ${tr("베타에서는 `TweenMax` · `TimelineMax` · `Power2.easeOut` · `gsap.to(el, 1, { … })`처럼 옛 문법이 기본으로 동작하지 않습니다.", "In the beta, old syntax such as `TweenMax`, `TimelineMax`, `Power2.easeOut` and `gsap.to(el, 1, { … })` does not work by default")} ([${tr("4.0.0-beta.6 안내", "4.0.0-beta.6 notes")}](https://unpkg.com/gsap@4.0.0-beta.6/AGENTS.md))`,
		`- ${tr("미리 정리하려면 `keydocs check --deprecated`로 옛 문법을 찾아보세요.", "To prepare, find old syntax with `keydocs check --deprecated`")}`,
		""
	].join("\n");
	if (!plan.files) return [
		...lines,
		tr(`${name} ${shownVersion(to)}보다 낮은 버전을 쓰는 파일이 없습니다.`, `No files use ${name} below ${shownVersion(to)}`),
		""
	].join("\n");
	const lowest = plan.from[0][0];
	lines.push(`- ${tr("지금 버전", "Current versions")}: ${from}`, `- ${tr(`새로 깨지는 곳 ${before.length + together.length + external.length}`, `New breakages: ${before.length + together.length + external.length}`)} (${tr(`미리 고칠 수 있음 ${before.length} · 같이 바꿔야 함 ${together.length} · 외부 코드 ${external.length}`, `${before.length} can be fixed first, ${together.length} must change together, ${external.length} in third-party code`)})`, ...plan.brokenNow ? [`- ${tr(`버전과 상관없이 지금도 깨지는 곳이 ${plan.brokenNow}곳 있습니다. \`keydocs check\`로 확인하세요.`, `Already broken today: ${plan.brokenNow}. See \`keydocs check\``)}`] : [], ...plan.brokenPlugins.slice(0, options.all ? void 0 : MAX_PLACES).map((p) => `- ${tr("지금도 깨질 수 있는 플러그인", "Plugin that may be broken today")}: ${p.file}${p.version ? ` v${p.version}` : ""} (${p.message})`), "");
	if (lib === "tailwind" && compareVersions(lowest, "4.0") < 0 && compareVersions(to, "4.0") >= 0) lines.push(`> ${tr("클래스 이름과 설정은 공식 도구로 바꾸세요. 새 브랜치에서 `npx @tailwindcss/upgrade`를 실행하면 됩니다. 아래는 그 도구가 고치지 않는 부분입니다.", "Convert class names and config with the official tool: run `npx @tailwindcss/upgrade` on a new branch. The list below is what the tool leaves behind")} ([${tr("공식 문서", "docs")}](https://tailwindcss.com/docs/upgrade-guide#using-the-upgrade-tool))`, "");
	if (lib === "next") lines.push(`> ${tr("먼저 새 브랜치에서 공식 도구를 실행하세요. `npx @next/codemod@latest upgrade latest` 다음에 `npx @next/codemod@latest next-async-request-api .`입니다. 아래는 빌드와 타입 검사가 알려 주지 않는 부분입니다.", "Run the official tools first on a new branch: `npx @next/codemod@latest upgrade latest`, then `npx @next/codemod@latest next-async-request-api .`. The list below is what the build and type check do not report")} ([${tr("공식 문서", "docs")}](https://nextjs.org/docs/app/guides/upgrading/codemods))`, "");
	const add = (title, intro, list) => lines.push(`## ${title}`, "", ...list.length ? [
		intro,
		"",
		...section(list, options)
	] : [tr("없음", "Nothing to do")], "");
	add(tr("1. 먼저 고치고 배포", "1. Fix and ship first"), tr(`지금 쓰는 ${shownVersion(lowest)}에서도 동작하는 코드로 바꿀 수 있습니다. 버전을 올리기 전에 먼저 배포하고 확인하세요.`, `The new code also works on ${shownVersion(lowest)}, so you can ship and test it before the upgrade`), before);
	add(tr("2. 버전과 같이 바꾸기", "2. Change together with the version"), tr("새 버전에서만 동작하거나, 지금 버전에서도 동작하는지 확인하지 못한 코드입니다.", "The new code only works on the new version, or keydocs cannot confirm that it works today"), together);
	if (split.length) lines.push(tr(`> 이 중 ${split.length}곳은 버전을 올리지 않는 페이지도 같이 씁니다. 한 파일로 두 버전을 맞출 수 없으면 파일을 나누세요.`, `> ${plural(split.length, "place")} above ${split.length === 1 ? "is" : "are"} in files that pages you are not upgrading also use. If one file cannot support both versions, give the upgraded pages their own copy`), "");
	if (external.length) add(tr("3. 외부 플러그인 새 버전으로", "3. Update third-party plugins"), tr("직접 고치지 말고 새 버전이 있는지 확인하세요.", "Do not edit these. Look for a newer release"), external);
	const passed = (v) => compareVersions(lowest, v) < 0 && compareVersions(to, v) >= 0;
	const hand = (BY_HAND[lib] ?? []).filter((h) => passed(h.from));
	lines.push(`## ${tr("직접 확인할 것", "Check by hand")}`, "", tr("코드만 읽어서는 알 수 없는 변화입니다.", "Changes that cannot be found by reading code"), "");
	for (const h of hand) lines.push(`- ${tr(h.ko, h.en)} ([${h.from}](${h.url}))`);
	lines.push(`- ${tr("압축된 파일(.min.js)에서는 확실한 것만 찾습니다. 새 버전을 지원하는지 각 플러그인 문서에서 확인하세요.", "Minified files (.min.js) are only checked for clear cases. See each plugin's docs for supported versions")}`);
	if (lib === "jquery") lines.push(`- ${tr("함수 인자로 받은 변수처럼 jQuery 객체인지 알 수 없는 `.size()`는 빠졌을 수 있습니다. 한 번 더 검색해 보세요.", "`.size()` on values that keydocs cannot tell are jQuery objects, such as function parameters, may be missing. Search for it once more")}`);
	if (GUIDE[lib]) lines.push(`- ${tr("공식 업그레이드 가이드", "Official upgrade guide")}: ${GUIDE[lib]}`);
	if (lib === "jquery") lines.push(`- ${tr("jQuery Migrate를 같이 불러와 테스트하면, 실행 중에 쓰인 옛 기능을 콘솔에서 볼 수 있습니다.", "Load jQuery Migrate while testing. It logs removed features to the console as they run")}: https://github.com/jquery/jquery-migrate`);
	if (later.length) lines.push("", `## ${tr("나중에", "Later")}`, "", tr(`새 버전에서도 동작하는 옛 문법이 ${later.length}곳 있습니다. 나중에 따로 정리해도 됩니다.`, `${plural(later.length, "place")} with deprecated syntax that still works. Clean up separately`), "", ...section(later, options));
	return lines.join("\n") + "\n";
}
// src/upgradeFiles.ts
var isPlugin = (path, text) => /(?:^|[\\/])jquery\.[^\\/]+\.js$/i.test(path) && /\.fn\b/.test(text);
var GSAP_OWN = /(?:^|[\\/])(?:gsap-core|TweenMax|TweenLite|TimelineMax|TimelineLite|EasePack|jquery\.gsap|(?:Attr|Bezier|ColorProps|CSS|CSSRule|DirectionalRotation|Easel|EndArray|Modifiers|Pixi|RoundProps|ScrollTo|Text|MotionPath|Inertia|ThrowProps|MorphSVG|DrawSVG)Plugin|ScrollTrigger|ScrollSmoother|SplitText|Draggable)(?:\.min)?\.js$/;
var isOwnSource = (lib, path) => lib === "gsap" && GSAP_OWN.test(path) || new RegExp(String.raw`(?:^|[\\/])${lib}(?:-bundle)?(?:[.-]\d[\d.]*)?(?:\.slim)?(?:\.min)?\.js$`, "i").test(path);
async function upgradeFiles(lib, src) {
	const out = [];
	const libOf = (v) => v[lib];
	for (const [path, raw] of [
		...src.texts,
		...src.external,
		...src.minified
	]) {
		if (isOwnSource(lib, path)) continue;
		const users = src.versions.pagesOf(path);
		if (users.length ? !users.some((u) => src.inScope(u.page)) : !src.inScope(path)) continue;
		const project = await src.projectOf(path);
		const byPage = src.versions.versionsOf(path);
		const npm = project.installed?.[lib];
		const versionsIn = (inside) => [...new Set(users.filter((u) => src.inScope(u.page) === inside).flatMap((u) => libOf(u.versions) ?? []))];
		const loaded = versionsIn(true);
		const guess = libOf(byPage);
		const text = raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw;
		out.push({
			path,
			file: {
				file: src.shown(path),
				text,
				current: npm ? [npm] : loaded.length ? loaded : guess ? [guess] : [],
				keep: npm ? [] : versionsIn(false),
				project: {
					...project,
					installed: {
						...byPage,
						...project.installed
					}
				},
				opts: { config: await src.configOf(path) },
				shared: users.some((u) => !src.inScope(u.page)),
				external: src.external.has(path) || src.minified.has(path) || isLibraryFile(path) || isPlugin(path, text),
				minified: src.minified.has(path)
			}
		});
	}
	return out;
}
// src/cli.ts
var skipDir = (name) => SKIP_DIRS.has(name) || name.startsWith(".");
var MAX_BYTES = 1e6;
var INDEX_TTL_MS = 6e5;
var HELP = `keydocs: AI가 쓴 프론트엔드 코드 검수 (옛 문법 · 버전 안 맞는 옵션 · 기준보다 낮은 라이브러리)

사용법
  keydocs check [경로...]          파일 · 폴더 검사 (기본: 지금 폴더)
  keydocs check src --json         JSON 출력 (에이전트 · CI용)
  keydocs check --fix              확실한 것만 자동으로 고치기 (오타 추측은 제외)
  keydocs check --all              같은 내용 10곳 이상도 묶지 않고 전부
  keydocs check --format github    GitHub Actions: PR 화면 해당 줄에 경고 표시
  keydocs check --fail-on info     정보도 실패로 (기본 warning, none이면 항상 성공)
  keydocs check --deprecated       아직 동작하는 옛 문법(.bind() · TweenMax 등)과 낮은 버전도 표시
  keydocs check --changed          git에서 바뀐 파일만 보고 (버전은 프로젝트 전체에서 찾음)
  keydocs check --base origin/main PR · CI: 기준 브랜치와 갈라진 뒤 바뀐 파일만
  keydocs upgrade jquery@3.7 [폴더]  버전을 올리면 깨지는 곳과 고치는 순서 (올리기 전에 확인)
    --only <폴더>                  이 폴더 페이지만 올릴 때 (다른 페이지와 같이 쓰는 파일 표시)
    --write                        1단계만 자동으로 고치기 (지금 버전에서도 되는 것)
  keydocs hook                     Claude Code 훅: stdin JSON의 파일에서 방금 고친 부분만 검사
  keydocs session                  Claude Code 세션 시작 훅: 프로젝트 라이브러리 버전을 에이전트에게 미리 알려 줌
  keydocs init [폴더]              AGENTS.md에 프로젝트 버전 · 쓰지 말 옛 문법 (Cursor · Copilot · Codex용)
  keydocs config [폴더]            찾은 버전과 keydocs.json 기준 비교 (--write로 반영)

설정: 프로젝트 폴더의 ${CONFIG_FILE} (검사하는 파일 폴더에서 위로 올라가며 가장 가까운 것)
  {
    "baseline": { "swiper": "11", "jquery": "1.12" },   기준 버전 (낮은 버전 경고 · 버전 못 찾은 파일)
    "rules": { "version-behind": "off", "typo": "warning" }   규칙 끄기(off) · 세기(info · warning)
  }

종료 코드: check 0 문제 없음 · 1 실패 기준에 걸림 · 2 사용법 · 설정 오류
           hook  0 문제 없음 · 2 문제 있음(stderr가 에이전트에게 전달)
`;
var nodeFs = {
	async readText(at) {
		try {
			return await (0, node_fs_promises.readFile)(at, "utf8");
		} catch {
			return;
		}
	},
	async readDir(at) {
		try {
			return (await (0, node_fs_promises.readdir)(at, { withFileTypes: true })).map((e) => [e.name, e.isDirectory()]);
		} catch {
			return;
		}
	},
	join: (at, ...parts) => (0, node_path.join)(at, ...parts),
	parent(at) {
		const up = (0, node_path.dirname)(at);
		return up === at ? void 0 : up;
	}
};
async function addBasis(results, file, text, project, versions, shown) {
	const find = basisFinder({
		path: file,
		project,
		pages: versions,
		liveSrcs: langOf(file)?.markup ? scriptSrcs(text) : void 0,
		readText: nodeFs.readText
	});
	for (const r of results) {
		const b = r.library && r.version ? await find({
			library: r.library,
			version: r.version
		}) : void 0;
		if (b) r.basis = {
			version: `${LIB_LABEL[b.library]} ${shownVersion(b.version)}`,
			file: shown(b.file),
			...b.line ? { line: b.line } : {}
		};
	}
}
var shownPath = (cwd, file) => (0, node_path.relative)(cwd, file).replace(/\\/g, "/") || file;
async function collect(roots) {
	const files = [];
	const vendors = [];
	const walk = async (p) => {
		let s;
		try {
			s = await (0, node_fs_promises.stat)(p);
		} catch {
			process.stderr.write(`없는 경로: ${p}\n`);
			return;
		}
		if (s.isDirectory()) {
			if (skipDir((0, node_path.basename)(p)) && !roots.includes(p)) return;
			for (const e of await (0, node_fs_promises.readdir)(p, { withFileTypes: true })) if (e.isDirectory() ? !skipDir(e.name) : langOf(e.name) || isVendorCandidate(e.name)) await walk((0, node_path.join)(p, e.name));
		} else if (s.isFile()) {
			if (s.size <= MAX_BYTES && langOf(p)) files.push(p);
			if (isVendorCandidate((0, node_path.basename)(p))) vendors.push(p);
		}
	};
	for (const p of roots) await walk(p);
	return {
		files,
		vendors
	};
}
async function scan(roots) {
	const { files, vendors } = await collect(roots);
	const texts = /* @__PURE__ */ new Map();
	for (const file of files) {
		const text = await nodeFs.readText(file);
		if (text !== void 0) texts.set(file, text);
	}
	const vendorFound = /* @__PURE__ */ new Map();
	for (const path of vendors) {
		const head = await nodeFs.readText(path);
		vendorFound.set(path, versionFromName(path) ?? (head === void 0 ? void 0 : versionFromBanner(head)));
	}
	const skipped = [];
	const external = /* @__PURE__ */ new Map();
	const vendorDirs = vendorDirsOf(vendors);
	for (const [file, text] of texts) if (isThirdParty(file, text, !!langOf(file)?.markup, vendorDirs)) {
		skipped.push(file);
		external.set(file, text);
		texts.delete(file);
	}
	return {
		texts,
		skipped,
		external,
		index: indexOf({
			texts,
			isMarkup: (p) => !!langOf(p)?.markup,
			vendors: vendorFound,
			roots
		})
	};
}
function projectReader() {
	const cache = /* @__PURE__ */ new Map();
	return (file) => {
		const dir = (0, node_path.dirname)(file);
		let p = cache.get(dir);
		if (!p) {
			p = loadProject(nodeFs, dir).catch(() => ({}));
			cache.set(dir, p);
		}
		return p;
	};
}
function configReader() {
	const cache = /* @__PURE__ */ new Map();
	return (file) => {
		const dir = (0, node_path.dirname)(file);
		let p = cache.get(dir);
		if (!p) {
			p = findConfig(nodeFs, dir);
			cache.set(dir, p);
		}
		return p;
	};
}
function parseCheck(rest) {
	const args = {
		paths: [],
		format: "text",
		all: false,
		deprecated: false,
		fix: false,
		changed: false,
		failOn: "warning"
	};
	for (let i = 0; i < rest.length; i++) {
		const a = rest[i];
		if (a === "--json") args.format = "json";
		else if (a === "--format") {
			const v = rest[++i];
			if (v !== "text" && v !== "json" && v !== "github") return `--format은 text · json · github 중 하나\n\n${HELP}`;
			args.format = v;
		} else if (a === "--all") args.all = true;
		else if (a === "--deprecated") args.deprecated = true;
		else if (a === "--fix") args.fix = true;
		else if (a === "--changed") args.changed = true;
		else if (a === "--base") {
			const v = rest[++i];
			if (!v || v.startsWith("-")) return `--base에는 브랜치 이름 (예: --base origin/main)\n\n${HELP}`;
			args.base = v;
		} else if (a === "--fail-on") {
			const v = rest[++i];
			if (v !== "warning" && v !== "info" && v !== "none") return `--fail-on은 warning · info · none 중 하나\n\n${HELP}`;
			args.failOn = v;
		} else if (a === "-h" || a === "--help") return HELP;
		else if (a.startsWith("-")) return `모르는 옵션: ${a}\n\n${HELP}`;
		else args.paths.push(a);
	}
	if (args.paths.length === 0) args.paths.push(".");
	return args;
}
async function runCheck(rest) {
	const args = parseCheck(rest);
	if (typeof args === "string") {
		process.stdout.write(args);
		process.exitCode = args === HELP ? 0 : 2;
		return;
	}
	const cwd = process.cwd();
	const { texts, skipped, index } = await scan(args.paths.map((p) => (0, node_path.resolve)(p)));
	const versions = versionsFromIndex(index);
	const projectOf = projectReader();
	const configOf = configReader();
	const used = /* @__PURE__ */ new Map();
	const configErrors = /* @__PURE__ */ new Map();
	const results = [];
	let hidden = 0;
	const fixed = {
		files: 0,
		count: 0,
		skipped: []
	};
	const changed = args.changed || args.base ? changedFiles(cwd, args.base) : void 0;
	if (changed === null) {
		process.stderr.write(args.base ? `--base: git 저장소가 아니거나 ${args.base}를 못 찾음 (CI에서는 checkout에 fetch-depth: 0)\n` : "--changed: git 저장소가 아니거나 git을 실행할 수 없음\n");
		process.exitCode = 2;
		return;
	}
	for (const [file, original] of texts) {
		let text = original;
		if (changed && !changed.has((0, node_path.resolve)(file).toLowerCase())) continue;
		const project = await projectOf(file);
		const config = await configOf(file);
		if (config.at) {
			const shown = shownPath(cwd, config.at);
			used.set(shown, {
				file: shown,
				baseline: config.baseline,
				rules: config.rules
			});
			if (config.errors.length) configErrors.set(shown, config.errors);
		}
		const installed = {
			...versions.versionsOf(file),
			...project.installed
		};
		const included = await includedTexts(nodeFs, (0, node_path.dirname)(file), text);
		const info = {
			...project,
			installed
		};
		const opts = {
			resolveSrc: versions.resolveSrc,
			config,
			included,
			mixed: mixedWithout(versions.mixedOf(file), project.installed)
		};
		if (args.fix) {
			const kind = langOf(file);
			const bom = original.startsWith("﻿") ? "﻿" : "";
			const next = fixText(original.slice(bom.length), (t) => analyze(t, kind, info, opts).filter((f) => args.deprecated || !f.quiet));
			if (next.count) {
				if (!original.includes("�")) {
					text = bom + next.text;
					await (0, node_fs_promises.writeFile)(file, text);
					fixed.files++;
					fixed.count += next.count;
				} else fixed.skipped.push(shownPath(cwd, file));
			}
		}
		const found = checkText(shownPath(cwd, file), text, info, opts);
		const visible = args.deprecated ? found : found.filter((r) => !r.deprecated);
		hidden += found.length - visible.length;
		await addBasis(visible, file, text, project, versions, (p) => shownPath(cwd, p));
		results.push(...visible);
	}
	const sum = summarize(results, changed ? [...texts.keys()].filter((f) => changed.has((0, node_path.resolve)(f).toLowerCase())).length : texts.size, skipped.map((f) => shownPath(cwd, f)), hidden);
	const configs = [...used.values()];
	const format = {
		text: formatText,
		json: formatJson,
		github: formatGithub
	}[args.format];
	process.stdout.write(format(results, sum, versions.fallback, configs, { all: args.all }));
	if (args.fix) {
		process.stderr.write(`고침: 파일 ${fixed.files}개 · ${fixed.count}곳\n`);
		if (fixed.skipped.length) process.stderr.write(`UTF-8이 아니라 고치지 않음: ${fixed.skipped.join(", ")}\n`);
	}
	const failed = args.failOn === "warning" ? sum.warnings > 0 : args.failOn === "info" ? results.length > 0 : false;
	process.exitCode = failed ? 1 : 0;
	for (const [file, errors] of configErrors) {
		process.stderr.write(errors.map((e) => `${file}: ${e}`).join("\n") + "\n");
		process.exitCode = 2;
	}
}
async function minifiedPlugins(root) {
	const out = /* @__PURE__ */ new Map();
	const walk = async (dir) => {
		for (const [name, isDir] of await nodeFs.readDir(dir) ?? []) {
			const path = (0, node_path.join)(dir, name);
			if (isDir) {
				if (!skipDir(name)) await walk(path);
			} else if (/\.min\.js$/i.test(name) && (await (0, node_fs_promises.stat)(path)).size <= MAX_BYTES) {
				const text = await nodeFs.readText(path);
				if (text !== void 0 && isMinifiedPlugin(path, text)) out.set(path, text);
			}
		}
	};
	await walk(root);
	return out;
}
async function runUpgrade(rest) {
	const flags = {
		write: false,
		json: false,
		all: false
	};
	const words = [];
	let only;
	for (let i = 0; i < rest.length; i++) {
		const a = rest[i];
		if (a === "--only") only = rest[++i];
		else if (a === "--write" || a === "--json" || a === "--all") flags[a.slice(2)] = true;
		else words.push(a);
	}
	const [, name, to] = /^([a-z]+)@(\d+(?:\.\d+){0,2})$/i.exec(words[0] ?? "") ?? [];
	const lib = name?.toLowerCase();
	if (!lib || !(lib in LIB_LABEL) || words.length > 2 || words.slice(1).some((w) => w.startsWith("-")) || rest.includes("--only") && !only) {
		process.stdout.write(`사용법: keydocs upgrade <라이브러리>@<버전> [폴더] [--only 폴더] [--write] [--json] [--all]
예: keydocs upgrade jquery@3.7.1 · keydocs upgrade react@19
라이브러리: ${Object.keys(LIB_LABEL).join(" · ")}\n`);
		process.exitCode = 2;
		return;
	}
	const root = (0, node_path.resolve)(words[1] ?? ".");
	const scope = only === void 0 ? void 0 : (0, node_path.resolve)(root, only);
	const inScope = (file) => !scope || !(0, node_path.relative)(scope, file).startsWith("..");
	const target = asVersion(to);
	if (notReleased(lib, target)) {
		process.stderr.write(formatPlan(planUpgrade([], lib, target)));
		process.exitCode = 2;
		return;
	}
	const { texts, external, index } = await scan([root]);
	const minified = await minifiedPlugins(root);
	index.scripts.push(...minified.keys());
	const files = await upgradeFiles(lib, {
		texts,
		external,
		minified,
		versions: versionsFromIndex(index),
		projectOf: projectReader(),
		configOf: configReader(),
		inScope,
		shown: (p) => shownPath(root, p)
	});
	if (flags.write) {
		let changed = 0;
		let count = 0;
		for (const { path, file } of files) {
			const next = prepare(file, lib, target);
			if (!next.count || file.text.includes("�")) continue;
			await (0, node_fs_promises.writeFile)(path, (texts.get(path)?.startsWith("﻿") ? "﻿" : "") + next.text);
			file.text = next.text;
			changed++;
			count += next.count;
		}
		process.stderr.write(`1단계 고침: 파일 ${changed}개 · ${count}곳. 지금 버전에서 확인 후 먼저 배포\n`);
	}
	const plan = planUpgrade(files.map((f) => f.file), lib, target);
	process.stdout.write(flags.json ? JSON.stringify(plan, null, 2) + "\n" : formatPlan(plan, { all: flags.all }));
	process.exitCode = plan.items.some((i) => i.phase !== "later") ? 1 : 0;
}
function changedFiles(cwd, base) {
	const git = (args) => (0, node_child_process.execFileSync)("git", args, {
		cwd,
		encoding: "utf8",
		stdio: [
			"ignore",
			"pipe",
			"ignore"
		]
	});
	try {
		const top = git(["rev-parse", "--show-toplevel"]).trim();
		const list = [
			...git([
				"diff",
				"--name-only",
				"HEAD"
			]).split("\n"),
			...git([
				"ls-files",
				"--others",
				"--exclude-standard"
			]).split("\n"),
			...base ? git([
				"diff",
				"--name-only",
				"--diff-filter=d",
				`${base}...HEAD`
			]).split("\n") : []
		];
		return new Set(list.filter(Boolean).map((p) => (0, node_path.resolve)(top, p).toLowerCase()));
	} catch {
		return null;
	}
}
function readStdin() {
	return new Promise((ok) => {
		let data = "";
		process.stdin.setEncoding("utf8");
		process.stdin.on("data", (c) => data += c);
		process.stdin.on("end", () => ok(data));
	});
}
function hash(s) {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
	return h.toString(16);
}
async function cachedIndex(root) {
	const file = (0, node_path.join)((0, node_os.tmpdir)(), "keydocs", `index-${hash(root.toLowerCase())}.json`);
	try {
		const s = await (0, node_fs_promises.stat)(file);
		if (Date.now() - s.mtimeMs < INDEX_TTL_MS) return JSON.parse(await (0, node_fs_promises.readFile)(file, "utf8"));
	} catch {}
	const { index } = await scan([root]);
	try {
		await (0, node_fs_promises.mkdir)((0, node_path.dirname)(file), { recursive: true });
		await (0, node_fs_promises.writeFile)(file, JSON.stringify(index));
	} catch {}
	return index;
}
async function runHook() {
	let input;
	try {
		input = JSON.parse(await readStdin());
	} catch {
		return;
	}
	const file = input.tool_input?.file_path;
	if (!file || !langOf(file)) return;
	const text = await nodeFs.readText(file);
	if (text === void 0 || isExternalCode(text) || isLibraryFile(file)) return;
	const root = (0, node_path.resolve)(process.env.CLAUDE_PROJECT_DIR || input.cwd || (0, node_path.dirname)(file));
	const index = await cachedIndex(root);
	if (langOf(file)?.markup) index.pages = [...index.pages.filter(([p]) => p !== file), [file, scriptSrcs(text)]];
	const versions = versionsFromIndex(index);
	const project = await projectReader()(file);
	const installed = {
		...versions.versionsOf(file),
		...project.installed
	};
	const rel = shownPath(root, file);
	const shown = rel.startsWith("..") ? file.replace(/\\/g, "/") : rel;
	const config = await findConfig(nodeFs, (0, node_path.dirname)(file));
	const included = await includedTexts(nodeFs, (0, node_path.dirname)(file), text);
	const results = onlyEdited(checkText(shown, text, {
		...project,
		installed
	}, {
		resolveSrc: versions.resolveSrc,
		config,
		included,
		mixed: mixedWithout(versions.mixedOf(file), project.installed)
	}).filter((r) => !r.deprecated), text, editedRanges(input, text));
	if (results.length === 0) return;
	await addBasis(results, file, text, project, versions, (p) => shownPath(root, p));
	process.stderr.write(hookMessage(shown, results) + "\n");
	process.exitCode = 2;
}
/** 홈, 드라이브 최상위 제외 */
var tooBroad = (root) => (0, node_path.resolve)(root) === (0, node_path.resolve)((0, node_os.homedir)()) || (0, node_path.dirname)((0, node_path.resolve)(root)) === (0, node_path.resolve)(root);
async function projectInfo(root) {
	const npm = await nodeFs.readText((0, node_path.join)(root, "package.json")) !== void 0;
	const [index, installed, config] = await Promise.all([
		cachedIndex(root),
		npm ? installedVersions(nodeFs, root) : {},
		findConfig(nodeFs, root)
	]);
	return {
		libs: projectLibs(index, installed),
		config
	};
}
async function runSession() {
	let input = {};
	if (!process.stdin.isTTY) try {
		input = JSON.parse(await readStdin());
	} catch {}
	const root = (0, node_path.resolve)(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
	if (tooBroad(root)) return;
	const { libs, config } = await projectInfo(root);
	const text = sessionContext(libs, config);
	if (!text) return;
	process.stdout.write(JSON.stringify({ hookSpecificOutput: {
		hookEventName: "SessionStart",
		additionalContext: text
	} }) + "\n");
}
async function runInit(rest) {
	const root = (0, node_path.resolve)(rest.find((a) => !a.startsWith("-")) ?? ".");
	const { libs } = await projectInfo(root);
	if (!libs.length) {
		process.stdout.write("찾은 라이브러리 없음 (node_modules · <script src> · 라이브러리 파일): AGENTS.md 안 만듦\n");
		return;
	}
	const file = (0, node_path.join)(root, "AGENTS.md");
	const existing = await nodeFs.readText(file);
	const block = rulesBlock({
		libs: libs.map((l) => ({
			lib: l.lib,
			version: l.version
		})),
		conventions: previousChoices(existing).conventions ?? []
	});
	await (0, node_fs_promises.writeFile)(file, upsertBlock(existing, block));
	const names = libs.map((l) => `${LIB_LABEL[l.lib]} ${shownVersion(l.version)}`).join(" · ");
	process.stdout.write(`✓ ${shownPath(process.cwd(), file)}: ${names}\n  Cursor · Copilot · Codex가 읽음. Claude Code는 keydocs 플러그인이 세션 시작 때 알려 줌\n`);
}
async function runConfig(rest) {
	const unknown = rest.find((a) => a.startsWith("-") && a !== "--write");
	if (unknown) {
		process.stdout.write(`모르는 옵션: ${unknown}\n\n${HELP}`);
		process.exitCode = 2;
		return;
	}
	const root = (0, node_path.resolve)(rest.find((a) => !a.startsWith("-")) ?? ".");
	const file = (0, node_path.join)(root, CONFIG_FILE);
	const text = await nodeFs.readText(file);
	const { baseline, errors } = readBaseline(text);
	if (errors.length) {
		process.stderr.write(errors.map((e) => `${shownPath(process.cwd(), file)}: ${e}`).join("\n") + "\n");
		process.exitCode = 2;
		return;
	}
	const rows = compareBaseline(await detectLibs(nodeFs, root, (p) => p), baseline);
	if (!rows.length) {
		process.stdout.write("프로젝트에서 라이브러리 버전을 찾지 못함 (node_modules · <script src> · 라이브러리 파일)\n");
		return;
	}
	for (const r of rows) {
		const mark = r.status === "same" ? "같음" : r.status === "add" ? "추가" : "다름";
		const change = r.status === "differs" ? `${r.current} → ${r.found}` : r.found;
		const others = r.info.others?.map(([v, n]) => `${shownVersion(v)} ${n}개 페이지`).join(" · ");
		process.stdout.write(`${mark}  ${LIB_LABEL[r.lib]} ${change}  (${r.info.where}${others ? ` · 다른 버전: ${others}` : ""})\n`);
	}
	const changes = rows.filter((r) => r.status !== "same");
	if (!changes.length) process.stdout.write(`✓ ${CONFIG_FILE}이 프로젝트 버전과 같음\n`);
	else if (rest.includes("--write")) {
		await (0, node_fs_promises.writeFile)(file, applyBaseline(text, changes));
		process.stdout.write(`✓ ${shownPath(process.cwd(), file)} 저장\n`);
	} else {
		process.stdout.write("반영하려면: keydocs config --write\n");
		process.exitCode = 1;
	}
}
async function main() {
	const [cmd, ...rest] = process.argv.slice(2);
	if (cmd === "check") return runCheck(rest);
	if (cmd === "hook") return runHook();
	if (cmd === "session") return runSession();
	if (cmd === "upgrade") return runUpgrade(rest);
	if (cmd === "init") return runInit(rest);
	if (cmd === "config") return runConfig(rest);
	process.stdout.write(HELP);
	process.exitCode = cmd === void 0 || cmd === "-h" || cmd === "--help" ? 0 : 2;
}
main().catch((e) => {
	process.stderr.write(`keydocs 오류: ${e instanceof Error ? e.message : String(e)}\n`);
	process.exitCode = 1;
});
