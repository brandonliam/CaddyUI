import type { SiteBlock } from "../caddy/model";

export function renderAccessRules(site: SiteBlock): string {
  const matcher = site.routes[0]?.matchers.find((item) => item.type === "remote_ip");
  const cidrs = matcher?.type === "remote_ip" ? matcher.cidrs.join("\n") : "";
  return `
    <section data-motion="panel" class="rounded-lg border border-border bg-card p-4 shadow-sm">
      <h3 class="text-sm font-semibold text-foreground">Access Rules</h3>
      <label class="mt-3 block text-xs text-muted-foreground">Whitelist CIDRs/IPs</label>
      <textarea data-field="cidrs" rows="4" class="field mt-1 font-mono" placeholder="10.50.0.0/24">${cidrs}</textarea>
      <p class="mt-2 text-xs text-muted-foreground">Paste one value per line or separate values with spaces.</p>
    </section>
  `;
}
