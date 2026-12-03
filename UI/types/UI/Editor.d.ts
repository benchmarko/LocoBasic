import { type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { type Diagnostic } from "@codemirror/lint";
export interface EditorOptions {
    parent: HTMLElement;
    language: Extension;
    extensions?: Extension[];
    lint?: boolean;
    onChange: (isProgrammatic: boolean) => void;
}
export declare class Editor {
    private view;
    constructor(options: EditorOptions);
    getValue(): string;
    setValue(value: string): void;
    /** Re-measure after the editor was hidden. */
    refresh(): void;
    getView(): EditorView;
    setDiagnostics(diagnostics: Diagnostic[]): void;
    focus(): void;
    toggleSearch(): void;
}
//# sourceMappingURL=Editor.d.ts.map