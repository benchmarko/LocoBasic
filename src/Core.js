import { Parser } from "./Parser";
import { arithmetic } from "./arithmetic";
import { Semantics } from "./Semantics";
import { ScriptCreator } from "./ScriptCreator";
export class Core {
    constructor(defaultConfig) {
        this.semantics = new Semantics();
        this.databaseMap = {};
        this.addIndex = (dir, input) => {
            if (typeof input === "function") {
                input = {
                    [dir]: JSON.parse(Core.fnHereDoc(input).trim())
                };
            }
            const exampleMap = {};
            for (const value in input) {
                const item = input[value];
                for (let i = 0; i < item.length; i += 1) {
                    exampleMap[item[i].key] = item[i];
                }
            }
            this.setExampleMap(exampleMap);
        };
        this.addItem = (key, input) => {
            if (!key) { // maybe ""
                console.warn("addItem: no key!");
                key = "unknown";
            }
            const example = this.getExample(key);
            if (example) {
                Core.setExampleData(example, input, this.config.implementation);
            }
        };
        this.defaultConfig = defaultConfig;
        this.config = { ...defaultConfig };
    }
    getDefaultConfigMap() {
        return this.defaultConfig;
    }
    getConfigMap() {
        return this.config;
    }
    initDatabaseMap() {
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
    getDatabaseMap() {
        return this.databaseMap;
    }
    getDatabase() {
        return this.databaseMap[this.config.database];
    }
    getExampleMap() {
        const exampleMap = this.databaseMap[this.config.database].exampleMap;
        if (!exampleMap) {
            console.error("getExampleMap: Undefined exampleMap for database", this.config.database);
            return {};
        }
        return exampleMap;
    }
    setExampleMap(exampleMap) {
        this.databaseMap[this.config.database].exampleMap = exampleMap;
    }
    getExample(name) {
        const exampleMap = this.getExampleMap();
        return exampleMap[name];
    }
    static expandNextStatements(src, semanticsHelper) {
        return src.split('\n').map((line, lineIdx) => {
            // Find the first REM or ' that is not inside a string
            let commentIdx = -1;
            let inString = false;
            for (let i = 0; i < line.length; i++) {
                const c = line[i];
                if (c === '"')
                    inString = !inString;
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
            code = code.replace(/^(\s*(?:\d+\s+)?END)([ \t]+)IF([ \t]*)$/i, (_match, prefix, separator, trailing) => `${prefix}_IF${" ".repeat(separator.length - 1)}${trailing}`);
            // Replace NEXT i,j,k with NEXT i : NEXT j : NEXT k (not inside strings)
            code = code.replace(/NEXT\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\s*,\s*[a-zA-Z_][a-zA-Z0-9_]*)+)/gi, (match, vars, offset) => {
                const before = code.slice(0, offset);
                const quoteCount = (before.match(/"/g) || []).length;
                if (quoteCount % 2 !== 0)
                    return match; // inside string, skip
                const col = offset + 1;
                semanticsHelper.addCompileMessage(`WARNING: Not supported: Line ${lineIdx + 1}, col ${col}: Expanding NEXT statement: ${vars}\n`);
                return vars.split(/\s*,\s*/).map(v => `NEXT ${v}`).join(' : ');
            });
            return code + comment;
        }).join('\n');
    }
    compileScript(script) {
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
    getSemantics() {
        return this.semantics;
    }
    static fnHereDoc(fn) {
        return String(fn).replace(/^[^/]+\/\*\S*/, "").replace(/\*\/[^/]+$/, "");
    }
    static setExampleData(example, input, implementation) {
        if (typeof input === "object") {
            const implementations = input.implementations.map((implementation) => ({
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
        }
        else {
            example.script = Core.prepareInput(input);
        }
    }
    static prepareInput(input) {
        const inputString = typeof input !== "string" ? Core.fnHereDoc(input) : input;
        return inputString.replace(/^\n/, "").replace(/\n$/, "");
    }
    static getImplementation(implementations, requestedId, defaultId) {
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
    parseArgs(args, config) {
        for (const arg of args) {
            const [name, ...valueParts] = arg.split("=");
            const nameType = typeof config[name];
            let value = valueParts.join("=");
            if (value !== undefined) {
                if (nameType === "boolean") {
                    value = value === "true";
                }
                else if (nameType === "number") {
                    value = Number(value);
                }
                config[name] = value;
            }
        }
        return config;
    }
    createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix = "vm\\.", isTerminal = true) {
        if (!this.scriptCreator) {
            this.scriptCreator = new ScriptCreator(this.config.debug);
        }
        const inFrame = this.scriptCreator.createStandaloneScript(workerFn, compiledScript, usedInstr, regexPrefix, isTerminal);
        return inFrame;
    }
}
//# sourceMappingURL=Core.js.map