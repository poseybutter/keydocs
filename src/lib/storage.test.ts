import { beforeEach, describe, expect, it } from "vitest";
import { loadFavs, load, migrateStorage } from "./storage";

describe("migrateStorage", () => {
  beforeEach(() => localStorage.clear());

  it("옛 이름(shortkit:) 즐겨찾기를 새 키로 옮기고 옛 키는 지워요", () => {
    localStorage.setItem("shortkit:favs", JSON.stringify(["swiper-loop"]));
    migrateStorage();
    expect(load("keydocs:favs", [])).toEqual(["swiper-loop"]);
    expect(localStorage.getItem("shortkit:favs")).toBeNull();
  });

  it("새 키가 이미 있으면 덮어쓰지 않아요", () => {
    localStorage.setItem("shortkit:tool", JSON.stringify("cursor"));
    localStorage.setItem("keydocs:tool", JSON.stringify("intellij"));
    migrateStorage();
    expect(load("keydocs:tool", "vscode")).toBe("intellij");
  });
});

describe("loadFavs", () => {
  it("jQuery에서 JavaScript로 옮긴 항목은 새 id로", () => {
    localStorage.setItem("keydocs:favs", JSON.stringify(["jquery-optional", "jquery-on"]));
    expect(loadFavs()).toEqual(["js-optional", "jquery-on"]);
  });
});
