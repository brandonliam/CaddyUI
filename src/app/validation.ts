import { validateConfig } from "../caddy/diagnostics";
import type { Diagnostic } from "../caddy/model";
import type { AppState } from "./types";

export function getVisibleDiagnostics(state: AppState): Diagnostic[] {
  return [...state.parseResult.diagnostics, ...validateConfig(state.config)];
}
