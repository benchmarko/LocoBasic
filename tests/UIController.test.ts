import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { Core } from "../src/Core";
import type { ConfigType } from "../src/Interfaces";
import type { EditorOptions } from "../src/UI/Editor";
import { UI } from "../src/UI/UI";
import { VmMain } from "../src/UI/VmMain";

type MockEditorInstance = {
    getValue: () => string;
    getView: () => { state: EditorState };
    setDiagnostics: (diagnostics: unknown[]) => void;
    setValue: (value: string) => void;
    refresh: () => void;
};

const uiMocks = vi.hoisted(() => ({
    editorOptions: [] as unknown[],
    editorInstances: [] as MockEditorInstance[]
}));

vi.mock("../src/UI/Editor", () => ({
    Editor: vi.fn(function EditorMock(options: unknown) {
        uiMocks.editorOptions.push(options);
        let value = uiMocks.editorInstances.length === 0 ? "10 PRINT 1" : "";
        const editor: MockEditorInstance = {
            getValue: vi.fn(() => value),
            getView: vi.fn(() => ({ state: EditorState.create({ doc: value }) })),
            setDiagnostics: vi.fn(),
            setValue: vi.fn((nextValue: string) => {
                value = nextValue;
            }),
            refresh: vi.fn()
        };
        uiMocks.editorInstances.push(editor);
        return editor;
    })
}));

type MockElement = {
    tagName: string;
    type: string;
    checked: boolean;
    value: string;
    hidden: boolean;
    disabled: boolean;
    innerHTML: string;
    innerText: string;
    scrollHeight: number;
    scrollTop: number;
    childElementCount: number;
    selectedIndex: number;
    addEventListener: ReturnType<typeof vi.fn<(type: string, listener: (event: Event) => unknown, options?: unknown) => void>>;
    removeEventListener: ReturnType<typeof vi.fn>;
    dispatchEvent: ReturnType<typeof vi.fn>;
    focus: ReturnType<typeof vi.fn>;
    replaceChildren: ReturnType<typeof vi.fn>;
    querySelectorAll: ReturnType<typeof vi.fn>;
    appendChild: ReturnType<typeof vi.fn>;
    getElementsByTagName: ReturnType<typeof vi.fn>;
    requestFullscreen?: ReturnType<typeof vi.fn>;
    options: MockOption[];
    add: ReturnType<typeof vi.fn>;
};

type MockOption = {
    value: string;
    text: string;
    title: string;
    selected: boolean;
};
type MockEventListener = (event: Event) => unknown;

const inputTypes: Record<string, string> = {
    autoCompileInput: "checkbox",
    autoExecuteInput: "checkbox",
    exampleSearchInput: "text",
    frameInput: "range",
    outputConsoleInput: "checkbox",
    showBasicInput: "checkbox",
    showCompiledInput: "checkbox",
    showOutputInput: "checkbox"
};
const selectIds = new Set(["databaseSelect", "exampleSelect", "implementationSelect"]);
const spanIds = new Set(["convertPopover", "frameInputLabelNumber", "outputOptionsPopover"]);

function createConfig(): ConfigType {
    return {
        action: "compile,run",
        autoCompile: true,
        autoExecute: true,
        databaseDirs: "examples",
        database: "examples",
        debounceCompile: 800,
        debounceExecute: 400,
        debug: 0,
        syntax: "loco20",
        example: "locobas",
        exampleFilter: "",
        fileName: "",
        implementation: "",
        input: "",
        standaloneTerminal: false,
        outputConsole: false,
        showBasic: true,
        showCompiled: false,
        showOutput: true
    };
}

function createElement(id: string): MockElement {
    const type = inputTypes[id] ?? "";
    const options: MockOption[] = [];
    const tagName = type
        ? "INPUT"
        : id.endsWith("Button")
            ? "BUTTON"
            : selectIds.has(id)
                ? "SELECT"
                : spanIds.has(id)
                    ? "SPAN"
                    : "DIV";
    return {
        tagName,
        type,
        checked: false,
        value: "",
        hidden: false,
        disabled: id === "labelRemoveButton",
        innerHTML: "",
        innerText: "",
        scrollHeight: 0,
        scrollTop: 0,
        childElementCount: 0,
        selectedIndex: -1,
        addEventListener: vi.fn<(eventType: string, listener: MockEventListener, options?: unknown) => void>(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => true),
        focus: vi.fn(),
        replaceChildren: vi.fn(),
        querySelectorAll: vi.fn(() => []),
        appendChild: vi.fn((child: unknown) => child),
        getElementsByTagName: vi.fn(() => []),
        options,
        add: vi.fn((option: MockOption) => options.push(option))
    };
}

