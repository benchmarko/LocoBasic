import type { AddItemInputType, CompileResultType, ConfigEntryType, ConfigType, DatabaseMapType, DatabaseType, ExampleImplementationType, ExampleMapType, ExampleType, ICore, NodeWorkerFnType } from "./Interfaces";
import { Parser } from "./Parser";
import { arithmetic } from "./arithmetic";
import { Semantics } from "./Semantics";
import { SemanticsHelper } from "./SemanticsHelper";
import { ScriptCreator } from "./ScriptCreator";

export class Core implements ICore {
    private readonly defaultConfig: ConfigType;
    private readonly config: ConfigType;
    private readonly semantics = new Semantics();
    private readonly databaseMap: DatabaseMapType = {};
    private arithmeticParser?: Parser;
    private scriptCreator?: ScriptCreator;

    constructor(defaultConfig: ConfigType) {
        this.defaultConfig = defaultConfig;
        this.config = { ...defaultConfig };
    }

    public getDefaultConfigMap(): ConfigType {
        return this.defaultConfig;
    }

    public getConfigMap(): ConfigType {
        return this.config;
    }

    public initDatabaseMap(): DatabaseMapType {
        const databaseDirs = this.config.databaseDirs.split(",");

        for (const source of databaseDirs) {
            const parts = source.split("/");
            const key = parts[parts.length - 1];

            this.databaseMap[key] = {
                key,
                source,
                exampleMap: undefined
            };
        }
        return this.databaseMap;
    }

    public getDatabaseMap(): DatabaseMapType {
        return this.databaseMap;
    }

    public getDatabase(): DatabaseType {
        return this.databaseMap[this.config.database];
    }

    public getExampleMap(): ExampleMapType {
        const exampleMap = this.databaseMap[this.config.database].exampleMap;
        if (!exampleMap) {
            console.error("getExampleMap: Undefined exampleMap for database", this.config.database);
            return {};
        }
        return exampleMap;
    }

    public setExampleMap(exampleMap: ExampleMapType): void {
        this.databaseMap[this.config.database].exampleMap = exampleMap;
    }

    public getExample(name: string): ExampleType {
        const exampleMap = this.getExampleMap();
        return exampleMap[name];
    }

    private static expandNextStatements(src: string, semanticsHelper: SemanticsHelper): string {
        return src.split('\n').map((line, lineIdx) => {
            // Find the first REM or ' that is not inside a string
            let commentIdx = -1;
            let inString = false;
            for (let i = 0; i < line.length; i++) {
                const c = line[i];
                if (c === '"') inString = !inString;
                // Check for REM (case-insensitive) or '
                if (!inString) {
                    if (line.slice(i, i + 3).toUpperCase() === "REM" && (i === 0 || /\s/.test(line[i - 1]))) {
                        commentIdx = i;
                        break;
                    }
                    if (c === "'") {
                        commentIdx = i;
                        break;
                    }
                }
            }
            let code = line;
            let comment = "";
            if (commentIdx !== -1) {
                code = line.slice(0, commentIdx);
                comment = line.slice(commentIdx);
            }

            // Preserve source offsets while shielding END IF from the END statement parser.
            code = code.replace(/^(\s*(?:\d+\s+)?END)([ \t]+)IF([ \t]*)$/i, (_match, prefix: string, separator: string, trailing: string) =>
                `${prefix}_IF${" ".repeat(separator.length - 1)}${trailing}`
            );

            // Replace NEXT i,j,k with NEXT i : NEXT j : NEXT k (not inside strings)
            code = code.replace(/NEXT\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\s*,\s*[a-zA-Z_][a-zA-Z0-9_]*)+)/gi, (match, vars: string, offset: number) => {
                const before = code.slice(0, offset);
                const quoteCount = (before.match(/"/g) || []).length;
                if (quoteCount % 2 !== 0) return match; // inside string, skip

                const col = offset + 1;
                semanticsHelper.addCompileMessage(
                    `WARNING: Not supported: Line ${lineIdx + 1}, col ${col}: Expanding NEXT statement: ${vars}\n`
                );
                return vars.split(/\s*,\s*/).map(v => `NEXT ${v}`).join(' : ');
            });

            return code + comment;
        }).join('\n');
    }

