import { hoverTooltip, type EditorView } from "@codemirror/view";
import type { Diagnostic } from "@codemirror/lint";
import { keywordDocs } from "./keywordDocs";

// Hover tooltips and compile diagnostics for the BASIC editor

const wordRegex = /\|[A-Za-z][A-Za-z0-9]*|[A-Za-z][A-Za-z0-9.]*\$?/g; // RSX commands (|NAME) or keywords/identifiers

export function getBasicHoverTooltip(view: EditorView, pos: number) {
    const line = view.state.doc.lineAt(pos);
    const offset = pos - line.from;
    const before = line.text.slice(0, offset);
    const quotesBefore = (before.match(/"/g) || []).length;
    if (quotesBefore % 2 === 1) {
        return null; // inside a string
    }
    const withoutStrings = line.text.replace(/"[^"]*"/g, (m) => " ".repeat(m.length));
    const beforeWithoutStrings = withoutStrings.slice(0, offset);
    const remMatch = /(^|[\s:])REM\b/i.exec(withoutStrings);
    const remStart = remMatch ? remMatch.index + remMatch[1].length : -1;
    if (beforeWithoutStrings.includes("'") || (remStart !== -1 && offset >= remStart)) {
        return null; // inside a comment (' or REM, also when the pointer is on REM itself or its text)
    }
    const words = [...line.text.matchAll(wordRegex)].flatMap((m) => {
        const start = m.index;
        const word = m[0];
        const prefix = /^(FN|fn)(?=[A-Za-z])/.exec(word); // FN is always a keyword, e.g. FNa$ is FN + a$
        if (prefix) {
            return [
                { text: prefix[1], start, end: start + 2 },
                { text: word.slice(2), start: start + 2, end: start + word.length }
            ];
        }
        return [{ text: word, start, end: start + word.length }];
    });
    const index = words.findIndex((w) => offset >= w.start && offset <= w.end);
    if (index < 0) {
        return null;
    }
    const isKeywordCase = (w: string) => w === w.toUpperCase() || w === w.toLowerCase(); // keywords are all upper or all lower case
    const maxWords = 3;
    for (let len = maxWords; len >= 1; len--) { // longest phrase first, e.g. "CLEAR INPUT" before "CLEAR"
        for (let first = Math.max(0, index - len + 1); first <= index && first + len <= words.length; first++) {
            const group = words.slice(first, first + len);
            const adjacent = group.every((w, k) => k === 0 || /^\s+$/.test(line.text.slice(group[k - 1].end, w.start)));
            if (!adjacent || !group.every((w) => isKeywordCase(w.text))) {
                continue;
            }
            const doc = keywordDocs[group.map((w) => w.text.toUpperCase()).join(" ")];
            if (!doc) {
                continue;
            }
            return {
                pos: line.from + group[0].start,
                end: line.from + group[group.length - 1].end,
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
    }
    return null;
}

export const basicHover = hoverTooltip(getBasicHoverTooltip);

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
            const caret = /^\s*(\^~+)\s*$/m.exec(message); // underline of the reported range, e.g. ^~~~~
            const word = /^[A-Za-z0-9.$]+/.exec(line.text.slice(from - line.from));
            if (caret) {
                to = Math.min(from + caret[1].length, line.to);
            } else {
                to = word ? from + word[0].length : Math.min(from + 1, doc.length);
            }
        }
        const text = message.startsWith("ERROR: Parsing failed")
            ? "Syntax error (see compiled output for expected tokens)"
            : message.replace(/^(ERROR|WARNING): /, "").trim().split("\n")[0];
        diagnostics.push({ from, to, severity, message: text });
    }
    return diagnostics;
}
