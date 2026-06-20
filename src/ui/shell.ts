import { exportCaddyfile, importFile } from "../app/import-export";
import { loadSourceText, setState, state, subscribe, updateFromConfig } from "../app/state";
import type { AppState } from "../app/types";
import { getVisibleDiagnostics } from "../app/validation";
import { defaultDenyMessage } from "../caddy/examples";
import type { CaddyConfig, SiteBlock } from "../caddy/model";
import { standardProxyHeaders } from "../caddy/presets";
import { generateCaddyfile } from "../caddy/generator";
import { gsap } from "gsap";
import { mountCodeEditor, setCodeEditorText } from "./code-editor";
import { renderDiffViewer } from "./diff-viewer";
import {
  animateAppIntro,
  animateDiffClose,
  animateDiffOpen,
  animateRenderedRegions,
  animateStatusBadge,
  prefersReducedMotion,
} from "./motion";
import { renderDiagnostics } from "./notifications";
import { renderSiteEditor } from "./site-editor";
import { renderSiteList } from "./site-list";

export function mountShell(root: HTMLElement): void {
  root.innerHTML = `
    <div class="flex min-h-screen flex-col bg-background text-foreground">
      <header class="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-border bg-white/85 px-5 py-3 shadow-sm backdrop-blur">
        <div class="mr-4">
          <h1 class="text-lg font-semibold tracking-tight">ReverseUI</h1>
        </div>
        <input id="import-input" type="file" accept=".caddyfile,.txt,.Caddyfile,text/plain" class="hidden" />
        <div data-role="status" class="ml-auto rounded-md border border-border bg-muted px-2 py-1 text-xs text-muted-foreground"></div>
      </header>
      <main data-role="workspace-grid" class="workspace-grid grid min-h-0 w-full max-w-full flex-1 grid-cols-[3rem_minmax(0,1fr)] overflow-hidden lg:grid-cols-[3rem_minmax(420px,1fr)_6px_minmax(430px,0.95fr)]">
        <aside data-role="site-list" class="sidebar-rail row-span-2 border-r border-border bg-white/95 shadow-sm backdrop-blur lg:row-span-1"></aside>
        <section data-role="site-editor" class="visual-pane min-w-0 overflow-auto border-b border-border p-5 lg:border-b-0"></section>
        <button data-role="pane-resizer" aria-label="Resize code editor" class="pane-resizer hidden cursor-col-resize lg:block"></button>
        <section data-role="code-panel" class="flex min-h-0 min-w-0 flex-col overflow-hidden bg-white/40 p-5">
          <div class="flex min-w-0 items-center justify-between gap-3 rounded-t-lg border border-b-0 border-border bg-card px-4 py-3">
            <h2 class="min-w-0 truncate text-sm font-semibold text-foreground">Caddyfile</h2>
            <span data-role="parse-status" class="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground"></span>
          </div>
          <div data-role="code-editor" class="min-h-0 min-w-0 flex-1 rounded-b-lg border border-border bg-card p-2"></div>
          <div class="mt-3 max-h-64 overflow-auto rounded-lg border border-border bg-card p-3">
            <div data-role="diagnostics" class="space-y-2"></div>
            <div data-role="diff" class="mt-3 hidden"></div>
          </div>
        </section>
      </main>
    </div>
  `;

  const siteList = getElement(root, "site-list");
  const siteEditor = getElement(root, "site-editor");
  const diagnostics = getElement(root, "diagnostics");
  const parseStatus = getElement(root, "parse-status");
  const status = getElement(root, "status");
  const diff = getElement(root, "diff");
  const codeParent = getElement(root, "code-editor");
  const workspaceGrid = getElement(root, "workspace-grid");
  const paneResizer = getElement(root, "pane-resizer");
  const importInput = root.querySelector<HTMLInputElement>("#import-input");
  mountCodeEditor(codeParent, state.sourceText);
  bindPaneResize(workspaceGrid, paneResizer);
  bindSidebarMotion(siteList);

  let previousSignature: UiSignature | undefined;

  subscribe((next) => {
    const selectedSite = getSelectedSite();
    const visibleDiagnostics = getVisibleDiagnostics(next);
    const signature = getUiSignature(next, visibleDiagnostics.length);
    const shouldAnimatePanels = !previousSignature || signature.selectedSiteId !== previousSignature.selectedSiteId || signature.pendingDeleteSiteId !== previousSignature.pendingDeleteSiteId;
    const shouldAnimateSiteCards = !previousSignature || signature.siteIds !== previousSignature.siteIds || signature.selectedSiteId !== previousSignature.selectedSiteId;
    const shouldAnimateDiagnostics = !previousSignature || signature.diagnostics !== previousSignature.diagnostics;
    const shouldPulseStatus = !previousSignature || signature.status !== previousSignature.status;

    siteList.innerHTML = renderSiteList(next);
    siteEditor.innerHTML = renderSiteEditor(selectedSite, Boolean(selectedSite && next.pendingDeleteSiteId === selectedSite.id));
    diagnostics.innerHTML = renderDiagnostics(visibleDiagnostics);
    parseStatus.textContent = `${next.parseResult.confidence} parse`;
    status.textContent = next.dirty ? "Unsaved changes" : "Ready";
    diff.innerHTML = renderDiffViewer(next);
    setCodeEditorText(next.sourceText);
    bindFieldEvents(siteEditor);
    animateRenderedRegions(
      { siteList, siteEditor, diagnostics, diff },
      {
        animatePanels: shouldAnimatePanels,
        animateSiteCards: shouldAnimateSiteCards,
        animateDiagnostics: shouldAnimateDiagnostics,
      },
    );
    if (shouldPulseStatus) animateStatusBadge(parseStatus);
    animateDeleteConfirmationOpen(siteEditor);
    previousSignature = signature;
  });

  root.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "import") importInput?.click();
    if (action === "new") loadSourceText("", "");
    if (action === "format" && state.config) loadSourceText(generateCaddyfile(state.config), state.originalText);
    if (action === "export") exportCaddyfile("Caddyfile");
    if (action === "diff") toggleDiff(diff);
    if (action === "select-site") setState({ selectedSiteId: target.closest<HTMLElement>("[data-site-id]")?.dataset.siteId, pendingDeleteSiteId: undefined });
    if (action === "add-site") addSite();
    if (action === "duplicate-site") duplicateSite();
    if (action === "request-delete-site") requestDeleteSite();
    if (action === "cancel-delete-site") {
      closeDeleteConfirmation(siteEditor, () => setState({ pendingDeleteSiteId: undefined }));
    }
    if (action === "confirm-delete-site") {
      closeDeleteConfirmation(siteEditor, deleteSite);
    }
    if (action === "apply-standard-headers") applyStandardHeaders();
  });

  root.addEventListener("input", (event) => {
    const field = event.target as HTMLElement;
    if (field instanceof HTMLInputElement && field.dataset.role === "site-filter") {
      filterSiteCards(siteList, field.value);
    }
  });

  importInput?.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    loadSourceText(await importFile(file));
    importInput.value = "";
  });

  loadSourceText("", "");
  window.requestAnimationFrame(() => animateAppIntro(root));
}

