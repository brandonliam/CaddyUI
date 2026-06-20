import type { AppState } from "../app/types";

export function renderDiffViewer(state: AppState): string {
  if (!state.originalText || state.originalText === state.sourceText) {
    return `<div class="rounded border border-border bg-muted p-3 text-sm text-muted-foreground">No differences from the imported source.</div>`;
  }
  return `
    <div class="grid gap-3 md:grid-cols-2">
      <pre class="max-h-72 overflow-auto rounded border border-border bg-white p-3 text-xs text-slate-700 shadow-sm">${escapeHtml(state.originalText)}</pre>
      <pre class="max-h-72 overflow-auto rounded border border-blue-200 bg-blue-50 p-3 text-xs text-slate-900 shadow-sm">${escapeHtml(state.sourceText)}</pre>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
