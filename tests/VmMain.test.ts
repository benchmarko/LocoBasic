import { afterEach, describe, expect, it, vi } from "vitest";
import type { MessageFromWorker, MessageToWorker } from "../src/Interfaces";
import { VmMain } from "../src/UI/VmMain";
import type { VmMessageHandlerCallbacks } from "../src/VmMessageHandler";

function createWorker() {
    const worker = {
        onmessage: null as ((event: MessageEvent) => void) | null,
        postMessage: vi.fn<(message: MessageToWorker) => void>(),
        terminate: vi.fn<() => void>()
    };

    return {
        worker,
        createWebWorker: vi.fn<() => Promise<Worker>>().mockResolvedValue(worker as unknown as Worker),
        emitMessage: (data: MessageFromWorker) => {
            if (!worker.onmessage) {
                throw new Error("Worker message listener has not been registered");
            }
            worker.onmessage({ data } as MessageEvent);
        }
    };
}

function createCallbacks() {
    return {
        onFlush: vi.fn<VmMessageHandlerCallbacks["onFlush"]>(),
        onInput: vi.fn<VmMessageHandlerCallbacks["onInput"]>().mockResolvedValue(null),
        onGeolocation: vi.fn<VmMessageHandlerCallbacks["onGeolocation"]>().mockResolvedValue(""),
        onSpeak: vi.fn<VmMessageHandlerCallbacks["onSpeak"]>().mockResolvedValue(undefined)
    } satisfies VmMessageHandlerCallbacks;
}

function stubWindow() {
    const addEventListener = vi.fn<(
        type: string,
        listener: (event?: Event) => void,
        options?: AddEventListenerOptions
    ) => void>();
    vi.stubGlobal("window", { addEventListener });
    return addEventListener;
}

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("VmMain", () => {
    it("creates a worker lazily, forwards controls, and terminates on unload", async () => {
        const addEventListener = stubWindow();
        const { worker, createWebWorker, emitMessage } = createWorker();
        const vmMain = new VmMain(createCallbacks(), createWebWorker);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

        expect(addEventListener.mock.calls).toEqual([
            ["beforeunload", expect.any(Function), { once: true }]
        ]);
        vmMain.reset();
        await expect(vmMain.waitForFinish(0)).resolves.toBe("Not running");
        vmMain.frameTime(16);
        vmMain.putKeys("A");
        expect(createWebWorker).not.toHaveBeenCalled();

        const run = vmMain.run("PRINT 1");
        await vi.waitFor(() => {
            expect(worker.postMessage.mock.calls).toContainEqual([{ type: "run", code: "PRINT 1\n" }]);
        });
        expect(vmMain.isRunning()).toBe(true);

        vmMain.frameTime(32);
        vmMain.stop();
        vmMain.pause();
        vmMain.resume();
        vmMain.putKeys("B");
        expect(worker.postMessage.mock.calls).toEqual([
            [{ type: "run", code: "PRINT 1\n" }],
            [{ type: "frameTime", time: 32 }],
            [{ type: "stop" }],
            [{ type: "pause" }],
            [{ type: "resume" }],
            [{ type: "putKeys", keys: "B" }]
        ]);
        expect(logSpy.mock.calls).toEqual([
            ["stop: Stop requested."],
            ["pause: Pause requested."],
            ["resume: Resume requested."]
        ]);

        emitMessage({ type: "result", result: "finished" });
        await expect(run).resolves.toBe("finished");
        expect(vmMain.isRunning()).toBe(false);

        const secondRun = vmMain.run("PRINT 2\n");
        await vi.waitFor(() => {
            expect(worker.postMessage.mock.calls).toContainEqual([{ type: "run", code: "PRINT 2\n" }]);
        });
        expect(createWebWorker).toHaveBeenCalledOnce();
        emitMessage({ type: "geolocation" });
        await vi.waitFor(() => {
            expect(worker.postMessage.mock.calls).toContainEqual([{ type: "continue", result: "" }]);
        });
        emitMessage({ type: "result", result: "finished again" });
        await expect(secondRun).resolves.toBe("finished again");

        const beforeUnload = addEventListener.mock.calls[0][1];
        beforeUnload();
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it("resolves waitForFinish with the worker result and clears its timeout", async () => {
        vi.useFakeTimers();
        stubWindow();
        const { worker, createWebWorker, emitMessage } = createWorker();
        const vmMain = new VmMain(createCallbacks(), createWebWorker);
        const run = vmMain.run("PRINT 1");

        await Promise.resolve();
        await Promise.resolve();
        const waiting = vmMain.waitForFinish(100);
        emitMessage({ type: "result", result: "finished" });

        await expect(waiting).resolves.toBe("finished");
        await expect(run).resolves.toBe("finished");
        await vi.advanceTimersByTimeAsync(100);
        expect(worker.terminate).not.toHaveBeenCalled();
    });

    it("reports a timeout and terminates a still-running worker", async () => {
        vi.useFakeTimers();
        stubWindow();
        const { worker, createWebWorker } = createWorker();
        const vmMain = new VmMain(createCallbacks(), createWebWorker);
        const run = vmMain.run("PRINT 1");

        await Promise.resolve();
        await Promise.resolve();
        const waiting = vmMain.waitForFinish(100);
        await vi.advanceTimersByTimeAsync(100);

        await expect(waiting).resolves.toBe("timeout");
        await expect(run).resolves.toBe("terminated.");
        expect(worker.terminate).toHaveBeenCalledOnce();
    });

    it("logs errors while handling worker messages and allows reset to resolve the run", async () => {
        stubWindow();
        const { worker, createWebWorker, emitMessage } = createWorker();
        const callbacks = createCallbacks();
        const handlerError = new Error("Flush failed");
        callbacks.onFlush.mockImplementation(() => {
            throw handlerError;
        });
        const vmMain = new VmMain(callbacks, createWebWorker);
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const run = vmMain.run("PRINT 1");

        await vi.waitFor(() => {
            expect(worker.postMessage.mock.calls).toContainEqual([{ type: "run", code: "PRINT 1\n" }]);
        });
        emitMessage({ type: "flush", message: "output", hasGraphics: false });
        await vi.waitFor(() => {
            expect(errorSpy.mock.calls).toHaveLength(1);
        });

        expect(errorSpy).toHaveBeenCalledWith("VmMain: Failed to handle worker message", handlerError);
        vmMain.reset();
        await expect(run).resolves.toBe("terminated.");
        expect(worker.terminate).toHaveBeenCalledOnce();
    });
});