type UiSignature = {
  selectedSiteId: string;
  pendingDeleteSiteId: string;
  siteIds: string;
  diagnostics: string;
  status: string;
};

function getElement(root: HTMLElement, role: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(`[data-role="${role}"]`);
  if (!element) throw new Error(`Missing UI region: ${role}`);
  return element;
}

function getSelectedSite(): SiteBlock | undefined {
  const sites = state.config?.sites ?? [];
  return sites.find((site) => site.id === state.selectedSiteId) ?? sites[0];
}

function getUiSignature(next: AppState, diagnosticCount: number): UiSignature {
  const sites = next.config?.sites ?? [];
  const selectedSiteId = sites.some((site) => site.id === next.selectedSiteId) ? next.selectedSiteId : sites[0]?.id;
  return {
    selectedSiteId: selectedSiteId ?? "",
    pendingDeleteSiteId: next.pendingDeleteSiteId ?? "",
    siteIds: sites.map((site) => site.id).join("|"),
    diagnostics: `${next.parseResult.confidence}:${diagnosticCount}:${next.parseResult.diagnostics.map((diagnostic) => `${diagnostic.severity}:${diagnostic.line ?? ""}:${diagnostic.message}`).join("|")}`,
    status: `${next.parseResult.confidence}:${next.dirty}`,
  };
}

function toggleDiff(diff: HTMLElement): void {
  if (diff.classList.contains("hidden")) {
    diff.classList.remove("hidden");
    animateDiffOpen(diff);
    return;
  }
  animateDiffClose(diff, () => {
    diff.classList.add("hidden");
    gsap.set(diff, { clearProps: "all" });
  });
}

function bindFieldEvents(scope: HTMLElement): void {
  scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("[data-field]").forEach((field) => {
    field.addEventListener("change", () => applyField(field));
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
      field.addEventListener("blur", () => applyField(field));
    }
  });
}

