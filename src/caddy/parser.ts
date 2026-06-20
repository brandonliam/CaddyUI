import { defaultDenyMessage } from "./examples";
import { splitWords, stripInlineComment, toSourceLines } from "./lexer";
import type {
  CaddyConfig,
  Diagnostic,
  HeaderRule,
  Matcher,
  ParseResult,
  RouteRule,
  SiteBlock,
  TlsConfig,
  Upstream,
} from "./model";

type ParsedBlock = {
  header: string;
  body: string[];
  startLine: number;
  endLine: number;
  raw: string;
};

export function parseCaddyfile(source: string): ParseResult {
  const diagnostics: Diagnostic[] = [];
  const braces = braceBalance(source);
  if (braces !== 0) {
    return {
      ok: false,
      diagnostics: [
        {
          severity: "error",
          message: braces > 0 ? "Unclosed block brace." : "Unexpected closing brace.",
        },
      ],
      rawText: source,
      confidence: "failed",
    };
  }

  const siteBlocks = findSiteBlocks(source, diagnostics);
  const sites = siteBlocks.map((block, index) => parseSiteBlock(block, index, diagnostics));

  const config: CaddyConfig = { sites };
  const hasUnknowns = sites.some((site) => (site.rawUnknownBlocks?.length ?? 0) > 0);
  return {
    ok: sites.length > 0,
    config,
    diagnostics,
    rawText: source,
    confidence: sites.length === 0 ? "failed" : hasUnknowns ? "partial" : "high",
  };
}

function braceBalance(source: string): number {
  let balance = 0;
  for (const char of source) {
    if (char === "{") balance += 1;
    if (char === "}") balance -= 1;
    if (balance < 0) return balance;
  }
  return balance;
}

function findSiteBlocks(source: string, diagnostics: Diagnostic[]): ParsedBlock[] {
  const lines = toSourceLines(source);
  const blocks: ParsedBlock[] = [];
  let addressLines: string[] = [];
  let blockStart = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line || line.trimmed === "" || line.trimmed.startsWith("#")) continue;

    if (line.trimmed === "{") {
      const body: string[] = [];
      let depth = 1;
      const rawLines = [...addressLines, line.text];
      blockStart = line.number;
      for (i += 1; i < lines.length; i += 1) {
        const bodyLine = lines[i];
        if (!bodyLine) break;
        rawLines.push(bodyLine.text);
        if (bodyLine.text.includes("{")) depth += count(bodyLine.text, "{");
        if (bodyLine.text.includes("}")) depth -= count(bodyLine.text, "}");
        if (depth === 0) break;
        body.push(bodyLine.text);
      }
      blocks.push({
        header: addressLines.join("\n"),
        body,
        startLine: blockStart,
        endLine: lines[i]?.number ?? blockStart,
        raw: rawLines.join("\n"),
      });
      addressLines = [];
      continue;
    }

    if (line.trimmed.endsWith("{")) {
      const header = [...addressLines, line.text.replace(/\{\s*$/, "")].join("\n");
      const body: string[] = [];
      let depth = 1;
      const rawLines = [...addressLines, line.text];
      blockStart = line.number;
      for (i += 1; i < lines.length; i += 1) {
        const bodyLine = lines[i];
        if (!bodyLine) break;
        rawLines.push(bodyLine.text);
        if (bodyLine.text.includes("{")) depth += count(bodyLine.text, "{");
        if (bodyLine.text.includes("}")) depth -= count(bodyLine.text, "}");
        if (depth === 0) break;
        body.push(bodyLine.text);
      }
      blocks.push({
        header,
        body,
        startLine: blockStart,
        endLine: lines[i]?.number ?? blockStart,
        raw: rawLines.join("\n"),
      });
      addressLines = [];
      continue;
    }

    addressLines.push(line.text);
  }

  if (blocks.length === 0 && source.trim() !== "") {
    diagnostics.push({
      severity: "error",
      message: "No site blocks were recognized.",
      line: 1,
      column: 1,
    });
  }

  return blocks;
}

