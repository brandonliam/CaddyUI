import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { debounce } from "../app/sync";
import { updateFromCode } from "../app/state";

let editor: EditorView | undefined;
let externalUpdate = false;

const caddyLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.sol()) {
      stream.eatSpace();
      if (stream.peek() === "#") {
        stream.skipToEnd();
        return "comment";
      }
      if (stream.peek() === "@") {
        stream.next();
        stream.eatWhile(/[\w-]/);
        return "variableName";
      }
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/"(?:[^"\\]|\\.)*"/)) return "string";
    if (stream.match(/\{[^}\s]+\}/)) return "atom";
    if (stream.match(/\b(?:tls|dns|cloudflare|handle|reverse_proxy|header_up|header_down|respond|log|output|format|remote_ip|rate_limit|zone|key|events|window)\b/)) {
      return "keyword";
    }
    if (stream.match(/\b\d+(?:\.\d+){3}(?:\/\d+)?\b/)) return "number";
    if (stream.match(/[{}]/)) return "brace";
    stream.next();
    return null;
  },
});

const caddyHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: "#2563eb", fontWeight: "600" },
  { tag: tags.string, color: "#047857" },
  { tag: tags.atom, color: "#7c3aed" },
  { tag: tags.variableName, color: "#9333ea" },
  { tag: tags.number, color: "#dc2626" },
  { tag: tags.comment, color: "#94a3b8", fontStyle: "italic" },
  { tag: tags.brace, color: "#334155" },
]);

export function mountCodeEditor(parent: HTMLElement, doc: string): EditorView {
  const onChange = debounce((value: string) => updateFromCode(value), 350);
  editor = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        caddyLanguage,
        syntaxHighlighting(caddyHighlight),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !externalUpdate) onChange(update.state.doc.toString());
        }),
        EditorView.theme({
          "&": { color: "#0f172a", backgroundColor: "#ffffff" },
          ".cm-content": { caretColor: "#2563eb", padding: "14px 0" },
          ".cm-line": { padding: "0 14px" },
          ".cm-gutters": { backgroundColor: "#f8fafc", color: "#94a3b8", border: "none" },
          ".cm-activeLine": { backgroundColor: "#eff6ff" },
          ".cm-activeLineGutter": { backgroundColor: "#eff6ff", color: "#2563eb" },
          "&.cm-focused .cm-cursor": { borderLeftColor: "#2563eb" },
          "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
            backgroundColor: "#bfdbfe",
          },
        }),
      ],
    }),
  });
  return editor;
}

export function setCodeEditorText(value: string): void {
  if (!editor || editor.state.doc.toString() === value) return;
  externalUpdate = true;
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: value },
  });
  externalUpdate = false;
}