function applyField(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
  const site = getSelectedSite();
  if (!site) return;
  const route = site.routes[0] ?? {
    id: "route-1",
    name: "whitelist",
    matchers: [{ type: "remote_ip" as const, name: "@whitelist", cidrs: [] }],
    upstreams: [{ scheme: "http" as const, host: "127.0.0.1", port: 8080 }],
    headers: [...standardProxyHeaders],
  };
  if (!site.routes[0]) site.routes.push(route);

  switch (field.dataset.field) {
    case "addresses":
      site.addresses = field.value.split(/[\n,]+/).map((value) => value.trim()).filter(Boolean);
      break;
    case "tls-mode":
      site.tls = field.value === "internal" ? { mode: "internal" } : field.value === "cloudflare_dns" ? { mode: "cloudflare_dns", tokenRef: "{$CLOUDFLARE_API_TOKEN}" } : { mode: "auto" };
      break;
    case "tls-token":
      site.tls = { mode: "cloudflare_dns", tokenRef: field.value.trim() };
      break;
    case "cidrs": {
      const matcher = route.matchers.find((item) => item.type === "remote_ip");
      const cidrs = field.value.split(/[\s,]+/).map((value) => value.trim()).filter(Boolean);
      if (matcher?.type === "remote_ip") matcher.cidrs = cidrs;
      else route.matchers = [{ type: "remote_ip", name: "@whitelist", cidrs }];
      break;
    }
    case "upstream-scheme":
      route.upstreams[0] = { ...(route.upstreams[0] ?? { host: "127.0.0.1" }), scheme: field.value === "https" ? "https" : "http" };
      break;
    case "upstream-host":
      route.upstreams[0] = { ...(route.upstreams[0] ?? { scheme: "http" }), host: field.value.trim() };
      break;
    case "upstream-port":
      route.upstreams[0] = { ...(route.upstreams[0] ?? { scheme: "http", host: "127.0.0.1" }), port: Number(field.value) };
      break;
    case "header-name":
      route.headers[Number(field.dataset.index)].name = field.value;
      break;
    case "header-value":
      route.headers[Number(field.dataset.index)].value = field.value;
      break;
    case "log-enabled":
      site.logging = { enabled: (field as HTMLInputElement).checked, output: site.logging?.output ?? "stdout", format: site.logging?.format ?? "console" };
      break;
    case "log-output":
      site.logging = { enabled: site.logging?.enabled ?? true, output: field.value as "stdout" | "stderr" | "file", format: site.logging?.format ?? "console" };
      break;
    case "log-format":
      site.logging = { enabled: site.logging?.enabled ?? true, output: site.logging?.output ?? "stdout", format: field.value as "console" | "json" };
      break;
    case "deny-enabled":
      site.defaultDeny = { enabled: (field as HTMLInputElement).checked, status: site.defaultDeny?.status ?? 403, message: site.defaultDeny?.message ?? defaultDenyMessage };
      break;
    case "deny-message":
      site.defaultDeny = { enabled: site.defaultDeny?.enabled ?? true, status: site.defaultDeny?.status ?? 403, message: field.value };
      break;
    case "deny-status":
      site.defaultDeny = { enabled: site.defaultDeny?.enabled ?? true, status: Number(field.value), message: site.defaultDeny?.message ?? defaultDenyMessage };
      break;
    case "rate-enabled":
      route.rateLimit = {
        enabled: (field as HTMLInputElement).checked,
        module: route.rateLimit?.module ?? "http.handlers.rate_limit",
        key: route.rateLimit?.key ?? "remote_ip",
        requests: route.rateLimit?.requests ?? 100,
        window: route.rateLimit?.window ?? "1m",
        keyExpression: route.rateLimit?.keyExpression,
        raw: route.rateLimit?.raw,
      };
      break;
    case "rate-key":
      route.rateLimit = {
        enabled: route.rateLimit?.enabled ?? true,
        module: route.rateLimit?.module ?? "http.handlers.rate_limit",
        key: field.value as "remote_ip" | "host" | "path" | "custom",
        requests: route.rateLimit?.requests ?? 100,
        window: route.rateLimit?.window ?? "1m",
        keyExpression: route.rateLimit?.keyExpression,
        raw: route.rateLimit?.raw,
      };
      break;
    case "rate-requests":
      route.rateLimit = {
        enabled: route.rateLimit?.enabled ?? true,
        module: route.rateLimit?.module ?? "http.handlers.rate_limit",
        key: route.rateLimit?.key ?? "remote_ip",
        requests: Number(field.value),
        window: route.rateLimit?.window ?? "1m",
        keyExpression: route.rateLimit?.keyExpression,
        raw: route.rateLimit?.raw,
      };
      break;
    case "rate-window":
      route.rateLimit = {
        enabled: route.rateLimit?.enabled ?? true,
        module: route.rateLimit?.module ?? "http.handlers.rate_limit",
        key: route.rateLimit?.key ?? "remote_ip",
        requests: route.rateLimit?.requests ?? 100,
        window: field.value.trim() || "1m",
        keyExpression: route.rateLimit?.keyExpression,
        raw: route.rateLimit?.raw,
      };
      break;
    case "rate-module":
      route.rateLimit = {
        enabled: route.rateLimit?.enabled ?? true,
        module: field.value as "http.handlers.rate_limit" | "custom",
        key: route.rateLimit?.key ?? "remote_ip",
        requests: route.rateLimit?.requests ?? 100,
        window: route.rateLimit?.window ?? "1m",
        keyExpression: route.rateLimit?.keyExpression,
        raw: route.rateLimit?.raw,
      };
      break;
    case "rate-expression":
      route.rateLimit = {
        enabled: route.rateLimit?.enabled ?? true,
        module: route.rateLimit?.module ?? "http.handlers.rate_limit",
        key: route.rateLimit?.key ?? "remote_ip",
        requests: route.rateLimit?.requests ?? 100,
        window: route.rateLimit?.window ?? "1m",
        keyExpression: route.rateLimit?.module === "custom" ? route.rateLimit?.keyExpression : field.value.trim(),
        raw: route.rateLimit?.module === "custom" ? field.value : route.rateLimit?.raw,
      };
      break;
  }
  updateFromConfig();
}

