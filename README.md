# ReverseUI

ReverseUI is a static, browser-only Caddyfile workbench for building and editing reverse proxy configurations.

It is designed for infrastructure users who want a safer visual editing layer while keeping the raw Caddyfile visible and editable. The raw config remains local to your browser: files are imported with the Browser File API, parsed in memory, edited locally, and exported back to disk.

![ReverseUI main page](docs/main-page.jpg)

## What It Does

- Import an existing Caddyfile into browser memory.
- Parse common reverse proxy Caddyfile patterns into editable sections.
- Edit site addresses, TLS mode, Cloudflare DNS challenge token references, whitelist CIDRs, upstreams, headers, deny responses, and logging.
- Keep the visual editor and live Caddyfile editor synchronized where possible.
- Preserve unknown or advanced Caddyfile blocks instead of discarding them.
- Show diagnostics for parser, validation, and configuration issues.
- Export the current Caddyfile as a local file.

ReverseUI is not a Caddy control panel, hosted service, backend API, or proxy manager. It does not run Caddy or manage servers. It is a static local workbench for creating and editing Caddyfiles.

## Privacy And Security

ReverseUI treats Caddyfiles as sensitive infrastructure configuration.

- No backend is used.
- No telemetry is included.
- Imported files stay in browser memory.
- Config content is not uploaded anywhere.
- Secrets should be referenced with environment variables, such as `{$CLOUDFLARE_API_TOKEN}`.
- Validation warns about obvious secret-like values and plugin-required features.

## Tech Stack

- Vite
- Vanilla TypeScript
- Tailwind CSS via local build tooling
- CodeMirror 6
- Vitest

## Runtime Requirements

The built app is static. It can be served by any static file server and does not require Node.js, a backend, or Caddy itself to run the UI.

## Development Requirements

- Node.js
- npm

## Install

```sh
npm install
```

## Run Locally

Start the development server:

```sh
npm run dev
```

Vite will print a local URL, usually:

```text
http://localhost:5173/
```

Open that URL in your browser.

## Build

Create a static production build:

```sh
npm run build
```

The built files are written to `dist/`.

## Preview The Production Build

```sh
npm run preview
```

## Test

Run parser, generator, and validation tests:

```sh
npm test
```

## Project Structure

```text
src/
  app/       Application state, sync, validation, import/export
  caddy/     Caddyfile lexer, parser, model, generator, diagnostics, examples
  ui/        Shell, site editor, route editor, code editor, diagnostics, diff UI
  styles/    Tailwind input CSS
  test/      Vitest coverage for Caddy parsing/generation/validation
```

## Supported Caddyfile Features

The current parser intentionally focuses on common reverse proxy workflows:

- Multiple site addresses
- `tls internal`
- Cloudflare DNS challenge TLS blocks
- Named `remote_ip` whitelist matchers
- `handle` blocks
- `reverse_proxy` upstreams
- `header_up` proxy headers
- Default deny `respond` handlers
- Basic logging blocks
- Preserved unknown directives and blocks

Advanced or custom Caddy directives should remain visible in the raw editor and are preserved where the parser can safely do so.

## Guiding Principle

ReverseUI makes Caddyfile editing faster, safer, and more transparent.

The raw Caddyfile remains the source of truth. The UI is an accelerator, not a replacement for understanding the configuration.