    public compileScript(script: string): CompileResultType {
        if (!this.arithmeticParser) {
            const semanticsActionDict = this.semantics.getSemanticsActionDict();
            this.arithmeticParser = new Parser(arithmetic.basicGrammar, semanticsActionDict);
        }
        this.semantics.resetParser();
        const semanticsHelper = this.semantics.getHelper();
        semanticsHelper.setSyntaxTarget(this.config.syntax);

        const preprocessedScript = Core.expandNextStatements(script, semanticsHelper); // some preprocessing

        const compiledScript = this.arithmeticParser.parseAndEval(preprocessedScript);
        const messages = semanticsHelper.getCompileMessages();
        return { compiledScript, messages };
    }

    public getSemantics(): Semantics {
        return this.semantics;
    }

    private static fnHereDoc(fn: () => void) {
        return String(fn).replace(/^[^/]+\/\*\S*/, "").replace(/\*\/[^/]+$/, "");
    }

    public addIndex = (dir: string, input: Record<string, ExampleType[]> | (() => void)): void => { // need property function because we need bound "this"
        if (typeof input === "function") {
            input = {
                [dir]: JSON.parse(Core.fnHereDoc(input).trim())
            };
        }

        const exampleMap: ExampleMapType = {};
        for (const value in input) {
            const item = input[value] as ExampleType[];

            for (let i = 0; i < item.length; i += 1) {
                exampleMap[item[i].key] = item[i];
            }
        }
        this.setExampleMap(exampleMap);
    };

    public static setExampleData(example: ExampleType, input: string | (() => void) | AddItemInputType, implementation: string) {
        if (typeof input === "object") {
            const implementations = input.implementations.map((implementation): ExampleImplementationType => ({
                id: implementation.id,
                title: implementation.title,
                script: Core.prepareInput(implementation.source)
            }));
            const selectedImplementation = Core.getImplementation(implementations, implementation, input.defaultImplementation);
            example.implementations = implementations;
            if (selectedImplementation) {
                example.implementation = selectedImplementation.id;
                example.script = selectedImplementation.script;
            }
        } else {
            example.script = Core.prepareInput(input);
        }
    }

    public addItem = (key: string, input: string | (() => void) | AddItemInputType): void => { // need property function because we need bound "this"
        if (!key) { // maybe ""
            console.warn("addItem: no key!");
            key = "unknown";
        }

        const example = this.getExample(key);
        if (example) {
            Core.setExampleData(example, input, this.config.implementation);
        }
    };

    private static prepareInput(input: string | (() => void)): string {
        const inputString = typeof input !== "string" ? Core.fnHereDoc(input) : input;
        return inputString.replace(/^\n/, "").replace(/\n$/, "");
    }

    private static getImplementation(implementations: ExampleImplementationType[], requestedId?: string, defaultId?: string): ExampleImplementationType | undefined {
        if (requestedId && !implementations.some((item) => item.id === requestedId)) {
            console.warn("addItem: requested implementation not found:", requestedId);
        }
        const found = implementations.find((item) => item.id === requestedId)
            || implementations.find((item) => item.id === defaultId)
            || implementations[0];
        if (!found) {
            console.warn("addItem: no implementations supplied");
        }
        return found;
    }

    public parseArgs(args: string[], config: Record<string, ConfigEntryType>): Record<string, ConfigEntryType> {
        for (const arg of args) {
            const [name, ...valueParts] = arg.split("=");
            const nameType = typeof config[name];

            let value: ConfigEntryType = valueParts.join("=");
            if (value !== undefined) {
                if (nameType === "boolean") {
                    value = value === "true";
                } else if (nameType === "number") {
                    value = Number(value);
                }
                config[name] = value;
            }
        }
        return config;
    }

    public createStandaloneScript(workerFn: NodeWorkerFnType, compiledScript: string, usedInstr: string[], regexPrefix = "vm\\.", isTerminal = true): string {
        if (!this.scriptCreator) {
            this.scriptCreator = new ScriptCreator(this.config.debug);
        }
        const inFrame = this.scriptCreator.createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix, isTerminal);
        return inFrame;
    }
}
