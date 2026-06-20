import type { Diagnostic } from "../caddy/model";

export function severityClass(severity: Diagnostic["severity"]): string {
  if (severity === "error") return "border-red-200 bg-red-50 text-red-900";
  if (severity === "warning") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-blue-200 bg-blue-50 text-blue-900";
}

export function renderDiagnostics(diagnostics: Diagnostic[]): string {
  if (diagnostics.length === 0) {
    return `<div data-motion="diagnostic" class="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">No diagnostics.</div>`;
  }
  return diagnostics
    .map(
      (diagnostic) => `
        <div data-motion="diagnostic" class="rounded-md border p-3 text-sm ${severityClass(diagnostic.severity)}">
          <div class="font-semibold uppercase tracking-wide">${diagnostic.severity}</div>
          <div>${diagnostic.message}</div>
          ${
            diagnostic.line
              ? `<div class="mt-1 text-xs opacity-75">Line ${diagnostic.line}${diagnostic.column ? `, column ${diagnostic.column}` : ""}</div>`
              : ""
          }
        </div>`,
    )
    .join("");
}
