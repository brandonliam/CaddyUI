import type { SiteBlock } from "../caddy/model";

export function renderRouteEditor(site: SiteBlock): string {
  const route = site.routes[0];
  const upstream = route?.upstreams[0];
  return `
    <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <h3 class="text-sm font-semibold text-foreground">Reverse Proxy</h3>
        <button data-action="apply-standard-headers" class="btn-secondary">Standard headers</button>
      </div>
      <div class="mt-3 grid gap-3 md:grid-cols-3">
        <label class="text-xs text-muted-foreground">Scheme
          <select data-field="upstream-scheme" class="field mt-1">
            <option value="http" ${upstream?.scheme === "http" ? "selected" : ""}>http</option>
            <option value="https" ${upstream?.scheme === "https" ? "selected" : ""}>https</option>
          </select>
        </label>
        <label class="text-xs text-muted-foreground">Host
          <input data-field="upstream-host" class="field mt-1" value="${upstream?.host ?? "127.0.0.1"}" />
        </label>
        <label class="text-xs text-muted-foreground">Port
          <input data-field="upstream-port" type="number" min="1" max="65535" class="field mt-1" value="${upstream?.port ?? 8080}" />
        </label>
      </div>
      <div class="mt-4 rounded-md border border-border">
        ${(route?.headers ?? [])
          .map(
            (header, index) => `
              <div data-motion="header-row" class="grid grid-cols-[1fr_1.4fr] gap-2 border-b border-border p-2 last:border-b-0">
                <input data-field="header-name" data-index="${index}" class="field py-1.5 text-xs" value="${header.name}" />
                <input data-field="header-value" data-index="${index}" class="field py-1.5 font-mono text-xs" value="${header.value}" />
              </div>`,
          )
          .join("")}
      </div>
    </section>
  `;
}
