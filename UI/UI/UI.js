import { SearchHandler } from "./SearchHandler";
import { LocoBasicMode } from "./LocoBasicMode";
import { VmMain } from "./VmMain";
function initHtmlElements() {
    const doc = window.document;
    return {
        autoCompileInput: doc.getElementById("autoCompileInput"),
        autoExecuteInput: doc.getElementById("autoExecuteInput"),
        basicArea: doc.getElementById("basicArea"),
        basicEditor: doc.getElementById("basicEditor"),
        basicReplaceButton: window.document.getElementById("basicReplaceButton"),
        basicReplaceAllButton: window.document.getElementById("basicReplaceAllButton"),
        basicReplaceInput: doc.getElementById("basicReplaceInput"),
        basicSearchButton: window.document.getElementById("basicSearchButton"),
        basicSearchInput: doc.getElementById("basicSearchInput"),
        basicSearchNextButton: window.document.getElementById("basicSearchNextButton"),
        basicSearchPrevButton: window.document.getElementById("basicSearchPrevButton"),
        basicSearchPopover: doc.getElementById("basicSearchPopover"),
        compileButton: doc.getElementById("compileButton"),
        compiledArea: doc.getElementById("compiledArea"),
        compiledEditor: doc.getElementById("compiledEditor"),
        compiledReplaceButton: window.document.getElementById("compiledReplaceButton"),
        compiledReplaceAllButton: window.document.getElementById("compiledReplaceAllButton"),
        compiledReplaceInput: doc.getElementById("compiledReplaceInput"),
        compiledSearchButton: window.document.getElementById("compiledSearchButton"),
        compiledSearchInput: doc.getElementById("compiledSearchInput"),
        compiledSearchNextButton: window.document.getElementById("compiledSearchNextButton"),
        compiledSearchPrevButton: window.document.getElementById("compiledSearchPrevButton"),
        compiledSearchPopover: doc.getElementById("compiledSearchPopover"),
        convertButton: doc.getElementById("convertButton"),
        convertPopover: doc.getElementById("convertPopover"),
        databaseSelect: doc.getElementById("databaseSelect"),
        enterButton: doc.getElementById("enterButton"),
        exampleSearchClearButton: doc.getElementById("exampleSearchClearButton"),
        exampleSearchInput: doc.getElementById("exampleSearchInput"),
        exampleSelect: doc.getElementById("exampleSelect"),
        implementationSelect: doc.getElementById("implementationSelect"),
        executeButton: doc.getElementById("executeButton"),
        exportSvgButton: doc.getElementById("exportSvgButton"),
        frameInput: window.document.getElementById("frameInput"),
        frameInputLabelNumber: window.document.getElementById("frameInputLabelNumber"),
        fullscreenButton: doc.getElementById("fullscreenButton"),
        helpButton: doc.getElementById("helpButton"),
        labelAddButton: doc.getElementById("labelAddButton"),
        labelRemoveButton: doc.getElementById("labelRemoveButton"),
        outputArea: doc.getElementById("outputArea"),
        outputConsoleInput: doc.getElementById("outputConsoleInput"),
        outputOptionsButton: doc.getElementById("outputOptionsButton"),
        outputOptionsPopover: doc.getElementById("outputOptionsPopover"),
        outputText: doc.getElementById("outputText"),
        pauseButton: doc.getElementById("pauseButton"),
        resetButton: doc.getElementById("resetButton"),
        resumeButton: doc.getElementById("resumeButton"),
        showBasicInput: doc.getElementById("showBasicInput"),
        showCompiledInput: doc.getElementById("showCompiledInput"),
        showOutputInput: doc.getElementById("showOutputInput"),
        standaloneButton: doc.getElementById("standaloneButton"),
        startSpeechButton: doc.getElementById("startSpeechButton"),
        stopButton: doc.getElementById("stopButton"),
        userKeys: doc.getElementById("userKeys")
    };
}
const escapeText = (str) => str.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export class UI {
    constructor() {
        this.compiledMessages = [];
        this.compiledSource = "";
        this.initialUserAction = false;
        this.locoVmWorkerName = "";
        this.isMobile = false;
        this.keyMap = {
            "ArrowUp-ArrowUp": "\xf0",
            "ArrowDown-ArrowDown": "\xf1",
            "ArrowLeft-ArrowLeft": "\xf2",
            "ArrowRight-ArrowRight": "\xf3",
            "Backspace-Backspace": "\x7f",
            "Dead-Equal": "\xb4", // ´
            "Dead-Equal-shift": "`",
            "Dead-IntlBackslash": "^",
            "Dead-KeyN": "~",
            "Delete-Delete": "\x10",
            "Escape-Escape": "\x42", // not really used
            "Enter-Enter": "\x0d",
            "Enter-NumpadEnter": "\x0d",
            "Tab-Tab": "\x09"
        };
        this.addOutputText = (str, needCls, hasGraphics) => {
            const outputText = this.htmlElements.outputText;
            if (needCls) {
                outputText.innerHTML = str; // how to catch DOM error, e.g. from errors in SVG?
                if (!hasGraphics) {
                    this.htmlElements.exportSvgButton.disabled = true;
                }
            }
            else {
                outputText.innerHTML += str;
            }
            if (hasGraphics) {
                this.htmlElements.exportSvgButton.disabled = false;
            }
            else {
                this.scrollToBottom(outputText);
            }
        };
        this.addOutputToBrowserConsole = (str, needCls, hasGraphics) => {
            if (needCls) {
                console.clear();
            }
            if (hasGraphics) {
                const svgDataUrl = `data:image/svg+xml;base64,${btoa(str)}`; // we assume the str is the full SVG content
                console.log('%c ', `background-image: url(${svgDataUrl}); padding-left: 320px; padding-top: 200px;`);
            }
            else {
                console.log(str);
            }
        };
        this.onSetUiKeys = (codes) => {
            const userKeys = this.htmlElements.userKeys;
            if (codes[0] === 0) {
                userKeys.innerHTML = "";
            }
            else {
                userKeys.innerHTML += codes.map(code => {
                    const char = code === 32 ? "&nbsp;" : String.fromCharCode(code);
                    return `<button data-key="${code}" title="${char}">${char}</button>`;
                }).join("");
            }
        };
        this.onGeolocation = async () => {
            if (navigator.geolocation) {
                return new Promise((resolve, reject) => {
                    this.geolocationPromiseRejecter = reject;
                    const positionCallback = (position) => {
                        const { latitude, longitude } = position.coords;
                        const json = {
                            latitude,
                            longitude
                        };
                        resolve(JSON.stringify(json));
                        this.geolocationPromiseRejecter = undefined;
                    };
                    const rejectCallback = (error) => {
                        reject(`ERROR: Geolocation error (${error.code}): ${error.message}`);
                        this.geolocationPromiseRejecter = undefined;
                    };
                    const options = {
                        enableHighAccuracy: true,
                        timeout: 10000,
                        maximumAge: 0
                    };
                    navigator.geolocation.getCurrentPosition(positionCallback, rejectCallback, options);
                });
            }
            return Promise.reject("ERROR: Geolocation is not supported by this browser.");
        };
        this.onSpeak = async (text, pitch) => {
            const debug = this.getCore().getConfigMap().debug;
            if (debug) {
                console.log("onSpeak: ", text, pitch);
            }
            const msg = await this.getSpeechSynthesisUtterance();
            if (this.htmlElements.stopButton.disabled) { // Stop button inactive, program already stopped?
                return Promise.reject("Speech canceled.");
            }
            msg.text = text;
            msg.pitch = pitch; // 0 to 2
            return new Promise((resolve, reject) => {
                msg.onend = () => resolve();
                msg.onerror = (event) => {
                    reject(new Error(`Speech synthesis: ${event.error}`));
                };
                window.speechSynthesis.speak(msg);
            });
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onExecuteButtonClick = async (_event) => {
            if (this.hasCompiledError()) {
                return;
            }
            this.beforeExecute();
            const compiledScript = this.getCompiledCm().getValue(); // Execute the compiled script
            const output = await this.getVmMain().run(compiledScript);
            if (output) { // some remaining output?
                this.addOutputText(output);
            }
            if (this.compiledMessages.length) { // compile warning messages?
                const messageString = escapeText(this.compiledMessages.join("\n"));
                this.addOutputText(`<hr><details><summary>Compile warning messages: ${this.compiledMessages.length}</summary>${messageString}</details>`);
            }
            this.afterExecute();
        };
        this.onCompiledTextChange = () => {
            if (this.hasCompiledError()) {
                return;
            }
            if (this.htmlElements.autoExecuteInput.checked) {
                const executeButton = this.htmlElements.executeButton;
                if (!executeButton.disabled) {
                    executeButton.dispatchEvent(new Event("click"));
                }
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompileButtonClick = (_event) => {
            const core = this.getCore();
            this.htmlElements.compileButton.disabled = true;
            const input = this.getBasicCm().getValue();
            UI.asyncDelay(() => {
                const { compiledScript, messages } = core.compileScript(input);
                this.compiledMessages = messages;
                this.compiledSource = input;
                this.getCompiledCm().setValue(compiledScript);
                this.htmlElements.compileButton.disabled = false;
                if (!compiledScript.startsWith("ERROR:")) {
                    this.htmlElements.labelRemoveButton.disabled = false;
                }
            }, 1);
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onEnterButtonClick = (_event) => {
            this.putKeys("\r");
            this.clickStartSpeechButton(); // we just did a user interaction
        };
        this.onAutoCompileInputChange = (event) => {
            const autoCompileInput = event.target;
            this.updateConfigParameter("autoCompile", autoCompileInput.checked);
        };
        this.onAutoExecuteInputChange = (event) => {
            const autoExecuteInput = event.target;
            this.updateConfigParameter("autoExecute", autoExecuteInput.checked);
        };
        this.onShowOutputInputChange = (event) => {
            const showOutputInput = event.target;
            const outputArea = this.htmlElements.outputArea;
            outputArea.hidden = !showOutputInput.checked;
            this.updateConfigParameter("showOutput", showOutputInput.checked);
        };
        this.onShowBasicInputChange = (event) => {
            const showBasicInput = event.target;
            const basicArea = this.htmlElements.basicArea;
            basicArea.hidden = !showBasicInput.checked;
            if (!basicArea.hidden) {
                this.getBasicCm().refresh();
            }
            this.updateConfigParameter("showBasic", showBasicInput.checked);
        };
        this.onShowCompiledInputChange = (event) => {
            const showCompiledInput = event.target;
            const compiledArea = this.htmlElements.compiledArea;
            compiledArea.hidden = !showCompiledInput.checked;
            if (!compiledArea.hidden) {
                this.getCompiledCm().refresh();
            }
            this.updateConfigParameter("showCompiled", showCompiledInput.checked);
        };
        this.onOutputConsoleInputChange = (event) => {
            const outputConsoleInput = event.target;
            this.updateConfigParameter("outputConsole", outputConsoleInput.checked);
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onStopButtonClick = (_event) => {
            this.cancelSpeech(); // maybe a speech was waiting
            this.cancelGeolocation(); // maybe a geolocation was waiting
            this.clickStartSpeechButton(); // we just did a user interaction
            this.htmlElements.stopButton.disabled = true;
            this.htmlElements.pauseButton.disabled = true;
            this.htmlElements.resumeButton.disabled = true;
            // Resolve any pending input
            if (this.consoleInputKey) {
                this.consoleInputKey(null);
            }
            this.getVmMain().stop();
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onPauseButtonClick = (_event) => {
            this.cancelSpeech(); // maybe a speech was waiting
            this.clickStartSpeechButton(); // we just did a user interaction
            this.htmlElements.pauseButton.disabled = true;
            this.htmlElements.resumeButton.disabled = false;
            this.getVmMain().pause();
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onResumeButtonClick = (_event) => {
            this.htmlElements.pauseButton.disabled = false;
            this.htmlElements.resumeButton.disabled = true;
            this.getVmMain().resume();
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onResetButtonClick = (_event) => {
            this.cancelSpeech();
            this.cancelGeolocation(); // maybe a geolocation was waiting
            this.clickStartSpeechButton(); // we just did a user interaction
            // Resolve any pending input
            if (this.consoleInputKey) {
                this.consoleInputKey(null);
            }
            this.getVmMain().reset();
            const frameInput = this.htmlElements.frameInput;
            if (Number(frameInput.value) !== 50) {
                frameInput.value = "50"; // default frame rate
                frameInput.dispatchEvent(new Event("change"));
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onOutputOptionsButtonClick = (_event) => {
            this.togglePopoverHidden(this.htmlElements.outputOptionsPopover);
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onConvertButtonClick = (_event) => {
            this.togglePopoverHidden(this.htmlElements.convertPopover);
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicSearchButtonClick = (_event) => {
            const basicSearchPopover = this.htmlElements.basicSearchPopover;
            this.togglePopoverHidden(basicSearchPopover);
            if (!basicSearchPopover.hidden) {
                this.htmlElements.basicSearchInput.focus();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledSearchButtonClick = (_event) => {
            const compiledSearchPopover = this.htmlElements.compiledSearchPopover;
            this.togglePopoverHidden(compiledSearchPopover);
            if (!compiledSearchPopover.hidden) {
                this.htmlElements.compiledSearchInput.focus();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicReplaceButtonClick = (_event) => {
            if (this.basicSearchHandler) {
                this.basicSearchHandler.replace();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicReplaceAllButtonClick = (_event) => {
            if (this.basicSearchHandler) {
                this.basicSearchHandler.replaceAll();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledReplaceButtonClick = (_event) => {
            if (this.compiledSearchHandler) {
                this.compiledSearchHandler.replace();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledReplaceAllButtonClick = (_event) => {
            if (this.compiledSearchHandler) {
                this.compiledSearchHandler.replaceAll();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicSearchNextButtonClick = (_event) => {
            if (this.basicSearchHandler) {
                this.basicSearchHandler.searchNext();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicSearchPrevButtonClick = (_event) => {
            if (this.basicSearchHandler) {
                this.basicSearchHandler.searchPrev();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledSearchNextButtonClick = (_event) => {
            if (this.compiledSearchHandler) {
                this.compiledSearchHandler.searchNext();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledSearchPrevButtonClick = (_event) => {
            if (this.compiledSearchHandler) {
                this.compiledSearchHandler.searchPrev();
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onBasicSearchInputChange = (_event) => {
            // Update search as user types (CodeMirror search addon will handle this)
        };
        this.onBasicSearchInputKeydown = (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                // Check if Shift is pressed for previous search
                if (event.shiftKey) {
                    this.onBasicSearchPrevButtonClick(event);
                    this.setDelayedFocus(this.htmlElements.basicSearchPrevButton);
                }
                else {
                    this.onBasicSearchNextButtonClick(event);
                    this.setDelayedFocus(this.htmlElements.basicSearchNextButton);
                }
            }
            else if (event.key === "f" && (event.metaKey === true || event.ctrlKey === true)) {
                event.preventDefault();
                this.onBasicSearchNextButtonClick(event);
                this.setDelayedFocus(this.htmlElements.basicSearchNextButton);
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onCompiledSearchInputChange = (_event) => {
            // Update search as user types
        };
        this.onCompiledSearchInputKeydown = (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                // Check if Shift is pressed for previous search
                if (event.shiftKey) {
                    this.onCompiledSearchPrevButtonClick(event);
                }
                else {
                    this.onCompiledSearchNextButtonClick(event);
                }
            }
            else if (event.key === "f" && (event.metaKey === true || event.ctrlKey === true)) {
                event.preventDefault();
                this.onCompiledSearchNextButtonClick(event);
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onExampleSearchInputInput = async (_event) => {
            const core = this.getCore();
            const config = core.getConfigMap();
            const exampleFilter = this.htmlElements.exampleSearchInput.value.toLowerCase();
            this.updateConfigParameter("exampleFilter", exampleFilter);
            //config.exampleFilter = exampleFilter;
            const databaseMap = core.getDatabaseMap();
            const databaseItem = databaseMap[config.database];
            const exampleMap = await this.getExampleMap(databaseItem);
            this.setExampleSelectOptions(exampleMap, config.example, exampleFilter);
            const exampleSelect = this.htmlElements.exampleSelect;
            if (exampleSelect.options.length === 1) {
                exampleSelect.selectedIndex = 0;
                exampleSelect.dispatchEvent(new Event("change"));
            }
        };
        this.onExampleSearchInputKeydown = (event) => {
            const exampleSelect = this.htmlElements.exampleSelect;
            if (exampleSelect.value === "") {
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                this.htmlElements.exampleSelect.focus();
            }
        };
        this.onExampleSelectKeydown = (event) => {
            const exampleSelect = this.htmlElements.exampleSelect;
            if (exampleSelect.value === "") {
                return;
            }
            if (event.key === "Enter") {
                event.preventDefault();
                if (exampleSelect.options.length === 1) {
                    exampleSelect.selectedIndex = 0;
                    exampleSelect.dispatchEvent(new Event("change"));
                }
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onExampleSearchClearButtonClick = (_event) => {
            const exampleSearchInput = this.htmlElements.exampleSearchInput;
            exampleSearchInput.value = '';
            exampleSearchInput.dispatchEvent(new Event("input"));
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onFullscreenButtonClick = async (_event) => {
            const outputText = this.htmlElements.outputText;
            const fullscreenchangedHandler = (event) => {
                const target = event.target;
                if (!document.fullscreenElement) {
                    target.removeEventListener("fullscreenchange", fullscreenchangedHandler);
                }
            };
            outputText.addEventListener("fullscreenchange", fullscreenchangedHandler); // { once: true}?
            await outputText.requestFullscreen.call(outputText); // can we ALLOW_KEYBOARD_INPUT?
        };
        this.onFrameInputChange = (event) => {
            const frameInput = event.target;
            const value = Number(frameInput.value);
            this.getVmMain().frameTime(value);
            this.htmlElements.frameInputLabelNumber.innerText = `${frameInput.value}`;
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onLabelAddButtonClick = (_event) => {
            const input = this.getBasicCm().getValue();
            const output = input ? UI.addLabels(input) : "";
            if (output && output !== input) {
                this.getBasicCm().setValue(output);
            }
        };
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        this.onLabelRemoveButtonClick = (_event) => {
            const input = this.getBasicCm().getValue();
            const core = this.getCore();
            const semantics = core.getSemantics();
            const usedLabels = semantics.getUsedLabels();
            const allUsedLabels = {};
            for (const type of Object.keys(usedLabels)) {
                for (const label of Object.keys(usedLabels[type])) {
                    allUsedLabels[label] = true;
                }
            }
            const output = UI.removeUnusedLabels(input, allUsedLabels);
            if (output && output !== input) {
                this.getBasicCm().setValue(output);
            }
        };
        this.onBasicTextChange = async () => {
            this.htmlElements.labelRemoveButton.disabled = true;
            if (this.htmlElements.autoCompileInput.checked) {
                const compileButton = this.htmlElements.compileButton;
                if (!compileButton.disabled) {
                    compileButton.dispatchEvent(new Event("click"));
                }
            }
        };
        this.onImplementationSelectChange = (event) => {
            const implementationSelect = event.target;
            const example = this.getCore().getExample(this.getCore().getConfigMap().example);
            const implementationId = implementationSelect.value;
            const implementation = example?.implementations?.find((item) => item.id === implementationId);
            if (!example || !implementation) {
                console.warn("onImplementationSelectChange: implementation not found:", implementationId);
                return;
            }
            const currentImplementation = example.implementations?.find((item) => item.id === example.implementation);
            if (currentImplementation) {
                currentImplementation.script = this.getBasicCm().getValue();
            }
            example.implementation = implementation.id;
            example.script = implementation.script;
            this.updateConfigParameter("implementation", implementation.id);
            this.getBasicCm().setValue(implementation.script);
        };
        this.onExampleSelectChange = async (event) => {
            const exampleSelect = event.target;
            const exampleName = exampleSelect.value;
            if (this.getVmMain().isRunning()) {
                const stopTimeout = 300;
                this.htmlElements.stopButton.dispatchEvent(new Event("click")); // stop running program
                await this.getVmMain().waitForFinish(stopTimeout); // wait max x ms until termination
            }
            this.addOutputText("", true); // clear output
            const example = this.getCore().getExample(exampleName); //.script || "";
            if (example) {
                this.updateConfigParameter("example", exampleName);
                const script = await this.getExampleScript(example);
                this.setImplementationSelectOptions(example);
                this.getBasicCm().setValue(script);
            }
            else {
                console.warn("onExampleSelectChange: example not found:", exampleName);
            }
        };
        this.onDatabaseSelectChange = async (event) => {
            const core = this.getCore();
            const databaseSelect = event.target;
            const database = databaseSelect.value;
            const config = core.getConfigMap();
            config.database = database;
            const databaseMap = core.getDatabaseMap();
            const databaseItem = databaseMap[database];
            if (databaseItem) {
                this.updateConfigParameter("database", database);
            }
            const exampleMap = await this.getExampleMap(databaseItem);
            this.setExampleSelectOptions(exampleMap, config.example, config.exampleFilter);
            // Clear search input when database changes
            // TODO this.htmlElements.exampleSearchInput.value = "";
            const exampleSelect = this.htmlElements.exampleSelect;
            exampleSelect.dispatchEvent(new Event("change"));
        };
        this.onHelpButtonClick = () => {
            window.open("https://github.com/benchmarko/LocoBasic/#readme");
        };
        this.onExportSvgButtonClick = () => {
            const outputText = this.htmlElements.outputText;
            const svgElements = outputText.getElementsByTagName("svg");
            if (!svgElements.length) {
                console.warn("onExportSvgButtonClick: No SVG found.");
                return;
            }
            const svgElement = svgElements[0];
            const svgData = svgElement.outerHTML;
            const preface = '<?xml version="1.0" standalone="no"?>\r\n';
            const svgBlob = new Blob([preface, svgData], {
                type: "image/svg+xml;charset=utf-8"
            });
            const example = this.getExampleName();
            const filename = `${example}.svg`;
            UI.fnDownloadBlob(svgBlob, filename);
        };
        this.onStandaloneButtonClick = async () => {
            const locoVmWorker = await this.getLocoVmWorker();
            const core = this.getCore();
            const compiledScript = this.getCompiledCm().getValue();
            const usedInstrMap = core.getSemantics().getHelper().getInstrMap();
            const output = core.createStandaloneScript(locoVmWorker, compiledScript, Object.keys(usedInstrMap), "vm\\.", core.getConfigMap().standaloneTerminal);
            const blob = new Blob([output], { type: "text/javascript" });
            const objectURL = window.URL.createObjectURL(blob);
            const win = window.open(objectURL, "Standalone Script", "width=640,height=300,resizable=yes,scrollbars=yes,dependent=yes");
            if (win && win.focus) {
                win.focus();
            }
            window.URL.revokeObjectURL(objectURL);
        };
        this.testGetMethods = () => {
            return {
                parseUserKeys: UI.parseUserKeys
            };
        };
        this.fnOnKeyPressHandler = (event) => this.onOutputTextKeydown(event);
        this.fnOnClickHandler = (event) => this.onOutputTextClick(event);
        this.fnOnUserKeyClickHandler = (event) => this.onUserKeyClick(event);
        this.htmlElements = initHtmlElements();
    }
    isCodeMirrorSetValue(args) {
        // CodeMirror passes change metadata in args[1][0].origin
        // "setValue" indicates programmatic change (not user input)
        const changeMetadata = args?.[1]?.[0];
        return changeMetadata?.origin === "setValue";
    }
    debounce(func, getDelay) {
        let timeoutId;
        return (...args) => {
            // Use immediate delay (0ms) for programmatic changes, normal delay for user input
            const delay = this.isCodeMirrorSetValue(args) ? 0 : getDelay();
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                func(...args);
            }, delay);
        };
    }
    static asyncDelay(fn, timeout) {
        window.setTimeout(fn, timeout);
    }
    getCore() {
        return this.core;
    }
    getVmMain() {
        return this.vmMain;
    }
    getBasicCm() {
        return this.basicCm;
    }
    getCompiledCm() {
        return this.compiledCm;
    }
    cancelSpeech() {
        if (this.speechSynthesisUtterance && this.speechSynthesisUtterance.text) {
            window.speechSynthesis.cancel();
        }
    }
    cancelGeolocation() {
        if (this.geolocationPromiseRejecter) {
            this.geolocationPromiseRejecter("ERROR: Geolocation request canceled.");
            this.geolocationPromiseRejecter = undefined;
        }
    }
    togglePopoverHidden(popover) {
        popover.hidden = !popover.hidden;
        if (!popover.hidden) {
            if (this.openedPopover && this.openedPopover !== popover) {
                this.openedPopover.hidden = true;
            }
            this.openedPopover = popover;
        }
        else {
            this.openedPopover = undefined;
        }
    }
    async fnLoadScriptOrStyle(script) {
        return new Promise((resolve, reject) => {
            const onScriptLoad = function (event) {
                const type = event.type; // "load" or "error"
                const node = event.currentTarget;
                const key = node.getAttribute("data-key");
                node.removeEventListener("load", onScriptLoad, false);
                node.removeEventListener("error", onScriptLoad, false);
                if (type === "load") {
                    resolve(key);
                }
                else {
                    reject(key);
                }
            };
            script.addEventListener("load", onScriptLoad, false);
            script.addEventListener("error", onScriptLoad, false);
            document.getElementsByTagName("head")[0].appendChild(script);
        });
    }
    async loadScript(url, key) {
        const script = document.createElement("script");
        script.type = "text/javascript";
        script.async = true;
        script.src = url;
        script.setAttribute("data-key", key);
        return this.fnLoadScriptOrStyle(script);
    }
    getCurrentDataKey() {
        return document.currentScript && document.currentScript.getAttribute("data-key") || "";
    }
    scrollToBottom(element) {
        element.scrollTop = element.scrollHeight;
    }
    onUserKeyClick(event) {
        const target = event.target;
        const dataKey = target.getAttribute("data-key");
        if (dataKey !== null) {
            const key = String.fromCharCode(Number(dataKey));
            this.putKeys(key);
        }
    }
    appendUiKeys(keys) {
        const userKeys = this.htmlElements.userKeys;
        for (const item of keys) {
            const code = item.code;
            const name = item.text || String.fromCharCode(code);
            const button = window.document.createElement("button");
            button.type = "button";
            button.textContent = name;
            button.setAttribute("data-key", String(code));
            button.setAttribute("aria-label", name);
            button.title = `${name} (${code})`;
            userKeys.appendChild(button);
        }
        userKeys.hidden = !userKeys.childElementCount;
    }
    clearUiKeys() {
        const userKeys = this.htmlElements.userKeys;
        userKeys.replaceChildren();
        userKeys.hidden = true;
    }
    async waitForVoices(callback) {
        return new Promise((resolve) => {
            window.speechSynthesis.addEventListener("voiceschanged", () => {
                callback();
                resolve();
            }, { once: true });
            if (window.speechSynthesis.getVoices().length) {
                callback();
                resolve();
            }
        });
    }
    async waitForUserInteraction(element) {
        element.hidden = !element.hidden;
        return new Promise((resolve) => {
            element.addEventListener("click", () => {
                element.hidden = true;
                resolve();
            }, { once: true });
        });
    }
    showConsoleInput(prompt) {
        return new Promise((resolve) => {
            const outputText = this.htmlElements.outputText;
            // Add prompt to output
            const promptDiv = document.createElement("div");
            promptDiv.textContent = prompt;
            outputText.appendChild(promptDiv);
            // Create input field
            const input = document.createElement("input");
            input.type = "text";
            input.className = "console-input";
            outputText.appendChild(input);
            // Auto-scroll to input
            this.scrollToBottom(outputText);
            input.focus();
            const handleKeyInput = (key) => {
                const isEnter = key === "\r";
                if (!isEnter && key !== null) {
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? start;
                    if (key.charCodeAt(0) === 127) { //Delete?
                        input.setRangeText("", start === end ? Math.max(0, start - 1) : start, end, "end");
                    }
                    else {
                        input.setRangeText(key, start, end, "end");
                    }
                    return;
                }
                // Replace input with submitted value, or empty for cancel
                input.replaceWith(document.createTextNode((isEnter ? input.value : "") + "\n"));
                this.scrollToBottom(outputText);
                this.consoleInputKey = undefined;
                resolve(isEnter ? input.value : null);
            };
            input.addEventListener("keypress", (e) => {
                e.stopPropagation(); // Prevent event from bubbling to outputText listeners
                if (e.key === "Enter") {
                    e.preventDefault();
                    handleKeyInput("\r");
                }
            });
            // Also stop keydown propagation
            input.addEventListener("keydown", (e) => {
                e.stopPropagation();
            });
            this.consoleInputKey = handleKeyInput;
        });
    }
    logVoiceDebugInfo(selectedVoice) {
        const debug = this.getCore().getConfigMap().debug;
        if (debug > 1) {
            const voicesString = window.speechSynthesis.getVoices().map((v, i) => `${i}: ${v.lang}: ${v.name}`).join("\n ");
            const msg = `getSpeechSynthesisUtterance: voice=${selectedVoice?.lang}: ${selectedVoice?.name}, voices:\n ${voicesString}`;
            console.log(msg);
            if (debug >= 16) {
                this.addOutputText(msg + "\n");
            }
        }
    }
    async getSpeechSynthesisUtterance() {
        if (this.speechSynthesisUtterance) {
            return this.speechSynthesisUtterance;
        }
        if (!window.speechSynthesis) {
            throw new Error("Speech Synthesis API is not supported in this browser.");
        }
        this.speechSynthesisUtterance = new SpeechSynthesisUtterance();
        const utterance = this.speechSynthesisUtterance;
        utterance.lang = document.documentElement.lang || "en";
        const selectVoice = () => {
            const voices = window.speechSynthesis.getVoices();
            return voices.find((voice) => voice.lang === "en-GB" && voice.name === "Daniel");
        };
        const onVoicesChanged = () => {
            const selectedVoice = selectVoice();
            if (selectedVoice) {
                utterance.voice = selectedVoice;
            }
            this.logVoiceDebugInfo(selectedVoice);
        };
        await this.waitForVoices(onVoicesChanged);
        if (!this.initialUserAction) {
            await this.waitForUserInteraction(this.htmlElements.startSpeechButton);
        }
        return utterance;
    }
    updateConfigParameter(name, value) {
        const core = this.getCore();
        const configAsRecord = core.getConfigMap();
        const defaultConfigAsRecord = core.getDefaultConfigMap();
        configAsRecord[name] = value;
        const url = new URL(window.location.href);
        if (configAsRecord[name] !== defaultConfigAsRecord[name]) {
            url.searchParams.set(name, String(value));
        }
        else {
            url.searchParams.delete(name);
        }
        history.pushState({}, "", url.href);
    }
    hasCompiledError() {
        const compiledScript = this.getCompiledCm().getValue();
        const hasError = compiledScript.startsWith("ERROR:");
        this.addOutputText(hasError ? escapeText(compiledScript) : "", true);
        return hasError;
    }
    static parseUserKeys(source) {
        const keys = [];
        for (const [index, line] of source.split(/\r?\n/).entries()) {
            const declaration = /^\s*(?:\d+\s*)?(?:REM\s+|'\s*)CPCBasic-keys:\s*\[(.*)\]$/i.exec(line);
            if (!declaration) {
                continue;
            }
            const items = declaration[1].split(",");
            if (items.length % 2 !== 0) {
                console.warn(`CPCBasic-keys at line ${index + 1}: Wrong number of items: ${items.length}`);
                continue;
            }
            for (let i = 0; i < items.length; i += 2) {
                const [key, value] = [items[i], items[i + 1]];
                const code = key.startsWith('"') ? key.charCodeAt(1) : Number(key);
                const text = value.startsWith('"') ? value.slice(1, -1).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) : value.length ? String.fromCharCode(Number(value)) : "";
                keys.push({
                    code,
                    text
                });
            }
        }
        return keys;
    }
    beforeExecute() {
        this.htmlElements.convertPopover.hidden = true;
        this.htmlElements.convertButton.disabled = true;
        this.htmlElements.enterButton.disabled = false;
        this.htmlElements.executeButton.disabled = true;
        this.htmlElements.pauseButton.disabled = false;
        this.htmlElements.resumeButton.disabled = true;
        this.htmlElements.stopButton.disabled = false;
        const outputText = this.htmlElements.outputText;
        outputText.addEventListener("keydown", this.fnOnKeyPressHandler, false);
        outputText.addEventListener("click", this.fnOnClickHandler, false);
        const userKeys = this.htmlElements.userKeys;
        userKeys.addEventListener("click", this.fnOnUserKeyClickHandler, false);
        this.clearUiKeys();
        const keys = UI.parseUserKeys(this.compiledSource);
        this.appendUiKeys(keys);
        //for (const warning of warnings) {
        //    console.warn(warning);
        //}
    }
    afterExecute() {
        const outputText = this.htmlElements.outputText;
        outputText.removeEventListener("keydown", this.fnOnKeyPressHandler, false);
        outputText.removeEventListener("click", this.fnOnClickHandler, false);
        this.htmlElements.userKeys.querySelectorAll("button").forEach(button => {
            button.disabled = true;
        });
        this.htmlElements.convertButton.disabled = false;
        this.htmlElements.enterButton.disabled = true;
        this.htmlElements.executeButton.disabled = false;
        this.htmlElements.pauseButton.disabled = true;
        this.htmlElements.resumeButton.disabled = true;
        this.htmlElements.stopButton.disabled = true;
    }
    clickStartSpeechButton() {
        const startSpeechButton = this.htmlElements.startSpeechButton;
        if (!startSpeechButton.hidden) { // if the startSpeech button is visible, activate it to allow speech
            startSpeechButton.dispatchEvent(new Event("click"));
        }
    }
    setDelayedFocus(element) {
        if (this.isMobile) {
            const delay = 100;
            UI.asyncDelay(() => {
                element.focus();
            }, delay);
        }
    }
    static addLabels(input) {
        const lineParts = input.split("\n");
        let lastLine = 0;
        for (let i = 0; i < lineParts.length; i += 1) {
            let lineNum = parseInt(lineParts[i], 10);
            if (isNaN(lineNum)) {
                lineNum = lastLine + 1;
                lineParts[i] = `${lineNum} ${lineParts[i]}`;
            }
            lastLine = lineNum;
        }
        return lineParts.join("\n");
    }
    static removeUnusedLabels(input, usedLabels) {
        const lineParts = input.split("\n");
        for (let i = 0; i < lineParts.length; i += 1) {
            const lineNum = parseInt(lineParts[i], 10);
            if (!isNaN(lineNum) && !usedLabels[lineNum]) {
                lineParts[i] = lineParts[i].replace(/^\d+\s/, "");
            }
        }
        return lineParts.join("\n");
    }
    async getExampleScript(example) {
        if (example.script !== undefined) {
            return example.script;
        }
        const core = this.getCore();
        const database = core.getDatabase();
        const scriptName = database.source + "/" + example.key + ".js";
        try {
            await this.loadScript(scriptName, example.key);
        }
        catch (error) {
            console.error("Load Example", scriptName, error);
        }
        return example.script || "";
    }
    setImplementationSelectOptions(example) {
        const implementationSelect = this.htmlElements.implementationSelect;
        implementationSelect.options.length = 0;
        const implementations = example.implementations || [];
        for (const implementation of implementations) {
            const option = window.document.createElement("option");
            option.value = implementation.id;
            option.text = implementation.title;
            option.title = implementation.title;
            option.selected = implementation.id === example.implementation;
            implementationSelect.add(option);
        }
        implementationSelect.disabled = implementations.length === 0;
    }
    setExampleSelectOptions(exampleMap, exampleKey, searchTerm) {
        const maxTitleLength = 160;
        const maxTextLength = 60; // (32 visible?)
        const exampleSelect = this.htmlElements.exampleSelect;
        exampleSelect.options.length = 0;
        for (const key of Object.keys(exampleMap)) {
            const example = exampleMap[key];
            if (example.meta !== "D") { // skip data files
                const title = (key + ": " + example.title).substring(0, maxTitleLength);
                // Check if title or key matches the search term
                if (searchTerm == "" || title.toLowerCase().includes(searchTerm)) {
                    const option = window.document.createElement("option");
                    option.value = key;
                    option.text = title.substring(0, maxTextLength);
                    option.title = title;
                    option.selected = key === exampleKey;
                    exampleSelect.add(option);
                }
            }
        }
    }
    async getExampleMap(databaseItem) {
        if (databaseItem.exampleMap) {
            return databaseItem.exampleMap;
        }
        databaseItem.exampleMap = {};
        const scriptName = databaseItem.source + "/0index.js";
        try {
            await this.loadScript(scriptName, "0index");
        }
        catch (error) {
            console.error("Load Example Map ", scriptName, error);
        }
        return databaseItem.exampleMap;
    }
    setDatabaseSelectOptions(databaseMap, database) {
        const databaseSelect = this.htmlElements.databaseSelect;
        databaseSelect.options.length = 0;
        for (const key of Object.keys(databaseMap)) {
            const example = databaseMap[key];
            const option = window.document.createElement("option");
            option.value = key;
            option.text = key;
            option.title = example.source;
            option.selected = key === database;
            databaseSelect.add(option);
        }
    }
    static fnDownloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const clickHandler = function () {
            setTimeout(function () {
                URL.revokeObjectURL(url);
                a.removeEventListener("click", clickHandler);
            }, 150);
        };
        a.href = url;
        a.download = filename;
        a.addEventListener("click", clickHandler, false);
        a.click();
    }
    getExampleName() {
        const input = this.getBasicCm().getValue();
        const firstLine = input.slice(0, input.indexOf("\n"));
        const matches = firstLine.match(/^\s*\d*\s*(?:REM|rem|')\s*(\w+)/);
        const name = matches ? matches[1] : this.getCore().getConfigMap().example || "locobasic";
        return name;
    }
    putKeysInBuffer(keys) {
        if (this.getCore().getConfigMap().debug) {
            console.log("putKeysInBuffer:", keys);
        }
        this.getVmMain().putKeys(keys);
    }
    putKeys(keys) {
        if (this.consoleInputKey) {
            this.consoleInputKey(keys);
        }
        else {
            this.putKeysInBuffer(keys);
        }
    }
    onOutputTextKeydown(event) {
        const key = event.key;
        let putKey = "";
        if (key.length === 1) {
            if (event.ctrlKey === false) {
                putKey = key;
            }
        }
        else {
            const combinedKey = key + "-" + event.code + (event.shiftKey ? "-shift" : "");
            putKey = this.keyMap[combinedKey];
            if (key === "Escape") {
                const stopButton = this.htmlElements.stopButton;
                if (!stopButton.disabled) {
                    stopButton.dispatchEvent(new Event("click"));
                }
            }
        }
        const debug = this.getCore().getConfigMap().debug;
        if (debug > 3) {
            console.log("onOutputTextKeydown:", event, putKey);
        }
        if (putKey) {
            this.putKeys(putKey);
            event.preventDefault();
        }
    }
    getClickedKey(e) {
        let textNode = null;
        let offset;
        const docWithCaretPosition = document;
        if (docWithCaretPosition.caretPositionFromPoint) {
            const caretPosition = docWithCaretPosition.caretPositionFromPoint(e.clientX, e.clientY);
            if (!caretPosition) {
                return;
            }
            textNode = caretPosition.offsetNode;
            offset = caretPosition.offset;
        }
        else if (document.caretRangeFromPoint) {
            // Use WebKit-proprietary fallback method
            const range = document.caretRangeFromPoint(e.clientX, e.clientY);
            if (!range) {
                return;
            }
            textNode = range.startContainer;
            offset = range.startOffset;
        }
        else {
            return;
        }
        if (textNode?.nodeType === 3) { // Check if the node is a text node
            const textContent = textNode.textContent;
            return textContent ? textContent.charAt(offset) : "";
        }
    }
    onOutputTextClick(event) {
        const key = this.getClickedKey(event);
        if (key) {
            this.putKeys(key);
            event.preventDefault(); // Prevent default action if needed
        }
    }
    fnDecodeUri(s) {
        let decoded = "";
        try {
            decoded = decodeURIComponent(s.replace(/\+/g, " "));
        }
        catch (err) {
            if (err instanceof Error) {
                err.message += ": " + s;
            }
            console.error(err);
        }
        return decoded;
    }
    parseUri(config) {
        const urlQuery = window.location.search.substring(1);
        const rSearch = /([^&=]+)=?([^&]*)/g;
        const args = [];
        let match;
        while ((match = rSearch.exec(urlQuery)) !== null) {
            const name = this.fnDecodeUri(match[1]);
            const value = this.fnDecodeUri(match[2]);
            if (value !== null && config[name] !== undefined) {
                args.push(name + "=" + value);
            }
        }
        return args;
    }
    initializeEditor(editorElement, mode, changeHandler, debounceDelay) {
        const editor = window.CodeMirror(editorElement, {
            lineNumbers: true,
            mode,
        });
        editor.on("changes", this.debounce(changeHandler, () => debounceDelay)); // changeHandler.bind(this)
        return editor;
    }
    syncInputState(input, configValue) {
        if (input.checked !== configValue) {
            input.checked = configValue;
            input.dispatchEvent(new Event("change"));
        }
    }
    async getLocoVmWorker() {
        if (!window.locoVmWorker) {
            await this.loadScript(this.locoVmWorkerName, "");
        }
        return window.locoVmWorker;
    }
    async createWebWorker() {
        let worker;
        // Detect if running on file:// protocol
        const isFileProtocol = window.location.protocol === 'file:';
        if (isFileProtocol) {
            const locoVmWorker = await this.getLocoVmWorker();
            const preparedWorkerFnString = String(locoVmWorker.workerFn);
            const workerScript = `(${preparedWorkerFnString})(self);`;
            // Use Blob for file:// protocol
            const blob = new Blob([workerScript], { type: "text/javascript" });
            const objectURL = window.URL.createObjectURL(blob);
            worker = new Worker(objectURL);
            window.URL.revokeObjectURL(objectURL);
        }
        else {
            // Use file-based worker for http/https
            const workerUrl = new URL(this.locoVmWorkerName, window.location.href);
            worker = new Worker(workerUrl);
        }
        return worker;
    }
    createMessageHandlerCallbacks() {
        const callbacks = {
            onFlush: (message, needCls, hasGraphics) => {
                const outputConsole = this.getCore().getConfigMap().outputConsole;
                if (outputConsole) {
                    this.addOutputToBrowserConsole(message, needCls, hasGraphics);
                }
                else {
                    this.addOutputText(message, needCls, hasGraphics);
                }
            },
            onInput: async (prompt) => {
                const input = await this.showConsoleInput(prompt);
                this.htmlElements.exampleSelect.focus();
                return input;
            },
            onGeolocation: () => this.onGeolocation(),
            onSpeak: (message, pitch) => this.onSpeak(message, pitch)
        };
        return callbacks;
    }
    // simple mobile device detection
    static isMobile() {
        const regex = /Mobi|Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
        return regex.test(navigator.userAgent);
    }
    onWindowLoadContinue(core, locoVmWorkerName) {
        this.isMobile = UI.isMobile();
        this.core = core;
        const config = core.getConfigMap();
        const args = this.parseUri(config);
        core.parseArgs(args, config);
        this.locoVmWorkerName = locoVmWorkerName;
        // Map of event types and element IDs to event handlers
        const eventHandlers = {
            change: {
                autoCompileInput: this.onAutoCompileInputChange,
                autoExecuteInput: this.onAutoExecuteInputChange,
                basicSearchInput: this.onBasicSearchInputChange,
                compiledSearchInput: this.onCompiledSearchInputChange,
                databaseSelect: this.onDatabaseSelectChange,
                exampleSelect: this.onExampleSelectChange,
                frameInput: this.onFrameInputChange,
                implementationSelect: this.onImplementationSelectChange,
                outputConsoleInput: this.onOutputConsoleInputChange,
                showOutputInput: this.onShowOutputInputChange,
                showBasicInput: this.onShowBasicInputChange,
                showCompiledInput: this.onShowCompiledInputChange,
            },
            click: {
                outputOptionsButton: this.onOutputOptionsButtonClick,
                compileButton: this.onCompileButtonClick,
                enterButton: this.onEnterButtonClick,
                executeButton: (event) => {
                    this.htmlElements.outputText.focus();
                    this.onExecuteButtonClick(event);
                },
                stopButton: this.onStopButtonClick,
                pauseButton: this.onPauseButtonClick,
                resumeButton: (event) => {
                    this.htmlElements.outputText.focus();
                    this.onResumeButtonClick(event);
                },
                resetButton: this.onResetButtonClick,
                convertButton: this.onConvertButtonClick,
                basicReplaceButton: this.onBasicReplaceButtonClick,
                basicReplaceAllButton: this.onBasicReplaceAllButtonClick,
                basicSearchButton: this.onBasicSearchButtonClick,
                basicSearchNextButton: this.onBasicSearchNextButtonClick,
                basicSearchPrevButton: this.onBasicSearchPrevButtonClick,
                compiledReplaceButton: this.onCompiledReplaceButtonClick,
                compiledReplaceAllButton: this.onCompiledReplaceAllButtonClick,
                compiledSearchButton: this.onCompiledSearchButtonClick,
                compiledSearchNextButton: this.onCompiledSearchNextButtonClick,
                compiledSearchPrevButton: this.onCompiledSearchPrevButtonClick,
                exampleSearchClearButton: this.onExampleSearchClearButtonClick,
                labelAddButton: this.onLabelAddButtonClick,
                labelRemoveButton: this.onLabelRemoveButtonClick,
                helpButton: this.onHelpButtonClick,
                exportSvgButton: this.onExportSvgButtonClick,
                fullscreenButton: this.onFullscreenButtonClick,
                standaloneButton: this.onStandaloneButtonClick
            },
            input: {
                exampleSearchInput: this.debounce((e) => { this.onExampleSearchInputInput(e); }, () => 400),
            },
            keydown: {
                basicSearchInput: (e) => this.onBasicSearchInputKeydown(e), // handle Enter key
                compiledSearchInput: (e) => this.onCompiledSearchInputKeydown(e), // handle Enter key
                exampleSearchInput: (e) => this.onExampleSearchInputKeydown(e),
                exampleSelect: (e) => this.onExampleSelectKeydown(e)
            },
        };
        // Attach event listeners based on the eventHandlers map
        Object.entries(eventHandlers).forEach(([eventType, handlers]) => {
            Object.entries(handlers).forEach(([id, handler]) => {
                const element = this.htmlElements[id];
                element.addEventListener(eventType, handler, false);
            });
        });
        // Initialize CodeMirror editors
        const WinCodeMirror = window.CodeMirror;
        if (WinCodeMirror) {
            const getModeFn = () => LocoBasicMode.getMode(config.syntax);
            WinCodeMirror.defineMode("lbasic", getModeFn);
            this.basicCm = this.initializeEditor(this.htmlElements.basicEditor, "lbasic", this.onBasicTextChange, config.debounceCompile);
            this.compiledCm = this.initializeEditor(this.htmlElements.compiledEditor, "javascript", this.onCompiledTextChange, config.debounceExecute);
            // Initialize SearchHandler instances for both editors
            if (this.basicCm) {
                this.basicSearchHandler = new SearchHandler(this.basicCm, this.htmlElements.basicSearchInput, this.htmlElements.basicReplaceInput, this.isMobile);
            }
            if (this.compiledCm) {
                this.compiledSearchHandler = new SearchHandler(this.compiledCm, this.htmlElements.compiledSearchInput, this.htmlElements.compiledReplaceInput, this.isMobile);
            }
            WinCodeMirror.commands.find = () => {
                if (this.htmlElements.basicSearchPopover.hidden) {
                    this.htmlElements.basicSearchButton.dispatchEvent(new Event("click"));
                }
                else {
                    this.htmlElements.basicSearchNextButton.dispatchEvent(new Event("click"));
                }
            };
            // find, findNext, findPrev, clearSearch, replace, replaceAll
        }
        // Handle browser navigation (popstate)
        window.addEventListener("popstate", (event) => {
            if (event.state) {
                Object.assign(config, core.getDefaultConfigMap()); // load defaults
                const args = this.parseUri(config);
                core.parseArgs(args, config);
                this.htmlElements.databaseSelect.dispatchEvent(new Event("change"));
            }
        });
        // Sync UI state with config
        this.syncInputState(this.htmlElements.autoCompileInput, config.autoCompile);
        this.syncInputState(this.htmlElements.autoExecuteInput, config.autoExecute);
        this.syncInputState(this.htmlElements.outputConsoleInput, config.outputConsole);
        this.syncInputState(this.htmlElements.showOutputInput, config.showOutput);
        this.syncInputState(this.htmlElements.showBasicInput, config.showBasic);
        this.syncInputState(this.htmlElements.showCompiledInput, config.showCompiled);
        window.document.addEventListener("click", () => {
            this.initialUserAction = true;
        }, { once: true });
        const messageHandlerCallbacks = this.createMessageHandlerCallbacks();
        this.vmMain = new VmMain(messageHandlerCallbacks, () => this.createWebWorker());
        this.htmlElements.exampleSearchInput.value = config.exampleFilter;
        // Initialize database and examples
        UI.asyncDelay(() => {
            const databaseMap = core.initDatabaseMap();
            this.setDatabaseSelectOptions(databaseMap, config.database);
            const url = window.location.href;
            history.replaceState({}, "", url);
            this.htmlElements.databaseSelect.dispatchEvent(new Event("change"));
        }, 10);
    }
}
//# sourceMappingURL=UI.js.map