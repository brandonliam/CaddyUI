export type Diagnostic = {
  severity: "info" | "warning" | "error";
  message: string;
  line?: number;
  column?: number;
  path?: string;
};

export type CaddyConfig = {
  globals?: GlobalOptions;
  sites: SiteBlock[];
};

export type GlobalOptions = {
  raw?: string;
};

export type SiteBlock = {
  id: string;
  addresses: string[];
  tls?: TlsConfig;
  routes: RouteRule[];
  defaultDeny?: DenyRule;
  logging?: LogConfig;
  rawUnknownBlocks?: RawBlock[];
};

export type RouteRule = {
  id: string;
  name: string;
  matchers: Matcher[];
  upstreams: Upstream[];
  headers: HeaderRule[];
  rateLimit?: RateLimitRule;
  rawUnknownBlocks?: RawBlock[];
};

export type Matcher =
  | { type: "remote_ip"; name: string; cidrs: string[] }
  | { type: "path"; name: string; paths: string[] }
  | { type: "host"; name: string; hosts: string[] }
  | { type: "raw"; name: string; body: string };

export type Upstream = {
  scheme: "http" | "https";
  host: string;
  port?: number;
};

export type HeaderRule = {
  direction: "up" | "down";
  name: string;
  value: string;
};

export type TlsConfig =
  | { mode: "auto" }
  | { mode: "internal" }
  | { mode: "cloudflare_dns"; tokenRef: string }
  | { mode: "custom"; raw: string };

export type DenyRule = {
  enabled: boolean;
  status: number;
  message: string;
};

export type LogConfig = {
  enabled: boolean;
  output: "stdout" | "stderr" | "file" | "custom";
  filePath?: string;
  format: "console" | "json" | "custom";
  raw?: string;
};

export type RateLimitRule = {
  enabled: boolean;
  module: "http.handlers.rate_limit" | "custom";
  key: "remote_ip" | "host" | "path" | "custom";
  keyExpression?: string;
  requests: number;
  window: string;
  raw?: string;
};

export type RawBlock = {
  directive: string;
  raw: string;
};

export type ParseResult = {
  ok: boolean;
  config?: CaddyConfig;
  diagnostics: Diagnostic[];
  rawText: string;
  confidence: "high" | "partial" | "failed";
};
