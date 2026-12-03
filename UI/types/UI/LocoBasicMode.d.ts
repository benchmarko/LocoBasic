import { StreamLanguage, type StreamParser, type StringStream } from '@codemirror/language';
import type { ConfigType } from '../Interfaces';
interface State {
    tokenize: ((stream: StringStream, state: State) => string | null) | null;
}
export declare class LocoBasicMode {
    static getMode(syntax?: ConfigType["syntax"]): StreamParser<State>;
    static getLanguage(syntax?: ConfigType["syntax"]): StreamLanguage<State>;
}
export {};
//# sourceMappingURL=LocoBasicMode.d.ts.map