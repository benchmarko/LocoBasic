import { describe, expect, it, vi } from "vitest";
import type { MessageFromWorker, NodeWorkerType } from "../src/Interfaces";
import { NodeVmMain } from "../src/NodeVmMain";
import type { VmMessageHandlerCallbacks } from "../src/VmMessageHandler";

function createWorker() {
    let messageListener: ((data: MessageFromWorker) => void) | undefined;
    const worker = {
        on: vi.fn<NodeWorkerType["on"]>((_event, listener) => {
            messageListener = listener;
        }),
        postMessage: vi.fn<NodeWorkerType["postMessage"]>(),
        terminate: vi.fn<NodeWorkerType["terminate"]>()
    } satisfies NodeWorkerType;

    return {
        worker,
        emitMessage: (data: MessageFromWorker) => {
            if (!messageListener) {
                throw new Error("Worker message listener has not been registered");
            }
            messageListener(data);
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

describe("NodeVmMain", () => {
    it("creates a worker lazily, appends a newline, and reuses it", async () => {
        const { worker, emitMessage } = createWorker();
        const createNodeWorker = vi.fn<() => NodeWorkerType>().mockReturnValue(worker);
        const nodeVmMain = new NodeVmMain(createCallbacks(), createNodeWorker);

        nodeVmMain.reset();
        nodeVmMain.frameTime(16);
        nodeVmMain.putKeys("A");
        expect(worker.postMessage.mock.calls).toHaveLength(0);
        expect(createNodeWorker.mock.calls).toHaveLength(0);

        const firstRun = nodeVmMain.run("PRINT 1");
        expect(createNodeWorker.mock.calls).toHaveLength(1);
        expect(worker.on.mock.calls).toHaveLength(1);
        expect(worker.on.mock.calls[0][0]).toBe("message");
        expect(worker.postMessage.mock.calls).toEqual([
            [{ type: "config", isTerminal: true }],
            [{ type: "run", code: "PRINT 1\n" }]
        ]);

        emitMessage({ type: "result", result: "" });
        await expect(firstRun).resolves.toBe("");

        const secondRun = nodeVmMain.run("PRINT 2\n");
        expect(createNodeWorker.mock.calls).toHaveLength(1);
        expect(worker.postMessage.mock.calls[2]).toEqual([{ type: "run", code: "PRINT 2\n" }]);

        emitMessage({ type: "result", result: "" });
        await expect(secondRun).resolves.toBe("");
    });

    it("forwards asynchronous callback responses to the worker", async () => {
        const { worker, emitMessage } = createWorker();
        const callbacks = createCallbacks();
        callbacks.onGeolocation.mockResolvedValue("45,90");
        const nodeVmMain = new NodeVmMain(callbacks, () => worker);
        const run = nodeVmMain.run("PRINT 1");

        emitMessage({ type: "geolocation" });
        await vi.waitFor(() => {
            expect(worker.postMessage.mock.calls).toContainEqual([
                { type: "continue", result: "45,90" }
            ]);
        });

        emitMessage({ type: "result", result: "" });
        await expect(run).resolves.toBe("");
    });

    it("forwards controls and reset terminates the worker and resolves a pending run", async () => {
        const first = createWorker();
        const second = createWorker();
        const createNodeWorker = vi.fn<() => NodeWorkerType>()
            .mockReturnValueOnce(first.worker)
            .mockReturnValueOnce(second.worker);
        const nodeVmMain = new NodeVmMain(createCallbacks(), createNodeWorker);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

        const pendingRun = nodeVmMain.run("PRINT 1");
        nodeVmMain.frameTime(32);
        nodeVmMain.stop();
        nodeVmMain.putKeys("B");

        expect(first.worker.postMessage.mock.calls.slice(2)).toEqual([
            [{ type: "frameTime", time: 32 }],
            [{ type: "stop" }],
            [{ type: "putKeys", keys: "B" }]
        ]);
        expect(logSpy.mock.calls).toEqual([["stop: Stop requested."]]);

        nodeVmMain.reset();
        await expect(pendingRun).resolves.toBe("terminated.");
        expect(first.worker.terminate.mock.calls).toHaveLength(1);

        const nextRun = nodeVmMain.run("PRINT 2");
        expect(createNodeWorker.mock.calls).toHaveLength(2);
        second.emitMessage({ type: "result", result: "" });
        await expect(nextRun).resolves.toBe("");
    });

    it("logs errors while handling worker messages", async () => {
        const { worker, emitMessage } = createWorker();
        const callbacks = createCallbacks();
        const handlerError = new Error("Flush failed");
        callbacks.onFlush.mockImplementation(() => {
            throw handlerError;
        });
        const nodeVmMain = new NodeVmMain(callbacks, () => worker);
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const pendingRun = nodeVmMain.run("PRINT 1");

        emitMessage({ type: "flush", message: "output", hasGraphics: false });
        await vi.waitFor(() => {
            expect(errorSpy.mock.calls).toHaveLength(1);
        });

        expect(errorSpy).toHaveBeenCalledWith("NodeVmMain: Failed to handle worker message", handlerError);
        nodeVmMain.reset();
        await expect(pendingRun).resolves.toBe("terminated.");
    });
});
