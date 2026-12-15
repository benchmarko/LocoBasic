import type { Diagnostic } from "@codemirror/lint";
import type { Extension } from "@codemirror/state";
import { beforeEach, describe, expect, it, vi } from "vitest";

type MockState = {
    doc: {
        length: number;
        toString: () => string;
    };
};

type MockUpdate = {
    docChanged: boolean;
    transactions: Array<{
        annotation: (annotation: unknown) => unknown;
    }>;
};

type MockEditorView = {
    state: MockState;
    dispatch: (transaction: unknown) => void;
    requestMeasure: () => void;
    focus: () => void;
};

const editorMocks = vi.hoisted(() => {
    const programmaticAnnotation = {
        of: vi.fn((value: unknown) => ({ value }))
    };
    return {
        basicSetup: { name: "basicSetup" },
        programmaticAnnotation,
        defineAnnotation: vi.fn(() => programmaticAnnotation),
        createState: vi.fn<(config: unknown) => MockState>(),
        search: vi.fn((options: unknown) => ({ name: "search", options })),
        lintGutter: vi.fn(() => ({ name: "lintGutter" })),
        setDiagnostics: vi.fn((state: unknown, diagnostics: Diagnostic[]) => ({
            name: "diagnostics",
            state,
            diagnostics
        })),
        searchPanelOpen: vi.fn<() => boolean>(),
        openSearchPanel: vi.fn<() => void>(),
        closeSearchPanel: vi.fn<() => void>(),
        updateListenerOf: vi.fn<(listener: (update: MockUpdate) => void) => unknown>(),
        listeners: [] as Array<(update: MockUpdate) => void>,
        dispatched: [] as unknown[],
        requestMeasure: vi.fn(),
        focus: vi.fn(),
        searchIsOpen: false,
        stateConfig: undefined as { extensions: unknown[] } | undefined,
        viewOptions: undefined as { parent: HTMLElement; state: MockState } | undefined,
        view: undefined as MockEditorView | undefined,
        initialState: {
            doc: {
                length: 0,
                toString: (): string => ""
            }
        }
    };
});

vi.mock("codemirror", () => ({
    basicSetup: editorMocks.basicSetup
}));

vi.mock("@codemirror/state", () => ({
    Annotation: { define: editorMocks.defineAnnotation },
    EditorState: { create: editorMocks.createState }
}));

vi.mock("@codemirror/view", () => ({
    EditorView: class {
        static updateListener = { of: editorMocks.updateListenerOf };
        state: MockState;

        constructor(options: { parent: HTMLElement; state: MockState }) {
            this.state = options.state;
            editorMocks.viewOptions = options;
            editorMocks.view = this;
        }

        dispatch(transaction: unknown) {
            editorMocks.dispatched.push(transaction);
        }

        requestMeasure() {
            editorMocks.requestMeasure();
        }

        focus() {
            editorMocks.focus();
        }
    }
}));

vi.mock("@codemirror/lint", () => ({
    lintGutter: editorMocks.lintGutter,
    setDiagnostics: editorMocks.setDiagnostics
}));

vi.mock("@codemirror/search", () => ({
    search: editorMocks.search,
    searchPanelOpen: editorMocks.searchPanelOpen,
    openSearchPanel: editorMocks.openSearchPanel,
    closeSearchPanel: editorMocks.closeSearchPanel
}));

import { Editor, type EditorOptions } from "../src/UI/Editor";

beforeEach(() => {
    vi.clearAllMocks();
    editorMocks.listeners.length = 0;
    editorMocks.dispatched.length = 0;
    editorMocks.searchIsOpen = false;
    editorMocks.initialState = {
        doc: {
            length: 7,
            toString: () => "initial"
        }
    };
    editorMocks.createState.mockImplementation((config) => {
        editorMocks.stateConfig = config as { extensions: unknown[] };
        return editorMocks.initialState;
    });
    editorMocks.updateListenerOf.mockImplementation((listener) => {
        editorMocks.listeners.push(listener);
        return { name: "updateListener" };
    });
    editorMocks.searchPanelOpen.mockImplementation(() => editorMocks.searchIsOpen);
    editorMocks.openSearchPanel.mockImplementation(() => {
        editorMocks.searchIsOpen = true;
    });
    editorMocks.closeSearchPanel.mockImplementation(() => {
        editorMocks.searchIsOpen = false;
    });
});

function createEditor(options: Partial<EditorOptions> = {}) {
    return new Editor({
        parent: {} as HTMLElement,
        language: [],
        onChange: vi.fn<EditorOptions["onChange"]>(),
        ...options
    });
}

describe("Editor", () => {
    it("configures CodeMirror extensions and reports programmatic versus user changes", () => {
        const language: Extension = [];
        const extension: Extension = [];
        const onChange = vi.fn<EditorOptions["onChange"]>();
        const editor = createEditor({
            language,
            extensions: [extension],
            lint: true,
            onChange
        });

        expect(editorMocks.search).toHaveBeenCalledWith({ top: true });
        expect(editorMocks.lintGutter).toHaveBeenCalledOnce();
        expect(editorMocks.stateConfig).toEqual({
            extensions: [
                { name: "search", options: { top: true } },
                editorMocks.basicSetup,
                language,
                { name: "lintGutter" },
                extension,
                { name: "updateListener" }
            ]
        });

        editorMocks.listeners.forEach((listener) => {
            listener({
                docChanged: true,
                transactions: [{
                    annotation: (annotation) => annotation === editorMocks.programmaticAnnotation ? true : undefined
                }]
            });
        });
        editorMocks.listeners.forEach((listener) => {
            listener({
                docChanged: true,
                transactions: [{ annotation: () => undefined }]
            });
        });
        editorMocks.listeners.forEach((listener) => {
            listener({ docChanged: false, transactions: [] });
        });

        expect(onChange.mock.calls).toEqual([[true], [false]]);
        expect(editor.getView()).toBe(editorMocks.view);
    });

    it("delegates value, diagnostics, measurement, and focus operations", () => {
        const editor = createEditor();

        expect(editor.getValue()).toBe("initial");
        editor.setValue("updated");
        expect(editorMocks.dispatched).toEqual([{
            changes: { from: 0, to: 7, insert: "updated" },
            annotations: { value: true }
        }]);

        const diagnostics: Diagnostic[] = [{
            from: 0,
            to: 3,
            severity: "warning",
            message: "Warning"
        }];
        editor.setDiagnostics(diagnostics);
        expect(editorMocks.setDiagnostics).toHaveBeenCalledWith(editorMocks.initialState, diagnostics);
        expect(editorMocks.dispatched[1]).toEqual({
            name: "diagnostics",
            state: editorMocks.initialState,
            diagnostics
        });

        editor.refresh();
        editor.focus();
        expect(editorMocks.requestMeasure).toHaveBeenCalledOnce();
        expect(editorMocks.focus).toHaveBeenCalledOnce();
    });

    it("opens and closes search while keeping the editor focused", () => {
        const editor = createEditor({ lint: false });

        expect(editorMocks.lintGutter).not.toHaveBeenCalled();
        editor.toggleSearch();
        expect(editorMocks.openSearchPanel).toHaveBeenCalledOnce();
        expect(editorMocks.searchIsOpen).toBe(true);

        editor.toggleSearch();
        expect(editorMocks.closeSearchPanel).toHaveBeenCalledOnce();
        expect(editorMocks.searchIsOpen).toBe(false);
        expect(editorMocks.focus).toHaveBeenCalledTimes(2);
    });
});
