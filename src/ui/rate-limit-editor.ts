import type { SiteBlock } from "../caddy/model";

export function renderRateLimitEditor(site: SiteBlock): string {
  const route = site.routes[0];
  const rateLimit = route?.rateLimit ?? {
    enabled: false,
    module: "http.handlers.rate_limit",
    key: "remote_ip",
    requests: 100,
    window: "1m",
  };
  return `
    <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 class="text-sm font-semibold text-foreground">Rate Limiting</h3>
          <p class="mt-1 text-xs text-muted-foreground">Generates the http.handlers.rate_limit / mholt caddy-ratelimit zone syntax.</p>
        </div>
        <label class="flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">
          <input data-field="rate-enabled" type="checkbox" ${rateLimit.enabled ? "checked" : ""} />
          Enabled
        </label>
      </div>
      <div class="mt-4 grid gap-3 md:grid-cols-4">
        <label class="text-xs text-muted-foreground">Key
          <select data-field="rate-key" class="field mt-1">
            ${["remote_ip", "host", "path", "custom"].map((key) => `<option value="${key}" ${rateLimit.key === key ? "selected" : ""}>${key.replace("_", " ")}</option>`).join("")}
          </select>
        </label>
        <label class="text-xs text-muted-foreground">Requests
          <input data-field="rate-requests" type="number" min="1" class="field mt-1" value="${rateLimit.requests}" />
        </label>
        <label class="text-xs text-muted-foreground">Window
          <input data-field="rate-window" class="field mt-1 font-mono" value="${rateLimit.window}" placeholder="1m" />
        </label>
        <label class="text-xs text-muted-foreground">Module
          <select data-field="rate-module" class="field mt-1">
            <option value="http.handlers.rate_limit" ${rateLimit.module === "http.handlers.rate_limit" ? "selected" : ""}>http.handlers.rate_limit</option>
            <option value="custom" ${rateLimit.module === "custom" ? "selected" : ""}>custom raw</option>
          </select>
        </label>
      </div>
      <label class="mt-3 block text-xs text-muted-foreground">Custom key expression or raw block
        <textarea data-field="rate-expression" rows="3" class="field mt-1 font-mono" placeholder="{http.request.remote_ip}">${rateLimit.module === "custom" ? rateLimit.raw ?? "" : rateLimit.keyExpression ?? ""}</textarea>
      </label>
      <p class="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">Requires a Caddy build that includes the selected rate limit module.</p>
    </section>
  `;
}
