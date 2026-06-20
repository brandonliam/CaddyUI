import type { SiteBlock } from "../caddy/model";

export function renderTlsEditor(site: SiteBlock): string {
  const tls = site.tls ?? { mode: "auto" };
  return `
    <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
      <h3 class="text-sm font-semibold text-foreground">TLS</h3>
      <div class="mt-3 grid gap-3 md:grid-cols-2">
        <label class="text-xs text-muted-foreground">Mode
          <select data-field="tls-mode" class="field mt-1">
            ${["auto", "internal", "cloudflare_dns"].map((mode) => `<option value="${mode}" ${tls.mode === mode ? "selected" : ""}>${mode.replace("_", " ")}</option>`).join("")}
          </select>
        </label>
        <label class="text-xs text-muted-foreground">Cloudflare token reference
          <input data-field="tls-token" class="field mt-1 font-mono" value="${tls.mode === "cloudflare_dns" ? tls.tokenRef : "{$CLOUDFLARE_API_TOKEN}"}" />
        </label>
      </div>
      <p class="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">Cloudflare DNS challenge requires the Cloudflare DNS module in your Caddy binary.</p>
    </section>
  `;
}
