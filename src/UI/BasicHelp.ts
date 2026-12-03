import { hoverTooltip, type EditorView } from "@codemirror/view";
import type { Diagnostic } from "@codemirror/lint";
import { keywordDocs } from "./keywordDocs";

// Hover tooltips and compile diagnostics for the BASIC editor

const wordRegex = /[A-Za-z][A-Za-z0-9.]*\$?/g;

export const basicHover = hoverTooltip((view: EditorView, pos: number) => {
    const line = view.state.doc.lineAt(pos);
    const offset = pos - line.from;
    const quotesBefore = (line.text.slice(0, offset).match(/"/g) || []).length;
    if (quotesBefore % 2 === 1) {
        return null; // inside a string
    }
    for (const match of line.text.matchAll(wordRegex)) {
        const start = match.index;
        const end = start + match[0].length;
        if (offset < start || offset > end) {
            continue;
        }
        const word = match[0];
        if (word !== word.toUpperCase() && word !== word.toLowerCase()) {
            return null; // keywords are all upper or all lower case
        }
        const doc = keywordDocs[word.toUpperCase()];
        if (!doc) {
            return null;
        }
        return {
            pos: line.from + start,
            end: line.from + end,
            above: true,
            create() {
                const dom = document.createElement("div");
                dom.className = "cm-basic-tooltip";
                const usage = document.createElement("code");
                usage.textContent = doc.usage;
                const text = document.createElement("div");
                text.textContent = doc.text;
                dom.append(usage, text);
                return { dom };
            }
        };
    }
    return null;
});

export function messagesToDiagnostics(view: EditorView, compiledScript: string, messages: string[]): Diagnostic[] {
    const doc = view.state.doc;
    const all = compiledScript.startsWith("ERROR:") ? [compiledScript, ...messages] : messages;
    const diagnostics: Diagnostic[] = [];
    for (const message of all) {
        const severity = message.startsWith("ERROR:") ? "error" : "warning";
        const loc = /Line (\d+), col (\d+)/.exec(message);
        let from = 0;
        let to = doc.line(1).to;
        if (loc) {
            const lineNo = Math.min(Math.max(Number(loc[1]), 1), doc.lines);
            const line = doc.line(lineNo);
            from = Math.min(line.from + Math.max(Number(loc[2]) - 1, 0), line.to);
            const word = /^[A-Za-z0-9.$]+/.exec(line.text.slice(from - line.from));
            to = word ? from + word[0].length : Math.min(from + 1, doc.length);
        }
        const text = message.startsWith("ERROR: Parsing failed")
            ? "Syntax error (see compiled output for expected tokens)"
            : message.replace(/^(ERROR|WARNING): /, "").trim().split("\n")[0];
        diagnostics.push({ from, to, severity, message: text });
    }
    return diagnostics;
}
