import { basicSetup } from "codemirror";
import { Annotation, EditorState, type Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";
import { closeSearchPanel, openSearchPanel, search, searchPanelOpen } from "@codemirror/search";

// Thin wrapper around a CodeMirror 6 EditorView, offering the small API the UI needs.

const programmaticChange = Annotation.define<boolean>();

export interface EditorOptions {
    parent: HTMLElement;
    language: Extension;
    extensions?: Extension[];
    lint?: boolean;
    onChange: (isProgrammatic: boolean) => void;
}

export class Editor {
    private view: EditorView;

    constructor(options: EditorOptions) {
        this.view = new EditorView({
            parent: options.parent,
            state: EditorState.create({
                extensions: [
                    search({ top: true }), // Ctrl-f / Cmd-f is part of basicSetup
                    basicSetup,
                    options.language,
                    ...(options.lint ? [lintGutter()] : []),
                    ...(options.extensions || []),
                    EditorView.updateListener.of((update) => {
                        if (update.docChanged) {
                            const isProgrammatic = update.transactions.some((tr) => tr.annotation(programmaticChange) === true);
                            options.onChange(isProgrammatic);
                        }
                    })
                ]
            })
        });
    }

    getValue(): string {
        return this.view.state.doc.toString();
    }

    setValue(value: string): void {
        this.view.dispatch({
            changes: { from: 0, to: this.view.state.doc.length, insert: value },
            annotations: programmaticChange.of(true)
        });
    }

    /** Re-measure after the editor was hidden. */
    refresh(): void {
        this.view.requestMeasure();
    }

    getView(): EditorView {
        return this.view;
    }

    setDiagnostics(diagnostics: Diagnostic[]): void {
        this.view.dispatch(setDiagnostics(this.view.state, diagnostics));
    }

    focus(): void {
        this.view.focus();
    }

    toggleSearch(): void {
        if (searchPanelOpen(this.view.state)) {
            closeSearchPanel(this.view);
        } else {
            openSearchPanel(this.view);
        }
        this.view.focus();
    }
}
