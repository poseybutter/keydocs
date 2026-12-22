import type { Item } from "../types/item";
import { editor } from "./editor";
import { figma } from "./figma";
import { devtools } from "./devtools";
import { excel } from "./excel";
import { powerpoint } from "./powerpoint";
import { word } from "./word";
import { hangul } from "./hangul";
import { emmet } from "./emmet";
import { swiper } from "./swiper";
import { gsap } from "./gsap";
import { lenis } from "./lenis";
import { scss } from "./scss";
import { javascript } from "./javascript";
import { jquery } from "./jquery";
import { react } from "./react";

/** 새 카테고리는 파일을 만들고 여기에 추가하면 돼요 */
export const allItems: Item[] = [
  ...editor,
  ...figma,
  ...devtools,
  ...excel,
  ...powerpoint,
  ...word,
  ...hangul,
  ...emmet,
  ...swiper,
  ...gsap,
  ...lenis,
  ...scss,
  ...javascript,
  ...jquery,
  ...react,
];
