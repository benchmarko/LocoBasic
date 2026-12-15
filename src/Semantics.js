import { SemanticsHelper } from "./SemanticsHelper";
import { CommaOpChar, TabOpChar, knownRsx } from "./Constants";
function evalResult(node) {
    const evaluate = node.eval;
    return evaluate.call(node);
}
function evalString(node) {
    const result = evalResult(node);
    if (typeof result !== "string") {
        throw new TypeError("Expected semantic evaluation to return a string");
    }
    return result;
}
function evalOptionalString(node) {
    if (!node) {
        return undefined;
    }
    const result = evalResult(node);
    if (result === undefined || typeof result === "string") {
        return result;
    }
    throw new TypeError("Expected semantic evaluation to return a string or undefined");
}
function isLexicalNode(node) {
    // Ohm provides this runtime predicate, but omits it from the Node declaration.
    const lexicalNode = node;
    return lexicalNode.isLexical();
}
function evalChildren(children) {
    return children.map(evalString);
}
function evalOptionalArg(arg) {
    const argEval = evalOptionalString(arg.child(0));
    return argEval !== undefined ? `, ${argEval}` : "";
}
function createComparisonExpression(a, op, b) {
    return `-(${evalString(a)} ${op} ${evalString(b)})`;
}
function expandLetterRanges(lettersAndRanges) {
    // a list of single letters "a" or range "a-b", expand to single letters
    const letters = lettersAndRanges.flatMap(x => x.length === 1
        ? x
        : Array.from({ length: x.charCodeAt(2) - x.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(x.charCodeAt(0) + i)));
    return letters;
}
function getSemanticsActions(semanticsHelper) {
    const adaptIdentName = (str) => str.replace(/\./g, "_");
    const drawMovePlot = (lit, x, _comma1, y, _comma2, pen, _comma3, mode) => {
        const command = lit.sourceString.toLowerCase();
        semanticsHelper.addInstr(command);
        const modeStr = mode.numChildren > 0 ? notSupported(mode.child(0)) : "";
        return `${command}(${evalString(x)}, ${evalString(y)}${evalOptionalArg(pen)}${modeStr})`;
    };
    const cosSinTan = (lit, _open, num, _close) => {
        const func = lit.sourceString.toLowerCase();
        semanticsHelper.addInstr(func);
        if (!semanticsHelper.getDeg()) {
            return `${func}(${evalString(num)})`;
        }
        semanticsHelper.addInstr("toRad");
        return `${func}(toRad(${evalString(num)}))`;
    };
    const loopBlock = (startNode, content, separator, endNode) => {
        const startStr = evalString(startNode);
        const contentStr = evalChildren(content.children).join(';');
        const endStr = evalString(endNode);
        let separatorStr = evalString(separator);
        if (contentStr && !contentStr.endsWith("}")) {
            separatorStr = ";" + separatorStr;
        }
        return `${startStr}${contentStr}${separatorStr}${endStr}`;
    };
    const uncommentNotSupported = (str) => {
        const regExpNotSupp = new RegExp("/\\* not supported: (.*) \\*/");
        if (regExpNotSupp.test(str)) {
            return str.replace(regExpNotSupp, "$1");
        }
        return str;
    };
    const evalAnyFn = (arg) => {
        if (arg.isIteration()) {
            return arg.children.map(evalAnyFn).join(",");
        }
        else if (isLexicalNode(arg) || arg.isTerminal()) {
            return arg.sourceString;
        }
        const argStr = evalString(arg);
        return uncommentNotSupported(argStr);
    };
    const notSupported = (str, ...args) => {
        const name = evalAnyFn(str);
        const argList = args.map(evalAnyFn);
        const argStr = argList.length ? ` ${argList.join(" ")}` : "";
        const isRsx = name === "|" && args.length > 0;
        let interval = isRsx ? str.source.coverageWith(args[0].source) : str.source; // RSX: underline "|" and the command name
        if (!isRsx) {
            for (const arg of args) { // extend over following keyword words, e.g. WINDOW SWAP, ON ERROR GOTO
                const node = arg.isOptional() && arg.numChildren === 1 ? arg.child(0) : arg;
                if (!isLexicalNode(node) || node.ctorName !== node.sourceString.toLowerCase()) {
                    break;
                }
                interval = interval.coverageWith(node.source);
            }
        }
        const message = interval.getLineAndColumnMessage();
        semanticsHelper.addCompileMessage(`WARNING: Not supported: ${message}`);
        return `/* not supported: ${name}${uncommentNotSupported(argStr)} */`;
    };
    function getFirstSubroutine(definedLabels) {
        const usedLabels = semanticsHelper.getUsedLabels();
        const gosubLabels = usedLabels["gosub"] || {};
        for (const label of definedLabels) {
            if (gosubLabels[label.label]) {
                return label; //subroutineStart = label;
            }
        }
        return null;
    }
    function processSubroutines(lineList, definedLabels, variableList, variableScopes) {
        const usedLabels = semanticsHelper.getUsedLabels();
        const gosubLabels = usedLabels["gosub"] || {};
        const awaitLabels = [];
        let subroutineStart;
        for (const label of definedLabels) {
            if (gosubLabels[label.label]) {
                subroutineStart = label;
            }
            if (subroutineStart && label.last >= 0) {
                const first = subroutineStart.first;
                const indent = lineList[first].search(/\S|$/);
                const indentStr = " ".repeat(indent);
                // determine which variables are local to this function only
                const funcVars = [];
                for (const varName of variableList) {
                    const usage = variableScopes[varName] ?? {};
                    const nonRoutineScopes = Object.keys(usage).filter(scope => !semanticsHelper.isRoutineScope(scope));
                    if (usage[subroutineStart.label] && nonRoutineScopes.length === 1) {
                        funcVars.push(varName);
                    }
                }
                let hasAwait = false;
                for (let i = first; i <= label.last; i += 1) {
                    if (lineList[i].includes("await ")) {
                        hasAwait = true; // quick check
                    }
                    lineList[i] = "  " + lineList[i]; // indent
                    lineList[i] = lineList[i].replace(/\n/g, "\n  ");
                }
                const asyncStr = hasAwait ? "async " : "";
                // Add function-local variable declarations if any
                let funcVarDecl = "";
                if (funcVars.length > 0) {
                    funcVarDecl = `\n${indentStr}  let ` + funcVars.map((v) => semanticsHelper.getVariableEntry(v)?.type === "A" ? `${v} = []` : v.endsWith("$") ? `${v} = ""` : `${v} = 0`).join(", ") + ";";
                }
                lineList[first] = `${indentStr}${asyncStr}function _${subroutineStart.label}() {${funcVarDecl}${indentStr}\n` + lineList[first];
                lineList[label.last] = lineList[label.last].replace(`${indentStr}  return;`, `${indentStr}}`); // end of subroutine: replace "return" by "}" (can also be on same line)
                if (hasAwait) {
                    awaitLabels.push(subroutineStart.label);
                }
                subroutineStart = undefined;
            }
        }
        return awaitLabels;
    }
    function propagateAsync(lineList, definedLabels, seedAsyncLabels) {
        const asyncLabels = new Set(seedAsyncLabels);
        let changed = true;
        while (changed) {
            changed = false;
            for (const d of definedLabels) {
                if (d.last < 0) {
                    continue;
                }
                let functionNeedsAsync = false;
                // Add await before calls to already-async functions
                for (let i = d.first; i <= d.last; i += 1) {
                    for (const asyncLabel of asyncLabels) {
                        const call = `_${asyncLabel}(`;
                        const awaitedCall = `await _${asyncLabel}(`;
                        const funcDef = `function _${asyncLabel}(`;
                        if (lineList[i].includes(call) && !lineList[i].includes(funcDef) && !lineList[i].includes(awaitedCall)) {
                            lineList[i] = lineList[i].replace(call, awaitedCall);
                            changed = true;
                            functionNeedsAsync = true;
                        }
                        else if (lineList[i].includes(awaitedCall)) {
                            functionNeedsAsync = true;
                        }
                    }
                }
                // If body now has await, mark this function async
                if (functionNeedsAsync && !asyncLabels.has(d.label)) {
                    asyncLabels.add(d.label);
                    // Replace first "function "with "async function" (function header at d.first injected by processSubroutines)
                    if (lineList[d.first].includes("function ") && !lineList[d.first].includes("async function ")) {
                        lineList[d.first] = lineList[d.first].replace("function ", "async function ");
                    }
                    changed = true;
                }
            }
        }
        return asyncLabels;
    }
    const addSemicolon = (str) => {
        return str.endsWith("}") ? str : str + ";"; // add semicolon, but not for closing bracket
    };
    const stringCapitalize = (str) => {
        return str.charAt(0).toUpperCase() + str.substring(1);
    };
    const formatIfBlock = (ifLit, condExp, thenContent, elseBody) => {
        semanticsHelper.reportSyntaxExtension("multi-line IF", ifLit.source.getLineAndColumnMessage());
        const initialIndent = semanticsHelper.getIndentStr();
        semanticsHelper.addIndent(2);
        const increasedIndent = semanticsHelper.getIndentStr();
        const condition = evalString(condExp);
        const thenBody = evalChildren(thenContent.children).join("");
        let result = `if (${condition}) {\n${increasedIndent}${thenBody}`;
        if (elseBody !== undefined) {
            result += `\n${initialIndent}} else {\n${increasedIndent}${elseBody}`;
        }
        result += `\n${initialIndent}}`;
        semanticsHelper.addIndent(-2);
        return result;
    };
    const semantics = {
        Program(lines) {
            const lineList = evalChildren(lines.children);
            const variableList = semanticsHelper.getVariables();
            const variableScopes = semanticsHelper.getVariableScopes();
            // Create global variable declarations (excluding function-local ones)
            const globalVars = variableList.filter(varName => {
                const usage = variableScopes[varName] ?? {};
                const nonRoutineScopes = Object.keys(usage).filter(scope => !semanticsHelper.isRoutineScope(scope));
                return usage[""] || nonRoutineScopes.length > 1;
            });
            const variableDeclarations = globalVars.length ? "let " + globalVars.map((v) => semanticsHelper.getVariableEntry(v)?.type === "A" ? `${v} = []` : v.endsWith("$") ? `${v} = ""` : `${v} = 0`).join(", ") + ";" : "";
            const definedLabels = semanticsHelper.getDefinedLabels();
            const awaitLabels = processSubroutines(lineList, definedLabels, variableList, variableScopes);
            const asyncLabels = propagateAsync(lineList, definedLabels, awaitLabels);
            //console.log("DEBUG: test: asyncLabels=", asyncLabels);
            if (asyncLabels.size && definedLabels.length) { // add await to async function calls before subroutines
                const firstLabel = getFirstSubroutine(definedLabels);
                if (firstLabel) {
                    const firstLabelIndex = firstLabel.first;
                    for (const label of asyncLabels) {
                        const regEx = new RegExp(`_${label}\\(\\);`, "g");
                        for (let i = 0; i < firstLabelIndex; i += 1) {
                            lineList[i] = lineList[i].replace(regEx, `await _${label}();`);
                        }
                    }
                }
            }
            const instrMap = semanticsHelper.getInstrMap();
            const dataList = semanticsHelper.getDataList();
            // Prepare data definition snippet if needed
            let dataListSnippet = "";
            if (dataList.length) {
                const restoreMap = semanticsHelper.getRestoreMap();
                for (const label of definedLabels) {
                    if (restoreMap[label.label] === -1) {
                        restoreMap[label.label] = label.dataIndex;
                    }
                }
                for (const key of Object.keys(restoreMap)) {
                    if (restoreMap[key] < 0) {
                        restoreMap[key] = 0;
                    }
                }
                dataListSnippet = `
function _defineData() {
	_o._data = [
${dataList.join(",\n")}
	];
	_o._restoreMap = ${JSON.stringify(restoreMap)};
}
`;
            }
            const libraryFunctions = Object.keys(instrMap).sort();
            // Assemble code lines
            const codeLines = [
                '"use strict";',
                libraryFunctions.length ? `const {${libraryFunctions.join(", ")}} = _o;` : '',
                dataList.length ? '_defineData();' : '',
                variableDeclarations,
                ...lineList.filter(line => line.trimEnd() !== ''),
                dataListSnippet
            ].filter(Boolean);
            let lineStr = codeLines.join('\n');
            if (!lineStr.endsWith("\n")) {
                lineStr += "\n";
            }
            return lineStr;
        },
        LabelRange(start, minus, end) {
            return [start, minus, end].map((node) => evalAnyFn(node)).join("");
        },
        LetterRange(start, minus, end) {
            return [start, minus, end].map((node) => evalAnyFn(node)).join("");
        },
        Line(label, stmts, colons2, comment, _eol) {
            const labelString = label.sourceString;
            const currentLineIndex = semanticsHelper.incrementLineIndex() - 1;
            if (labelString) {
                semanticsHelper.addDefinedLabel(labelString, currentLineIndex);
                // Check if this is a gosub label and set it as current function
                const usedLabels = semanticsHelper.getUsedLabels();
                const gosubLabels = usedLabels["gosub"] || {};
                if (gosubLabels[labelString]) {
                    semanticsHelper.setCurrentFunction(labelString);
                }
            }
            const lineStr = evalString(stmts);
            if (colons2.children.length) { // are there trailing colons?
                notSupported(colons2);
            }
            if (lineStr === "return") {
                const definedLabels = semanticsHelper.getDefinedLabels();
                if (definedLabels.length) {
                    const lastLabelItem = definedLabels[definedLabels.length - 1];
                    lastLabelItem.last = currentLineIndex;
                }
                // reset current function when returning
                semanticsHelper.setCurrentFunction("");
            }
            const commentStr = comment.sourceString ? `; //${comment.sourceString.substring(1)}` : "";
            const semi = lineStr === "" || lineStr.endsWith("{") || lineStr.endsWith("}") || lineStr.startsWith("//") || commentStr ? "" : ";";
            const indentStr = semanticsHelper.getIndentStr();
            return indentStr + lineStr + commentStr + semi;
        },
        Statements(colons1, stmt, colons2, stmts) {
            if (colons1.children.length) { // are there leading colons?
                notSupported(colons1);
            }
            // separate statements, use ";", if the last stmt does not end with "{"
            if (colons2.numChildren > 0 && colons2.child(0).children.length > 1) { // are there additional colons between statements?
                notSupported(colons2.child(0)); // ok, let's mark all
            }
            const statements = [evalString(stmt), ...evalChildren(stmts.children)];
            return statements.reduce((acc, current) => acc.endsWith("{") ? `${acc} ${current}` : `${acc}; ${current}`);
        },
        ArrayAssign(ident, _op, e) {
            return `${evalString(ident)} = ${evalString(e)}`;
        },
        Assign(ident, _op, e) {
            const variableName = evalString(ident);
            const resolvedVariableName = semanticsHelper.getVariable(variableName);
            const value = evalString(e);
            return `${resolvedVariableName} = ${value}`;
        },
        LoopBlockContent(separator, stmts) {
            const separatorStr = evalOptionalString(separator.child(0)) || "";
            const lineStr = evalString(stmts);
            return `${separatorStr}${lineStr}`;
        },
        LoopBlockSeparator_colon(colons) {
            if (colons.children.length > 1) { // are there additional colons between statements?
                notSupported(colons); // ok, let's mark all
            }
            return "";
        },
        LoopBlockSeparator_newline(comment, eol, _label) {
            // labels in blocks are ignored
            const commentStr = comment.sourceString ? ` //${comment.sourceString.substring(1)}` : "";
            const eolStr = eol.sourceString + semanticsHelper.getIndentStr();
            return `${commentStr}${eolStr}`;
        },
        Abs(_absLit, _open, e, _close) {
            semanticsHelper.addInstr("abs");
            return `abs(${evalString(e)})`; // or inline:`Math.abs(${e.eval()})`
        },
        AddressOf(op, ident) {
            return notSupported(op, ident) + "0";
        },
        After(_afterLit, e1, _comma1, e2, _gosubLit, label) {
            semanticsHelper.addInstr("after");
            const timeout = evalString(e1);
            const timer = evalOptionalString(e2.child(0)) || 0;
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "gosub");
            return `after(${timeout}, ${String(timer)}, _${labelString})`;
        },
        Asc(_ascLit, _open, str, _close) {
            semanticsHelper.addInstr("asc");
            return `asc(${evalString(str)})`;
        },
        Atn(_atnLit, _open, num, _close) {
            semanticsHelper.addInstr("atn");
            if (!semanticsHelper.getDeg()) {
                return `atn(${evalString(num)})`;
            }
            semanticsHelper.addInstr("toDeg");
            return `toDeg(atn(${evalString(num)}))`;
        },
        Auto(lit, label, comma, step) {
            return notSupported(lit, label, comma, step);
        },
        BinS(_binLit, _open, num, _comma, pad, _close) {
            semanticsHelper.addInstr("bin$");
            return `bin$(${evalString(num)}${evalOptionalArg(pad)})`;
        },
        Border(lit, num, comma, num2) {
            return notSupported(lit, num, comma, num2);
        },
        Call_routine(_callLit, name, args) {
            semanticsHelper.reportSyntaxExtension("CALL procedure", _callLit.source.getLineAndColumnMessage());
            const argumentString = evalOptionalString(args.child(0)) || "()";
            return `await sub_${evalString(name).toLowerCase()}${argumentString}`;
        },
        Call_machine(lit, args) {
            const num = Number(evalString(args.asIteration().child(0))); // only works for constants
            let result = "";
            switch (num) {
                case 0xbb06: // fall through...
                case 0xbb18:
                    result = `while (await inkey$() === "") {}`;
                    semanticsHelper.addInstr("inkey$");
                    break;
                case 0xbd19:
                    result = "frame()";
                    semanticsHelper.addInstr("frame");
                    break;
                default:
                    break;
            }
            return notSupported(lit, args.asIteration()) + result;
        },
        Cat: notSupported,
        Chain(lit, merge, file, comma, num, comma2, del) {
            return notSupported(lit, merge, file, comma, num, comma2, del);
        },
        ChrS(_chrLit, _open, e, _close) {
            semanticsHelper.addInstr("chr$");
            return `chr$(${evalString(e)})`;
        },
        Cint(_cintLit, _open, e, _close) {
            semanticsHelper.addInstr("cint");
            return `cint(${evalString(e)})`;
        },
        Clear_clear: notSupported,
        Clear_input(_lit, _inputLit) {
            semanticsHelper.addInstr("clearInput");
            return "clearInput()";
        },
        Clg(lit, num) {
            return notSupported(lit, num);
        },
        Closein: notSupported,
        Closeout: notSupported,
        Cls(_clsLit, stream) {
            semanticsHelper.addInstr("cls");
            const streamStr = evalOptionalString(stream.child(0)) || "";
            return `cls(${streamStr})`;
        },
        Comment(_commentLit, remain) {
            return `//${remain.sourceString}`;
        },
        Cont: notSupported,
        CopychrS(lit, open, stream, close) {
            return notSupported(lit, open, stream, close) + '" "';
        },
        Cos: cosSinTan,
        Creal(_lit, _open, num, _close) {
            semanticsHelper.addInstr("creal");
            return `creal(${evalString(num)})`;
        },
        Cursor(lit, num, comma, num2) {
            return notSupported(lit, num, comma, num2);
        },
        Data(_datalit, args) {
            const argList = evalChildren(args.asIteration().children);
            const definedLabels = semanticsHelper.getDefinedLabels();
            if (definedLabels.length) {
                const currentLabel = definedLabels[definedLabels.length - 1];
                if (currentLabel.dataIndex === -1) {
                    const dataIndex = semanticsHelper.getDataIndex();
                    currentLabel.dataIndex = dataIndex;
                }
            }
            const dataList = semanticsHelper.getDataList();
            dataList.push(argList.join(", "));
            semanticsHelper.addDataIndex(argList.length);
            return "";
        },
        DecS(_decLit, _open, num, _comma, format, _close) {
            semanticsHelper.addInstr("dec$");
            return `dec$(${evalString(num)}, ${evalString(format)})`;
        },
        Def(_defLit, _fnLit, assign) {
            return evalString(assign);
        },
        DefArgs(_open, arrayIdents, _close) {
            const argList = evalChildren(arrayIdents.asIteration().children);
            return `(${argList.join(", ")})`;
        },
        DefAssign(ident, args, _equal, e) {
            semanticsHelper.setDefContextStatus("start"); // do not create global variables in this context
            const name = evalString(ident);
            semanticsHelper.setDefContextStatus("collect");
            const argStr = evalChildren(args.children).join(", ") || "()";
            semanticsHelper.setDefContextStatus("use");
            const defBody = evalString(e);
            semanticsHelper.setDefContextStatus("");
            const fnIdent = semanticsHelper.getVariable(`fn${name}`);
            return `${fnIdent} = ${argStr} => ${defBody}`;
        },
        FunctionBlock(_functionLit, name, args, _eol, body, _functionEnd, _terminator) {
            const functionName = evalString(name).toLowerCase();
            semanticsHelper.registerRoutineFunction(functionName);
            semanticsHelper.beginRoutine(functionName, "function");
            const argumentString = evalOptionalString(args.child(0)) || "()";
            semanticsHelper.addIndent(2);
            const bodyString = evalString(body);
            semanticsHelper.addIndent(-2);
            const localVariables = semanticsHelper.getRoutineLocalVariables(functionName);
            const localDeclarations = localVariables.map(variableName => {
                const entry = semanticsHelper.getVariableEntry(variableName);
                return entry?.type === "A" ? `${variableName} = []` : variableName.endsWith("$") ? `${variableName} = ""` : `${variableName} = 0`;
            });
            localDeclarations.push(`${semanticsHelper.getRoutineReturnVariable()} = 0`);
            semanticsHelper.endRoutine();
            semanticsHelper.reportSyntaxExtension("FUNCTION", _functionLit.source.getLineAndColumnMessage());
            return `async function ${functionName}${argumentString} {\n  let ${localDeclarations.join(", ")};\n${bodyString}\n  return ${semanticsHelper.getRoutineReturnVariable()};\n}`;
        },
        FunctionBody(lines) {
            return evalChildren(lines.children).join("\n");
        },
        SubBlock(_subLit, name, args, _eol, body, _subEnd, _terminator) {
            const procedureName = `sub_${evalString(name).toLowerCase()}`;
            semanticsHelper.beginRoutine(evalString(name).toLowerCase(), "sub");
            const argumentString = evalOptionalString(args.child(0)) || "()";
            semanticsHelper.addIndent(2);
            const bodyString = evalString(body);
            semanticsHelper.addIndent(-2);
            const localVariables = semanticsHelper.getRoutineLocalVariables(evalString(name).toLowerCase());
            const localDeclarations = localVariables.map(variableName => {
                const entry = semanticsHelper.getVariableEntry(variableName);
                return entry?.type === "A" ? `${variableName} = []` : variableName.endsWith("$") ? `${variableName} = ""` : `${variableName} = 0`;
            });
            semanticsHelper.endRoutine();
            semanticsHelper.reportSyntaxExtension("SUB", _subLit.source.getLineAndColumnMessage());
            const declarations = localDeclarations.length ? `  let ${localDeclarations.join(", ")};\n` : "";
            return `async function ${procedureName}${argumentString} {\n${declarations}${bodyString}\n}`;
        },
        SubBody(lines) {
            return evalChildren(lines.children).join("\n");
        },
        RoutineParams(_open, params, _close) {
            const argumentNames = params.asIteration().children.map(param => evalString(param));
            for (const name of argumentNames) {
                semanticsHelper.addRoutineParameter(name);
            }
            return `(${argumentNames.join(", ")})`;
        },
        Shared(_sharedLit, names) {
            semanticsHelper.reportSyntaxExtension("SHARED declaration", _sharedLit.source.getLineAndColumnMessage());
            for (const name of names.asIteration().children) {
                evalString(name);
            }
            return "";
        },
        SharedVariable(name, array) {
            semanticsHelper.addSharedVariable(evalString(name), array.children.length ? "A" : "");
            return "";
        },
        Defint(_lit, letterRange) {
            const lettersAndRanges = evalChildren(letterRange.asIteration().children); // a list of single letters "a" or range "a-b"
            const letters = expandLetterRanges(lettersAndRanges);
            semanticsHelper.setVarLetterTypes(letters, "I");
            return `/* defint ${lettersAndRanges.join(",")} */`;
        },
        Defreal(lit, letterRange) {
            return notSupported(lit, letterRange.asIteration());
        },
        Defstr(lit, letterRange) {
            return notSupported(lit, letterRange.asIteration());
        },
        Deg(_degLit) {
            semanticsHelper.setDeg(true);
            return `/* deg */`; // we assume to check it at compile time
        },
        Delete(lit, labelRange) {
            return notSupported(lit, labelRange);
        },
        Derr(lit) {
            return notSupported(lit) + "0";
        },
        Di: notSupported,
        Dim(_dimLit, dimArgs) {
            const argumentList = evalChildren(dimArgs.asIteration().children);
            return argumentList.join("; ");
        },
        Draw: drawMovePlot,
        Drawr: drawMovePlot,
        Edit(lit, label) {
            return notSupported(lit, label);
        },
        Ei: notSupported,
        End(_endLit) {
            semanticsHelper.addInstr("end");
            return `return end()`;
        },
        Ent(lit, nums) {
            return notSupported(lit, nums.asIteration());
        },
        Env(lit, nums) {
            return notSupported(lit, nums.asIteration());
        },
        Eof(lit) {
            return notSupported(lit) + "-1";
        },
        Erase(_eraseLit, arrayIdents) {
            const arrayIdentifiers = evalChildren(arrayIdents.asIteration().children);
            const results = [];
            for (const ident of arrayIdentifiers) {
                const initValStr = ident.endsWith("$") ? '""' : '0';
                results.push(`${ident} = ${initValStr}`);
            }
            return results.join("; ");
        },
        Erl(lit) {
            return notSupported(lit) + "0";
        },
        Err(lit) {
            return notSupported(lit) + "0";
        },
        Error(_errorLit, e) {
            return `throw new Error(${evalString(e)})`;
        },
        Every(_everyLit, e1, _comma1, e2, _gosubLit, label) {
            semanticsHelper.addInstr("every");
            const timeout = evalString(e1);
            const timer = evalOptionalString(e2.child(0)) || 0;
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "gosub");
            return `every(${timeout}, ${String(timer)}, _${labelString})`;
        },
        Exp(_expLit, _open, num, _close) {
            semanticsHelper.addInstr("exp");
            return `exp(${evalString(num)})`;
        },
        Fill(lit, num) {
            return notSupported(lit, num);
        },
        Fix(_fixLit, _open, num, _close) {
            semanticsHelper.addInstr("fix");
            return `fix(${evalString(num)})`;
        },
        Fre(lit, open, e, close) {
            return notSupported(lit, open, e, close) + "0";
        },
        AnyFnArgs(_open, args, _close) {
            const argumentList = evalChildren(args.asIteration().children);
            return `(${argumentList.join(", ")})`;
        },
        FnIdent(fnIdent, args) {
            const argumentString = evalOptionalString(args.child(0)) || "()";
            return `${evalString(fnIdent)}${argumentString}`;
        },
        StrFnIdent(fnIdent, args) {
            const argStr = evalOptionalString(args.child(0)) || "()";
            return `${evalString(fnIdent)}${argStr}`;
        },
        For(_forLit, variable, _eqSign, start, _dirLit, end, _stepLit, step) {
            const variableExpression = evalString(variable);
            const startExpression = evalString(start);
            const endExpression = evalString(end);
            const stepExpression = evalOptionalString(step.child(0)) || "1";
            const stepAsNumber = Number(stepExpression);
            let comparisonStatement;
            if (isNaN(stepAsNumber)) {
                comparisonStatement = `${stepExpression} >= 0 ? ${variableExpression} <= ${endExpression} : ${variableExpression} >= ${endExpression}`;
            }
            else if (stepAsNumber >= 0) {
                comparisonStatement = `${variableExpression} <= ${endExpression}`;
            }
            else {
                comparisonStatement = `${variableExpression} >= ${endExpression}`;
            }
            semanticsHelper.addIndent(2);
            const result = `for (${variableExpression} = ${startExpression}; ${comparisonStatement}; ${variableExpression} += ${stepExpression}) {`;
            return result;
        },
        ForNextBlock: loopBlock,
        Frame(_frameLit) {
            semanticsHelper.addInstr("frame");
            return `await frame()`;
        },
        Gosub(_gosubLit, label) {
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "gosub");
            return `_${labelString}()`;
        },
        Goto(lit, label) {
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "goto"); // set label so that we do not remove it
            return notSupported(lit, label);
        },
        GraphicsPaper(lit, paperLit, num) {
            return notSupported(lit, paperLit, num);
        },
        GraphicsPen(_graphicsLit, _penLit, num, _comma, mode) {
            semanticsHelper.addInstr("graphicsPen");
            const modeStr = mode.numChildren > 0 ? notSupported(mode.child(0)) : "";
            return `graphicsPen(${evalString(num)}${modeStr})`;
        },
        HexS(_hexLit, _open, num, _comma, pad, _close) {
            semanticsHelper.addInstr("hex$");
            return `hex$(${evalString(num)}${evalOptionalArg(pad)})`;
        },
        Himem(lit) {
            return notSupported(lit) + "0";
        },
        IfExp_label(label) {
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "goto"); // set label so that we do not remove it
            return notSupported(label);
        },
        IfThen_then(_thenLit, thenStat) {
            const thenStatement = evalString(thenStat);
            return thenStatement;
        },
        IfBlockContent(separator, statements) {
            return `${evalOptionalString(separator.child(0)) || ""}${evalString(statements)}`;
        },
        IfElseBlock(_separator, _elseLit, elseContent) {
            return evalChildren(elseContent.children).join("");
        },
        IfBlock(block) {
            return evalString(block);
        },
        IfBlock_noElse(_ifLit, condExp, _thenLit, thenContent, _ifEnd) {
            return formatIfBlock(_ifLit, condExp, thenContent);
        },
        IfBlock_else(_ifLit, condExp, _thenLit, thenContent, elseBlock, _ifEnd) {
            return formatIfBlock(_ifLit, condExp, thenContent, evalString(elseBlock));
        },
        If_singleLine(_iflit, condExp, thenStat, colons, elseLit, elseStat) {
            const initialIndent = semanticsHelper.getIndentStr();
            semanticsHelper.addIndent(2);
            const increasedIndent = semanticsHelper.getIndentStr();
            const condition = evalString(condExp);
            const thenStatement = addSemicolon(evalString(thenStat));
            if (colons.numChildren > 0 && colons.child(0).children.length > 0) { // are there colons before else?
                notSupported(colons.child(0));
            }
            let result = `if (${condition}) {\n${increasedIndent}${thenStatement}\n${initialIndent}}`; // put in newlines to also allow line comments
            if (elseLit.sourceString) {
                const elseStatement = addSemicolon(evalChildren(elseStat.children).join('; '));
                result += ` else {\n${increasedIndent}${elseStatement}\n${initialIndent}}`;
            }
            semanticsHelper.addIndent(-2);
            return result;
        },
        If_multiLine(block) {
            return evalString(block);
        },
        Ink(_inkLit, num, _comma, col, _comma2, col2) {
            semanticsHelper.addInstr("ink");
            const col2Str = col2.numChildren > 0 ? notSupported(col2.child(0)) : "";
            return `ink(${evalString(num)}, ${evalString(col)}${col2Str})`;
        },
        Inkey(lit, open, num, close) {
            return notSupported(lit, open, num, close) + "0";
        },
        InkeyS(_inkeySLit) {
            semanticsHelper.addInstr("inkey$");
            return `await inkey$()`;
        },
        Inp(lit, open, num, close) {
            return notSupported(lit, open, num, close) + "0";
        },
        Input(_inputLit, stream, _comma, _semi, message, _commaSemi, ids) {
            semanticsHelper.addInstr("input");
            const streamStr = evalOptionalString(stream.child(0)) || "";
            const messageString = message.sourceString.replace(/\s*[;,]$/, "") || '""';
            const identifiers = evalChildren(ids.asIteration().children);
            const identifierStr = `[${identifiers.join(", ")}]`;
            const typesStr = identifiers.map(id => id.includes("$") ? "s" : "n").join("");
            return `${identifierStr} = (await input(${streamStr}${messageString}, "${typesStr}"))`;
        },
        Instr_noLen(_instrLit, _open, e1, _comma, e2, _close) {
            semanticsHelper.addInstr("instr");
            return `instr(${evalString(e1)}, ${evalString(e2)})`;
        },
        Instr_len(_instrLit, _open, len, _comma1, e1, _comma2, e2, _close) {
            semanticsHelper.addInstr("instr");
            return `instr(${evalString(e1)}, ${evalString(e2)}, ${evalString(len)})`;
        },
        Int(_intLit, _open, num, _close) {
            semanticsHelper.addInstr("int");
            return `int(${evalString(num)})`;
        },
        Joy(lit, open, num, close) {
            return notSupported(lit, open, num, close) + "0";
        },
        Key_key(lit, num, comma, str) {
            return notSupported(lit, num, comma, str);
        },
        Key_def(lit, defLit, num, comma, repeat, comma2, codes) {
            return notSupported(lit, defLit, num, comma, repeat, comma2, codes.numChildren > 0 ? codes.child(0).asIteration() : codes);
        },
        LeftS(_leftLit, _open, pos, _comma, len, _close) {
            semanticsHelper.addInstr("left$");
            return `left$(${evalString(pos)}, ${evalString(len)})`;
        },
        Len(_lenLit, _open, str, _close) {
            semanticsHelper.addInstr("len");
            return `len(${evalString(str)})`;
        },
        Let(_letLit, assign) {
            return evalString(assign);
        },
        LineInput(_lit, _inputLit, stream, _comma, message, _semi, id) {
            semanticsHelper.addInstr("lineInput");
            const streamStr = evalOptionalString(stream.child(0)) || "";
            const messageString = message.sourceString.replace(/\s*[;,]$/, "") || '""';
            const identifier = evalString(id);
            return `${identifier} = await lineInput(${streamStr}${messageString})`;
        },
        List(lit, labelRange, comma, stream) {
            return notSupported(lit, labelRange, comma, stream);
        },
        Load(lit, file, comma, address) {
            return notSupported(lit, file, comma, address);
        },
        Locate(lit, stream, comma, x, comma2, y) {
            return notSupported(lit, stream, comma, x, comma2, y);
        },
        Log(_logLit, _open, num, _close) {
            semanticsHelper.addInstr("log");
            return `log(${evalString(num)})`;
        },
        Log10(_log10Lit, _open, num, _close) {
            semanticsHelper.addInstr("log10");
            return `log10(${evalString(num)})`;
        },
        LowerS(_lowerLit, _open, str, _close) {
            semanticsHelper.addInstr("lower$");
            return `lower$(${evalString(str)})`;
        },
        Mask(lit, num, comma, num2, comma2, num3) {
            return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Max(_maxLit, _open, args, _close) {
            semanticsHelper.addInstr("max");
            return `max(${evalChildren(args.asIteration().children).join(",")})`;
        },
        Memory(lit, num) {
            return notSupported(lit, num);
        },
        Merge(lit, file) {
            return notSupported(lit, file);
        },
        MidS(_midLit, _open, str, _comma1, start, _comma2, len, _close) {
            semanticsHelper.addInstr("mid$");
            return `mid$(${evalString(str)}, ${evalString(start)}${evalOptionalArg(len)})`;
        },
        MidSAssign(_midLit, _open, ident, _comma1, start, _comma2, len, _close, _op, newStr) {
            semanticsHelper.addInstr("mid$Assign");
            const variableName = evalString(ident);
            return `${variableName} = mid$Assign(${variableName}, ${evalString(start)}, ${evalString(newStr)}${evalOptionalArg(len)})`;
        },
        Min(_minLit, _open, args, _close) {
            semanticsHelper.addInstr("min");
            return `min(${evalChildren(args.asIteration().children).join(",")})`;
        },
        Mode(_modeLit, num) {
            semanticsHelper.addInstr("mode");
            return `mode(${evalString(num)})`;
        },
        Move: drawMovePlot,
        Mover: drawMovePlot,
        New: notSupported,
        Next(_nextLit, _variable) {
            // we cannot parse NEXT with multiple variables, if we want to match FOR and NEXT
            semanticsHelper.addIndent(-2);
            return `}`;
        },
        On_numGosub(_onLit, e1, _gosubLit, args) {
            const index = evalString(e1);
            const argumentList = args.asIteration().children.map(child => child.sourceString);
            for (let i = 0; i < argumentList.length; i += 1) {
                const labelString = argumentList[i];
                semanticsHelper.addUsedLabel(labelString, "gosub");
            }
            return `([${argumentList.map((label) => `_${label}`).join(",")}]?.[${index} - 1] || (() => undefined))()`; // 1-based index
        },
        On_numGoto(_lit, _num, gotoLit, labels) {
            const argumentList = labels.asIteration().children.map(child => child.sourceString);
            for (let i = 0; i < argumentList.length; i += 1) {
                const labelString = argumentList[i];
                semanticsHelper.addUsedLabel(labelString, "goto");
            }
            return notSupported(gotoLit, labels.asIteration());
        },
        On_breakCont(lit, breakLit, contLit) {
            return notSupported(lit, breakLit, contLit);
        },
        On_breakGosub(lit, breakLit, gosubLit, label) {
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "gosub");
            return notSupported(lit, breakLit, gosubLit, label);
        },
        On_breakStop(lit, breakLit, stopLit) {
            return notSupported(lit, breakLit, stopLit);
        },
        On_errorGoto(lit, errorLit, gotoLit, label) {
            const labelString = label.sourceString;
            semanticsHelper.addUsedLabel(labelString, "goto");
            return notSupported(lit, errorLit, gotoLit, label);
        },
        Openin(lit, file) {
            return notSupported(lit, file);
        },
        Openout(lit, file) {
            return notSupported(lit, file);
        },
        Origin(_originLit, x, _comma, y, _comma2, win) {
            semanticsHelper.addInstr("origin");
            const winStr = win.numChildren > 0 ? notSupported(win.child(0)) : "";
            return `origin(${evalString(x)}, ${evalString(y)}${winStr})`;
        },
        Out(lit, num, comma, num2) {
            return notSupported(lit, num, comma, num2);
        },
        Paper(_paperLit, stream, _comma, e) {
            semanticsHelper.addInstr("paper");
            const streamStr = evalOptionalString(stream.child(0)) || "";
            return `paper(${streamStr}${evalString(e)})`;
        },
        Peek(lit, open, num, close) {
            return notSupported(lit, open, num, close) + "0";
        },
        Pen(_penLit, stream, _comma, e, _comma2, e2) {
            semanticsHelper.addInstr("pen");
            const streamStr = evalOptionalString(stream.child(0)) || "";
            const modeStr = e2.numChildren > 0 ? notSupported(e2.child(0)) : "";
            return `pen(${streamStr}${evalString(e)}${modeStr})`;
        },
        Pi(_piLit) {
            semanticsHelper.addInstr("pi");
            return `pi`;
        },
        Plot: drawMovePlot,
        Plotr: drawMovePlot,
        Poke(lit, num, comma, num2) {
            return notSupported(lit, num, comma, num2);
        },
        Pos(lit, open, streamLit, num, close) {
            if (evalString(num) !== "0") {
                return notSupported(lit, open, streamLit, num, close) + "0";
            }
            semanticsHelper.addInstr("pos");
            return "pos()";
        },
        PrintArg_strCmp(_cmp, args) {
            const parameterString = evalString(args.children[0]);
            return parameterString;
        },
        PrintArg_using(_printLit, format, _semi, anyArgs) {
            semanticsHelper.addInstr("using");
            const formatString = evalString(format);
            const argumentList = evalChildren(anyArgs.asIteration().children);
            const parameterString = argumentList.join(', ');
            return `using(${formatString}, ${parameterString})`;
        },
        PrintArg_commaOp(_comma) {
            return `"${CommaOpChar}"`; // Unicode arrow right
        },
        StreamArg(streamLit, stream) {
            return notSupported(streamLit, stream);
        },
        Print(_printLit, stream, _comma, args, semi) {
            const streamStr = evalOptionalString(stream.child(0)) || "";
            const argumentList = evalChildren(args.asIteration().children);
            const parameterString = argumentList.join(', ') || "";
            const tag = semanticsHelper.getTag();
            const hasCommaOrTab = parameterString.includes(`"${CommaOpChar}`) || parameterString.includes(`"${TabOpChar}`);
            const printInstr = ((hasCommaOrTab ? "printTab" : "print") + (tag ? "Tag" : ""));
            semanticsHelper.addInstr(printInstr);
            let newlineString = "";
            if (!semi.sourceString) {
                newlineString = parameterString ? `, "\\n"` : `"\\n"`;
            }
            return `${printInstr}(${streamStr}${parameterString}${newlineString})`;
        },
        Rad(_radLit) {
            semanticsHelper.setDeg(false);
            return `/* rad */`; // we assume to check it at compile time
        },
        Randomize(lit, num) {
            return notSupported(lit, num);
        },
        Read(_readlit, args) {
            semanticsHelper.addInstr("read");
            const argumentList = evalChildren(args.asIteration().children);
            const results = argumentList.map(identifier => `${identifier} = read()`);
            return results.join("; ");
        },
        Release(lit, num) {
            return notSupported(lit, num);
        },
        Rem(_remLit, remain) {
            return `// ${remain.sourceString}`;
        },
        Remain(_remainLit, _open, e, _close) {
            semanticsHelper.addInstr("remain");
            return `remain(${evalString(e)})`;
        },
        Renum(lit, num, comma, num2, comma2, num3) {
            return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Restore(_restoreLit, e) {
            const labelString = e.sourceString || "0";
            semanticsHelper.addRestoreLabel(labelString);
            semanticsHelper.addUsedLabel(labelString, "restore");
            semanticsHelper.addInstr("restore");
            return `restore(${labelString})`;
        },
        Resume(lit, labelOrNext) {
            const labelString = labelOrNext.sourceString;
            if (labelString.toLowerCase() !== "next") {
                semanticsHelper.addUsedLabel(labelString, "goto");
            }
            return notSupported(lit, labelOrNext);
        },
        Return(_returnLit) {
            return "return";
        },
        RightS(_rightLit, _open, str, _comma, len, _close) {
            semanticsHelper.addInstr("right$");
            return `right$(${evalString(str)}, ${evalString(len)})`;
        },
        Rnd(_rndLit, _open, e, _close) {
            semanticsHelper.addInstr("rnd");
            const arg = evalOptionalString(e.child(0)) ?? ""; // we ignore arg, but...
            return `rnd(${arg})`;
        },
        Round(_roundLit, _open, num, _comma, decimals, _close) {
            const decimalPlaces = evalOptionalArg(decimals);
            if (decimalPlaces) {
                semanticsHelper.addInstr("round");
                return `round(${evalString(num)}${decimalPlaces})`;
            }
            semanticsHelper.addInstr("round1");
            return `round1(${evalString(num)})`;
            // A better way to avoid rounding errors: https://www.jacklmoore.com/notes/rounding-in-javascript
        },
        Rsx(_rsxLit, cmd, e) {
            const cmdString = adaptIdentName(cmd.sourceString).toLowerCase();
            const rsxArgs = evalOptionalString(e.child(0)) || "";
            if (!knownRsx.includes(cmdString)) {
                return notSupported(_rsxLit, cmd, e);
            }
            const rsxCall = ("rsx" + stringCapitalize(cmdString));
            semanticsHelper.addInstr(rsxCall);
            const asyncStr = ["geolocation", "say"].includes(cmdString) ? "await " : "";
            if (rsxArgs === "") {
                return `${asyncStr}${rsxCall}(${rsxArgs})`;
            }
            // need assign, not so nice to use <RSXFUNCTION>" as separator
            return rsxArgs.replace("<RSXFUNCTION>", `${asyncStr}${rsxCall}(`) + ")";
        },
        RsxAddressOf(_adressOfLit, ident) {
            const identString = evalString(ident).toLowerCase();
            return `@${identString}`;
        },
        RsxArgs(_comma, args) {
            const argumentList = evalChildren(args.asIteration().children);
            // Remove "@" prefix from arguments
            const argumentListNoAddr = argumentList.map(arg => arg.startsWith("@") ? arg.substring(1) : arg);
            // Extract assignments and remove "@" prefix
            const assignList = argumentList.map(arg => arg.startsWith("@") ? arg.substring(1) : undefined);
            // Remove trailing undefined values
            while (assignList.length && assignList[assignList.length - 1] === undefined) {
                assignList.pop();
            }
            // Build the result string
            const assignments = assignList.length ? `[${assignList.join(", ")}] = ` : "";
            const result = `${assignments}<RSXFUNCTION>${argumentListNoAddr.join(", ")}`;
            return result;
        },
        Run(lit, labelOrFileOrNoting) {
            const labelString = labelOrFileOrNoting.sourceString;
            if (labelString !== "" && !labelString.startsWith('"')) {
                semanticsHelper.addUsedLabel(labelString, "goto");
            }
            return notSupported(lit, labelOrFileOrNoting);
        },
        Save(lit, file, comma, type, comma2, num, comma3, num2, comma4, num3) {
            return notSupported(lit, file, comma, type, comma2, num, comma3, num2, comma4, num3);
        },
        Sgn(_sgnLit, _open, num, _close) {
            semanticsHelper.addInstr("sgn");
            return `sgn(${evalString(num)})`;
        },
        Sin: cosSinTan,
        Sound(lit, state, comma, period, comma2, args) {
            return notSupported(lit, state, comma, period, comma2, args);
        },
        SpaceS(_stringLit, _open, num, _close) {
            semanticsHelper.addInstr("space$");
            return `space$(${evalString(num)})`;
        },
        Spc(_lit, _open, num, _close) {
            semanticsHelper.addInstr("spc");
            return `spc(${evalString(num)})`;
        },
        Speed_ink(lit, inkLit, num, comma, num2) {
            return notSupported(lit, inkLit, num, comma, num2);
        },
        Speed_key(lit, keyLit, num, comma, num2) {
            return notSupported(lit, keyLit, num, comma, num2);
        },
        Speed_write(lit, writeLit, num) {
            return notSupported(lit, writeLit, num);
        },
        Sq(lit, open, num, close) {
            return notSupported(lit, open, num, close) + "0";
        },
        Sqr(_sqrLit, _open, num, _close) {
            semanticsHelper.addInstr("sqr");
            return `sqr(${evalString(num)})`;
        },
        Stop(_stopLit) {
            semanticsHelper.addInstr("stop");
            return `return stop()`;
        },
        StrS(_strLit, _open, num, _close) {
            semanticsHelper.addInstr("str$");
            return `str$(${evalString(num)})`;
        },
        StringS_str(_stringLit, _open, len, _commaLit, chr, _close) {
            // Note: we do not use charAt(0) to get just one char
            semanticsHelper.addInstr("string$Str");
            return `string$Str(${evalString(len)}, ${evalString(chr)})`;
        },
        StringS_num(_stringLit, _open, len, _commaLit, num, _close) {
            semanticsHelper.addInstr("string$Num");
            return `string$Num(${evalString(len)}, ${evalString(num)})`;
        },
        Symbol_def(lit, args) {
            return notSupported(lit, args.asIteration());
        },
        Symbol_after(lit, afterLit, num) {
            return notSupported(lit, afterLit, num);
        },
        Tab(_lit, _open, num, _close) {
            return `"${TabOpChar}" + String(${evalString(num)})`; // Unicode double arrow right
        },
        Tag(lit, stream) {
            //semanticsHelper.addInstr("tag");
            semanticsHelper.setTag(true);
            const streamStr = evalOptionalString(stream.child(0)) || "";
            if (streamStr) {
                return notSupported(lit, stream);
            }
            return `/* tag */`; // we assume to check it at compile time
            //return `tag(${streamStr})`;
        },
        Tagoff(lit, stream) {
            //semanticsHelper.addInstr("tagoff");
            semanticsHelper.setTag(false);
            const streamStr = evalOptionalString(stream.child(0)) || "";
            if (streamStr) {
                return notSupported(lit, stream);
            }
            return `/* tagoff */`; // we assume to check it at compile time
            //eturn `tagoff(${streamStr})`;
        },
        Tan: cosSinTan,
        Test(lit, open, num, comma, num2, close) {
            return notSupported(lit, open, num, comma, num2, close) + "0";
        },
        Testr(lit, open, num, comma, num2, close) {
            return notSupported(lit, open, num, comma, num2, close) + "0";
        },
        Time(_timeLit) {
            semanticsHelper.addInstr("time");
            return `time()`;
        },
        Troff: notSupported,
        Tron: notSupported,
        Unt(_lit, _open, num, _close) {
            semanticsHelper.addInstr("unt");
            return `unt(${evalString(num)})`;
        },
        UpperS(_upperLit, _open, str, _close) {
            semanticsHelper.addInstr("upper$");
            return `upper$(${evalString(str)})`;
        },
        Val(_upperLit, _open, e, _close) {
            const numPattern = /^"[\\+\\-]?\d*\.?\d+(?:[Ee][\\+\\-]?\d+)?"$/;
            const numStr = evalString(e);
            if (numPattern.test(numStr)) { // for non-hex/bin number strings we can use this simple version
                semanticsHelper.addInstr("val1");
                return `val1(${numStr})`;
            }
            semanticsHelper.addInstr("val");
            return `val(${numStr})`;
        },
        Vpos(lit, open, streamLit, num, close) {
            if (evalString(num) !== "0") {
                return notSupported(lit, open, streamLit, num, close) + "0";
            }
            semanticsHelper.addInstr("vpos");
            return "vpos()";
        },
        Wait(lit, num, comma, num2, comma2, num3) {
            return notSupported(lit, num, comma, num2, comma2, num3);
        },
        Wend(_wendLit) {
            semanticsHelper.addIndent(-2);
            return '}';
        },
        While(_whileLit, e) {
            const cond = evalString(e);
            semanticsHelper.addIndent(2);
            return `while (${cond}) {`;
        },
        WhileWendBlock: loopBlock,
        Width(lit, num) {
            return notSupported(lit, num);
        },
        Window_def(lit, stream, comma0, num, comma, num2, comma2, num3, comma3, num4) {
            return notSupported(lit, stream, comma0, num, comma, num2, comma2, num3, comma3, num4);
        },
        Window_swap(lit, swapLit, num, comma, num2) {
            return notSupported(lit, swapLit, num, comma, num2);
        },
        Write(_printLit, stream, _comma, args) {
            const writeInst = semanticsHelper.getTag() ? "writeTag" : "write";
            semanticsHelper.addInstr(writeInst);
            const streamStr = evalOptionalString(stream.child(0)) || "";
            const parameterString = evalChildren(args.asIteration().children).join(', ');
            return `${writeInst}(${streamStr}${parameterString})`;
        },
        Xpos(_xposLit) {
            semanticsHelper.addInstr("xpos");
            return `xpos()`;
        },
        Ypos(_xposLit) {
            semanticsHelper.addInstr("ypos");
            return `ypos()`;
        },
        Zone(_lit, num) {
            semanticsHelper.addInstr("zone");
            return `zone(${evalString(num)})`;
        },
        AndExp_and(a, _op, b) {
            return `${evalString(a)} & ${evalString(b)}`;
        },
        NotExp_not(_op, e) {
            return `~(${evalString(e)})`;
        },
        OrExp_or(a, _op, b) {
            return `${evalString(a)} | ${evalString(b)}`;
        },
        XorExp_xor(a, _op, b) {
            return `${evalString(a)} ^ ${evalString(b)}`;
        },
        AddExp_minus(a, _op, b) {
            return `${evalString(a)} - ${evalString(b)}`;
        },
        AddExp_plus(a, _op, b) {
            return `${evalString(a)} + ${evalString(b)}`;
        },
        CmpExp_eq(a, _op, b) {
            return createComparisonExpression(a, "===", b);
        },
        CmpExp_ge(a, _op, b) {
            return createComparisonExpression(a, ">=", b);
        },
        CmpExp_gt(a, _op, b) {
            return createComparisonExpression(a, ">", b);
        },
        CmpExp_le(a, _op, b) {
            return createComparisonExpression(a, "<=", b);
        },
        CmpExp_lt(a, _op, b) {
            return createComparisonExpression(a, "<", b);
        },
        CmpExp_ne(a, _op, b) {
            return createComparisonExpression(a, "!==", b);
        },
        DivExp_div(a, _op, b) {
            return `((${evalString(a)} / ${evalString(b)}) | 0)`;
        },
        ExpExp_power(a, _, b) {
            return `Math.pow(${evalString(a)}, ${evalString(b)})`;
        },
        ModExp_mod(a, _op, b) {
            return `${evalString(a)} % ${evalString(b)}`;
        },
        MulExp_divide(a, _op, b) {
            return `${evalString(a)} / ${evalString(b)}`;
        },
        MulExp_times(a, _op, b) {
            return `${evalString(a)} * ${evalString(b)}`;
        },
        PriExp_neg(_op, e) {
            return `-${evalString(e)}`;
        },
        PriExp_paren(_open, e, _close) {
            return `(${evalString(e)})`;
        },
        PriExp_pos(_op, e) {
            return `+${evalString(e)}`;
        },
        StrAddExp_plus(a, _op, b) {
            return `${evalString(a)} + ${evalString(b)}`;
        },
        StrCmpExp_eq(a, _op, b) {
            return `-(${evalString(a)} === ${evalString(b)})`;
        },
        StrCmpExp_ge(a, _op, b) {
            return `-(${evalString(a)} >= ${evalString(b)})`;
        },
        StrCmpExp_gt(a, _op, b) {
            return `-(${evalString(a)} > ${evalString(b)})`;
        },
        StrCmpExp_le(a, _op, b) {
            return `-(${evalString(a)} <= ${evalString(b)})`;
        },
        StrCmpExp_lt(a, _op, b) {
            return `-(${evalString(a)} < ${evalString(b)})`;
        },
        StrCmpExp_ne(a, _op, b) {
            return `-(${evalString(a)} !== ${evalString(b)})`;
        },
        StrPriExp_paren(_open, e, _close) {
            return `(${evalString(e)})`;
        },
        ArrayArgs(args) {
            return evalChildren(args.asIteration().children).join("][");
        },
        ArrayIdent(ident, _open, e, _close) {
            const identName = evalString(ident).toLowerCase();
            if (semanticsHelper.isRoutineFunction(identName)) {
                const argumentsList = e.asIteration().children.map(argument => evalString(argument)).join(", ");
                return `await ${identName}(${argumentsList})`;
            }
            const name = semanticsHelper.getVariable(identName, "A");
            return `${name}[${evalString(e)}]`;
        },
        DimArrayArgs(args) {
            return evalChildren(args.asIteration().children).join(", ");
        },
        DimArrayIdent(ident, _open, indices, _close) {
            const identStr = semanticsHelper.getVariable(evalString(ident), "A");
            const indicesStr = evalString(indices);
            const isMultiDimensional = indicesStr.includes(","); // also for expressions containing comma
            const isStringIdent = identStr.endsWith("$");
            const valueStr = isStringIdent ? ', ""' : "";
            const indicesStr2 = isMultiDimensional ? `[${indicesStr}]` : indicesStr;
            const instr = isMultiDimensional ? "dim" :
                !isStringIdent && semanticsHelper.getVarLetterType(identStr) === "I" ? "dim1i16" : "dim1";
            semanticsHelper.addInstr(instr);
            return `${identStr} = ${instr}(${indicesStr2}${valueStr})`;
        },
        StrArrayIdent(ident, _open, e, _close) {
            const name = semanticsHelper.getVariable(evalString(ident), "A");
            return `${name}[${evalString(e)}]`;
        },
        EraseIdent(ident) {
            const name = semanticsHelper.getVariable(evalString(ident), "A"); // for erase we have arrayvariables but withoutt indices
            return name;
        },
        CondExp(e) {
            return evalString(e).replace(/^-?(\(.*\))$/, '$1'); // remove "-" in top-level condition
        },
        dataUnquoted(data) {
            const str = data.sourceString;
            if (!isNaN(Number(str))) {
                return str;
            }
            return notSupported(data) + `"${str}"`;
        },
        decimalValue(value) {
            const valueStr = value.sourceString.replace(/^(-?)(0+)(\d)/, "$1$3"); // avoid octal numbers: remove leading zeros, but keep sign
            if (valueStr !== value.sourceString) {
                notSupported(value);
            }
            return valueStr;
        },
        hexValue(_prefix, value) {
            return `0x${value.sourceString}`;
        },
        binaryValue(_prefix, value) {
            return `0b${value.sourceString}`;
        },
        string(_quote1, e, quote2) {
            const str = e.sourceString.replace(/\\/g, "\\\\"); // escape backslashes
            const varStr = quote2.sourceString !== '"' ? notSupported(quote2).replace("\n", "eol") : "";
            return `"${str}"${varStr}`;
        },
        PlainIdent(ident) {
            const name = evalString(ident);
            return semanticsHelper.getVariable(name);
        },
        StrPlainIdent(ident) {
            const name = evalString(ident);
            return semanticsHelper.getVariable(name);
        },
        ident(ident, suffix) {
            const name = adaptIdentName(ident.sourceString);
            const suffixStr = suffix.numChildren > 0 ? suffix.child(0).sourceString : undefined;
            if (suffixStr !== undefined) { // real or integer suffix
                return name + notSupported(suffix);
            }
            return name; //semanticsHelper.getVariable(name);
        },
        fnIdent(fn, _space, ident, suffix) {
            const name = fn.sourceString + adaptIdentName(ident.sourceString);
            const suffixStr = suffix.numChildren > 0 ? suffix.child(0).sourceString : undefined;
            if (suffixStr !== undefined) { // real or integer suffix
                return semanticsHelper.getVariable(name) + notSupported(suffix);
            }
            return semanticsHelper.getVariable(name);
        },
        strIdent(ident, typeSuffix) {
            const name = adaptIdentName(ident.sourceString) + typeSuffix.sourceString;
            return name; //semanticsHelper.getVariable(name);
        },
        strFnIdent(fn, _space, ident, typeSuffix) {
            const name = fn.sourceString + adaptIdentName(ident.sourceString) + typeSuffix.sourceString;
            return semanticsHelper.getVariable(name);
        }
    };
    return semantics;
}
export class Semantics {
    constructor() {
        this.helper = new SemanticsHelper();
    }
    resetParser() {
        this.helper.resetParser();
    }
    getUsedLabels() {
        return this.helper.getUsedLabels();
    }
    getSemanticsActions() {
        return getSemanticsActions(this.helper);
    }
    getSemanticsActionDict() {
        return this.getSemanticsActions();
    }
    getHelper() {
        return this.helper;
    }
}
//# sourceMappingURL=Semantics.js.map