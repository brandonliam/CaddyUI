Use this as AGENTS.md at the repository root.

AGENTS.md

Project Name

Static Caddyfile Workbench

Purpose

Build a lightweight, browser-only Caddyfile generator/editor for professional infrastructure users.

The application must allow users to:

* Create a new Caddyfile from structured UI inputs.
* Import an existing Caddyfile into browser memory.
* Parse and display editable configuration sections.
* Edit configuration visually through a modern UI.
* Edit the raw Caddyfile directly in an integrated code editor.
* Keep the UI and raw code view synchronized where possible.
* Export the resulting Caddyfile back to disk.
* Preserve unknown or advanced Caddyfile blocks instead of destroying them.
* Support multi-site, multi-DNS, reverse proxy routing, IP whitelisting, rate limiting, Cloudflare DNS challenge TLS, and internal/self-signed TLS.

This is not a control panel, reverse proxy manager, hosted service, or backend application. It is a static workbench for safely editing Caddyfiles locally in the browser.

⸻

Non-Negotiable Constraints

Do not use:

* React
* Vue
* Angular
* Svelte
* Django
* Flask
* Next.js
* Nuxt
* Express backend
* Tailwind CDN
* Any backend service for parsing, saving, or exporting files

Use:

* Vite
* Vanilla TypeScript
* Tailwind CSS through local build tooling
* CodeMirror 6 for the code editor
* Browser File API for import/export
* Local browser memory for active state
* Optional LocalStorage or IndexedDB only for non-sensitive drafts/preferences

The application must run as a static web app.

No uploaded Caddyfile, secret, token, route, DNS name, or config content should ever leave the browser.

⸻

Security Requirements

This tool handles infrastructure configuration. Treat all data as sensitive.

Required behavior:

* Do not send files to a server.
* Do not use telemetry.
* Do not store secrets in LocalStorage.
* Do not store Cloudflare tokens directly unless the user explicitly chooses to keep raw config text.
* Prefer environment variable references such as {$CLOUDFLARE_API_TOKEN}.
* Detect obvious pasted secrets and warn the user.
* Support redaction for sensitive values in the code viewer and diff viewer.
* Support offline/static hosting.
* Never auto-fetch external resources at runtime except locally bundled app assets.
* Imported files must remain in memory unless the user explicitly saves a local draft.

Security warnings should be helpful, not obstructive.

⸻

Target Users

The UI is for technically capable users who manage Caddy reverse proxies, internal services, DNS aliases, whitelists, and container/service routing.

Assume users may:

* Already edit Caddyfiles manually.
* Want visual editing for speed.
* Need to verify generated output in raw text form.
* Have custom directives or plugins.
* Use Cloudflare DNS challenge TLS.
* Route many DNS names to different IPs, containers, ports, and internal services.
* Need clear warnings when features require custom Caddy builds.

⸻

Core Architecture

Use a clean separation between parsing, domain model, generation, validation, and UI.

Recommended structure:

caddyfile-builder/
  AGENTS.md
  package.json
  vite.config.ts
  tailwind.config.js
  postcss.config.js
  index.html
  src/
    main.ts
    app/
      state.ts
      events.ts
      validation.ts
      import-export.ts
      sync.ts
    caddy/
      lexer.ts
      parser.ts
      model.ts
      generator.ts
      formatter.ts
      diagnostics.ts
      presets.ts
      examples.ts
    ui/
      shell.ts
      site-list.ts
      site-editor.ts
      route-editor.ts
      access-rules.ts
      tls-editor.ts
      rate-limit-editor.ts
      log-editor.ts
      code-editor.ts
      diff-viewer.ts
      notifications.ts
    styles/
      input.css

⸻

Application Flow

The app should support this loop:

Caddyfile text
  -> lexer
  -> partial parser
  -> structured config model
  -> visual UI
  -> user edits
  -> updated model
  -> generated Caddyfile
  -> code viewer
  -> export

It must also support the reverse direction:

User edits raw Caddyfile
  -> debounce
  -> re-parse
  -> update diagnostics
  -> update UI if parse succeeds
  -> preserve code-only mode if parse fails

If parsing fails, do not destroy the raw file. Fall back to code-only mode and show diagnostics.

⸻

Core Data Model

Implement a domain model similar to:

export type CaddyConfig = {
  globals?: GlobalOptions;
  sites: SiteBlock[];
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

Use stable IDs for UI state. Do not rely on array index as identity.

⸻

Parser Requirements

Do not attempt full Caddyfile support in the initial implementation.

Implement a partial parser that understands:

* Site addresses
* Site blocks
* tls
* tls internal
* tls { dns cloudflare ... }
* Named matchers such as @whitelist
* remote_ip
* handle
* reverse_proxy
* header_up
* respond
* log
* output
* format
* Basic rate limit blocks if present
* Unknown directives as raw preserved blocks

The parser must preserve:

* Unknown directives
* Unknown blocks
* Comments where reasonably possible
* Raw code when parse confidence is low

The parser should return:

type ParseResult = {
  ok: boolean;
  config?: CaddyConfig;
  diagnostics: Diagnostic[];
  rawText: string;
  confidence: "high" | "partial" | "failed";
};

Diagnostics should include line and column where practical.

⸻

Generator Requirements

The generator must produce clean, readable Caddyfile output.

Formatting expectations:

* 4-space indentation
* Blank line between major blocks
* Site addresses split across lines when multiple addresses exist
* Stable ordering:
    1. TLS
    2. Matchers
    3. Route handlers
    4. Default deny handler
    5. Logging
    6. Unknown preserved blocks

Example output:

https://n8n.ggs.wa.edu.au,
https://n8n-01.internal.ggs.wa.edu.au,
https://10.50.0.97 {
    tls {
        dns cloudflare {$CLOUDFLARE_API_TOKEN}
    }
    @internal_whitelist {
        remote_ip 10.50.0.0/24 10.40.7.248/29 10.40.7.250/29 192.168.110.3/29
    }
    handle @internal_whitelist {
        reverse_proxy http://127.0.0.1:5678 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {header.X-Forwarded-For}
            header_up X-Forwarded-Proto {scheme}
        }
    }
    handle {
        respond "Access denied. Your IP ({remote_host}) is not whitelisted." 403
    }
    log {
        output stdout
        format console
    }
}

Do not emit invalid Caddyfile syntax knowingly. If required data is missing, show validation errors instead.

⸻

UI Requirements

Build a modern, clean, professional UI using locally built Tailwind CSS.

Primary layout:

Top bar:
  Import Caddyfile
  New
  Validate
  Format
  Export
  Diff
  Redact
Left pane:
  Site/DNS groups
  Add site
  Duplicate site
  Delete site
Middle pane:
  Visual editor
  Site addresses
  TLS
  Access rules
  Routes
  Upstreams
  Headers
  Rate limiting
  Logging
  Default deny
Right pane:
  Live Caddyfile editor
  Parse status
  Diagnostics

The code editor should be first-class, not an afterthought.

Use CodeMirror 6.

Required code editor behavior:

* Show raw imported Caddyfile.
* Update when visual UI changes.
* Re-parse when user edits raw code.
* Debounce parsing.
* Show parse errors inline or in diagnostics panel.
* Allow code-only mode when parser cannot safely map text to UI.
* Preserve user edits unless the user explicitly chooses to regenerate from UI.

⸻

UX Requirements

The UI should be friendly for managing many DNS names and services.

Required UX features:

* Site cards with compact summaries.
* Search/filter site list.
* Multi-address editing.
* Bulk paste DNS names/IPs.
* Bulk paste CIDRs.
* Named whitelist profiles.
* Duplicate existing site.
* Service presets:
    * n8n
    * Grafana
    * Portainer
    * Home Assistant
    * Generic HTTP service
    * Generic container service
