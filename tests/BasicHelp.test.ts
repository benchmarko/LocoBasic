import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getBasicHoverTooltip, messagesToDiagnostics } from "../src/UI/BasicHelp";

function createView(doc: string): EditorView {
    const state = EditorState.create({ doc });
    return { state } as unknown as EditorView;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("getBasicHoverTooltip", () => {
    it("returns the longest matching keyword phrase", () => {
        const tooltip = getBasicHoverTooltip(createView("10 CLEAR INPUT"), 11);

        expect(tooltip).toMatchObject({ pos: 3, end: 14, above: true });
    });

    it("ignores mixed case, strings, and comments", () => {
        expect(getBasicHoverTooltip(createView("Clear Input"), 7)).toBeNull();
        expect(getBasicHoverTooltip(createView('PRINT "CLEAR INPUT"'), 9)).toBeNull();
        expect(getBasicHoverTooltip(createView("PRINT 1 ' CLEAR INPUT"), 15)).toBeNull();
        const remLine = createView("PRINT 1 REM CLEAR INPUT");
        expect(getBasicHoverTooltip(remLine, 8)).toBeNull();
        expect(getBasicHoverTooltip(remLine, 10)).toBeNull();
        expect(getBasicHoverTooltip(remLine, 11)).toBeNull();
    });

    it("ignores REM inside a string while finding a later keyword", () => {
        const line = 'PRINT "REM" CLEAR INPUT';
        const tooltip = getBasicHoverTooltip(createView(line), line.indexOf("INPUT") + 1);

        expect(tooltip).toMatchObject({
            pos: line.indexOf("CLEAR"),
            end: line.length,
            above: true
        });
    });

    it("returns no tooltip when there is no word or documentation", () => {
        expect(getBasicHoverTooltip(createView("  "), 1)).toBeNull();
        expect(getBasicHoverTooltip(createView("ZZZ"), 1)).toBeNull();
    });

    it("splits FN from its name when matching keyword documentation", () => {
        const tooltip = getBasicHoverTooltip(createView("DEF FNa$"), 5);

        expect(tooltip).toMatchObject({ pos: 0, end: 6, above: true });
    });

    it("creates tooltip DOM with documented usage and text", () => {
        type TooltipNode = {
            tagName: string;
            className: string;
            textContent: string | null;
            children: TooltipNode[];
            append: (...children: TooltipNode[]) => void;
        };
        vi.stubGlobal("document", {
            createElement: (tagName: string) => {
                const node: TooltipNode = {
                    tagName,
                    className: "",
                    textContent: "",
                    children: [],
                    append(...children) {
                        this.children.push(...children);
                    }
                };
                return node;
            }
        });

        const tooltip = getBasicHoverTooltip(createView("CLEAR INPUT"), 8);
        if (!tooltip) {
            throw new Error("Expected a tooltip for CLEAR INPUT");
        }
        const dom = tooltip.create().dom as unknown as TooltipNode;

        expect(dom.className).toBe("cm-basic-tooltip");
        expect(dom.children.map((child) => child.textContent)).toEqual([
            "CLEAR INPUT",
            "Clear the key input buffer for INKEY$."
        ]);
    });
});

describe("messagesToDiagnostics", () => {
    it("maps warning locations and caret ranges to document positions", () => {
        const diagnostics = messagesToDiagnostics(
            createView("PRINT A\nPRINT B"),
            "compiled",
            ["WARNING: Line 2, col 3: invalid token\n ^~~"]
        );

        expect(diagnostics).toEqual([
            {
                from: 10,
                to: 13,
                severity: "warning",
                message: "Line 2, col 3: invalid token"
            }
        ]);
    });

    it("clamps out-of-range locations and falls back to the remaining word", () => {
        const diagnostics = messagesToDiagnostics(
            createView("PRINT A\nPRINT B"),
            "compiled",
            [
                "WARNING: Line 1, col 2: invalid name",
                "ERROR: Line 99, col 99: location outside document"
            ]
        );

        expect(diagnostics).toEqual([
            {
                from: 1,
                to: 5,
                severity: "warning",
                message: "Line 1, col 2: invalid name"
            },
            {
                from: 15,
                to: 15,
                severity: "error",
                message: "Line 99, col 99: location outside document"
            }
        ]);
    });

    it("adds parse errors from compiled output and handles messages without locations", () => {
        const diagnostics = messagesToDiagnostics(
            createView("PRINT A\nPRINT B"),
            "ERROR: Parsing failed\nLine 2, col 1: unexpected token\n ^~",
            ["WARNING: generic warning"]
        );

        expect(diagnostics).toEqual([
            {
                from: 8,
                to: 10,
                severity: "error",
                message: "Syntax error (see compiled output for expected tokens)"
            },
            {
                from: 0,
                to: 7,
                severity: "warning",
                message: "generic warning"
            }
        ]);
    });
});
