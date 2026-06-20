import { describe, expect, it } from "vitest";
import { validateConfig } from "../caddy/diagnostics";
import { n8nExample } from "../caddy/examples";
import { generateCaddyfile } from "../caddy/generator";
import { parseCaddyfile } from "../caddy/parser";

describe("Caddyfile parser and generator", () => {
  it("imports the provided n8n example", () => {
    const result = parseCaddyfile(n8nExample);
    expect(result.ok).toBe(true);
    expect(result.config?.sites).toHaveLength(1);
  });

  it("parses multiple site addresses", () => {
    const site = parseCaddyfile(n8nExample).config?.sites[0];
    expect(site?.addresses).toEqual([
      "https://n8n.ggs.wa.edu.au",
      "https://n8n-01.internal.ggs.wa.edu.au",
      "https://10.50.0.97",
    ]);
  });

  it("parses Cloudflare DNS TLS blocks", () => {
    const site = parseCaddyfile(n8nExample).config?.sites[0];
    expect(site?.tls).toEqual({ mode: "cloudflare_dns", tokenRef: "{$CLOUDFLARE_API_TOKEN}" });
  });

  it("parses remote_ip whitelist matchers", () => {
    const route = parseCaddyfile(n8nExample).config?.sites[0]?.routes[0];
    const matcher = route?.matchers[0];
    expect(matcher?.type).toBe("remote_ip");
    if (matcher?.type === "remote_ip") {
      expect(matcher.cidrs).toEqual(["10.50.0.0/24", "10.40.7.248/29", "10.40.7.250/29", "192.168.110.3/29"]);
    }
  });

  it("parses reverse proxy upstreams", () => {
    const upstream = parseCaddyfile(n8nExample).config?.sites[0]?.routes[0]?.upstreams[0];
    expect(upstream).toEqual({ scheme: "http", host: "127.0.0.1", port: 5678 });
  });

  it("parses proxy headers", () => {
    const headers = parseCaddyfile(n8nExample).config?.sites[0]?.routes[0]?.headers;
    expect(headers).toHaveLength(4);
    expect(headers?.[0]).toEqual({ direction: "up", name: "Host", value: "{host}" });
  });

  it("parses default deny handlers", () => {
    const deny = parseCaddyfile(n8nExample).config?.sites[0]?.defaultDeny;
    expect(deny).toEqual({
      enabled: true,
      status: 403,
      message: "Access denied. Your IP ({remote_host}) is not whitelisted.",
    });
  });

  it("generates equivalent Caddyfile content", () => {
    const config = parseCaddyfile(n8nExample).config;
    expect(config).toBeDefined();
    const generated = generateCaddyfile(config!);
    expect(generated).toContain("dns cloudflare {$CLOUDFLARE_API_TOKEN}");
    expect(generated).toContain("reverse_proxy http://127.0.0.1:5678");
    expect(generated).toContain("header_up X-Forwarded-Proto {scheme}");
  });

  it("preserves unknown blocks", () => {
    const result = parseCaddyfile(`example.com {\n    encode zstd gzip\n}\n`);
    expect(result.confidence).toBe("partial");
    expect(result.config?.sites[0]?.rawUnknownBlocks?.[0]?.raw).toContain("encode zstd gzip");
  });

  it("fails safely on malformed braces", () => {
    const result = parseCaddyfile("example.com {\n    reverse_proxy localhost:3000\n");
    expect(result.ok).toBe(false);
    expect(result.confidence).toBe("failed");
    expect(result.rawText).toContain("example.com");
  });

  it("validates invalid CIDR values", () => {
    const result = parseCaddyfile(n8nExample);
    const matcher = result.config?.sites[0]?.routes[0]?.matchers[0];
    if (matcher?.type === "remote_ip") matcher.cidrs.push("10.0.0.0/99");
    expect(validateConfig(result.config).some((diagnostic) => diagnostic.message.includes("Invalid CIDR"))).toBe(true);
  });

  it("validates duplicate addresses", () => {
    const result = parseCaddyfile(`example.com {\n}\n\nexample.com {\n}\n`);
    expect(validateConfig(result.config).some((diagnostic) => diagnostic.message.includes("Duplicate site address"))).toBe(true);
  });

  it("parses and generates rate limit zones", () => {
    const source = `example.com {
    handle {
        rate_limit {
            zone route_1 {
                key {http.request.remote_ip}
                events 60
                window 1m
            }
        }
        reverse_proxy http://127.0.0.1:8080
    }
}
`;
    const result = parseCaddyfile(source);
    const rateLimit = result.config?.sites[0]?.routes[0]?.rateLimit;
    expect(rateLimit).toMatchObject({
      enabled: true,
      module: "http.handlers.rate_limit",
      key: "remote_ip",
      requests: 60,
      window: "1m",
    });
    const generated = generateCaddyfile(result.config!);
    expect(generated).toContain("rate_limit {");
    expect(generated).toContain("events 60");
    expect(generated).toContain("window 1m");
  });
});
