// 0단계 시험판: 한국어로 쳐도 결과가 안 사라지는지(alwaysShow), 우리가 정한 순서가 유지되는지 확인용.
// 결과는 일부러 알파벳 역순(zoom → loop → autoplay.delay)으로 둬요. VS Code가 다시 정렬하면 바로 보여요
import * as vscode from "vscode";
import { versionLabel } from "../../src/lib/version";

type Sample = { label: string; description: string; keywords: string[]; code: string };

const SAMPLES: Sample[] = [
  { label: "zoom", description: "Swiper · 확대", keywords: ["확대", "줌", "자동"], code: "zoom: ${1:true}," },
  { label: "loop", description: "Swiper · 무한 반복", keywords: ["무한", "반복", "자동"], code: "loop: ${1:false}," },
  { label: "autoplay.delay", description: "Swiper · 자동재생 간격", keywords: ["자동재생", "간격", "자동"], code: "autoplay: {\n\tdelay: ${1:3000},\n}," },
];

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand("keydocs.search", () => {
      const editor = vscode.window.activeTextEditor;
      const qp = vscode.window.createQuickPick<vscode.QuickPickItem & { code: string }>();
      qp.placeholder = `한국어로 검색 (예: 자동) · 공용 코드 연결 확인: Swiper v${versionLabel(">=14 <15")}`;

      const update = (q: string) => {
        const hits = q ? SAMPLES.filter((s) => s.keywords.some((k) => k.includes(q)) || s.label.includes(q)) : SAMPLES;
        // VS Code 기본 거르기는 label(영어) 기준이라 한국어 입력이면 다 숨어요 → 우리가 거른 건 alwaysShow
        qp.items = hits.map((s) => ({ label: s.label, description: s.description, detail: s.code.replace(/\$\{\d+:([^}]*)\}/g, "$1"), code: s.code, alwaysShow: true }));
      };
      update("");
      qp.onDidChangeValue(update);
      qp.onDidAccept(() => {
        const picked = qp.selectedItems[0];
        qp.hide();
        if (picked && editor) editor.insertSnippet(new vscode.SnippetString(picked.code));
      });
      qp.onDidHide(() => qp.dispose());
      qp.show();
    })
  );
}

export function deactivate() {}
