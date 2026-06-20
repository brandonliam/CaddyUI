import type { SiteBlock } from "../caddy/model";

export function renderLogEditor(site: SiteBlock): string {
  const log = site.logging ?? { enabled: false, output: "stdout", format: "console" };
  return `
    <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <h3 class="text-sm font-semibold text-foreground">Logging</h3>
        <label class="flex items-center gap-2 text-xs text-muted-foreground">
          <input data-field="log-enabled" type="checkbox" ${log.enabled ? "checked" : ""} />
          Enabled
        </label>
      </div>
      <div class="mt-3 grid gap-3 md:grid-cols-2">
        <label class="text-xs text-muted-foreground">Output
          <select data-field="log-output" class="field mt-1">
            ${["stdout", "stderr", "file"].map((value) => `<option value="${value}" ${log.output === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
        <label class="text-xs text-muted-foreground">Format
          <select data-field="log-format" class="field mt-1">
            ${["console", "json"].map((value) => `<option value="${value}" ${log.format === value ? "selected" : ""}>${value}</option>`).join("")}
          </select>
        </label>
      </div>
    </section>
  `;
}
