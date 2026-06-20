import type { CaddyConfig, HeaderRule, RouteRule, SiteBlock, TlsConfig } from "./model";

const indent = (level: number) => " ".repeat(level * 4);

export function generateCaddyfile(config: CaddyConfig): string {
  return `${config.sites.map(generateSite).join("\n\n").trim()}\n`;
}

function generateSite(site: SiteBlock): string {
  const lines: string[] = [];
  lines.push(formatAddresses(site.addresses));
  lines.push("{");
  lines.push(...generateTls(site.tls));
  lines.push(...generateMatchers(site.routes));
  lines.push(...site.routes.flatMap(generateRoute));
  if (site.defaultDeny?.enabled) {
    lines.push(`${indent(1)}handle {`);
    lines.push(`${indent(2)}respond "${site.defaultDeny.message}" ${site.defaultDeny.status}`);
    lines.push(`${indent(1)}}`);
  }
  if (site.logging?.enabled) {
    lines.push(`${indent(1)}log {`);
    const output = site.logging.output === "file" ? `file ${site.logging.filePath ?? ""}` : site.logging.output;
    lines.push(`${indent(2)}output ${output}`.trimEnd());
    lines.push(`${indent(2)}format ${site.logging.format}`);
    lines.push(`${indent(1)}}`);
  }
  for (const raw of site.rawUnknownBlocks ?? []) {
    lines.push(...raw.raw.split(/\r?\n/).map((line) => `${indent(1)}${line.trimEnd()}`));
  }
  lines.push("}");
  return lines.join("\n");
}

function formatAddresses(addresses: string[]): string {
  if (addresses.length <= 1) return addresses[0] ?? "";
  return addresses.map((address, index) => `${address}${index < addresses.length - 1 ? "," : ""}`).join("\n");
}

function generateTls(tls: TlsConfig | undefined): string[] {
  if (!tls || tls.mode === "auto") return [];
  if (tls.mode === "internal") return [`${indent(1)}tls internal`];
  if (tls.mode === "cloudflare_dns") {
    return [
      `${indent(1)}tls {`,
      `${indent(2)}dns cloudflare ${tls.tokenRef}`,
      `${indent(1)}}`,
    ];
  }
  return tls.raw.split(/\r?\n/).map((line) => `${indent(1)}${line.trimEnd()}`);
}

function generateMatchers(routes: RouteRule[]): string[] {
  const lines: string[] = [];
  for (const route of routes) {
    for (const matcher of route.matchers) {
      if (matcher.type === "remote_ip") {
        lines.push(`${indent(1)}${matcher.name} {`);
        lines.push(`${indent(2)}remote_ip ${matcher.cidrs.join(" ")}`);
        lines.push(`${indent(1)}}`);
      } else if (matcher.type === "raw") {
        lines.push(...matcher.body.split(/\r?\n/).map((line) => `${indent(1)}${line.trimEnd()}`));
      }
    }
  }
  return lines;
}

function generateRoute(route: RouteRule): string[] {
  const matcherName = route.matchers[0]?.name;
  const lines = [`${indent(1)}handle${matcherName ? ` ${matcherName}` : ""} {`];
  lines.push(...generateRateLimit(route));
  for (const upstream of route.upstreams) {
    const target = `${upstream.scheme}://${upstream.host}${upstream.port ? `:${upstream.port}` : ""}`;
    if (route.headers.length > 0) {
      lines.push(`${indent(2)}reverse_proxy ${target} {`);
      lines.push(...route.headers.map(generateHeader));
      lines.push(`${indent(2)}}`);
    } else {
      lines.push(`${indent(2)}reverse_proxy ${target}`);
    }
  }
  for (const raw of route.rawUnknownBlocks ?? []) {
    if (raw.directive !== "respond") {
      lines.push(...raw.raw.split(/\r?\n/).map((line) => `${indent(2)}${line.trimEnd()}`));
    }
  }
  lines.push(`${indent(1)}}`);
  return lines;
}

function generateHeader(header: HeaderRule): string {
  return `${indent(3)}header_${header.direction} ${header.name} ${header.value}`;
}

function generateRateLimit(route: RouteRule): string[] {
  if (!route.rateLimit?.enabled) return [];
  if (route.rateLimit.module === "custom" && route.rateLimit.raw) {
    return route.rateLimit.raw.split(/\r?\n/).map((line) => `${indent(2)}${line.trimEnd()}`);
  }

  const key = route.rateLimit.keyExpression?.trim() || rateLimitKeyExpression(route.rateLimit.key);
  return [
    `${indent(2)}rate_limit {`,
    `${indent(3)}zone ${route.id.replace(/[^a-zA-Z0-9_-]/g, "_") || "default"} {`,
    `${indent(4)}key ${key}`,
    `${indent(4)}events ${route.rateLimit.requests}`,
    `${indent(4)}window ${route.rateLimit.window}`,
    `${indent(3)}}`,
    `${indent(2)}}`,
  ];
}

function rateLimitKeyExpression(key: "remote_ip" | "host" | "path" | "custom"): string {
  if (key === "host") return "{http.request.host}";
  if (key === "path") return "{http.request.uri.path}";
  return "{http.request.remote_ip}";
}
