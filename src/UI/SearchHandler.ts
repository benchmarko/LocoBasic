import type { Editor } from "./Editor";

export class SearchHandler {
    private editor: Editor;
    private searchInput: HTMLInputElement;
    private replaceInput: HTMLInputElement;
    private setFocus: boolean;

    constructor(editor: Editor, searchInput: HTMLInputElement, replaceInput: HTMLInputElement, setFocus: boolean) {
        this.editor = editor;
        this.searchInput = searchInput;
        this.replaceInput = replaceInput;
        this.setFocus = setFocus;
    }

    private selectMatch(index: number, length: number): void {
        if (this.setFocus) {
            this.editor.focus(); // needed for mobile
        }
        this.editor.select(index, index + length);
    }

    searchNext(): void {
        const searchText = this.searchInput.value;
        if (!searchText) {
            return;
        }

        const index = this.editor.getValue().indexOf(searchText, this.editor.getSelection().to);
        if (index !== -1) {
            this.selectMatch(index, searchText.length);
        }
    }

    searchPrev(): void {
        const searchText = this.searchInput.value;
        if (!searchText) {
            return;
        }

        const index = this.editor.getValue().substring(0, this.editor.getSelection().from).lastIndexOf(searchText);
        if (index !== -1) {
            this.selectMatch(index, searchText.length);
        }
    }

    replace(): void {
        const searchText = this.searchInput.value;
        if (!searchText) {
            return;
        }

        const index = this.editor.getValue().indexOf(searchText, this.editor.getSelection().from);
        if (index !== -1) {
            this.editor.replaceRange(index, index + searchText.length, this.replaceInput.value);
        }
    }

    replaceAll(): void {
        const searchText = this.searchInput.value;
        if (!searchText) {
            return;
        }

        const content = this.editor.getValue();
        const newContent = content.split(searchText).join(this.replaceInput.value);
        if (newContent !== content) {
            this.editor.setValue(newContent);
        }
    }
}
