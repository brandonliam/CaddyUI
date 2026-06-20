import { generateCaddyfile } from "../caddy/generator";
import { parseCaddyfile } from "../caddy/parser";
import type { AppState, StateListener } from "./types";

const listeners = new Set<StateListener>();

export const state: AppState = {
  sourceText: "",
  generatedText: "",
  parseResult: parseCaddyfile(""),
  mode: "split",
  dirty: false,
};

export function subscribe(listener: StateListener): () => void {
  listeners.add(listener);
  listener(state);
  return () => listeners.delete(listener);
}

export function setState(update: Partial<AppState>): void {
  Object.assign(state, update);
  for (const listener of listeners) listener(state);
}

export function loadSourceText(sourceText: string, originalText = sourceText): void {
  const parseResult = parseCaddyfile(sourceText);
  const generatedText = parseResult.config ? generateCaddyfile(parseResult.config) : sourceText;
  setState({
    sourceText,
    originalText,
    parseResult,
    config: parseResult.config,
    generatedText,
    selectedSiteId: undefined,
    pendingDeleteSiteId: undefined,
    dirty: false,
  });
}

export function updateFromCode(sourceText: string): void {
  const parseResult = parseCaddyfile(sourceText);
  setState({
    sourceText,
    parseResult,
    config: parseResult.config ?? state.config,
    generatedText: parseResult.config ? generateCaddyfile(parseResult.config) : state.generatedText,
    pendingDeleteSiteId: undefined,
    dirty: true,
  });
}

export function updateFromConfig(): void {
  if (!state.config) return;
  const generatedText = generateCaddyfile(state.config);
  const parseResult = parseCaddyfile(generatedText);
  setState({
    sourceText: generatedText,
    generatedText,
    parseResult,
    config: parseResult.config,
    dirty: true,
  });
}