function parseSiteBlock(block: ParsedBlock, index: number, diagnostics: Diagnostic[]): SiteBlock {
  const addresses = block.header
    .split(/[,\n]/)
    .map((address) => stripInlineComment(address))
    .filter(Boolean);
  const site: SiteBlock = {
    id: `site-${index + 1}`,
    addresses,
    routes: [],
    rawUnknownBlocks: [],
  };
  const namedMatchers = new Map<string, Matcher>();
  const topBlocks = parseNestedBlocks(block.body, block.startLine + 1);

  for (const child of topBlocks) {
    const headerWords = splitWords(child.header);
    const directive = headerWords[0] ?? "";

    if (directive === "tls") {
      site.tls = parseTls(child);
      if (site.tls.mode === "cloudflare_dns") {
        diagnostics.push({
          severity: "warning",
          message: "Cloudflare DNS TLS requires a Caddy build with the Cloudflare DNS module.",
          line: child.startLine,
        });
      }
      continue;
    }

    if (directive.startsWith("@")) {
      const matcher = parseMatcher(directive, child);
      namedMatchers.set(matcher.name, matcher);
      continue;
    }

    if (directive === "handle") {
      const route = parseHandle(child, headerWords[1], namedMatchers, site.routes.length);
      if (route.upstreams.length > 0) {
        site.routes.push(route);
      } else if (route.rawUnknownBlocks?.some((raw) => raw.directive === "respond")) {
        const deny = parseDeny(child);
        if (deny) site.defaultDeny = deny;
      } else {
        site.rawUnknownBlocks?.push({ directive: "handle", raw: child.raw });
      }
      continue;
    }

    if (directive === "log") {
      site.logging = parseLog(child);
      continue;
    }

    site.rawUnknownBlocks?.push({ directive: directive || "unknown", raw: child.raw });
    diagnostics.push({
      severity: "info",
      message: `Preserved unknown directive "${directive || "unknown"}".`,
      line: child.startLine,
    });
  }

  if (!site.tls) site.tls = { mode: "auto" };
  if (!site.defaultDeny) {
    site.defaultDeny = { enabled: false, status: 403, message: defaultDenyMessage };
  }
  return site;
}

function parseNestedBlocks(lines: string[], startLine: number): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const currentLine = startLine + i;
    const opensBlock = trimmed.endsWith("{");
    if (!opensBlock) {
      blocks.push({
        header: trimmed,
        body: [],
        startLine: currentLine,
        endLine: currentLine,
        raw: line,
      });
      continue;
    }

    const body: string[] = [];
    const rawLines = [line];
    let depth = 1;
    for (i += 1; i < lines.length; i += 1) {
      const bodyLine = lines[i] ?? "";
      rawLines.push(bodyLine);
      if (bodyLine.includes("{")) depth += count(bodyLine, "{");
      if (bodyLine.includes("}")) depth -= count(bodyLine, "}");
      if (depth === 0) break;
      body.push(bodyLine);
    }
    blocks.push({
      header: trimmed.replace(/\{\s*$/, "").trim(),
      body,
      startLine: currentLine,
      endLine: startLine + i,
      raw: rawLines.join("\n"),
    });
  }
  return blocks;
}

function parseTls(block: ParsedBlock): TlsConfig {
  const words = splitWords(block.header);
  if (words[1] === "internal") return { mode: "internal" };
  const dnsLine = block.body.find((line) => line.trim().startsWith("dns cloudflare"));
  if (dnsLine) {
    const tokenRef = splitWords(dnsLine.trim()).slice(2).join(" ");
    return { mode: "cloudflare_dns", tokenRef };
  }
  if (block.body.length > 0) return { mode: "custom", raw: block.raw };
  return { mode: "auto" };
}

function parseMatcher(name: string, block: ParsedBlock): Matcher {
  const remoteIp = block.body.find((line) => line.trim().startsWith("remote_ip"));
  if (remoteIp) {
    return {
      type: "remote_ip",
      name,
      cidrs: splitWords(remoteIp.trim()).slice(1),
    };
  }
  return { type: "raw", name, body: block.raw };
}

