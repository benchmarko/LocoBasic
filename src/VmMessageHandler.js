import { basicErrors } from "./Constants";
export class VmMessageHandler {
    constructor(callbacks, postMessage) {
        this.code = "";
        this.callbacks = callbacks;
        this.postMessage = postMessage;
    }
    setCode(code) {
        this.code = code;
    }
    getFinishedPromise() {
        return this.finishedPromise;
    }
    createFinishedPromise() {
        if (this.finishedPromise) {
            console.error("createFinishedPromise: Already created");
            return this.finishedPromise;
        }
        this.finishedPromise = new Promise((resolve) => {
            this.finishedResolverFn = resolve;
        });
        return this.finishedPromise;
    }
    onResultResolved(message = "") {
        if (this.finishedResolverFn) {
            this.finishedResolverFn(message);
            this.finishedResolverFn = undefined;
            this.finishedPromise = undefined;
        }
    }
    static describeError(stringToEval, lineno, colno) {
        const lines = stringToEval.split("\n");
        const line = lines[lineno - 1];
        return `${line}\n${" ".repeat(colno - 1) + "^"}`;
    }
    async handleMessage(data) {
        switch (data.type) {
            case 'flush':
                this.callbacks.onFlush(data.message, data.needCls, data.hasGraphics);
                break;
            case 'geolocation': {
                let result = "";
                try {
                    result = await this.callbacks.onGeolocation();
                }
                catch (msg) {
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
                    }).catch((error) => {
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
                }
                catch (msg) {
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
//# sourceMappingURL=VmMessageHandler.js.map