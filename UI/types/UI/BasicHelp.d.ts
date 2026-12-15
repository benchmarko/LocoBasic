import { type EditorView } from "@codemirror/view";
import type { Diagnostic } from "@codemirror/lint";
export declare function getBasicHoverTooltip(view: EditorView, pos: number): {
    pos: number;
    end: number;
    above: boolean;
    create(): {
        dom: HTMLDivElement;
    };
} | null;
export declare const basicHover: import("@codemirror/state").Extension & {
    active: import("@codemirror/state").StateField<readonly import("@codemirror/view").Tooltip[]>;
};
export declare function messagesToDiagnostics(view: EditorView, compiledScript: string, messages: string[]): Diagnostic[];
//# sourceMappingURL=BasicHelp.d.ts.map