function parseHandle(
  block: ParsedBlock,
  matcherName: string | undefined,
  matchers: Map<string, Matcher>,
  index: number,
): RouteRule {
  const route: RouteRule = {
    id: `route-${index + 1}`,
    name: matcherName ? matcherName.replace(/^@/, "") : `Route ${index + 1}`,
    matchers: matcherName && matchers.has(matcherName) ? [matchers.get(matcherName)!] : [],
    upstreams: [],
    headers: [],
    rawUnknownBlocks: [],
  };

  for (const child of parseNestedBlocks(block.body, block.startLine + 1)) {
    const words = splitWords(child.header);
    if (words[0] === "reverse_proxy" && words[1]) {
      route.upstreams.push(parseUpstream(words[1]));
      route.headers.push(...parseHeaders(child));
    } else if (words[0] === "rate_limit") {
      route.rateLimit = parseRateLimit(child);
    } else {
      route.rawUnknownBlocks?.push({ directive: words[0] ?? "unknown", raw: child.raw });
    }
  }

  return route;
}

function parseUpstream(value: string): Upstream {
  try {
    const url = new URL(value);
    return {
      scheme: url.protocol.replace(":", "") === "https" ? "https" : "http",
      host: url.hostname,
      port: url.port ? Number(url.port) : undefined,
    };
  } catch {
    const [host, port] = value.replace(/^https?:\/\//, "").split(":");
    return { scheme: value.startsWith("https://") ? "https" : "http", host: host ?? value, port: port ? Number(port) : undefined };
  }
}

function parseHeaders(block: ParsedBlock): HeaderRule[] {
  return block.body
    .map((line) => splitWords(line.trim()))
    .filter((words) => words[0] === "header_up" || words[0] === "header_down")
    .map((words) => ({
      direction: words[0] === "header_down" ? "down" : "up",
      name: words[1] ?? "",
      value: words.slice(2).join(" "),
    }));
}

function parseDeny(block: ParsedBlock) {
  const respond = block.body.find((line) => line.trim().startsWith("respond"));
  if (!respond) return undefined;
  const quoted = respond.match(/respond\s+"([^"]*)"\s+(\d+)/);
  const words = splitWords(respond.trim());
  return {
    enabled: true,
    message: quoted?.[1] ?? words.slice(1, -1).join(" ") ?? defaultDenyMessage,
    status: Number(quoted?.[2] ?? words.at(-1) ?? 403),
  };
}

function parseLog(block: ParsedBlock) {
  const outputWords = splitWords(block.body.find((line) => line.trim().startsWith("output"))?.trim() ?? "");
  const formatWords = splitWords(block.body.find((line) => line.trim().startsWith("format"))?.trim() ?? "");
  const output: "stdout" | "stderr" | "file" | "custom" =
    outputWords[1] === "stderr" || outputWords[1] === "file"
      ? outputWords[1]
      : outputWords[1] === "stdout"
        ? "stdout"
        : "custom";
  const format: "console" | "json" | "custom" =
    formatWords[1] === "json" || formatWords[1] === "console" ? formatWords[1] : "custom";
  return {
    enabled: true,
    output,
    filePath: output === "file" ? outputWords[2] : undefined,
    format,
    raw: output === "custom" || format === "custom" ? block.raw : undefined,
  };
}

function parseRateLimit(block: ParsedBlock) {
  const zone = parseNestedBlocks(block.body, block.startLine + 1).find((child) => splitWords(child.header)[0] === "zone");
  if (!zone) {
    return {
      enabled: true,
      module: "custom" as const,
      key: "custom" as const,
      requests: 100,
      window: "1m",
      raw: block.raw,
    };
  }

  const keyValue = readRateLimitValue(zone, "key") ?? "{http.request.remote_ip}";
  const key: "remote_ip" | "host" | "path" | "custom" = keyValue.includes("host")
    ? "host"
    : keyValue.includes("path") || keyValue.includes("uri")
      ? "path"
      : keyValue.includes("remote")
        ? "remote_ip"
        : "custom";
  return {
    enabled: true,
    module: "http.handlers.rate_limit" as const,
    key,
    keyExpression: key === "custom" ? keyValue : undefined,
    requests: Number(readRateLimitValue(zone, "events") ?? 100),
    window: readRateLimitValue(zone, "window") ?? "1m",
  };
}

function readRateLimitValue(block: ParsedBlock, directive: string): string | undefined {
  const words = splitWords(block.body.find((line) => line.trim().startsWith(directive))?.trim() ?? "");
  return words.length > 1 ? words.slice(1).join(" ") : undefined;
}

function count(value: string, target: string): number {
  return [...value].filter((char) => char === target).length;
}
