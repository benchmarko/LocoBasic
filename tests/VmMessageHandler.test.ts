import { afterEach, describe, expect, it, vi } from "vitest";
import type { MessageFromWorker, MessageToWorker } from "../src/Interfaces";
import { VmMessageHandler, type VmMessageHandlerCallbacks } from "../src/VmMessageHandler";

function createHandler() {
    const callbacks = {
        onFlush: vi.fn<VmMessageHandlerCallbacks["onFlush"]>(),
        onInput: vi.fn<VmMessageHandlerCallbacks["onInput"]>().mockResolvedValue("accepted"),
        onGeolocation: vi.fn<VmMessageHandlerCallbacks["onGeolocation"]>().mockResolvedValue("45,90"),
        onSpeak: vi.fn<VmMessageHandlerCallbacks["onSpeak"]>().mockResolvedValue(undefined)
    } satisfies VmMessageHandlerCallbacks;
    const postMessage = vi.fn<(message: MessageToWorker) => void>();
    const handler = new VmMessageHandler(callbacks, postMessage);
    return { callbacks, handler, postMessage };
}

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("VmMessageHandler", () => {
    it("forwards flush messages to the callback", async () => {
        const { callbacks, handler } = createHandler();

        await handler.handleMessage({
            type: "flush",
            message: "output",
            needCls: true,
            hasGraphics: false
        });

        expect(callbacks.onFlush.mock.calls).toEqual([["output", true, false]]);
    });

    it("continues after a geolocation callback succeeds", async () => {
        const { callbacks, handler, postMessage } = createHandler();

        await handler.handleMessage({ type: "geolocation" });

        expect(callbacks.onGeolocation.mock.calls).toHaveLength(1);
        expect(postMessage).toHaveBeenCalledWith({ type: "continue", result: "45,90" });
    });

    it("reports geolocation callback errors and continues with an empty result", async () => {
        const { callbacks, handler, postMessage } = createHandler();
        const error = new Error("Permission denied");
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        callbacks.onGeolocation.mockRejectedValueOnce(error);

        await handler.handleMessage({ type: "geolocation" });

        expect(warnSpy).toHaveBeenCalledWith(error);
        expect(callbacks.onFlush.mock.calls).toContainEqual(["Error: Permission denied"]);
        expect(postMessage).toHaveBeenCalledWith({ type: "continue", result: "" });
    });

    it("delays input callbacks and posts their result", async () => {
        vi.useFakeTimers();
        const { callbacks, handler, postMessage } = createHandler();

        await handler.handleMessage({ type: "input", prompt: "Name?" });
        expect(callbacks.onInput.mock.calls).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(49);
        expect(callbacks.onInput.mock.calls).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(1);
        expect(callbacks.onInput.mock.calls).toEqual([["Name?"]]);
        expect(postMessage).toHaveBeenCalledWith({ type: "input", input: "accepted" });
    });

    it("logs input callback errors", async () => {
        vi.useFakeTimers();
        const { callbacks, handler, postMessage } = createHandler();
        const error = new Error("Input unavailable");
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        callbacks.onInput.mockRejectedValueOnce(error);

        await handler.handleMessage({ type: "input", prompt: "Name?" });
        await vi.advanceTimersByTimeAsync(50);

        expect(errorSpy).toHaveBeenCalledWith("VmMessageHandler: Failed to get input", error);
        expect(postMessage).not.toHaveBeenCalled();
    });

    it("resolves and clears a pending promise with a BASIC error message", async () => {
        const { handler } = createHandler();
        const finished = handler.createFinishedPromise();

        await handler.handleMessage({ type: "error", message: "Error: 11", code: 11 });

        await expect(finished).resolves.toBe("Error: 11: Division by zero");
        expect(handler.getFinishedPromise()).toBeUndefined();
    });

    it("passes through errors without a BASIC code and clears the result for a stopped program", async () => {
        const { handler } = createHandler();
        const failed = handler.createFinishedPromise();
        await handler.handleMessage({ type: "error", message: "Error: INFO: Input canceled" });
        await expect(failed).resolves.toBe("Error: INFO: Input canceled");

        const stopped = handler.createFinishedPromise();
        await handler.handleMessage({ type: "stopped" });
        await expect(stopped).resolves.toBe("");
    });

    it("formats syntax errors using the saved code", async () => {
        const { handler } = createHandler();
        handler.setCode("first line\nsecond line\nthird line\n");
        const finished = handler.createFinishedPromise();

        await handler.handleMessage({
            type: "syntaxError",
            lineno: 4,
            colno: 3,
            message: "Unexpected token"
        });

        await expect(finished).resolves.toBe(
            "Syntax error thrown at: Line 2, col: 3\nsecond line\n  ^\nUnexpected token"
        );
    });

    it("treats JSON-looking output as an ordinary result", async () => {
        const { handler } = createHandler();
        const finished = handler.createFinishedPromise();

        await handler.handleMessage({ type: "result", result: '{"lineno":4}' });

        await expect(finished).resolves.toBe('{"lineno":4}');
    });

    it("logs unknown worker messages", async () => {
        const { handler } = createHandler();
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const data = { type: "unknown" } as unknown as MessageFromWorker;

        await handler.handleMessage(data);

        expect(errorSpy).toHaveBeenCalledWith("VmMessageHandler: Unknown message type:", data);
    });

    it("continues after a speak callback succeeds or fails", async () => {
        const { callbacks, handler, postMessage } = createHandler();

        await handler.handleMessage({ type: "speak", message: "Hello", pitch: 1 });
        expect(callbacks.onSpeak.mock.calls).toEqual([["Hello", 1]]);
        expect(postMessage).toHaveBeenLastCalledWith({ type: "continue", result: "" });

        const error = new Error("Speech unavailable");
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
        callbacks.onSpeak.mockRejectedValueOnce(error);

        await handler.handleMessage({ type: "speak", message: "Again", pitch: 2 });
        expect(logSpy).toHaveBeenCalledWith(error);
        expect(postMessage).toHaveBeenLastCalledWith({ type: "continue", result: "" });
    });

    it("reuses a pending completion promise and resolves it only once", async () => {
        const { handler } = createHandler();
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

        handler.onResultResolved();
        expect(handler.getFinishedPromise()).toBeUndefined();

        const finished = handler.createFinishedPromise();
        expect(handler.createFinishedPromise()).toBe(finished);
        expect(errorSpy).toHaveBeenCalledWith("createFinishedPromise: Already created");

        handler.onResultResolved("done");
        handler.onResultResolved("ignored");
        await expect(finished).resolves.toBe("done");
        expect(handler.getFinishedPromise()).toBeUndefined();
    });
});
