import { defaultDenyMessage } from "../caddy/examples";
import type { SiteBlock } from "../caddy/model";
import { renderAccessRules } from "./access-rules";
import { renderLogEditor } from "./log-editor";
import { renderRateLimitEditor } from "./rate-limit-editor";
import { renderRouteEditor } from "./route-editor";
import { renderTlsEditor } from "./tls-editor";

export function renderSiteEditor(site: SiteBlock | undefined, deleteConfirmationOpen = false): string {
  if (!site) {
    return `<div data-motion="panel" class="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground shadow-sm">Create a site or import a Caddyfile to start editing.</div>`;
  }
  return `
    <div class="space-y-4">
      ${deleteConfirmationOpen ? renderDeleteConfirmation(site) : ""}
      <div data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
        <h2 class="text-base font-semibold text-foreground">Site Addresses</h2>
        <label class="mt-3 block text-xs text-muted-foreground">One DNS name or IP per line</label>
        <textarea data-field="addresses" rows="4" class="field mt-1 font-mono">${site.addresses.join("\n")}</textarea>
      </div>
      ${renderTlsEditor(site)}
      ${renderAccessRules(site)}
      ${renderRouteEditor(site)}
      ${renderRateLimitEditor(site)}
      ${renderLogEditor(site)}
      <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-sm font-semibold text-foreground">Default Deny</h3>
          <label class="flex items-center gap-2 text-xs text-muted-foreground">
            <input data-field="deny-enabled" type="checkbox" ${site.defaultDeny?.enabled ? "checked" : ""} />
            Enabled
          </label>
        </div>
        <div class="mt-3 grid gap-3 md:grid-cols-[1fr_120px]">
          <input data-field="deny-message" class="field" value="${site.defaultDeny?.message ?? defaultDenyMessage}" />
          <input data-field="deny-status" type="number" class="field" value="${site.defaultDeny?.status ?? 403}" />
        </div>
      </section>
    </div>
  `;
}

function renderDeleteConfirmation(site: SiteBlock): string {
  const siteName = escapeHtml(site.addresses[0] ?? "the selected site");
  return `
    <div data-role="delete-site-overlay" class="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation">
      <section data-role="delete-site-dialog" class="w-full max-w-md overflow-hidden rounded-lg border border-red-200 bg-white p-5 shadow-xl" role="alertdialog" aria-modal="true" aria-labelledby="delete-site-title" aria-describedby="delete-site-description">
        <div class="flex items-start gap-3">
          <div data-role="delete-site-icon" class="grid size-8 shrink-0 place-items-center rounded-md bg-red-50 text-sm font-semibold text-red-800">!</div>
          <div class="min-w-0">
            <h2 id="delete-site-title" class="text-base font-semibold text-red-950">Delete this site?</h2>
            <p id="delete-site-description" class="mt-2 text-sm leading-6 text-red-800">This removes ${siteName} from the current Caddyfile draft. It cannot be undone after confirmation.</p>
          </div>
        </div>
        <div class="mt-5 flex justify-end gap-2">
          <button data-action="cancel-delete-site" class="btn-secondary">Cancel</button>
          <button data-action="confirm-delete-site" class="btn-danger">Delete permanently</button>
        </div>
      </section>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