* Warnings for duplicate addresses.
* Warnings for invalid CIDR.
* Warnings for invalid upstream URL.
* Warnings for direct token values.
* Warnings for plugin-required features.
* Export confirmation with optional diff.

Do not hide the generated Caddyfile from users. Transparency is central to the product.

⸻

Feature Scope

Phase 1: MVP

Implement:

* Static Vite app
* Tailwind local build
* CodeMirror editor
* Import file into memory
* Export generated Caddyfile
* Parse current common Caddyfile shape
* Edit:
    * site addresses
    * Cloudflare DNS TLS token reference
    * internal TLS
    * whitelist CIDRs
    * reverse proxy upstream
    * standard proxy headers
    * deny response
    * log output and format
* Live code view
* Validation diagnostics

Phase 2: Multi-Service Router

Implement:

* Multiple site blocks
* Duplicate site
* Multiple routes per site
* Path-based routing
* Host-based routing
* Shared whitelist profiles
* Container/service presets
* Bulk import of DNS names
* Bulk import of CIDRs
* Diff viewer

Phase 3: Advanced Features

Implement:

* Rate limiting module support
* Plugin requirement report
* Caddy build command helper
* Docker Compose examples
* JSON project import/export
* Raw block preservation improvements
* Better comments preservation
* Config snippets
* Redacted share/export mode

⸻

Caddy Feature Support

Reverse Proxy

Support this shape:

reverse_proxy http://127.0.0.1:5678 {
    header_up Host {host}
    header_up X-Real-IP {remote_host}
    header_up X-Forwarded-For {header.X-Forwarded-For}
    header_up X-Forwarded-Proto {scheme}
}

The UI should allow toggling common headers individually.

IP Whitelisting

Support named matcher blocks:

@internal_whitelist {
    remote_ip 10.50.0.0/24 10.40.7.248/29
}

Then route through:

handle @internal_whitelist {
    reverse_proxy http://127.0.0.1:5678
}

Default Deny

Support:

handle {
    respond "Access denied. Your IP ({remote_host}) is not whitelisted." 403
}

TLS

Support:

tls internal

Support:

tls {
    dns cloudflare {$CLOUDFLARE_API_TOKEN}
}

Warn if Cloudflare DNS challenge is used, because it requires the Cloudflare DNS module in the Caddy binary.

Rate Limiting

Rate limiting must be implemented as a modular feature.

Do not assume stock Caddy has the user’s selected rate limiting module.

The UI must clearly show:

This feature requires a Caddy build with the selected rate limit module.

Support raw/custom rate limit config if the parser cannot safely normalize the module syntax.

⸻

Validation Rules

Implement validation for:

* Empty site address list
* Duplicate addresses
* Invalid URL/scheme
* Invalid CIDR
* Invalid IP
* Invalid upstream host
* Missing upstream port where needed
* Empty Cloudflare token reference
* Directly pasted token-like values
* Rate limiting enabled without module warning
* Default deny disabled on whitelist-only routes
* Parser failure
* Unknown preserved blocks

Validation should produce structured diagnostics:

type Diagnostic = {
  severity: "info" | "warning" | "error";
  message: string;
  line?: number;
  column?: number;
  path?: string;
};

⸻

Import/Export Requirements

Import:

* Accept .caddyfile, .txt, and extensionless files.
* Read file using browser File API.
* Store content in memory.
* Parse immediately.
* Show diagnostics.
* Preserve original text for diff.

Export:

* Export as Caddyfile by default.
* Allow custom filename.
* Export generated text from current model/code state.
* Warn before exporting if validation errors exist.
* Provide redacted export option.

Do not upload files anywhere.

⸻

State Management

Use simple TypeScript state.

No external state framework.

Recommended shape:

type AppState = {
  sourceText: string;
  generatedText: string;
  originalText?: string;
  parseResult: ParseResult;
  config?: CaddyConfig;
  selectedSiteId?: string;
  selectedRouteId?: string;
  mode: "visual" | "code" | "split";
  dirty: boolean;
  redactionEnabled: boolean;
};

