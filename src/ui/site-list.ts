import type { AppState } from "../app/types";

export function renderSiteList(state: AppState): string {
  const sites = state.config?.sites ?? [];
  const selectedSiteId = sites.some((site) => site.id === state.selectedSiteId) ? state.selectedSiteId : sites[0]?.id;
  const totalRoutes = sites.reduce((count, site) => count + site.routes.length, 0);
  const totalAddresses = sites.reduce((count, site) => count + site.addresses.length, 0);

  return `
    <div class="sidebar-shell flex h-full min-h-0 flex-col">
      <div class="sidebar-command-group border-b border-border">
        <button data-action="add-site" class="sidebar-command group/button w-full" title="Add site" aria-label="Add site">
          ${icon("plus")}
          <span class="sidebar-reveal">Add site</span>
        </button>
        <button data-action="duplicate-site" class="sidebar-command group/button w-full" title="Duplicate site" aria-label="Duplicate site" ${selectedSiteId ? "" : "disabled"}>
          ${icon("copy")}
          <span class="sidebar-reveal">Duplicate site</span>
        </button>
        <button data-action="request-delete-site" class="sidebar-command sidebar-command-danger group/button w-full" title="Delete site" aria-label="Delete site" ${selectedSiteId ? "" : "disabled"}>
          ${icon("trash")}
          <span class="sidebar-reveal">Delete site</span>
        </button>
      </div>

      <div class="sidebar-expanded-panel border-b border-border p-3">
        <div class="grid grid-cols-3 gap-2 text-center">
          ${renderMetric(String(sites.length), "Sites")}
          ${renderMetric(String(totalAddresses), "DNS/IPs")}
          ${renderMetric(String(totalRoutes), "Routes")}
        </div>
      </div>

      <div class="sidebar-expanded-panel p-3 pb-2">
        <label class="sr-only" for="site-filter">Search sites</label>
        <div class="relative">
          <span class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">${icon("search")}</span>
          <input id="site-filter" data-role="site-filter" class="field h-9 pl-8" placeholder="Filter addresses" autocomplete="off" />
        </div>
      </div>

      <div class="sidebar-main-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-0 pb-3">
        <div class="space-y-1">
          ${
            sites.length === 0
              ? `<div class="sidebar-empty sidebar-expanded-panel rounded-md border border-dashed border-border bg-card p-3 text-sm text-muted-foreground">Start empty, add a site, or import a Caddyfile.</div>`
              : sites.map((site) => renderSiteCard(site.id, site.addresses, site.routes.length, selectedSiteId === site.id)).join("")
          }
        </div>
      </div>

      <div class="sidebar-footer sidebar-command-group border-t border-border">
        ${renderNavAction("import", "Import", "upload")}
        ${renderNavAction("format", "Clean", "spark")}
        ${renderNavAction("diff", "Diff", "diff")}
        ${renderNavAction("export", "Export", "download", true)}
      </div>
    </div>
  `;
}

function renderSiteCard(id: string, addresses: string[], routeCount: number, active: boolean): string {
  const primaryAddress = addresses[0] ?? "Untitled site";
  const searchText = addresses.join(" ").toLowerCase();
  return `
    <button
      data-action="select-site"
      data-site-id="${escapeHtml(id)}"
      data-site-search-text="${escapeHtml(searchText)}"
      data-motion="site-card"
      class="site-card group/card flex w-full items-center gap-3 rounded-md border px-2 py-2 text-left transition-colors ${
        active ? "site-card-active border-blue-500 bg-blue-50 text-blue-950 shadow-[0_0_0_1px_rgb(37_99_235_/_0.08)]" : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
      }"
      title="${escapeHtml(primaryAddress)}"
      aria-label="Select ${escapeHtml(primaryAddress)}"
    >
      <span class="grid size-8 shrink-0 place-items-center rounded-md border ${
        active ? "border-blue-200 bg-white text-blue-700" : "border-border bg-card text-muted-foreground"
      }" aria-hidden="true">${icon("site")}</span>
      <span class="sidebar-reveal min-w-0 flex-1">
        <span class="block truncate text-sm font-medium">${escapeHtml(primaryAddress)}</span>
        <span class="mt-0.5 block truncate text-xs text-muted-foreground">${addresses.length} address${addresses.length === 1 ? "" : "es"} · ${routeCount} route${routeCount === 1 ? "" : "s"}</span>
      </span>
      <span class="sidebar-reveal site-card-count rounded bg-white/70 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">${addresses.length}</span>
    </button>
  `;
}

function renderMetric(value: string, label: string): string {
  return `
    <div class="rounded-md border border-border bg-card px-2 py-2">
      <div class="text-sm font-semibold text-foreground">${escapeHtml(value)}</div>
      <div class="mt-0.5 truncate text-[11px] text-muted-foreground">${escapeHtml(label)}</div>
    </div>
  `;
}

function renderNavAction(action: string, label: string, iconName: IconName, primary = false): string {
  return `
    <button data-action="${action}" class="sidebar-command w-full ${primary ? "sidebar-command-primary" : ""}" title="${label}" aria-label="${label}">
      ${icon(iconName)}
      <span class="sidebar-reveal">${label}</span>
    </button>
  `;
}

type IconName = "copy" | "diff" | "download" | "plus" | "search" | "site" | "spark" | "trash" | "upload";

function icon(name: IconName): string {
  const paths: Record<IconName, string> = {
    copy: `<path d="M8 8h11v11H8z" /><path d="M5 16H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />`,
    diff: `<path d="M7 6h10M7 12h7M7 18h10" /><path d="M4 6h.01M4 12h.01M4 18h.01" />`,
    download: `<path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" />`,
    plus: `<path d="M12 5v14" /><path d="M5 12h14" />`,
    search: `<circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" />`,
    site: `<path d="M4 5h16v14H4z" /><path d="M8 9h8M8 13h5" />`,
    spark: `<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" /><path d="M19 16v4M17 18h4" />`,
    trash: `<path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 14h10l1-14" /><path d="M9 7V4h6v3" />`,
    upload: `<path d="M12 21V9" /><path d="m7 14 5-5 5 5" /><path d="M5 3h14" />`,
  };
  return `<svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
