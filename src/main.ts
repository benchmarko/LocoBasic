import type { AddItemInputType, ExampleType, ICore, IUI } from "./Interfaces";
import { Core } from "./Core";
import { NodeParts } from "./NodeParts";

interface WindowProperties {
    cpcBasic: {
        addIndex: (dir: string, input: Record<string, ExampleType[]> | (() => void)) => void,
        addItem: (key: string, input: string | (() => void) | AddItemInputType) => void
    };
    locobasicUI: {
        UI: {
            new(): IUI
        }
    };
    onload: (event: Event) => void;
}

declare const window: WindowProperties | undefined;

const core: ICore = new Core({
    action: "compile,run",
    autoCompile: true,
    autoExecute: true,
    databaseDirs: "examples", // example base directories (comma separated)
    database: "examples", // examples, apps, saved
    debounceCompile: 800,
    debounceExecute: 400,
    debug: 0,
    syntax: "loco20",
    example: "locobas",
    exampleFilter: "",
    fileName: "",
    implementation: "",
    input: "",
    standaloneTerminal: false,
    outputConsole: false,
    showBasic: true,
    showCompiled: false,
    showOutput: true
});

const locoVmWorkerName = "locoVmWorker.js";

if (typeof window !== "undefined") {
    window.onload = () => {
        const UI = window.locobasicUI.UI; // we expect that it is already loaded in the HTML page
        const ui = new UI();
        window.cpcBasic = {
            addIndex: core.addIndex,
            addItem: (key: string, input: string | (() => void) | AddItemInputType) => {
                if (!key) { // maybe ""
                    key = ui.getCurrentDataKey();
                }
                core.addItem(key, input);
            }
        };
        ui.onWindowLoadContinue(core, locoVmWorkerName);
    };
} else { // node.js
    void new NodeParts().nodeMain(core, locoVmWorkerName).catch((error: unknown) => {
        console.error("Node main failed:", error);
    });
}
