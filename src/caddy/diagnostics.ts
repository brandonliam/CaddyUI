import type { CaddyConfig, Diagnostic } from "./model";

const cidrPattern =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\/(?:[0-9]|[1-2]\d|3[0-2]))?$/;
const hostPattern = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i;

export function validateConfig(config: CaddyConfig | undefined): Diagnostic[] {
  if (!config) {
    return [{ severity: "error", message: "No parsed configuration is available." }];
  }

  const diagnostics: Diagnostic[] = [];
  const addressCounts = new Map<string, number>();

  for (const site of config.sites) {
    if (site.addresses.length === 0) {
      diagnostics.push({
        severity: "error",
        message: "Site has no addresses.",
        path: `sites.${site.id}.addresses`,
      });
    }
    for (const address of site.addresses) {
      addressCounts.set(address, (addressCounts.get(address) ?? 0) + 1);
    }

    if (site.tls?.mode === "cloudflare_dns") {
      if (!site.tls.tokenRef.trim()) {
        diagnostics.push({ severity: "error", message: "Cloudflare token reference is empty." });
      }
      if (!site.tls.tokenRef.includes("{$")) {
        diagnostics.push({
          severity: "warning",
          message: "Cloudflare token looks direct; prefer an environment reference like {$CLOUDFLARE_API_TOKEN}.",
        });
      }
    }

    for (const route of site.routes) {
      for (const matcher of route.matchers) {
        if (matcher.type === "remote_ip") {
          for (const cidr of matcher.cidrs) {
            if (!cidrPattern.test(cidr)) {
              diagnostics.push({
                severity: "error",
                message: `Invalid CIDR or IP value: ${cidr}`,
                path: `routes.${route.id}.matchers.${matcher.name}`,
              });
            }
          }
        }
      }

      for (const upstream of route.upstreams) {
        if (!["http", "https"].includes(upstream.scheme)) {
          diagnostics.push({ severity: "error", message: `Invalid upstream scheme: ${upstream.scheme}` });
        }
        if (!upstream.host || !hostPattern.test(upstream.host)) {
          diagnostics.push({ severity: "error", message: `Invalid upstream host: ${upstream.host}` });
        }
        if (!upstream.port && upstream.host === "127.0.0.1") {
          diagnostics.push({ severity: "warning", message: "Loopback upstream is missing an explicit port." });
        }
      }

      if (route.rateLimit?.enabled) {
        diagnostics.push({
          severity: "warning",
          message: "Rate limiting requires a Caddy build with the selected rate limit module.",
        });
      }
    }

    if ((site.rawUnknownBlocks?.length ?? 0) > 0) {
      diagnostics.push({
        severity: "info",
        message: "Unknown directives were preserved as raw Caddyfile blocks.",
      });
    }
  }

  for (const [address, total] of addressCounts) {
    if (total > 1) {
      diagnostics.push({ severity: "warning", message: `Duplicate site address: ${address}` });
    }
  }

  return diagnostics;
}
