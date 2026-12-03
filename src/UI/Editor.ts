import { basicSetup } from "codemirror";
import { Annotation, EditorState, Prec, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";

// Thin wrapper around a CodeMirror 6 EditorView, offering the small API the UI needs.

const programmaticChange = Annotation.define<boolean>();

export interface EditorOptions {
    parent: HTMLElement;
    language: Extension;
    onChange: (isProgrammatic: boolean) => void;
    onFind: () => void;
}

export class Editor {
    private view: EditorView;

    constructor(options: EditorOptions) {
        const findKeymap = Prec.highest(keymap.of([{
            key: "Mod-f",
            preventDefault: true,
            run: () => {
                options.onFind();
                return true;
            }
        }]));

        this.view = new EditorView({
            parent: options.parent,
            state: EditorState.create({
                extensions: [
                    findKeymap,
                    basicSetup,
                    options.language,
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

    focus(): void {
        this.view.focus();
    }

    /** Selection range as document offsets. */
    getSelection(): { from: number; to: number } {
        const { from, to } = this.view.state.selection.main;
        return { from, to };
    }

    select(from: number, to: number, scrollIntoView = true): void {
        this.view.dispatch({
            selection: { anchor: from, head: to },
            effects: scrollIntoView ? EditorView.scrollIntoView(from, { y: "center" }) : []
        });
    }

    replaceRange(from: number, to: number, text: string): void {
        this.view.dispatch({
            changes: { from, to, insert: text },
            selection: { anchor: from + text.length }
        });
    }
}
