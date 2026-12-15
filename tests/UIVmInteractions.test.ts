import { afterEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { Core } from "../src/Core";
import type { ConfigType } from "../src/Interfaces";
import { UI } from "../src/UI/UI";

type MockEditorInstance = {
    getValue: () => string;
    getView: () => { state: EditorState };
    setDiagnostics: (diagnostics: unknown[]) => void;
    setValue: (value: string) => void;
    refresh: () => void;
};

const uiMocks = vi.hoisted(() => ({
    editorInstances: [] as MockEditorInstance[]
}));

vi.mock("../src/UI/Editor", () => ({
    Editor: vi.fn(function EditorMock() {
        let value = uiMocks.editorInstances.length === 0 ? "10 INPUT A$" : "compiled code";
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

type MockEventListener = (event: Event) => void;
type ListenerMock = ReturnType<typeof vi.fn<(type: string, listener: MockEventListener, options?: unknown) => void>>;

type MockElement = {
    tagName: string;
    type: string;
    checked: boolean;
    value: string;
    hidden: boolean;
    disabled: boolean;
    innerHTML: string;
    scrollHeight: number;
    scrollTop: number;
    childElementCount: number;
    addEventListener: ListenerMock;
    removeEventListener: ReturnType<typeof vi.fn>;
    dispatchEvent: ReturnType<typeof vi.fn>;
    focus: ReturnType<typeof vi.fn>;
    replaceChildren: ReturnType<typeof vi.fn>;
    querySelectorAll: ReturnType<typeof vi.fn>;
    appendChild: ReturnType<typeof vi.fn>;
};

type MockPromptInput = {
    type: string;
    className: string;
    value: string;
    selectionStart: number | null;
    selectionEnd: number | null;
    addEventListener: ListenerMock;
    focus: ReturnType<typeof vi.fn>;
    setRangeText: ReturnType<typeof vi.fn>;
    replaceWith: ReturnType<typeof vi.fn>;
};

type WorkerCommand = {
    type: string;
    input?: string | null;
    keys?: string;
    result?: string;
};

class FakeSpeechSynthesisUtterance {
    lang = "";
    voice?: SpeechSynthesisVoice;
    text = "";
    pitch = 1;
    onend: (() => void) | null = null;
    onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
}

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
        disabled: false,
        innerHTML: "",
        scrollHeight: 0,
        scrollTop: 0,
        childElementCount: 0,
        addEventListener: vi.fn<ListenerMock>(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(() => true),
        focus: vi.fn(),
        replaceChildren: vi.fn(),
        querySelectorAll: vi.fn(() => []),
        appendChild: vi.fn((child: unknown) => child)
    };
}

function getListener(element: { addEventListener: ListenerMock }, eventType: string): MockEventListener {
    const listener = element.addEventListener.mock.calls.find(([type]) => type === eventType)?.[1];
    if (!listener) {
        throw new Error(`Missing ${eventType} listener`);
    }
    return listener;
}

function createInputHarness(outputConsole = false, sendInputOnRun = true) {
    const elements: Record<string, MockElement> = {};
    const promptInputs: MockPromptInput[] = [];
    const workers: FakeWorker[] = [];
    const documentMock = {
        getElementById: (id: string) => elements[id] ??= createElement(id),
        addEventListener: vi.fn(),
        createElement: (tagName: string) => {
            if (tagName === "input") {
                const input: MockPromptInput = {
                    type: "",
                    className: "",
                    value: "",
                    selectionStart: 0,
                    selectionEnd: 0,
                    addEventListener: vi.fn<ListenerMock>(),
                    focus: vi.fn(),
                    setRangeText: vi.fn(),
                    replaceWith: vi.fn()
                };
                promptInputs.push(input);
                return input;
            }
            return { textContent: "" };
        },
        createTextNode: (textContent: string) => ({ textContent })
    };
    const windowMock = {
        document: documentMock,
        location: {
            protocol: "https:",
            search: "",
            href: "https://example.test/"
        },
        addEventListener: vi.fn(),
        setTimeout: vi.fn(() => 0)
    };

    class FakeWorker {
        onmessage: ((event: MessageEvent) => void) | null = null;
        readonly messages: WorkerCommand[] = [];
        terminated = false;

        constructor(_url: URL) {
            workers.push(this);
        }

        postMessage(message: WorkerCommand): void {
            this.messages.push(message);
            if (message.type === "run" && sendInputOnRun) {
                this.sendMessage({ type: "input", prompt: "Name?" });
            } else if (message.type === "stop" || message.type === "input") {
                this.sendMessage({ type: "result", result: "" });
            }
        }

        terminate(): void {
            this.terminated = true;
        }

        emitMessage(data: unknown): void {
            const event = new Event("message");
            Object.defineProperty(event, "data", { value: data });
            this.onmessage?.(event as MessageEvent);
        }

        private sendMessage(data: unknown): void {
            this.emitMessage(data);
        }
    }

    vi.stubGlobal("document", documentMock);
    vi.stubGlobal("window", windowMock);
    vi.stubGlobal("Worker", FakeWorker);

    const config = createConfig();
    config.outputConsole = outputConsole;
    const ui = new UI();
    ui.onWindowLoadContinue(new Core(config), "locoVmWorker.js");

    return { elements, promptInputs, workers, ui, documentMock, windowMock };
}

function createSpeechSynthesis(initialVoices: SpeechSynthesisVoice[] = []) {
    let voices = initialVoices;
    let voicesChangedListener: (() => void) | undefined;
    const utterances: FakeSpeechSynthesisUtterance[] = [];
    const speechSynthesis = {
        getVoices: vi.fn(() => voices),
        addEventListener: vi.fn((type: string, listener: () => void) => {
            if (type === "voiceschanged") {
                voicesChangedListener = listener;
            }
        }),
        speak: vi.fn((utterance: FakeSpeechSynthesisUtterance) => {
            utterances.push(utterance);
        }),
        cancel: vi.fn(() => {
            utterances[utterances.length - 1]?.onerror?.({ error: "canceled" } as SpeechSynthesisErrorEvent);
        })
    };

    return {
        speechSynthesis,
        utterances,
        setVoices(nextVoices: SpeechSynthesisVoice[]) {
            voices = nextVoices;
        },
        triggerVoicesChanged() {
            voicesChangedListener?.();
        }
    };
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    uiMocks.editorInstances.length = 0;
});

describe("UI VM interactions", () => {
    it("waits for interaction before speaking and continues after completion or error", async () => {
        const { elements, workers, documentMock, windowMock } = createInputHarness(false, false);
        const speechCalls: FakeSpeechSynthesisUtterance[] = [];

        const voice = { lang: "en-GB", name: "Daniel" } as SpeechSynthesisVoice;
        const speechSynthesis = {
            getVoices: vi.fn(() => [voice]),
            addEventListener: vi.fn(),
            speak: vi.fn((utterance: FakeSpeechSynthesisUtterance) => {
                speechCalls.push(utterance);
            }),
            cancel: vi.fn()
        };
        Object.assign(documentMock, { documentElement: { lang: "en" } });
        Object.assign(windowMock, { speechSynthesis });
        vi.stubGlobal("SpeechSynthesisUtterance", FakeSpeechSynthesisUtterance);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        });
        workers[0].emitMessage({ type: "speak", message: "Hello", pitch: 1.2 });

        await vi.waitFor(() => {
            expect(elements.startSpeechButton.hidden).toBe(true);
        });
        expect(speechSynthesis.getVoices).toHaveBeenCalledTimes(2);
        expect(speechSynthesis.speak).not.toHaveBeenCalled();

        getListener(elements.startSpeechButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(speechSynthesis.speak).toHaveBeenCalledOnce();
        });
        expect(speechCalls[0].lang).toBe("en");
        expect(speechCalls[0].voice).toBe(voice);
        expect(speechCalls[0].text).toBe("Hello");
        expect(speechCalls[0].pitch).toBe(1.2);
        speechCalls[0].onend?.();

        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "continue", result: "" });
        });

        workers[0].emitMessage({ type: "speak", message: "Again", pitch: 1 });
        await vi.waitFor(() => {
            expect(speechSynthesis.speak).toHaveBeenCalledTimes(2);
        });
        speechCalls[1].onerror?.({ error: "synthesis-failed" } as SpeechSynthesisErrorEvent);

        await vi.waitFor(() => {
            expect(workers[0].messages.filter(({ type }) => type === "continue")).toHaveLength(2);
        });
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ message: "Speech synthesis: synthesis-failed" }));

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("waits for voiceschanged when no voices are initially available", async () => {
        const { elements, workers, documentMock, windowMock } = createInputHarness(false, false);
        const voice = { lang: "en-GB", name: "Daniel" } as SpeechSynthesisVoice;
        const speech = createSpeechSynthesis();
        Object.assign(documentMock, { documentElement: { lang: "en" } });
        Object.assign(windowMock, { speechSynthesis: speech.speechSynthesis });
        vi.stubGlobal("SpeechSynthesisUtterance", FakeSpeechSynthesisUtterance);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        });
        workers[0].emitMessage({ type: "speak", message: "Delayed voice", pitch: 1 });

        await vi.waitFor(() => {
            expect(speech.speechSynthesis.addEventListener).toHaveBeenCalledWith(
                "voiceschanged",
                expect.any(Function),
                { once: true }
            );
        });
        expect(speech.speechSynthesis.speak).not.toHaveBeenCalled();
        expect(elements.startSpeechButton.hidden).toBe(false);

        speech.setVoices([voice]);
        speech.triggerVoicesChanged();

        await vi.waitFor(() => {
            expect(elements.startSpeechButton.hidden).toBe(true);
        });
        getListener(elements.startSpeechButton, "click")(new Event("click"));

        await vi.waitFor(() => {
            expect(speech.speechSynthesis.speak).toHaveBeenCalledOnce();
        });
        expect(speech.utterances[0].voice).toBe(voice);
        speech.utterances[0].onend?.();
        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "continue", result: "" });
        });
        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("cancels active speech when Stop is clicked", async () => {
        const { elements, workers, documentMock, windowMock } = createInputHarness(false, false);
        const voice = { lang: "en-GB", name: "Daniel" } as SpeechSynthesisVoice;
        const speech = createSpeechSynthesis([voice]);
        Object.assign(documentMock, { documentElement: { lang: "en" } });
        Object.assign(windowMock, { speechSynthesis: speech.speechSynthesis });
        vi.stubGlobal("SpeechSynthesisUtterance", FakeSpeechSynthesisUtterance);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        });
        workers[0].emitMessage({ type: "speak", message: "Cancel me", pitch: 1 });
        await vi.waitFor(() => {
            expect(elements.startSpeechButton.hidden).toBe(true);
        });
        getListener(elements.startSpeechButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(speech.speechSynthesis.speak).toHaveBeenCalledOnce();
        });

        getListener(elements.stopButton, "click")(new Event("click"));

        expect(speech.speechSynthesis.cancel).toHaveBeenCalledOnce();
        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "continue", result: "" });
            expect(elements.executeButton.disabled).toBe(false);
        });
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ message: "Speech synthesis: canceled" }));
    });

    it("returns successful geolocation results to the VM as JSON", async () => {
        const { elements, workers } = createInputHarness(false, false);
        let successCallback: PositionCallback | undefined;
        const getCurrentPosition = vi.fn((
            success: PositionCallback,
            _error: (error: GeolocationPositionError) => void,
            _options: PositionOptions
        ) => {
            successCallback = success;
        });
        vi.stubGlobal("navigator", {
            geolocation: { getCurrentPosition }
        });

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        });
        workers[0].emitMessage({ type: "geolocation" });

        expect(getCurrentPosition).toHaveBeenCalledWith(
            expect.any(Function),
            expect.any(Function),
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        expect(successCallback).toBeDefined();
        successCallback?.({
            coords: { latitude: 51.5, longitude: -0.12 }
        } as GeolocationPosition);

        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({
                type: "continue",
                result: '{"latitude":51.5,"longitude":-0.12}'
            });
        });

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("reports geolocation errors and resumes the VM with an empty result", async () => {
        const { elements, workers } = createInputHarness(false, false);
        let errorCallback: ((error: GeolocationPositionError) => void) | undefined;
        const getCurrentPosition = vi.fn((
            _success: PositionCallback,
            error: (error: GeolocationPositionError) => void
        ) => {
            errorCallback = error;
        });
        vi.stubGlobal("navigator", {
            geolocation: { getCurrentPosition }
        });
        const warningSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        });
        workers[0].emitMessage({ type: "geolocation" });

        errorCallback?.({ code: 1, message: "permission denied" } as GeolocationPositionError);

        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "continue", result: "" });
        });
        expect(warningSpy).toHaveBeenCalledWith(
            expect.objectContaining({ message: "ERROR: Geolocation error (1): permission denied" })
        );
        expect(elements.outputText.innerHTML).toContain("ERROR: Geolocation error (1): permission denied");

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("enables SVG export for graphics output and disables it when output is cleared", async () => {
        const { elements, promptInputs, workers } = createInputHarness();
        elements.outputText.scrollHeight = 120;

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        elements.outputText.scrollTop = 0;
        workers[0].emitMessage({ type: "flush", message: "<svg></svg>", hasGraphics: true });

        expect(elements.outputText.innerHTML).toBe("<svg></svg>");
        expect(elements.exportSvgButton.disabled).toBe(false);
        expect(elements.outputText.scrollTop).toBe(0);

        workers[0].emitMessage({ type: "flush", message: "", needCls: true });

        expect(elements.outputText.innerHTML).toBe("");
        expect(elements.exportSvgButton.disabled).toBe(true);
        expect(elements.outputText.scrollTop).toBe(120);

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("maps output keyboard keys to the VM and leaves Ctrl shortcuts alone", async () => {
        const { elements, workers } = createInputHarness(false, false);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(workers[0]?.messages).toContainEqual(expect.objectContaining({ type: "run" }));
        }, { interval: 1 });

        const arrowPreventDefault = vi.fn();
        const arrowEvent = Object.assign(new Event("keydown"), {
            key: "ArrowUp",
            code: "ArrowUp",
            ctrlKey: false,
            shiftKey: false,
            preventDefault: arrowPreventDefault
        });
        getListener(elements.outputText, "keydown")(arrowEvent);

        expect(workers[0].messages).toContainEqual({ type: "putKeys", keys: "\xf0" });
        expect(arrowPreventDefault).toHaveBeenCalledOnce();

        const shortcutPreventDefault = vi.fn();
        const shortcutEvent = Object.assign(new Event("keydown"), {
            key: "c",
            code: "KeyC",
            ctrlKey: true,
            shiftKey: false,
            preventDefault: shortcutPreventDefault
        });
        getListener(elements.outputText, "keydown")(shortcutEvent);

        expect(workers[0].messages).not.toContainEqual({ type: "putKeys", keys: "c" });
        expect(shortcutPreventDefault).not.toHaveBeenCalled();

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("writes VM output to the output area when console mode is disabled", async () => {
        const { elements, promptInputs, workers } = createInputHarness();

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        workers[0].emitMessage({ type: "flush", message: "standard output" });

        expect(elements.outputText.innerHTML).toContain("standard output");
        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("routes VM output to the browser console and clears it when requested", async () => {
        const { elements, promptInputs, workers } = createInputHarness(true);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
        const clearSpy = vi.spyOn(console, "clear").mockImplementation(() => undefined);

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        workers[0].emitMessage({ type: "flush", message: "console output", needCls: true });

        expect(clearSpy).toHaveBeenCalledOnce();
        expect(logSpy).toHaveBeenCalledWith("console output");
        expect(elements.outputText.innerHTML).not.toContain("console output");
        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("does not execute compiled errors and escapes them in the output", () => {
        const { elements, workers } = createInputHarness();
        uiMocks.editorInstances[1].setValue("ERROR: <script>&");

        getListener(elements.executeButton, "click")(new Event("click"));

        expect(workers).toHaveLength(0);
        expect(elements.outputText.innerHTML).toBe("ERROR: &lt;script>&amp;");
        expect(elements.stopButton.disabled).toBe(false);
    });

    it("submits input on Enter and resumes the worker", async () => {
        const { elements, promptInputs, workers } = createInputHarness();

        getListener(elements.executeButton, "click")(new Event("click"));

        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });
        const input = promptInputs[0];
        input.value = "Ada";
        const stopPropagation = vi.fn();
        const preventDefault = vi.fn();
        const keyEvent = Object.assign(new Event("keypress"), {
            key: "Enter",
            stopPropagation,
            preventDefault
        });
        getListener(input, "keypress")(keyEvent);

        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "input", input: "Ada" });
        });

        expect(stopPropagation).toHaveBeenCalledOnce();
        expect(preventDefault).toHaveBeenCalledOnce();
        expect(input.replaceWith).toHaveBeenCalledWith({ textContent: "Ada\n" });
        expect(elements.exampleSelect.focus).toHaveBeenCalledOnce();
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("cancels a pending input with Stop and sends null to the worker", async () => {
        const { elements, promptInputs, workers } = createInputHarness();

        getListener(elements.executeButton, "click")(new Event("click"));

        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        getListener(elements.stopButton, "click")(new Event("click"));

        await vi.waitFor(() => {
            expect(workers[0].messages).toContainEqual({ type: "input", input: null });
        });

        expect(workers[0].messages).toContainEqual({ type: "stop" });
        expect(promptInputs[0].replaceWith).toHaveBeenCalledWith({ textContent: "\n" });
        expect(elements.exampleSelect.focus).toHaveBeenCalledOnce();
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("delegates Pause and Resume while keeping the running controls in sync", async () => {
        const { elements, workers, promptInputs } = createInputHarness();

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        getListener(elements.pauseButton, "click")(new Event("click"));
        expect(workers[0].messages).toContainEqual({ type: "pause" });
        expect(elements.pauseButton.disabled).toBe(true);
        expect(elements.resumeButton.disabled).toBe(false);

        getListener(elements.resumeButton, "click")(new Event("click"));
        expect(workers[0].messages).toContainEqual({ type: "resume" });
        expect(elements.pauseButton.disabled).toBe(false);
        expect(elements.resumeButton.disabled).toBe(true);

        getListener(elements.stopButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });

    it("resets the worker, cancels pending input, and restores the frame rate", async () => {
        const { elements, promptInputs, workers } = createInputHarness();

        getListener(elements.executeButton, "click")(new Event("click"));
        await vi.waitFor(() => {
            expect(promptInputs).toHaveLength(1);
        });

        elements.frameInput.value = "25";
        getListener(elements.resetButton, "click")(new Event("click"));

        expect(workers[0].terminated).toBe(true);
        expect(promptInputs[0].replaceWith).toHaveBeenCalledWith({ textContent: "\n" });
        expect(elements.frameInput.value).toBe("50");
        expect(elements.frameInput.dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "change" }));
        await vi.waitFor(() => {
            expect(elements.executeButton.disabled).toBe(false);
        });
    });
});