Use explicit update functions rather than mutating state randomly across UI modules.

⸻

Styling Requirements

Use Tailwind CSS through local tooling.

Do not use the Tailwind CDN.

Desired visual style:

* Modern infrastructure tool
* Clean panels
* Dense but readable
* Dark mode preferred or supported
* Monospace code panel
* Clear warnings/errors
* Compact cards
* Minimal animation
* Keyboard-friendly controls

Avoid:

* Decorative gimmicks
* Heavy animations
* Consumer SaaS fluff
* Excessive modals

⸻

Accessibility Requirements

Implement:

* Keyboard navigable controls
* Visible focus states
* Sufficient contrast
* Labels for inputs
* Error text associated with invalid fields
* Resizable panes if practical
* No critical information conveyed by color alone

⸻

Testing Requirements

Add tests for parser and generator.

Minimum test cases:

1. Import the provided n8n example.
2. Parse multiple site addresses.
3. Parse Cloudflare DNS TLS block.
4. Parse remote_ip whitelist matcher.
5. Parse reverse proxy upstream.
6. Parse proxy headers.
7. Parse default deny handler.
8. Generate equivalent Caddyfile.
9. Preserve unknown blocks.
10. Fail safely on malformed braces.
11. Validate invalid CIDR.
12. Validate duplicate addresses.

Use Vitest unless there is a strong reason not to.

⸻

Example Input to Support

The app must support importing and round-tripping this style of Caddyfile:

https://n8n.ggs.wa.edu.au,
https://n8n-01.internal.ggs.wa.edu.au,
https://10.50.0.97
{
    tls {
        dns cloudflare [token]
    }
    @whitelist {
        remote_ip 10.50.0.0/24 10.40.7.248/29 10.40.7.250/29 192.168.110.3/29
    }
    handle @whitelist {
        reverse_proxy http://127.0.0.1:5678 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {header.X-Forwarded-For}
            header_up X-Forwarded-Proto {scheme}
        }
    }
    handle {
        respond "Access denied. Your IP ({remote_host}) is not whitelisted." 403
    }
    log {
        output stdout
        format console
    }
}

When imported, the UI should recognize:

* Three site addresses
* Cloudflare DNS TLS block
* One whitelist matcher
* Four CIDR/IP ranges
* One reverse proxy upstream
* Four forwarded headers
* Default 403 deny response
* Console logging to stdout

⸻

Development Rules for Codex

When modifying this repository:

1. Prefer small, focused commits.
2. Keep modules isolated.
3. Do not introduce frameworks without explicit approval.
4. Do not add a backend.
5. Do not add telemetry.
6. Do not use CDN dependencies.
7. Do not store secrets.
8. Preserve raw Caddyfile content when unsure.
9. Add tests for parser/generator changes.
10. Keep generated Caddyfile readable.
11. Favor transparent behavior over magic.
12. Make validation warnings explicit.
13. Keep UI state simple and inspectable.
14. Prefer TypeScript types over implicit object shapes.
15. Do not break static hosting.

⸻

Definition of Done

A task is done only when:

* The app builds with npm run build.
* Tests pass with npm test.
* No backend has been introduced.
* No CDN Tailwind usage exists.
* Imported Caddyfile content remains local.
* Parser/generator behavior is covered by tests where relevant.
* UI changes are reflected in the code editor.
* Code editor changes attempt to update the UI.
* Export produces a usable Caddyfile.
* Validation errors are visible to the user.

⸻

Suggested Initial Commands

npm create vite@latest caddyfile-builder -- --template vanilla-ts
cd caddyfile-builder
npm install
npm install -D tailwindcss postcss autoprefixer vitest
npm install @codemirror/state @codemirror/view @codemirror/commands @codemirror/language
npx tailwindcss init -p
npm run dev

⸻

Product Principle

This tool exists to make Caddyfile editing faster, safer, and more transparent.

The raw Caddyfile remains the source of truth.

The UI is an accelerator, not a replacement for understanding the config.