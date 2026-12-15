import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Core } from "../src/Core";
import type { ConfigType, ICore } from "../src/Interfaces";
import { NodeParts } from "../src/NodeParts";

function createConfig(): ConfigType {
    return {
        action: "compile,run",
        autoCompile: false,
        autoExecute: false,
        databaseDirs: "examples",
        database: "examples",
        debounceCompile: 0,
        debounceExecute: 0,
        debug: 0,
        syntax: "loco20",
        example: "default",
        implementation: "",
        exampleFilter: "",
        fileName: "",
        input: "",
        standaloneTerminal: false,
        showBasic: false,
        showCompiled: false,
        showOutput: false,
        outputConsole: false
    };
}

function createCore(config: ConfigType, overrides: Partial<ICore> = {}): ICore {
    return {
        getConfigMap: () => config,
        parseArgs: () => undefined,
        ...overrides
    } as unknown as ICore;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("NodeParts.nodeMain", () => {
    it("prints CLI help when no input source is selected", async () => {
        const config = createConfig();
        const core = createCore(config);
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

        await new NodeParts().nodeMain(core, "locoVmWorker.js");

        expect(config.example).toBe("");
        expect(config.standaloneTerminal).toBe(true);
        expect(logSpy.mock.calls).toHaveLength(1);
        expect(logSpy.mock.calls[0][0]).toContain("Usage:");
    });

    it("reports an unknown database without trying to load examples", async () => {
        const config = createConfig();
        config.database = "missing";
        const core = createCore(config, {
            parseArgs: (_args, parsedConfig) => {
                parsedConfig.example = "demo";
            },
            initDatabaseMap: () => ({})
        });
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

        await new NodeParts().nodeMain(core, "locoVmWorker.js");

        expect(errorSpy.mock.calls).toEqual([
            ["Error: Database missing not found in examples"]
        ]);
    });

    it("reports compile errors from input without starting a worker", async () => {
        const config = createConfig();
        config.input = "invalid BASIC";
        const compileScript = vi.fn(() => ({
            compiledScript: "ERROR: Parsing failed",
            messages: []
        }));
        const core = createCore(config, { compileScript });
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

        await new NodeParts().nodeMain(core, "locoVmWorker.js");

        expect(compileScript.mock.calls).toEqual([["invalid BASIC"]]);
        expect(errorSpy.mock.calls).toEqual([["ERROR: Parsing failed"]]);
    });

    it("loads an example index and script from a local database", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            await writeFile(
                join(source, "0index.js"),
                'cpcBasic.addIndex("", { main: [{ key: "demo", title: "Demo", meta: "" }] });'
            );
            await writeFile(join(source, "demo.js"), 'cpcBasic.addItem("", "10 PRINT 1");');

            const config = createConfig();
            config.action = "compile,run";
            config.databaseDirs = source;
            config.database = basename(source);
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => {
                parsedConfig.example = "demo";
                return parsedConfig;
            });
            const compileScript = vi.spyOn(core, "compileScript").mockReturnValue({
                compiledScript: "ERROR: stop before worker creation",
                messages: []
            });
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, "locoVmWorker.js");

            expect(core.getExample("demo")?.script).toBe("10 PRINT 1");
            expect(compileScript.mock.calls).toEqual([["10 PRINT 1"]]);
            expect(errorSpy.mock.calls).toEqual([["ERROR: stop before worker creation"]]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("reports a missing example index and missing example name", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            const config = createConfig();
            config.databaseDirs = source;
            config.database = basename(source);
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => {
                parsedConfig.example = "demo";
                return parsedConfig;
            });
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, "locoVmWorker.js");

            expect(errorSpy.mock.calls).toHaveLength(3);
            expect(errorSpy.mock.calls[0][0]).toBe(`Error reading file ${join(source, "0index.js")}:`);
            expect(errorSpy.mock.calls[0][1]).toContain("ENOENT");
            expect(errorSpy.mock.calls[1][0]).toBe("Load Example Map ");
            expect(errorSpy.mock.calls[1][1]).toBe(join(source, "0index.js"));
            expect(String(errorSpy.mock.calls[1][2])).toContain("ENOENT");
            expect(errorSpy.mock.calls[2]).toEqual(["Error: Example not found: demo"]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("reports a missing example script and compiles an empty fallback", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            await writeFile(
                join(source, "0index.js"),
                'cpcBasic.addIndex("", { main: [{ key: "demo", title: "Demo", meta: "" }] });'
            );
            const config = createConfig();
            config.databaseDirs = source;
            config.database = basename(source);
            config.action = "compile,run";
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => {
                parsedConfig.example = "demo";
                return parsedConfig;
            });
            const compileScript = vi.spyOn(core, "compileScript").mockReturnValue({
                compiledScript: "ERROR: stop before worker creation",
                messages: []
            });
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, "locoVmWorker.js");

            expect(compileScript.mock.calls).toEqual([[""]]);
            expect(errorSpy.mock.calls).toHaveLength(3);
            expect(errorSpy.mock.calls[0][0]).toBe(`Error reading file ${join(source, "demo.js")}:`);
            expect(errorSpy.mock.calls[0][1]).toContain("ENOENT");
            expect(errorSpy.mock.calls[1][0]).toBe("Load Example");
            expect(errorSpy.mock.calls[1][1]).toBe(join(source, "demo.js"));
            expect(String(errorSpy.mock.calls[1][2])).toContain("ENOENT");
            expect(errorSpy.mock.calls[2]).toEqual(["ERROR: stop before worker creation"]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("reads a BASIC file and passes its contents to compilation", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            const fileName = join(source, "program.bas");
            await writeFile(fileName, "10 PRINT 1");

            const config = createConfig();
            config.fileName = fileName;
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => parsedConfig);
            const compileScript = vi.spyOn(core, "compileScript").mockReturnValue({
                compiledScript: "ERROR: stop before worker creation",
                messages: []
            });
            vi.spyOn(console, "error").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, "locoVmWorker.js");

            expect(compileScript.mock.calls).toEqual([["10 PRINT 1"]]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("creates a standalone script in compile-only mode", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            const workerFile = join(source, "worker.cjs");
            await writeFile(workerFile, "module.exports = { workerFn: () => ({}) };");

            const config = createConfig();
            config.action = "compile";
            config.input = "10 PRINT 1";
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => parsedConfig);
            vi.spyOn(core, "compileScript").mockReturnValue({
                compiledScript: "compiled JavaScript",
                messages: ["compile notice"]
            });
            vi.spyOn(core.getSemantics().getHelper(), "getInstrMap").mockReturnValue({ print: 1 });
            const createStandaloneScript = vi.spyOn(core, "createStandaloneScript").mockReturnValue("standalone output");
            const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, workerFile);

            expect(createStandaloneScript).toHaveBeenCalledOnce();
            const [workerFn, compiledScript, usedInstructions, regexPrefix, isTerminal] = createStandaloneScript.mock.calls[0];
            expect(workerFn.workerFn).toEqual(expect.any(Function));
            expect(compiledScript).toBe("compiled JavaScript");
            expect(usedInstructions).toEqual(["print"]);
            expect(regexPrefix).toBe("vm\\.");
            expect(isTerminal).toBe(true);
            expect(logSpy.mock.calls).toEqual([["compile notice"], ["standalone output"]]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("runs input in a worker and prints the final output", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            const workerFile = join(source, "worker.cjs");
            await writeFile(
                workerFile,
                `const { parentPort } = require("node:worker_threads");
parentPort.on("message", (message) => {
    if (message.type === "run") {
        parentPort.postMessage({ type: "result", result: "worker output\\n" });
    }
});`
            );

            const config = createConfig();
            config.action = "run";
            config.debug = 1;
            config.input = "10 PRINT 1";
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => parsedConfig);
            const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

            await new NodeParts().nodeMain(core, workerFile);

            expect(logSpy.mock.calls).toEqual([
                ["DEBUG: running compiled script..."],
                ["worker output"]
            ]);
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });

    it("logs and propagates errors when a BASIC file cannot be read", async () => {
        const source = await mkdtemp(join(tmpdir(), "locobasic-nodeparts-"));
        try {
            const fileName = join(source, "missing.bas");
            const config = createConfig();
            config.fileName = fileName;
            const core = new Core(config);
            vi.spyOn(core, "parseArgs").mockImplementation((_args, parsedConfig) => parsedConfig);
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

            await expect(new NodeParts().nodeMain(core, "locoVmWorker.js")).rejects.toThrow();

            expect(errorSpy.mock.calls).toHaveLength(1);
            expect(errorSpy.mock.calls[0][0]).toBe(`Error reading file ${fileName}:`);
            expect(errorSpy.mock.calls[0][1]).toContain("ENOENT");
        } finally {
            await rm(source, { recursive: true, force: true });
        }
    });
});