function bindPaneResize(workspaceGrid: HTMLElement, resizer: HTMLElement): void {
  let dragging = false;
  const railWidth = 48;
  const visualEditorMinWidth = 420;
  const resizerWidth = 6;
  const codeEditorMinWidth = 380;
  resizer.addEventListener("pointerdown", (event) => {
    dragging = true;
    resizer.setPointerCapture(event.pointerId);
    document.body.style.cursor = "col-resize";
  });
  resizer.addEventListener("pointermove", (event) => {
    if (!dragging || window.innerWidth < 1024) return;
    const rect = workspaceGrid.getBoundingClientRect();
    const maxRightWidth = Math.max(codeEditorMinWidth, rect.width - railWidth - visualEditorMinWidth - resizerWidth);
    const requestedRightWidth = rect.right - event.clientX;
    const rightWidth = Math.min(Math.max(codeEditorMinWidth, requestedRightWidth), maxRightWidth);
    workspaceGrid.style.gridTemplateColumns = `3rem minmax(420px, 1fr) 6px ${rightWidth}px`;
  });
  resizer.addEventListener("pointerup", (event) => {
    dragging = false;
    resizer.releasePointerCapture(event.pointerId);
    document.body.style.cursor = "";
  });
}

function filterSiteCards(siteList: HTMLElement, query: string): void {
  const normalizedQuery = query.trim().toLowerCase();
  siteList.querySelectorAll<HTMLElement>("[data-site-search-text]").forEach((card) => {
    const searchText = card.dataset.siteSearchText ?? "";
    card.classList.toggle("hidden", Boolean(normalizedQuery) && !searchText.includes(normalizedQuery));
  });
}

function bindSidebarMotion(sidebar: HTMLElement): void {
  const collapsedWidth = 48;
  const expandedWidth = 272;
  let isOpen = false;

  const setOpen = (open: boolean) => {
    if (isOpen === open && !gsap.isTweening(sidebar)) return;
    isOpen = open;
    sidebar.classList.toggle("sidebar-open", open);
    gsap.to(sidebar, {
      width: open ? expandedWidth : collapsedWidth,
      duration: open ? 0.24 : 0.18,
      ease: open ? "power3.out" : "power2.inOut",
      overwrite: "auto",
    });
  };

  sidebar.addEventListener("pointerenter", () => setOpen(true));
  sidebar.addEventListener("pointerleave", () => {
    if (!sidebar.matches(":focus-within")) setOpen(false);
  });
  sidebar.addEventListener("focusin", () => setOpen(true));
  sidebar.addEventListener("focusout", () => {
    window.setTimeout(() => {
      if (!sidebar.matches(":focus-within") && !sidebar.matches(":hover")) setOpen(false);
    }, 0);
  });
}

