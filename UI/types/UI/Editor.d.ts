import { type Extension } from "@codemirror/state";
export interface EditorOptions {
    parent: HTMLElement;
    language: Extension;
    onChange: (isProgrammatic: boolean) => void;
}
export declare class Editor {
    private view;
    constructor(options: EditorOptions);
    getValue(): string;
    setValue(value: string): void;
    /** Re-measure after the editor was hidden. */
    refresh(): void;
    focus(): void;
    toggleSearch(): void;
}
//# sourceMappingURL=Editor.d.ts.map