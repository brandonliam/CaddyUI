import type { CaddyConfig, ParseResult } from "../caddy/model";

export type AppState = {
  sourceText: string;
  generatedText: string;
  originalText?: string;
  parseResult: ParseResult;
  config?: CaddyConfig;
  selectedSiteId?: string;
  selectedRouteId?: string;
  pendingDeleteSiteId?: string;
  mode: "visual" | "code" | "split";
  dirty: boolean;
};

export type StateListener = (state: AppState) => void;