function animateDeleteConfirmationOpen(siteEditor: HTMLElement): void {
  const overlay = siteEditor.querySelector<HTMLElement>('[data-role="delete-site-overlay"]');
  const dialog = siteEditor.querySelector<HTMLElement>('[data-role="delete-site-dialog"]');
  if (!overlay || !dialog || overlay.dataset.animated === "true") return;

  overlay.dataset.animated = "true";
  const controls = dialog.querySelectorAll("button");
  const icon = dialog.querySelector<HTMLElement>('[data-role="delete-site-icon"]');

  if (prefersReducedMotion()) {
    gsap.set([overlay, dialog, icon, controls], { clearProps: "all" });
    return;
  }

  gsap.set(overlay, { autoAlpha: 0, backdropFilter: "blur(0px)" });
  gsap.set(dialog, {
    autoAlpha: 0,
    y: 26,
    scale: 0.96,
    rotateX: -8,
    transformOrigin: "50% 70%",
  });
  gsap.set(icon, { scale: 0.7, rotate: -12 });
  gsap.set(controls, { autoAlpha: 0, y: 8 });

  gsap.timeline({ defaults: { overwrite: "auto" } })
    .to(overlay, { autoAlpha: 1, backdropFilter: "blur(4px)", duration: 0.18, ease: "power2.out" })
    .to(dialog, { autoAlpha: 1, y: 0, scale: 1, rotateX: 0, duration: 0.34, ease: "back.out(1.55)" }, "-=0.08")
    .to(icon, { scale: 1, rotate: 0, duration: 0.22, ease: "back.out(2)" }, "-=0.2")
    .to(controls, { autoAlpha: 1, y: 0, duration: 0.18, stagger: 0.04, ease: "power2.out" }, "-=0.14");
}

function closeDeleteConfirmation(siteEditor: HTMLElement, onComplete: () => void): void {
  const overlay = siteEditor.querySelector<HTMLElement>('[data-role="delete-site-overlay"]');
  const dialog = siteEditor.querySelector<HTMLElement>('[data-role="delete-site-dialog"]');
  if (!overlay || !dialog || prefersReducedMotion()) {
    onComplete();
    return;
  }

  gsap.killTweensOf([overlay, dialog, dialog.querySelectorAll("button")]);
  gsap.timeline({
    defaults: { overwrite: "auto" },
    onComplete,
  })
    .to(dialog, { autoAlpha: 0, y: 18, scale: 0.97, duration: 0.16, ease: "power2.in" })
    .to(overlay, { autoAlpha: 0, backdropFilter: "blur(0px)", duration: 0.14, ease: "power2.inOut" }, "-=0.08");
}

function addSite(): void {
  const config = ensureConfig();
  const site: SiteBlock = {
    id: `site-${crypto.randomUUID()}`,
    addresses: ["https://example.internal"],
    tls: { mode: "auto" },
    routes: [
      {
        id: `route-${crypto.randomUUID()}`,
        name: "whitelist",
        matchers: [{ type: "remote_ip", name: "@whitelist", cidrs: ["10.0.0.0/8"] }],
        upstreams: [{ scheme: "http", host: "127.0.0.1", port: 8080 }],
        headers: [...standardProxyHeaders],
      },
    ],
    defaultDeny: { enabled: true, status: 403, message: defaultDenyMessage },
    logging: { enabled: true, output: "stdout", format: "console" },
  };
  config.sites.push(site);
  setState({ selectedSiteId: site.id, pendingDeleteSiteId: undefined });
  updateFromConfig();
}

function duplicateSite(): void {
  const config = ensureConfig();
  const site = getSelectedSite();
  if (!site) return;
  const duplicate = structuredClone(site);
  duplicate.id = `site-${crypto.randomUUID()}`;
  duplicate.addresses = duplicate.addresses.map((address) => `${address}-copy`);
  config.sites.push(duplicate);
  setState({ selectedSiteId: duplicate.id, pendingDeleteSiteId: undefined });
  updateFromConfig();
}

function requestDeleteSite(): void {
  const site = getSelectedSite();
  if (!site) return;
  setState({ pendingDeleteSiteId: site.id });
}

function deleteSite(): void {
  const config = ensureConfig();
  const site = getSelectedSite();
  if (!site || state.pendingDeleteSiteId !== site.id) return;
  config.sites = config.sites.filter((item) => item.id !== site.id);
  setState({ selectedSiteId: config.sites[0]?.id, pendingDeleteSiteId: undefined });
  updateFromConfig();
}

function applyStandardHeaders(): void {
  const site = getSelectedSite();
  const route = site?.routes[0];
  if (!route) return;
  route.headers = [...standardProxyHeaders];
  updateFromConfig();
}

function ensureConfig(): CaddyConfig {
  if (!state.config) {
    state.config = { sites: [] };
  }
  return state.config;
}