function getEventListener(element: MockElement, eventType: string): MockEventListener {
    const listener = element.addEventListener.mock.calls.find(([type]) => type === eventType)?.[1];
    if (!listener) {
        throw new Error(`Missing ${eventType} listener`);
    }
    return listener;
}

function createEventWithTarget(type: string, target: object): Event {
    const event = new Event(type);
    Object.defineProperty(event, "target", { value: target });
    return event;
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

beforeEach(() => {
    uiMocks.editorOptions.length = 0;
    uiMocks.editorInstances.length = 0;
});

describe("UI controller", () => {
    it("reports a missing required HTML element", () => {
        const documentMock = {
            getElementById: (id: string) => id === "autoCompileInput" ? null : createElement(id)
        };
        vi.stubGlobal("window", { document: documentMock });

        expect(() => new UI()).toThrow('Missing HTML element with id "autoCompileInput"');
    });

    it("reports an input element with the wrong type", () => {
        const documentMock = {
            getElementById: (id: string) => {
                const element = createElement(id);
                if (id === "autoCompileInput") {
                    element.type = "text";
                }
                return element;
            }
        };
        vi.stubGlobal("window", { document: documentMock });

        expect(() => new UI()).toThrow('Expected <input type="checkbox"> with id "autoCompileInput", found type="text"');
    });

    it("parses URL config, wires controls, and initializes editors", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "?debug=2&showOutput=false&input=PRINT%20A&unknown=ignored",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();

        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const config = core.getConfigMap();
        expect(config.debug).toBe(2);
        expect(config.showOutput).toBe(false);
        expect(config.input).toBe("PRINT A");
        expect(config).not.toHaveProperty("unknown");

        const editorOptions = uiMocks.editorOptions as EditorOptions[];
        expect(editorOptions).toHaveLength(2);
        expect(editorOptions[0].parent).toBe(elements.basicEditor);
        expect(editorOptions[0].lint).toBe(true);
        expect(editorOptions[1].parent).toBe(elements.compiledEditor);
        expect(editorOptions[1].lint).toBe(false);

        expect(elements.compileButton.addEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function),
            false
        );
        expect(elements.exampleSearchInput.addEventListener).toHaveBeenCalledWith(
            "input",
            expect.any(Function),
            false
        );
        expect(documentMock.addEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function),
            { once: true }
        );
        expect(windowMock.addEventListener.mock.calls.map(([type]) => type)).toEqual([
            "popstate",
            "beforeunload"
        ]);
        expect(windowMock.setTimeout).toHaveBeenCalledWith(expect.any(Function), 10);
    });

    it("restores URL config when navigating back or forward", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "?debug=2&showOutput=false&input=PRINT%20A",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();

        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const popstateHandler = windowMock.addEventListener.mock.calls
            .find(([type]) => type === "popstate")?.[1];
        expect(popstateHandler).toBeDefined();

        windowMock.location.search = "?debug=0&showOutput=true&input=PRINT%20B";
        elements.databaseSelect.dispatchEvent.mockClear();
        popstateHandler?.({ state: {} } as PopStateEvent);

        const config = core.getConfigMap();
        expect(config.debug).toBe(0);
        expect(config.showOutput).toBe(true);
        expect(config.input).toBe("PRINT B");
        expect(elements.databaseSelect.dispatchEvent).toHaveBeenCalledOnce();
        expect(elements.databaseSelect.dispatchEvent.mock.calls[0][0]).toMatchObject({ type: "change" });
    });

    it("updates output visibility, config, and URL when its checkbox changes", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);
        const core = new Core(createConfig());
        const ui = new UI();

        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const outputCheckbox = elements.showOutputInput;
        const onChange = getEventListener(outputCheckbox, "change");
        outputCheckbox.checked = false;
        onChange(createEventWithTarget("change", outputCheckbox));

        expect(elements.outputArea.hidden).toBe(true);
        expect(core.getConfigMap().showOutput).toBe(false);
        expect(historyMock.pushState).toHaveBeenCalledOnce();
        expect(historyMock.pushState.mock.calls[0][2]).toBe("https://example.test/?showOutput=false");

        outputCheckbox.checked = true;
        onChange(createEventWithTarget("change", outputCheckbox));

        expect(elements.outputArea.hidden).toBe(false);
        expect(core.getConfigMap().showOutput).toBe(true);
        expect(historyMock.pushState.mock.calls[1][2]).toBe("https://example.test/");
    });

    it("refreshes editors only when hidden panes become visible", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);
        const core = new Core(createConfig());
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const [basicEditor, compiledEditor] = uiMocks.editorInstances;
        const basicInput = elements.showBasicInput;
        const compiledInput = elements.showCompiledInput;
        const onBasicChange = getEventListener(basicInput, "change");
        const onCompiledChange = getEventListener(compiledInput, "change");

        basicInput.checked = false;
        onBasicChange(createEventWithTarget("change", basicInput));
        expect(elements.basicArea.hidden).toBe(true);
        expect(basicEditor.refresh).not.toHaveBeenCalled();
        expect(core.getConfigMap().showBasic).toBe(false);

        basicInput.checked = true;
        onBasicChange(createEventWithTarget("change", basicInput));
        expect(elements.basicArea.hidden).toBe(false);
        expect(basicEditor.refresh).toHaveBeenCalledOnce();

        compiledInput.checked = true;
        onCompiledChange(createEventWithTarget("change", compiledInput));
        expect(elements.compiledArea.hidden).toBe(false);
        expect(compiledEditor.refresh).toHaveBeenCalledOnce();
        expect(core.getConfigMap().showCompiled).toBe(true);

        compiledInput.checked = false;
        onCompiledChange(createEventWithTarget("change", compiledInput));
        expect(elements.compiledArea.hidden).toBe(true);
        expect(compiledEditor.refresh).toHaveBeenCalledOnce();
        expect(core.getConfigMap().showCompiled).toBe(false);
        expect(historyMock.pushState).toHaveBeenCalledTimes(4);
    });

    it("forwards the selected frame rate to the VM and updates its label", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const ui = new UI();
        ui.onWindowLoadContinue(new Core(createConfig()), "locoVmWorker.js");
        const frameTimeSpy = vi.spyOn(VmMain.prototype, "frameTime");

        elements.frameInput.value = "25";
        getEventListener(elements.frameInput, "change")(
            createEventWithTarget("change", elements.frameInput)
        );

        expect(frameTimeSpy).toHaveBeenCalledWith(25);
        expect(elements.frameInputLabelNumber.innerText).toBe("25");
    });

    it("requests fullscreen and removes the change listener after exiting", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            fullscreenElement: null,
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("document", documentMock);
        const ui = new UI();
        ui.onWindowLoadContinue(new Core(createConfig()), "locoVmWorker.js");

        const outputText = elements.outputText;
        outputText.requestFullscreen = vi.fn().mockResolvedValue(undefined);
        await getEventListener(elements.fullscreenButton, "click")(new Event("click"));

        expect(outputText.requestFullscreen).toHaveBeenCalledOnce();
        expect(outputText.requestFullscreen.mock.contexts[0]).toBe(outputText);

        const fullscreenChangeHandler = getEventListener(outputText, "fullscreenchange");
        fullscreenChangeHandler(createEventWithTarget("fullscreenchange", outputText));

        expect(outputText.removeEventListener).toHaveBeenCalledWith(
            "fullscreenchange",
            fullscreenChangeHandler
        );
    });

    it("exports the displayed SVG using the example name and revokes its download URL", async () => {
        vi.useFakeTimers();
        const elements: Record<string, MockElement> = {};
        let clickHandler: ((event: Event) => void) | undefined;
        const anchor = {
            href: "",
            download: "",
            addEventListener: vi.fn((_type: string, listener: (event: Event) => void) => {
                clickHandler = listener;
            }),
            removeEventListener: vi.fn(),
            click: vi.fn(() => clickHandler?.(new Event("click")))
        };
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: (tagName: string) => tagName === "a" ? anchor : createElement(tagName),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("document", documentMock);
        const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:svg-export");
        const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
        const ui = new UI();
        ui.onWindowLoadContinue(new Core(createConfig()), "locoVmWorker.js");
        const svg = { outerHTML: '<svg id="plot"></svg>' };
        elements.outputText.getElementsByTagName.mockReturnValue([svg]);
        uiMocks.editorInstances[0].setValue("10 REM Demo\n20 PRINT 1");

        getEventListener(elements.exportSvgButton, "click")(new Event("click"));

        expect(createObjectURL).toHaveBeenCalledOnce();
        const blob = createObjectURL.mock.calls[0][0];
        expect(blob).toBeInstanceOf(Blob);
        if (!(blob instanceof Blob)) {
            throw new Error("SVG export should create a Blob");
        }
        expect(await blob.text()).toBe('<?xml version="1.0" standalone="no"?>\r\n<svg id="plot"></svg>');
        expect(anchor.href).toBe("blob:svg-export");
        expect(anchor.download).toBe("Demo.svg");
        expect(anchor.click).toHaveBeenCalledOnce();

        await vi.advanceTimersByTimeAsync(150);
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-export");
        expect(anchor.removeEventListener).toHaveBeenCalledWith("click", clickHandler);
    });

    it("generates and opens a standalone script using the compiled program", async () => {
        const elements: Record<string, MockElement> = {};
        const workerFn = vi.fn(() => undefined);
        const standaloneWindow = { focus: vi.fn() };
        const createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:standalone");
        const revokeObjectURL = vi.fn();
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            locoVmWorker: { workerFn },
            URL: { createObjectURL, revokeObjectURL },
            open: vi.fn(() => standaloneWindow),
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        core.compileScript("10 PRINT 1");
        const compiledScript = "compiled program";
        const expectedInstructions = Object.keys(core.getSemantics().getHelper().getInstrMap());
        const createStandaloneScript = vi.spyOn(core, "createStandaloneScript").mockReturnValue("standalone source");
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");
        uiMocks.editorInstances[1].setValue(compiledScript);

        await getEventListener(elements.standaloneButton, "click")(new Event("click"));

        expect(createStandaloneScript).toHaveBeenCalledWith(
            { workerFn },
            compiledScript,
            expectedInstructions,
            "vm\\.",
            false
        );
        expect(createObjectURL).toHaveBeenCalledOnce();
        const blob = createObjectURL.mock.calls[0][0];
        expect(blob).toBeInstanceOf(Blob);
        if (!(blob instanceof Blob)) {
            throw new Error("Standalone generation should create a Blob");
        }
        expect(await blob.text()).toBe("standalone source");
        expect(windowMock.open).toHaveBeenCalledWith(
            "blob:standalone",
            "Standalone Script",
            "width=640,height=300,resizable=yes,scrollbars=yes,dependent=yes"
        );
        expect(standaloneWindow.focus).toHaveBeenCalledOnce();
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:standalone");
    });

    it("loads selected examples and clears implementation state when switching examples", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);

        const config = createConfig();
        config.example = "first";
        config.implementation = "old";
        const core = new Core(config);
        core.initDatabaseMap();
        core.setExampleMap({
            first: {
                key: "first",
                title: "First",
                meta: "",
                script: "10 PRINT 1",
                implementation: "firstImpl",
                implementations: [{ id: "firstImpl", title: "First implementation", script: "10 PRINT 1" }]
            },
            second: {
                key: "second",
                title: "Second",
                meta: "",
                script: "10 PRINT 2",
                implementation: "secondImpl",
                implementations: [{ id: "secondImpl", title: "Second implementation", script: "10 PRINT 2" }]
            }
        });
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const onExampleChange = getEventListener(elements.exampleSelect, "change");
        elements.exampleSelect.value = "first";
        await onExampleChange(createEventWithTarget("change", elements.exampleSelect));

        expect(core.getConfigMap().implementation).toBe("old");
        expect(uiMocks.editorInstances[0].getValue()).toBe("10 PRINT 1");
        expect(elements.implementationSelect.options).toEqual([
            expect.objectContaining({ value: "firstImpl", selected: true })
        ]);

        elements.exampleSelect.value = "second";
        await onExampleChange(createEventWithTarget("change", elements.exampleSelect));

        expect(core.getConfigMap().example).toBe("second");
        expect(core.getConfigMap().implementation).toBe("");
        expect(uiMocks.editorInstances[0].getValue()).toBe("10 PRINT 2");
        expect(elements.implementationSelect.options).toEqual([
            expect.objectContaining({ value: "secondImpl", selected: true })
        ]);
        expect(historyMock.pushState).toHaveBeenLastCalledWith(
            {},
            "",
            "https://example.test/?example=second&implementation="
        );
    });

    it("stops a running example and waits before loading a different example", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", { pushState: vi.fn() });

        const config = createConfig();
        config.example = "first";
        const core = new Core(config);
        core.initDatabaseMap();
        core.setExampleMap({
            first: { key: "first", title: "First", meta: "", script: "10 PRINT 1" },
            second: { key: "second", title: "Second", meta: "", script: "10 PRINT 2" }
        });
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        let finishRun!: (result: string) => void;
        const finished = new Promise<string>((resolve) => {
            finishRun = resolve;
        });
        const isRunningSpy = vi.spyOn(VmMain.prototype, "isRunning").mockReturnValue(true);
        const waitForFinishSpy = vi.spyOn(VmMain.prototype, "waitForFinish").mockReturnValue(finished);
        const stopSpy = vi.spyOn(VmMain.prototype, "stop").mockImplementation(() => undefined);
        elements.stopButton.dispatchEvent.mockImplementation((event: Event) => {
            if (event.type === "click") {
                getEventListener(elements.stopButton, "click")(event);
            }
            return true;
        });

        elements.exampleSelect.value = "second";
        const changePromise = getEventListener(elements.exampleSelect, "change")(
            createEventWithTarget("change", elements.exampleSelect)
        );

        expect(isRunningSpy).toHaveBeenCalledOnce();
        expect(elements.stopButton.dispatchEvent).toHaveBeenCalledOnce();
        expect(stopSpy).toHaveBeenCalledOnce();
        expect(waitForFinishSpy).toHaveBeenCalledWith(300);
        expect(core.getConfigMap().example).toBe("first");
        expect(uiMocks.editorInstances[0].getValue()).toBe("10 PRINT 1");

        finishRun("");
        await changePromise;

        expect(core.getConfigMap().example).toBe("second");
        expect(uiMocks.editorInstances[0].getValue()).toBe("10 PRINT 2");
    });

    it("filters data and non-matching examples when switching databases", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);

        const config = createConfig();
        config.databaseDirs = "examples,apps";
        config.example = "visible";
        config.exampleFilter = "matching";
        const core = new Core(config);
        const databaseMap = core.initDatabaseMap();
        databaseMap.apps.exampleMap = {
            visible: { key: "visible", title: "Matching example", meta: "", script: "10 PRINT 1" },
            data: { key: "data", title: "Matching data file", meta: "D", script: "" },
            other: { key: "other", title: "Different example", meta: "", script: "10 PRINT 2" }
        };
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        elements.databaseSelect.value = "apps";
        await getEventListener(elements.databaseSelect, "change")(
            createEventWithTarget("change", elements.databaseSelect)
        );

        expect(core.getConfigMap().database).toBe("apps");
        expect(elements.exampleSelect.options).toEqual([
            expect.objectContaining({ value: "visible", selected: true, title: "visible: Matching example" })
        ]);
        expect(elements.exampleSelect.dispatchEvent).toHaveBeenCalledWith(
            expect.objectContaining({ type: "change" })
        );
        expect(historyMock.pushState).toHaveBeenCalledWith({}, "", "https://example.test/?database=apps");
    });

    it("debounces case-insensitive example search and clears the filter", async () => {
        vi.useFakeTimers();
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);

        const config = createConfig();
        config.example = "alpha";
        const core = new Core(config);
        core.initDatabaseMap();
        core.setExampleMap({
            alpha: { key: "alpha", title: "Alpha sample", meta: "", script: "10 PRINT 1" },
            beta: { key: "beta", title: "Beta sample", meta: "", script: "10 PRINT 2" },
            data: { key: "data", title: "Beta data", meta: "D", script: "" }
        });
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const searchInput = elements.exampleSearchInput;
        const inputListener = getEventListener(searchInput, "input");
        elements.exampleSelect.selectedIndex = -1;
        searchInput.value = "BETA";
        inputListener(createEventWithTarget("input", searchInput));

        await vi.advanceTimersByTimeAsync(399);
        expect(historyMock.pushState).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);
        await Promise.resolve();
        await Promise.resolve();

        expect(core.getConfigMap().exampleFilter).toBe("beta");
        expect(elements.exampleSelect.options).toEqual([
            expect.objectContaining({ value: "beta", selected: false })
        ]);
        expect(elements.exampleSelect.selectedIndex).toBe(0);
        expect(elements.exampleSelect.dispatchEvent).toHaveBeenCalledWith(
            expect.objectContaining({ type: "change" })
        );
        expect(historyMock.pushState).toHaveBeenLastCalledWith(
            {},
            "",
            "https://example.test/?exampleFilter=beta"
        );

        elements.exampleSearchInput.dispatchEvent.mockImplementation((event: Event) => {
            if (event.type === "input") {
                inputListener(event);
            }
            return true;
        });
        elements.exampleSearchInput.value = "BETA";
        getEventListener(elements.exampleSearchClearButton, "click")(new Event("click"));

        expect(elements.exampleSearchInput.value).toBe("");
        await vi.advanceTimersByTimeAsync(400);
        await Promise.resolve();
        await Promise.resolve();

        expect(core.getConfigMap().exampleFilter).toBe("");
        expect(elements.exampleSelect.options.map(({ value }) => value)).toEqual(["alpha", "beta"]);
        expect(historyMock.pushState).toHaveBeenLastCalledWith({}, "", "https://example.test/");
    });

    it("preserves edits when switching an example implementation", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: () => ({ value: "", text: "", title: "", selected: false }),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        const historyMock = { pushState: vi.fn() };
        vi.stubGlobal("window", windowMock);
        vi.stubGlobal("history", historyMock);

        const config = createConfig();
        config.example = "demo";
        config.implementation = "original";
        const core = new Core(config);
        core.initDatabaseMap();
        const example = {
            key: "demo",
            title: "Demo",
            meta: "",
            script: "10 PRINT 1",
            implementation: "original",
            implementations: [
                { id: "original", title: "Original", script: "10 PRINT 1" },
                { id: "alternate", title: "Alternate", script: "10 PRINT 2" }
            ]
        };
        core.setExampleMap({ demo: example });
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const basicEditor = uiMocks.editorInstances[0];
        basicEditor.setValue("10 PRINT 9");
        elements.implementationSelect.value = "alternate";
        getEventListener(elements.implementationSelect, "change")(
            createEventWithTarget("change", elements.implementationSelect)
        );

        expect(example.implementations[0].script).toBe("10 PRINT 9");
        expect(example.implementation).toBe("alternate");
        expect(example.script).toBe("10 PRINT 2");
        expect(basicEditor.getValue()).toBe("10 PRINT 2");
        expect(core.getConfigMap().implementation).toBe("alternate");
        expect(historyMock.pushState).toHaveBeenCalledWith(
            {},
            "",
            "https://example.test/?implementation=alternate"
        );
    });

    it("compiles the BASIC editor contents and updates the compiled editor", () => {
        const elements: Record<string, MockElement> = {};
        const timers: Array<{ callback: () => void; delay: number }> = [];
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn((callback: () => void, delay: number) => {
                timers.push({ callback, delay });
                return 0;
            })
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const expected = core.compileScript("10 PRINT 1");
        const compileScript = vi.spyOn(core, "compileScript");
        const ui = new UI();

        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        getEventListener(elements.compileButton, "click")(new Event("click"));
        expect(elements.compileButton.disabled).toBe(true);

        const compileTimer = timers.find(({ delay }) => delay === 1);
        expect(compileTimer).toBeDefined();
        compileTimer?.callback();

        const [basicEditor, compiledEditor] = uiMocks.editorInstances;
        expect(compileScript).toHaveBeenCalledOnce();
        expect(compileScript).toHaveBeenCalledWith("10 PRINT 1");
        expect(basicEditor.setDiagnostics).toHaveBeenCalledOnce();
        expect(compiledEditor.getValue()).toBe(expected.compiledScript);
        expect(elements.compileButton.disabled).toBe(false);
        expect(elements.labelRemoveButton.disabled).toBe(false);
    });

    it("renders declared user keys and forwards clicks to the VM", () => {
        const elements: Record<string, MockElement> = {};
        const timers: Array<{ callback: () => void; delay: number }> = [];
        const userKeyButtons: Array<{
            type: string;
            textContent: string;
            title: string;
            disabled: boolean;
            setAttribute: ReturnType<typeof vi.fn>;
            getAttribute: (name: string) => string | null;
        }> = [];
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            createElement: (tagName: string) => {
                const attributes: Record<string, string> = {};
                const element = {
                    type: "",
                    value: "",
                    text: "",
                    title: "",
                    selected: false,
                    textContent: "",
                    disabled: false,
                    setAttribute: vi.fn((name: string, value: string) => {
                        attributes[name] = value;
                    }),
                    getAttribute: (name: string) => attributes[name] ?? null
                };
                if (tagName === "button") {
                    userKeyButtons.push(element);
                }
                return element;
            },
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn((callback: () => void, delay: number) => {
                timers.push({ callback, delay });
                return 0;
            })
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        vi.spyOn(core, "compileScript").mockReturnValue({ compiledScript: "compiled code", messages: [] });
        const source = '10 REM CPCBasic-keys: [65,"A",66,"B"]\n20 END';
        const ui = new UI();
        const runSpy = vi.spyOn(VmMain.prototype, "run").mockResolvedValue("");
        const putKeysSpy = vi.spyOn(VmMain.prototype, "putKeys");

        ui.onWindowLoadContinue(core, "locoVmWorker.js");
        elements.userKeys.appendChild.mockImplementation((button: unknown) => {
            elements.userKeys.childElementCount += 1;
            return button;
        });
        uiMocks.editorInstances[0].setValue(source);

        getEventListener(elements.compileButton, "click")(new Event("click"));
        timers.find(({ delay }) => delay === 1)?.callback();
        uiMocks.editorInstances[1].setValue("compiled code");
        getEventListener(elements.executeButton, "click")(new Event("click"));

        expect(runSpy).toHaveBeenCalledWith("compiled code");
        expect(elements.userKeys.hidden).toBe(false);
        expect(userKeyButtons.map(({ textContent, title }) => ({ textContent, title }))).toEqual([
            { textContent: "A", title: "A (65)" },
            { textContent: "B", title: "B (66)" }
        ]);
        expect(userKeyButtons[0].getAttribute("aria-label")).toBe("A");
        expect(userKeyButtons[0].getAttribute("data-key")).toBe("65");

        const clickEvent = createEventWithTarget("click", userKeyButtons[1]);
        getEventListener(elements.userKeys, "click")(clickEvent);
        expect(putKeysSpy).toHaveBeenCalledWith("B");
    });

    it("adds sequential line numbers without overwriting existing labels", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const ui = new UI();
        ui.onWindowLoadContinue(new Core(createConfig()), "locoVmWorker.js");

        const basicEditor = uiMocks.editorInstances[0];
        basicEditor.setValue("PRINT 1\n20 PRINT 2\nPRINT 3");
        getEventListener(elements.labelAddButton, "click")(new Event("click"));

        expect(basicEditor.setValue).toHaveBeenLastCalledWith("1 PRINT 1\n20 PRINT 2\n21 PRINT 3");
    });

    it("removes unused line numbers while keeping referenced labels", () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();
        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const source = "10 GOSUB 100\n20 END\n100 RETURN\n200 PRINT 1";
        const compileResult = core.compileScript(source);
        expect(compileResult.compiledScript).not.toContain("ERROR:");
        const basicEditor = uiMocks.editorInstances[0];
        basicEditor.setValue(source);

        getEventListener(elements.labelRemoveButton, "click")(new Event("click"));

        expect(basicEditor.setValue).toHaveBeenLastCalledWith("GOSUB 100\nEND\n100 RETURN\nPRINT 1");
    });

    it("shows diagnostics for invalid BASIC and does not enable label removal", () => {
        const elements: Record<string, MockElement> = {};
        const timers: Array<{ callback: () => void; delay: number }> = [];
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn((callback: () => void, delay: number) => {
                timers.push({ callback, delay });
                return 0;
            })
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const expected = core.compileScript("invalid BASIC");
        const ui = new UI();

        ui.onWindowLoadContinue(core, "locoVmWorker.js");
        const [basicEditor, compiledEditor] = uiMocks.editorInstances;
        basicEditor.setValue("invalid BASIC");

        getEventListener(elements.compileButton, "click")(new Event("click"));
        const compileTimer = timers.find(({ delay }) => delay === 1);
        expect(compileTimer).toBeDefined();
        compileTimer?.callback();

        expect(expected.compiledScript).toMatch(/^ERROR:/);
        expect(compiledEditor.getValue()).toBe(expected.compiledScript);
        expect(basicEditor.setDiagnostics).toHaveBeenCalledWith(
            expect.arrayContaining([expect.objectContaining({ severity: "error" })])
        );
        expect(elements.compileButton.disabled).toBe(false);
        expect(elements.labelRemoveButton.disabled).toBe(true);
    });

    it("debounces user edits, compiles them, and auto-executes the result", async () => {
        vi.useFakeTimers();
        const elements: Record<string, MockElement> = {};
        const windowTimers: Array<{ callback: () => void; delay: number }> = [];
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn((callback: () => void, delay: number) => {
                windowTimers.push({ callback, delay });
                return 0;
            })
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();
        const runSpy = vi.spyOn(VmMain.prototype, "run").mockResolvedValue("");

        ui.onWindowLoadContinue(core, "locoVmWorker.js");

        const editorOptions = uiMocks.editorOptions as EditorOptions[];
        const [basicEditor, compiledEditor] = uiMocks.editorInstances;
        const source = "10 PRINT 2";
        const expected = core.compileScript(source);
        const compileSpy = vi.spyOn(core, "compileScript");
        basicEditor.setValue(source);
        elements.compileButton.dispatchEvent.mockImplementation((event: Event) => {
            if (event.type === "click") {
                getEventListener(elements.compileButton, "click")(event);
            }
            return true;
        });

        editorOptions[0].onChange(false);
        await vi.advanceTimersByTimeAsync(799);
        expect(compileSpy).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(1);
        expect(elements.compileButton.disabled).toBe(true);
        const compileTimer = windowTimers.find(({ delay }) => delay === 1);
        expect(compileTimer).toBeDefined();
        compileTimer?.callback();

        expect(compileSpy).toHaveBeenCalledOnce();
        expect(compileSpy).toHaveBeenCalledWith(source);
        expect(compiledEditor.getValue()).toBe(expected.compiledScript);
        expect(elements.compileButton.disabled).toBe(false);

        editorOptions[1].onChange(true);
        await vi.advanceTimersByTimeAsync(0);
        await Promise.resolve();
        await Promise.resolve();

        expect(runSpy).toHaveBeenCalledOnce();
        expect(runSpy).toHaveBeenCalledWith(expected.compiledScript);
        expect(elements.executeButton.disabled).toBe(false);

        runSpy.mockClear();
        elements.autoExecuteInput.checked = false;
        compiledEditor.setValue("manually compiled code");
        editorOptions[1].onChange(true);
        await vi.advanceTimersByTimeAsync(0);
        await Promise.resolve();
        await Promise.resolve();
        expect(runSpy).not.toHaveBeenCalled();

        compileSpy.mockClear();
        elements.compileButton.dispatchEvent.mockClear();
        elements.autoCompileInput.checked = false;
        basicEditor.setValue("10 PRINT 3");
        editorOptions[0].onChange(false);
        await vi.advanceTimersByTimeAsync(800);
        expect(compileSpy).not.toHaveBeenCalled();
        expect(elements.compileButton.dispatchEvent).not.toHaveBeenCalled();
    });

    it("runs compiled code and restores controls after completion", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();
        const runSpy = vi.spyOn(VmMain.prototype, "run").mockResolvedValue("program output");

        ui.onWindowLoadContinue(core, "locoVmWorker.js");
        const compiledEditor = uiMocks.editorInstances[1];
        compiledEditor.setValue("compiled code");

        getEventListener(elements.executeButton, "click")(new Event("click"));

        expect(runSpy).toHaveBeenCalledWith("compiled code");
        expect(elements.executeButton.disabled).toBe(true);
        expect(elements.pauseButton.disabled).toBe(false);
        expect(elements.stopButton.disabled).toBe(false);

        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });

        expect(elements.outputText.innerHTML).toContain("program output");
        expect(elements.pauseButton.disabled).toBe(true);
        expect(elements.resumeButton.disabled).toBe(true);
        expect(elements.stopButton.disabled).toBe(true);
        expect(elements.convertButton.disabled).toBe(false);
        expect(elements.outputText.removeEventListener).toHaveBeenCalledWith(
            "keydown",
            expect.any(Function),
            false
        );
    });

    it("restores controls and logs an error when running compiled code rejects", async () => {
        const elements: Record<string, MockElement> = {};
        const documentMock = {
            getElementById: (id: string) => elements[id] ??= createElement(id),
            addEventListener: vi.fn<(type: string, listener: unknown, options?: unknown) => void>()
        };
        const windowMock = {
            document: documentMock,
            location: {
                search: "",
                href: "https://example.test/"
            },
            addEventListener: vi.fn<(type: string, listener: (event: PopStateEvent) => void, options?: unknown) => void>(),
            setTimeout: vi.fn(() => 0)
        };
        vi.stubGlobal("window", windowMock);
        const core = new Core(createConfig());
        const ui = new UI();
        const runError = new Error("worker failed");
        const runSpy = vi.spyOn(VmMain.prototype, "run").mockRejectedValue(runError);
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

        ui.onWindowLoadContinue(core, "locoVmWorker.js");
        uiMocks.editorInstances[1].setValue("compiled code");

        getEventListener(elements.executeButton, "click")(new Event("click"));

        expect(runSpy).toHaveBeenCalledWith("compiled code");
        expect(elements.executeButton.disabled).toBe(true);

        await vi.waitFor(() => {
            expect(errorSpy).toHaveBeenCalledWith(
                "UI: Failed to execute BASIC program",
                runError
            );
        });

        expect(elements.executeButton.disabled).toBe(false);
        expect(elements.pauseButton.disabled).toBe(true);
        expect(elements.resumeButton.disabled).toBe(true);
        expect(elements.stopButton.disabled).toBe(true);
        expect(elements.convertButton.disabled).toBe(false);
        expect(elements.outputText.removeEventListener).toHaveBeenCalledWith(
            "keydown",
            expect.any(Function),
            false
        );
    });
});
