import type { MessageFromWorker, MessageToWorker } from "./Interfaces";
import { basicErrors } from "./Constants";

export interface VmMessageHandlerCallbacks {
    onFlush(message: string, needCls?: boolean, hasGraphics?: boolean): void;
    onInput(prompt: string): Promise<string | null>;
    onGeolocation(): Promise<string>;
    onSpeak(message: string, pitch: number): Promise<void>;
}

export class VmMessageHandler {
    private readonly callbacks: VmMessageHandlerCallbacks;
    private readonly postMessage: (message: MessageToWorker) => void;
    private code = "";
    private finishedPromise?: Promise<string>;
    private finishedResolverFn?: ((msg: string) => void);

    constructor(callbacks: VmMessageHandlerCallbacks, postMessage: (message: MessageToWorker) => void) {
        this.callbacks = callbacks;
        this.postMessage = postMessage;
    }

    public setCode(code: string): void {
        this.code = code;
    }

    public getFinishedPromise(): Promise<string> | undefined {
        return this.finishedPromise;
    }

    public createFinishedPromise(): Promise<string> {
        if (this.finishedPromise) {
            console.error("createFinishedPromise: Already created");
            return this.finishedPromise;
        }
        this.finishedPromise = new Promise<string>((resolve) => {
            this.finishedResolverFn = resolve;
        });
        return this.finishedPromise;
    }

    public onResultResolved(message = "") {
        if (this.finishedResolverFn) {
            this.finishedResolverFn(message);
            this.finishedResolverFn = undefined;
            this.finishedPromise = undefined;
        }
    }

    private static describeError(stringToEval: string, lineno: number, colno: number): string {
        const lines = stringToEval.split("\n");
        const line = lines[lineno - 1];
        return `${line}\n${" ".repeat(colno - 1) + "^"}`;
    }

    public async handleMessage(data: MessageFromWorker): Promise<void> {
        switch (data.type) {
            case 'flush':
                this.callbacks.onFlush(data.message, data.needCls, data.hasGraphics);
                break;
            case 'geolocation': {
                let result = "";
                try {
                    result = await this.callbacks.onGeolocation();
                } catch (msg) {
                    console.warn(msg);
                    this.callbacks.onFlush(String(msg));
                    //this.postMessage({ type: 'stop' });
                }
                this.postMessage({ type: 'continue', result });
                break;
            }
            case 'input': {
                setTimeout(() => {
                    void this.callbacks.onInput(data.prompt).then((input) => {
                        this.postMessage({ type: 'input', input });
                    }).catch((error: unknown) => {
                        console.error("VmMessageHandler: Failed to get input", error);
                    });
                }, 50); // 50ms delay to allow UI update
                break;
            }
            case 'result':
                this.onResultResolved(data.result);
                break;
            case 'error':
                this.onResultResolved(data.code === undefined
                    ? data.message
                    : `${data.message}: ${basicErrors[data.code]}`);
                break;
            case 'stopped':
                this.onResultResolved("");
                break;
            case 'syntaxError': {
                const { lineno, colno, message } = data;
                this.onResultResolved(`Syntax error thrown at: Line ${String(lineno - 2)}, col: ${String(colno)}\n`
                    + VmMessageHandler.describeError(this.code, lineno - 2, colno) + "\n"
                    + message);
                break;
            }
            case 'speak': {
                try {
                    await this.callbacks.onSpeak(data.message, data.pitch);
                } catch (msg) {
                    console.log(msg);
                    //this.postMessage({ type: 'stop' });
                }
                this.postMessage({ type: 'continue', result: '' });
                break;
            }
            default:
                console.error("VmMessageHandler: Unknown message type:", data);
                break;
        }
    }
}
