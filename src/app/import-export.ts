import { state } from "./state";

export function importFile(file: File): Promise<string> {
  return file.text();
}

export function exportCaddyfile(filename = "Caddyfile"): void {
  const blob = new Blob([state.sourceText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "Caddyfile";
  anchor.click();
  URL.revokeObjectURL(url);
}
