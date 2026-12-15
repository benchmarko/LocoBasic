import type { BrowserWorkerThreadsType, MessageFromWorker, MessageToWorker, NodeWorkerThreadsType, VmApi, VmInstructionName } from "../Interfaces";

type NodeWorkerThreadsModuleType = Omit<NodeWorkerThreadsType, "parentPort"> & {
    parentPort: NodeWorkerThreadsType["parentPort"] | null;
};

declare function require(name: string): NodeWorkerThreadsModuleType;

type RecursiveArray<T> = T | RecursiveArray<T>[];
type RestoreMapType = Record<string, number>;
type MessageEventType = {
    data: MessageToWorker;
};

type TimerType = {
    fn: () => void;
    timeout: number;
    repeat: boolean;
    id: ReturnType<typeof setTimeout> | 0;
    time: number;
};

export const workerFn = (parentPort: NodeWorkerThreadsType["parentPort"] | BrowserWorkerThreadsType["parentPort"]): VmApi => {
    const isNodeParentPort = 'on' in parentPort;

    // The vm object will be passed to the worker's code as `_o`
    const vm = {
        _commaOpChar: "\u2192", // Unicode arrow right (Constants.CommaOpChar)
        _tabOpChar: "\u21d2", // Unicode double arrow right (Constants.TabOpChar)

        // Color codes for terminal (foreground). `\x1b[${code + add}m`, e.g. Navy: pen: "\x1b[34m" or paper: "\x1b[44m"
        _ansiColorCodes: [
            30, //  0 Black
            34, //  1 Blue
            94, //  2 Bright Blue
            31, //  3 Red
            35, //  4 Magenta (Purple?)
            35, //  5 Mauve ???
            91, //  6 Bright Red
            35, //  7 Purple
            95, //  8 Bright Magenta ?
            32, //  9 Green
            36, // 10 Cyan
            94, // 11 Sky Blue ?
            33, // 12 Yellow
            37, // 13 White
            94, // 14 Pastel Blue ?
            91, // 15 Orange ?
            95, // 16 Pink (Bright Magenta?)
            95, // 17 Pastel Magenta?
            92, // 18 Bright Green
            92, // 19 Sea Green
            96, // 20 Bright Cyan
            96, // 21 Lime ?
            92, // 22 Pastel Green (Bright Green)
            96, // 23 Pastel Cyan ?
            93, // 24 Bright Yellow
            93, // 25 Pastel Yellow
            37, // 26 Bright White
            37, // 27 White (same as 13)
            95, // 28 Bright Magenta (same as 8)
            93, // 29 Pastel Yellow (same as 25)
            34, // 30 Blue (same as 1)
            92 //  31 Sea Green (same as 19)
        ],
        _cpcColors: [ // browser
            "#000000", //  0 Black
            "#000080", //  1 Blue
            "#0000FF", //  2 Bright Blue
            "#800000", //  3 Red
            "#800080", //  4 Magenta
            "#8000FF", //  5 Mauve
            "#FF0000", //  6 Bright Red
            "#FF0080", //  7 Purple
            "#FF00FF", //  8 Bright Magenta
            "#008000", //  9 Green
            "#008080", // 10 Cyan
            "#0080FF", // 11 Sky Blue
            "#808000", // 12 Yellow
            "#808080", // 13 White
            "#8080FF", // 14 Pastel Blue
            "#FF8000", // 15 Orange
            "#FF8080", // 16 Pink
            "#FF80FF", // 17 Pastel Magenta
            "#00FF00", // 18 Bright Green
            "#00FF80", // 19 Sea Green
            "#00FFFF", // 20 Bright Cyan
            "#80FF00", // 21 Lime
            "#80FF80", // 22 Pastel Green
            "#80FFFF", // 23 Pastel Cyan
            "#FFFF00", // 24 Bright Yellow
            "#FFFF80", // 25 Pastel Yellow
            "#FFFFFF", // 26 Bright White
            "#808080", // 27 White (same as 13)
            "#FF00FF", // 28 Bright Magenta (same as 8)
            "#FFFF80", // 29 Pastel Yellow (same as 25)
            "#000080", // 30 Blue (same as 1)
            "#00FF80" //  31 Sea Green (same as 19)
        ],
        _cpcDefaultColorsForPens: [
            1, 24, 20, 6, 26, 0, 2, 8, 10, 12, 14, 16, 18, 22, 1, 16, 1
        ],
        _cpcStrokeWidthForMode: [4, 2, 1, 1],

        _frameTime: 50,

        _data: [] as (string | number)[],
        _dataPtr: 0,

        _graBackgroundColor: "",
        _graColorsForPens: [] as number[], // make sure to initialize with resetColorsForPens before usage
        _graCurrGraphicsPen: -1,
        _graCurrMode: 1,
        _graGraphicsBuffer: "",
        _graGraphicsPathBuffer: "",
        _graGraphicsX: 0,
        _graGraphicsY: 0,
        _graOutputGraphicsIndex: -1,
        _graOriginX: 0,
        _graOriginY: 0,
        _graLastEmittedX: 0,
        _graLastEmittedY: 0,

        _isTerminal: false, // output for terminal
        _keyBuffer: [] as string[], // buffered pressed keys
        _lastInkeyTime: 0,
        _needCls: false,
        _output: "",
        _paperSpanPos: -1,
        _paperValue: -1,
        _penSpanPos: -1,
        _penValue: -1,
        _pos: 0,
        _restoreMap: {} as RestoreMapType,
        _rsxPitch: 1,
        _startTime: Date.now(),
        _stopRequested: false,
        _pausePromise: undefined as Promise<void> | undefined,
        _pauseResolvedFn: undefined as ((value: string) => void) | undefined,
        _timerMap: {} as Partial<Record<number, TimerType>>,
        _vpos: 0,
        _zone: 13,

        _inputResolvedFn: null as ((value: string | null) => void) | null,
        _waitResolvedFn: null as ((value: string) => void) | null,

        convert2ControlCodes: (str: string): string => {
            let out = "";
            for (let i = 0; i < str.length; i += 1) {
                const code = str.charCodeAt(i);
                out += String.fromCharCode(code >= 0x0100 && code <= 0x011F ? code - 0x0100 : code);
            }
            return out;
        },

        deleteAllItems: (items: Record<string, unknown>): void => {
            Object.keys(items).forEach(key => delete items[key]); // eslint-disable-line @typescript-eslint/no-dynamic-delete
        },

        formatCommaOrTab: (str: string | undefined) => {
            str = String(str);
            if (str === vm._commaOpChar) {
                return " ".repeat(vm._zone - (vm._pos % vm._zone));
            } else if (str.charAt(0) === vm._tabOpChar) {
                const tabSize = Number(str.substring(1));
                if (isNaN(tabSize) || tabSize <= 0) {
                    return "";
                }
                const len = tabSize - 1 - vm._pos;
                return len >= 0 ? " ".repeat(len) : "\n" + " ".repeat(tabSize - 1);
            }
            return str;
        },

        formatNumber1: (arg: number) => {
            const value = String(arg);
            return arg >= 0 ? ` ${value} ` : `${value} `;
        },

        formatNumberArgs: (args: (string | number | undefined)[]) => args.map((arg) => (typeof arg === "number") ? vm.formatNumber1(arg) : arg),

        onMessageHandler: (data: MessageToWorker) => {
            switch (data.type) {
                case 'config':
                    vm._isTerminal = data.isTerminal;
                    if (!vm._graColorsForPens.length) {
                        vm.resetColorsForPens(); // make sure it is initialized
                    }
                    break;
                case 'continue':
                    vm.resolveWait(data.result);
                    break;

                case 'frameTime':
                    vm._frameTime = data.time;
                    break;

                case 'input':
                    vm.resolveInput(data.input);
                    break;

                case 'pause':
                    vm._pausePromise = new Promise<void>((resolve) => {
                        vm._pauseResolvedFn = () => {
                            resolve();
                        };
                    });
                    vm.pauseAllTimers();
                    break;

                case 'putKeys':
                    vm._keyBuffer.push(...data.keys.split(""));
                    break;

                case 'resume':
                    vm.resolvePause();
                    vm.resumeAllTimers();
                    break;

                case 'stop':
                    vm._stopRequested = true;
                    vm.resolveInput(null);
                    vm.remainAll();
                    vm.resolvePause();
                    break;
            }
        },

        postMessage: (message: MessageFromWorker) => {
            parentPort.postMessage(message);
        },

        resetAll: () => {
            vm._data.length = 0;
            vm._dataPtr = 0;
            vm._lastInkeyTime = 0;
            vm.resetColorsForPens();
            vm._graBackgroundColor = "";
            vm._keyBuffer.length = 0;
            vm.deleteAllItems(vm._restoreMap);
            vm._rsxPitch = 1;
            vm._startTime = Date.now();
            vm._stopRequested = false;
            vm.resolvePause();
            vm.remainAll();
            vm.cls();
        },

        resetColorsForPens: () => {
            vm._graColorsForPens.length = 0;
            vm._graColorsForPens.push(...vm._cpcDefaultColorsForPens);
        },

        resolveInput: (input: string | null): void => {
            if (vm._inputResolvedFn) {
                vm._inputResolvedFn(input);
                vm._inputResolvedFn = null;
            }
        },

        resolveWait: (result: string): void => {
            if (vm._waitResolvedFn) {
                vm._waitResolvedFn(result);
                vm._waitResolvedFn = null;
            }
        },

        resolvePause: (): void => {
            if (vm._pauseResolvedFn) {
                vm._pauseResolvedFn("");
                vm._pauseResolvedFn = undefined;
                vm._pausePromise = undefined;
            }
        },

        pauseTimer: (timer: number): void => {
            const timerObj = vm._timerMap[timer];
            if (timerObj) {
                clearTimeout(timerObj.id);
                timerObj.id = 0;
            }
        },

        pauseAllTimers: (): void => {
            for (const timer in vm._timerMap) {
                vm.pauseTimer(Number(timer));
            }
        },

        resumeTimer: (timer: number): void => {
            const timerObj = vm._timerMap[timer];
            if (timerObj) {
                timerObj.time = vm.time();
                timerObj.id = timerObj.repeat ? setInterval(() => {
                    timerObj.fn();
                }, timerObj.timeout) : setTimeout(() => {
                    timerObj.fn();
                }, timerObj.timeout);
            }
        },

        resumeAllTimers: (): void => {
            for (const timer in vm._timerMap) {
                vm.resumeTimer(Number(timer));
            }
        },

        createTimer: (timer: number, fn: () => void, timeout: number, repeat: boolean) => {
            vm.remain(timer);
            const timerObj: TimerType = {
                fn,
                timeout,
                repeat,
                id: 0,
                time: 0
            };
            vm._timerMap[timer] = timerObj;
            vm.resumeTimer(timer);
        },

        abs: (num: number) => Math.abs(num),

        after: (timeout: number, timer: number, fn: () => void) => {
            vm.createTimer(timer, () => {
                fn();
            }, timeout * 20, false);
        },

        asc: (str: string | undefined) => String(str).charCodeAt(0),

        atn: (num: number) => Math.atan(num),

        bin$: (num: number, pad: number = 0): string => num.toString(2).toUpperCase().padStart(pad, "0"),

        chr$: (num: number) => String.fromCharCode(num),

        cint: (num: number) => Math.round(num),

        clearInput: () => {
            vm._keyBuffer.length = 0;
        },

        cls: () => {
            // no property deps
            vm._graCurrGraphicsPen = -1;
            if ("_graGraphicsBuffer" in vm) {
                vm._graGraphicsBuffer = "";
            }
            if ("_graGraphicsPathBuffer" in vm) {
                vm._graGraphicsPathBuffer = "";
            }
            vm._graGraphicsX = 0;
            vm._graGraphicsY = 0;
            vm._graLastEmittedX = 0;
            vm._graLastEmittedY = 0;
            vm._graOutputGraphicsIndex = -1;
            vm._output = "";
            vm._paperSpanPos = -1;
            vm._paperValue = -1;
            vm._penSpanPos = -1;
            vm._penValue = -1;
            vm._pos = 0;
            vm._vpos = 0;
            vm._zone = 13;

            vm._needCls = true;
        },

        cos: (num: number) => Math.cos(num),

        creal: (num: number) => num,

        dec$: (num: number, format: string | undefined) => {
            format = String(format);
            const decimals = (format.split(".")[1] || "").length;
            const str = num.toFixed(decimals);
            const pad = " ".repeat(Math.max(0, format.length - str.length));
            const str2 = pad + str;
            return (str2.length > format.length ? "%" : "") + str2;
        },

        dim: (dims: number[], value: string | number = 0) => {
            const createRecursiveArray = (depth: number): RecursiveArray<string | number> => {
                const length = dims[depth] + 1;
                const array: RecursiveArray<string | number> = new Array(length);
                depth += 1;
                if (depth < dims.length) {
                    for (let i = 0; i < length; i += 1) {
                        array[i] = createRecursiveArray(depth);
                    }
                } else {
                    array.fill(value);
                }
                return array;
            };
            return createRecursiveArray(0);
        },

        dim1: (num: number, value: string | number = 0) => Array<string | number>(num + 1).fill(value),

        dim1i16: (num: number) => new Int16Array(num + 1),

        draw: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("L", x, y, pen);
        },

        drawr: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("l", x, y, pen);
        },

        end: () => {
            vm.flush();
        },

        escapeText: (str: string): string => str.replace(/&/g, "&amp;").replace(/</g, "&lt;"),

        every: (timeout: number, timer: number, fn: () => void) => {
            vm.createTimer(timer, () => {
                fn();
            }, timeout * 20, true);
        },

        exp: (num: number) => Math.exp(num),

        fix: (num: number) => Math.trunc(num),

        flush: () => {
            const textOutput = vm.handleTrailingNewline(vm.getFlushedText());
            const graphicsOutput = vm.handleTrailingNewline(vm.graGetFlushedGraphics());
            const outputGraphicsIndex = vm._graOutputGraphicsIndex;
            const hasGraphics = outputGraphicsIndex >= 0;
            const message = hasGraphics ? textOutput.substring(0, outputGraphicsIndex) + graphicsOutput + textOutput.substring(outputGraphicsIndex) : textOutput;
            if (message) {
                const hasGraphics = vm._graOutputGraphicsIndex >= 0;
                vm.postMessage({ type: 'flush', message, hasGraphics, needCls: vm._needCls });
                vm._needCls = false;
            }
        },

        frame: async () => {
            vm.flush();
            if (vm._pausePromise) {
                await vm._pausePromise;
            }
            // Check again after pause resolves in case stop was called
            if (vm._stopRequested) {
                throw new Error("INFO: Program stopped");
            }
            return new Promise<void>((resolve, reject) => {
                const timeoutId = setTimeout(() => {
                    // Final check before resolving in case stop was requested during timeout
                    if (vm._stopRequested) {
                        reject(new Error("INFO: Program stopped"));
                    } else {
                        resolve();
                    }
                }, Date.now() % vm._frameTime);
                // If stop is requested, clear the timeout immediately
                if (vm._stopRequested) {
                    clearTimeout(timeoutId);
                    reject(new Error("INFO: Program stopped"));
                }
            });
        },

        getAnsiColorCodeForPen: (pen: number) => {
            return vm._ansiColorCodes[vm._graColorsForPens[pen]];
        },

        getFlushedText: () => {
            const output = vm._output;
            vm._output = "";
            return output;
        },

        graAddGraphicsElement: (element: string): void => {
            vm.graSetOutputGraphicsIndex();
            vm.graFlushGraphicsPath(); // maybe a path is open
            vm._graGraphicsBuffer += element;
        },

        // type: M | m | P | p | L | l
        graDrawMovePlot: (type: string, x: number, y: number, pen?: number): void => {
            vm.graSetOutputGraphicsIndex();
            if (pen !== undefined) {
                vm.graphicsPen(pen);
            }
            x = Math.round(x);
            y = Math.round(y);

            if (!vm._graGraphicsPathBuffer.length && type !== "M" && type !== "P") { // path must start with an absolute move
                vm._graLastEmittedX = vm._graGraphicsX + vm._graOriginX;
                vm._graLastEmittedY = 399 - vm._graGraphicsY - vm._graOriginY;
                vm._graGraphicsPathBuffer += `M${String(vm._graLastEmittedX)} ${String(vm._graLastEmittedY)}`;
            }

            const isAbsolute = type === type.toUpperCase();
            if (isAbsolute) {
                vm._graGraphicsX = x;
                vm._graGraphicsY = y;
                x = vm._graGraphicsX + vm._graOriginX;
                y = 399 - vm._graGraphicsY - vm._graOriginY;
            } else {
                vm._graGraphicsX += x;
                vm._graGraphicsY += y;
                y = -y;
            }

            // Skip MOVE if we're already at this position (works regardless of preceding command type)
            if (type === "M" || type === "m") {
                let compareX = x;
                let compareY = y;
                if (!isAbsolute) {
                    // Convert relative to absolute screen coordinates
                    compareX = vm._graGraphicsX + vm._graOriginX;
                    compareY = 399 - vm._graGraphicsY - vm._graOriginY;
                }
                if (vm._graLastEmittedX === compareX && vm._graLastEmittedY === compareY) {
                    return;
                }
            }

            let svgPathCmd: string;
            if (type === "L" || type === "l") {
                // Optimize line commands to use H/V/h/v when applicable
                if (isAbsolute) {
                    // Absolute L command
                    if (y === vm._graLastEmittedY) {
                        svgPathCmd = `H${String(x)}`;  // Horizontal line to x
                    } else if (x === vm._graLastEmittedX) {
                        svgPathCmd = `V${String(y)}`;  // Vertical line to y
                    } else {
                        svgPathCmd = `${type}${String(x)} ${String(y)}`;  // Diagonal line
                    }
                } else {
                    // Relative l command
                    if (x === 0) {
                        svgPathCmd = `v${String(y)}`;  // Vertical line by y
                    } else if (y === 0) {
                        svgPathCmd = `h${String(x)}`;  // Horizontal line by x
                    } else {
                        svgPathCmd = `${type}${String(x)} ${String(y)}`;  // Diagonal line
                    }
                }
            } else if (type === "P" || type === "p") {
                // Plot command: draw 1x1 pixel square
                svgPathCmd = `${isAbsolute ? "M" : "m"}${String(x)} ${String(y)}h1v1h-1v-1`;
            } else {
                svgPathCmd = `${type}${String(x)} ${String(y)}`;
            }

            vm._graGraphicsPathBuffer += svgPathCmd;
            vm._graLastEmittedX = x;
            vm._graLastEmittedY = y;
        },

        graFlushGraphicsPath: (): void => {
            if (vm._graGraphicsPathBuffer.length) {
                const strokeStr = vm._graCurrGraphicsPen >= 0 ? `stroke="${vm.graGetRgbColorStringForPen(vm._graCurrGraphicsPen)}" ` : "";
                vm._graGraphicsBuffer += `<path ${strokeStr}d="${vm._graGraphicsPathBuffer}" />`;
                vm._graGraphicsPathBuffer = "";
            }
        },

        graGetFlushedGraphics: (): string => {
            vm.graFlushGraphicsPath();
            if (vm._graGraphicsBuffer.length) {
                const backgroundColorStr = vm._graBackgroundColor !== "" ? ` style="background-color:${vm._graBackgroundColor}"` : '';
                const strokeWidth = `${String(vm._cpcStrokeWidthForMode[vm._graCurrMode])}px`;
                const result = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 640 400" shape-rendering="optimizeSpeed" stroke="currentColor" stroke-width="${strokeWidth}"${backgroundColorStr}>\n${vm._graGraphicsBuffer}\n</svg>\n`;
                vm._graGraphicsBuffer = "";
                return result;
            }
            return "";
        },

        graGetRgbColorStringForPen: (pen: number): string => {
            return vm._cpcColors[vm._graColorsForPens[pen]];
        },

        graGetStrokeAndFillStr: (fill: number): string => {
            const currGraphicsPen = vm._graCurrGraphicsPen;
            const strokeStr = currGraphicsPen >= 0 ? ` stroke="${vm.graGetRgbColorStringForPen(currGraphicsPen)}"` : "";
            const fillStr = fill >= 0 ? ` fill="${vm.graGetRgbColorStringForPen(fill)}"` : "";
            return `${strokeStr}${fillStr}`;
        },

        graPrintGraphicsText: (text: string): void => {
            text = vm.escapeText(text);
            const yOffset = 16;
            const colorStyleStr = vm._graCurrGraphicsPen >= 0 ? `; color: ${vm.graGetRgbColorStringForPen(vm._graCurrGraphicsPen)}` : "";
            vm._graLastEmittedY = 399 - vm._graGraphicsY - vm._graOriginY;
            vm.graAddGraphicsElement(`<text x="${String(vm._graGraphicsX + vm._graOriginX)}" y="${String(vm._graLastEmittedY + yOffset)}" style="white-space: pre${colorStyleStr}">${text}</text>`);
            vm._graGraphicsX += text.length * 8; // assuming 8px width per character
            vm._graLastEmittedX = vm._graGraphicsX + vm._graOriginX;
        },

        graSetOutputGraphicsIndex: (): void => {
            if (vm._graOutputGraphicsIndex < 0) {
                vm._graOutputGraphicsIndex = vm._output.length;
            }
        },

        handleTrailingNewline: (str: string) => {
            return vm._isTerminal ? str.replace(/\n$/, "") : str;
        },

        graphicsPen: (num: number) => {
            if (num !== vm._graCurrGraphicsPen) {
                vm.graFlushGraphicsPath();
                vm._graCurrGraphicsPen = num;
            }
        },

        handleControlCodes: (str: string) => {
            return str.replace(/\t/g, " "); // replace tab by single space
        },

        hex$: (num: number, pad?: number) => num.toString(16).toUpperCase().padStart(pad || 0, "0"),

        ink: (num: number, col: number): void => {
            vm._graColorsForPens[num] = col;
            // we modify inks, so set default pens and papers
            if (vm._graCurrGraphicsPen < 0) {
                vm.graphicsPen(1);
            }
            if (num === 0) {
                vm._graBackgroundColor = vm.graGetRgbColorStringForPen(0);
            }
        },

        inkey$: async () => {
            if (vm._keyBuffer.length) {
                return vm._keyBuffer.shift() as string;
            }

            const oldInkeyTime = vm._lastInkeyTime;
            vm._lastInkeyTime = Date.now();
            const frameTimeMs = 1000 / 50; // 50 Hz => 20 ms (do we need to use frametime here?)
            if ((vm._lastInkeyTime - oldInkeyTime) < frameTimeMs) {
                await vm.frame();
            }
            return "";
        },

        input: async (prompt: string, types: string): Promise<(string | number)[]> => {
            const input = await vm.lineInput(prompt);
            const parts = input.split(',');
            if (parts.length < types.length) { // not enough parts
                parts.push(...Array<string>(types.length - parts.length).fill(""));
            }
            return parts.map((part, index) => {
                return types.charAt(index) === 'n' ? Number(part) : part;
            });
        },

        instr: (str: string | undefined, find: string | undefined, len?: number) => {
            return vm.convert2ControlCodes(String(str)).indexOf(vm.convert2ControlCodes(String(find)), len === undefined ? undefined : len - 1) + 1;
        },

        int: (num: number) => Math.floor(num),

        left$: (str: string | undefined, num: number) => String(str).slice(0, num),

        len: (str: string | undefined) => String(str).length,

        lineInput: async (prompt: string): Promise<string> => {
            const inputPromise = new Promise<string | null>((resolve) => {
                vm._inputResolvedFn = resolve;
            });
            await vm.frame();
            vm.postMessage({ type: 'input', prompt });

            const input = await inputPromise;
            if (input === null) {
                throw new Error("INFO: Input canceled");
            }
            return input;
        },

        log: (num: number) => Math.log(num),

        log10: (num: number) => Math.log10(num),

        lower$: (str: string | undefined) => String(str).toLowerCase(),

        max: (...nums: number[]) => Math.max.apply(null, nums),

        mid$: (str: string | undefined, pos: number, len?: number) => {
            const value = String(str);
            const start = pos - 1;
            const normalizedStart = Math.max(start < 0 ? value.length + start : start, 0);
            const end = len === undefined ? undefined : normalizedStart + Math.max(len, 0);
            return value.slice(normalizedStart, end);
        },

        mid$Assign: (s: string | undefined, start: number, newString: string | undefined, len?: number) => {
            s = String(s);
            newString = String(newString);
            start -= 1;
            len = Math.min(len ?? newString.length, newString.length, s.length - start);
            return s.substring(0, start) + newString.substring(0, len) + s.substring(start + len);
        },

        min: (...nums: number[]) => Math.min.apply(null, nums),

        mode: (num: number) => {
            vm._graCurrMode = num;
            vm._graOriginX = 0;
            vm._graOriginY = 0;
            vm.cls();
        },
        move: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("M", x, y, pen);
        },

        mover: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("m", x, y, pen);
        },

        origin: (x: number, y: number): void => {
            vm._graOriginX = x;
            vm._graOriginY = y;
            vm.move(0, 0); // move to new origin
        },

        paper: (n: number): void => {
            // Use a virtual stack to handle paper and pen spans
            if (n !== vm._paperValue) {
                vm._paperValue = n;
                if (vm._isTerminal) {
                    const backgroundAdd = 10;
                    const ansicolorCode = vm.getAnsiColorCodeForPen(n) + backgroundAdd;
                    vm._output += `\x1b[${String(ansicolorCode)}m`;
                    return;
                }

                // paper for browser: close open paper first
                if (vm._paperSpanPos >= 0) {
                    if (vm._penSpanPos > vm._paperSpanPos) { // if pen inside paper is open, close it
                        vm._output += "</span>";
                        vm._penSpanPos = -1;
                    }
                    vm._output += "</span>";
                    vm._paperSpanPos = -1;
                }

                // Open new paper span
                vm._paperSpanPos = vm._penSpanPos + 1;
                vm._output += `<span style="background-color: ${vm.graGetRgbColorStringForPen(n)}">`;

                // If pen was open before, reopen it inside
                if (vm._penValue >= 0 && vm._penSpanPos === -1) {
                    vm._penSpanPos = vm._paperSpanPos + 1;
                    vm._output += `<span style="color: ${vm.graGetRgbColorStringForPen(vm._penValue)}">`;
                }
            }
        },

        pen: (n: number): void => {
            if (n !== vm._penValue) {
                vm._penValue = n;
                if (vm._isTerminal) {
                    vm._output += `\x1b[${String(vm.getAnsiColorCodeForPen(n))}m`;
                    return;
                }

                // close open pen first
                if (vm._penSpanPos >= 0) {
                    if (vm._paperSpanPos > vm._penSpanPos) { // if paper inside pen is open, close it
                        vm._output += "</span>";
                        vm._paperSpanPos = -1;
                    }
                    vm._output += "</span>";
                    vm._penSpanPos = -1;
                }

                // Open new pen span
                vm._penSpanPos = vm._paperSpanPos + 1;
                vm._output += `<span style="color: ${vm.graGetRgbColorStringForPen(n)}">`;

                // If paper was open before, reopen it inside
                if (vm._paperValue >= 0 && vm._paperSpanPos === -1) {
                    vm._paperSpanPos = vm._penSpanPos + 1;
                    vm._output += `<span style="background-color: ${vm.graGetRgbColorStringForPen(vm._paperValue)}">`;
                }
            }
        },

        pi: Math.PI, // a constant!

        plot: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("P", x, y, pen);
        },

        plotr: (x: number, y: number, pen?: number) => {
            vm.graDrawMovePlot("p", x, y, pen);
        },

        pos: () => vm._pos + 1,

        print: (...args: (string | number | undefined)[]) => {
            vm.printText(vm.formatNumberArgs(args).join(""));
        },

        printTag: (...args: (string | number | undefined)[]) => {
            vm.graPrintGraphicsText(vm.formatNumberArgs(args).join(""));
        },

        printTab: (...args: (string | number | undefined)[]) => {
            const strArgs = vm.formatNumberArgs(args);
            for (const str of strArgs) {
                vm.printText(vm.formatCommaOrTab(str));
            }
        },
        printTabTag: (...args: (string | number | undefined)[]) => {
            const strArgs = vm.formatNumberArgs(args);
            vm.graPrintGraphicsText(strArgs.map(arg => vm.formatCommaOrTab(arg)).join(""));
            // For graphics output the text position does not change, so we can output all at once
        },
        printText: (text: string) => {
            text = vm.handleControlCodes(text);
            vm._output += vm._isTerminal ? text : vm.escapeText(text); // for node.js we do not need to escape (non-graphics) text
            const lines = text.split("\n");
            if (lines.length > 1) {
                vm._vpos += lines.length - 1;
                vm._pos = lines[lines.length - 1].length;
            } else {
                vm._pos += text.length;
            }
        },
        read: () => {
            if (vm._dataPtr < vm._data.length) {
                return vm._data[vm._dataPtr++];
            } else {
                throw new Error("4"); // 4: DATA exhausted
            }
        },
        remain: (timer: number) => {
            const timerObj = vm._timerMap[timer];
            let rtime = 0;
            if (timerObj !== undefined) {
                rtime = (timerObj.timeout / 20) - (vm.time() - timerObj.time) / 6;
                if (rtime < 0) {
                    rtime = 0;
                }
                clearTimeout(timerObj.id);
                delete vm._timerMap[timer]; // eslint-disable-line @typescript-eslint/no-dynamic-delete
            }
            return rtime;
        },
        remainAll: () => {
            for (const timer in vm._timerMap) {
                vm.remain(Number(timer));
            }
        },
        restore: (label: string) => {
            vm._dataPtr = vm._restoreMap[label];
        },
        right$: (str: string | undefined, num: number) => String(str).substring(String(str).length - num),

        rnd: () => Math.random(),

        round1: (num: number) => Math.round(num),

        round: (num: number, dec: number) => Math.round(num * Math.pow(10, dec)) / Math.pow(10, dec),

        rsxArc: (...args: number[]) => { // 9x number, number?
            const [x, y, rx, ry, rotx, long, sweep, endx, endy, fill] = args.map((p) => Math.round(p));
            const strokeAndFillStr = vm.graGetStrokeAndFillStr(fill);
            const svgPathCmd = `M${String(x)} ${String(399 - y)} A${String(rx)} ${String(ry)} ${String(rotx)} ${String(long)} ${String(sweep)} ${String(endx)} ${String(399 - endy)}`;
            vm.graAddGraphicsElement(`<path d="${svgPathCmd}"${strokeAndFillStr} />`);
        },

        rsxCircle: (...args: number[]) => { // 3x number, number?
            const [cx, cy, r, fill] = args.map((p) => Math.round(p));
            const strokeAndFillStr = vm.graGetStrokeAndFillStr(fill);
            vm.graAddGraphicsElement(`<circle cx="${String(cx)}" cy="${String(399 - cy)}" r="${String(r)}"${strokeAndFillStr} />`);
        },

        rsxDate: (...args: string[]) => { // string
            const date = new Date();
            const dayOfWeek = (date.getDay() + 1) % 7;
            const day = date.getDate();
            const month = date.getMonth() + 1;
            const year = date.getFullYear() % 100;
            const dateStr = `${String(dayOfWeek).padStart(2, '0')} ${String(day).padStart(2, '0')} ${String(month).padStart(2, '0')} ${String(year).padStart(2, '0')}`;
            args[0] = dateStr;
            return args;
        },

        rsxEllipse: (...args: number[]) => {
            const [cx, cy, rx, ry, fill] = args.map((p) => Math.round(p));
            const strokeAndFillStr = vm.graGetStrokeAndFillStr(fill);
            vm.graAddGraphicsElement(`<ellipse cx="${String(cx)}" cy="${String(399 - cy)}" rx="${String(rx)}" ry="${String(ry)}"${strokeAndFillStr} />`);
        },

        rsxGeolocation: (...args: (string | number)[]) => {
            const promise = new Promise<string>((resolve) => {
                vm._waitResolvedFn = resolve;
            }).then((str: string) => {
                if (str.startsWith("{")) {
                    const json: unknown = JSON.parse(str);
                    if (typeof json !== "object"
                        || json === null
                        || !("latitude" in json)
                        || typeof json.latitude !== "number"
                        || !("longitude" in json)
                        || typeof json.longitude !== "number") {
                        throw new Error("Invalid geolocation response from worker");
                    }
                    args[0] = json.latitude;
                    args[1] = json.longitude;
                    return args;
                }
                return args;
            });
            vm.postMessage({ type: 'geolocation' });
            return promise;
        },

        rsxPitch: (...args: number[]) => {
            vm._rsxPitch = args[0] / 10;
        },

        rsxPolygon: (...args: number[]) => {
            const fill = args.length % 2 ? args.pop() as number : -1;
            const points = args.map((p) => Math.round(p)).map((p, index) => index % 2 ? 399 - p : p);
            const strokeAndFillStr = vm.graGetStrokeAndFillStr(fill);
            vm.graAddGraphicsElement(`<polygon points="${String(points)}"${strokeAndFillStr} />`);
        },

        rsxRect: (...args: number[]) => { // 4x number, number?
            const [x1, y1, x2, y2, fill] = args.map((p) => Math.round(p));
            const x = Math.min(x1, x2);
            const y = Math.max(y1, y2);
            const width = Math.abs(x2 - x1);
            const height = Math.abs(y2 - y1);
            const strokeAndFillStr = vm.graGetStrokeAndFillStr(fill);
            vm.graAddGraphicsElement(`<rect x="${String(x)}" y="${String(399 - y)}" width="${String(width)}" height="${String(height)}"${strokeAndFillStr} />`);
        },

        rsxSay: (...args: string[]) => {
            const promise = new Promise<string>((resolve) => {
                vm._waitResolvedFn = resolve;
            });
            const message = args[0];
            vm.postMessage({ type: 'speak', message, pitch: vm._rsxPitch });
            return promise;
        },

        rsxTime: (...args: string[]) => { // string
            const date = new Date();
            const hours = date.getHours();
            const minutes = date.getMinutes();
            const seconds = date.getSeconds();
            const timeStr = `${String(hours).padStart(2, '0')} ${String(minutes).padStart(2, '0')} ${String(seconds).padStart(2, '0')}`;
            args[0] = timeStr;
            return args;
        },

        sgn: (num: number) => Math.sign(num),

        sin: (num: number) => Math.sin(num),

        space$: (num: number) => " ".repeat(num),

        spc: (num: number) => " ".repeat(num),

        sqr: (num: number) => Math.sqrt(num),

        stop: () => {
            vm.flush();
        },

        str$: (num: number) => num >= 0 ? ` ${String(num)}` : String(num),

        string$Num: (len: number, num: number) => String.fromCharCode(num).repeat(len),

        string$Str: (len: number, str: string | undefined) => String(str).repeat(len),

        tan: (num: number) => Math.tan(num),

        time: () => ((Date.now() - vm._startTime) * 3 / 10) | 0,

        toDeg: (num: number) => num * 180 / Math.PI,

        toRad: (num: number) => num * Math.PI / 180,

        usingOne(tok: string, arg: string | number): string {
            if (tok === "&") {
                return String(arg);
            }
            if (tok === "!") {
                return String(arg).charAt(0);
            }
            if (tok.startsWith("\\")) {
                const s = String(arg);
                return s.length >= tok.length ? s.substring(0, tok.length) : s + " ".repeat(tok.length - s.length);
            }
            return vm.dec$(Number(arg), tok);
        },

        using: (format: string | undefined, ...args: (string | number)[]) => {
            const parts = String(format).split(/(!|&|\\ *\\|#[#,]*\.?#*)/);
            const n = (parts.length - 1) >> 1;
            let out = "";
            if (n > 0) {
                for (let i = 0; i < args.length; i += 1) {
                    const ti = i % n;
                    if (ti === 0) {
                        out += parts[0];
                    }
                    out += vm.usingOne(parts[ti * 2 + 1], args[i]) + parts[ti * 2 + 2];
                }
            }
            return out;
        },

        unt: (num: number) => num,

        upper$: (str: string | undefined) => String(str).toUpperCase(),

        val1: (str: string) => Number(str),

        val: (str: string | undefined) => Number(String(str).replace("&x", "0b").replace("&", "0x")),

        vpos: () => vm._vpos + 1,

        write: (...args: (string | number | undefined)[]) => {
            const text = args.map((arg) => (typeof arg === "string") ? `"${arg}"` : String(arg)).join(",") + "\n";
            vm.printText(text);
        },
        writeTag: (...args: (string | number | undefined)[]) => {
            const text = args.map((arg) => (typeof arg === "string") ? `"${arg}"` : String(arg)).join(",") + "\n";
            vm.graPrintGraphicsText(text);
        },
        xpos: () => vm._graGraphicsX,

        ypos: () => vm._graGraphicsY,

        zone: (num: number) => {
            vm._zone = num;
        },
    };

    // Get the error event with line number from an synchronous, uncatched error.
    // It does not work for async functions with "unhandledrejection" event.
    const errorEventHandler = (event: Event) => {
        const errorEvent = event as ErrorEvent;
        errorEvent.preventDefault();
        const { lineno, colno, message } = errorEvent;
        vm.remainAll();
        if (message === "No Error: Parsing successful!") { // reported by some engines, not an error
            vm.postMessage({ type: 'result', result: "" });
        } else {
            vm.postMessage({ type: 'syntaxError', lineno, colno, message });
        }
    };

    const onRun = (code: string) => {
        vm.resetAll();

        if (!isNodeParentPort) { // not for node.js
            parentPort.addEventListener("error", errorEventHandler, { once: true } as EventListenerOptions);
        }
        // Intentionally compile generated BASIC into an async function bound to the VM API.
        // eslint-disable-next-line @typescript-eslint/no-implied-eval
        const fnScript = new Function("_o", `"use strict"; return (async () => { ${code} })();`) as (runtimeVm: typeof vm) => Promise<string | undefined>;
        if (!isNodeParentPort) {
            parentPort.removeEventListener("error", errorEventHandler);
        }

        const truncateOutput = (property: "_output" | "_graGraphicsPathBuffer" | "_graGraphicsBuffer") => {
            const maxLength = 16777216; // 2^24 (16 MB)
            if (vm[property].length > maxLength) { // more that 16 MB? (e.g. for string > 536870868: RangeError: Invalid string length)
                console.error(`Long output truncated from ${String(vm[property].length)} to ${String(maxLength)} characters (${property}).`);
                vm[property] = vm[property].substring(0, maxLength);
            }
        }

        const handleError = (err: unknown) => {
            vm.remainAll();
            const message = String(err);
            if (message.startsWith("Error: INFO:")) {
                console.log(message.replace("Error: ", ""));
            } else {
                console.warn(err instanceof Error ? err.stack : message);
            }

            truncateOutput("_output");
            truncateOutput("_graGraphicsPathBuffer");
            truncateOutput("_graGraphicsBuffer");

            vm.flush();
            if (message === "Error: INFO: Program stopped") {
                vm.postMessage({ type: 'stopped' });
            } else {
                const codeMatch = message.match(/^Error: (\d+)$/); // BASIC error number
                vm.postMessage({ type: 'error', message, code: codeMatch ? Number(codeMatch[1]) : undefined });
            }
        };

        const promise = fnScript(vm).then((result: string | undefined) => {
            vm.remainAll();
            vm.flush();
            result = result ?? "";
            vm.postMessage({ type: 'result', result });
        }).catch(handleError);

        // Handle unhandled rejections in case of race conditions
        if (isNodeParentPort) {
            promise.catch((err: unknown) => {
                console.error("Unhandled promise rejection in VmWorker:", err);
            });
        }
    }

    // this function must not be async to generate synchronous error
    const onMessageHandler = (data: MessageToWorker) => {
        if (data.type === 'run') {
            onRun(data.code);
        } else {
            vm.onMessageHandler(data);
        }
    };

    if (isNodeParentPort) {
        parentPort.on('message', onMessageHandler);
    } else {
        parentPort.addEventListener('message', (event: Event) => {
            const data = (event as unknown as MessageEventType).data;
            onMessageHandler(data);
        });
    }
    return (vm satisfies Record<VmInstructionName, unknown>) as unknown as VmApi;
};

if (typeof require !== "undefined") { // node.js worker environment
    (function callWithParentPort() {
        const { parentPort } = require('worker_threads');
        if (parentPort) { // is null in test environment
            workerFn(parentPort);
        }
    })();
} else if (typeof self !== "undefined" && typeof Window === "undefined") { // web worker environment
    workerFn(self);
}
