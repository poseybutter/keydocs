import { describe, expect, it } from "vitest";
import { checkText } from "./check";
import { editedRanges, hookMessage, onlyEdited } from "./hook";

// 옛 코드가 이미 있는 파일 (2줄 .click) + 에이전트가 새로 넣은 줄 (4줄 $.isArray)
const OLD = '$(".a").click(function () {});\n$(".b").click(function () {});\n';
const NEW = "var ok = $.isArray(list);\n";
const file = OLD + "\n" + NEW;

describe("editedRanges", () => {
  it("Edit: new_string이 들어간 자리", () => {
    const r = editedRanges({ tool_name: "Edit", tool_input: { file_path: "a.js", new_string: NEW } }, file);
    expect(r).toEqual([{ start: file.indexOf(NEW), end: file.indexOf(NEW) + NEW.length }]);
  });

  it("MultiEdit: 여러 조각", () => {
    const r = editedRanges({ tool_name: "MultiEdit", tool_input: { edits: [{ new_string: NEW }, { new_string: '$(".b")' }] } }, file);
    expect(r !== "all" && r.length).toBe(2);
  });

  it("Write · 모르는 도구는 파일 전체", () => {
    expect(editedRanges({ tool_name: "Write", tool_input: { file_path: "a.js", content: file } }, file)).toBe("all");
    expect(editedRanges({}, file)).toBe("all");
  });

  it("지우기만 했으면 검사할 새 코드 없음", () => {
    expect(editedRanges({ tool_input: { new_string: "" } }, file)).toEqual([]);
  });
});

describe("onlyEdited: 고친 줄만", () => {
  const results = checkText("a.js", file);

  it("원래 있던 .click()은 빼고 새로 넣은 $.isArray만", () => {
    expect(results.map((r) => r.code).sort()).toEqual(["jquery-event-shorthand", "jquery-event-shorthand", "jquery-is-array"]);
    const edited = editedRanges({ tool_input: { new_string: NEW } }, file);
    expect(onlyEdited(results, file, edited).map((r) => r.code)).toEqual(["jquery-is-array"]);
  });

  it("BOM이 있어도 줄 번호가 맞음", () => {
    const withBom = "﻿" + file;
    const r = checkText("a.js", withBom);
    const edited = editedRanges({ tool_input: { new_string: NEW } }, withBom);
    expect(onlyEdited(r, withBom, edited).map((x) => x.code)).toEqual(["jquery-is-array"]);
  });

  it("파일 전체면 그대로", () => {
    expect(onlyEdited(results, file, "all")).toHaveLength(3);
  });
});

describe("hookMessage", () => {
  it("에이전트가 바로 고칠 수 있게: 줄:칸 · 이유 · 바꿀 글자 · 규칙 · 문서", () => {
    const r = checkText("a.js", NEW);
    const msg = hookMessage("src/a.js", r);
    expect(msg).toMatch(/^keydocs 검수: src\/a\.js에서 방금 고친 부분에 1개/);
    expect(msg).toContain("- 1:10 jQuery 3.2부터 deprecated");
    expect(msg).toContain("→ Array.isArray [jquery-is-array]");
    expect(msg).toContain("다른 줄의 옛 코드는 건드리지 않기");
  });
});
