import { afterEach, describe, it, expect, vi } from 'vitest'
import { UI } from '../src/UI/UI';
import { LocoBasicMode } from '../src/UI/LocoBasicMode';
import type { StringStream } from '@codemirror/language';
import type { ConfigType } from '../src/Interfaces';
//import path from 'path';

const elementTags: Record<string, string> = {
  autoCompileInput: 'input',
  autoExecuteInput: 'input',
  basicArea: 'div',
  basicEditor: 'div',
  basicSearchButton: 'button',
  compileButton: 'button',
  compiledArea: 'div',
  compiledEditor: 'div',
  compiledSearchButton: 'button',
  convertButton: 'button',
  convertPopover: 'span',
  databaseSelect: 'select',
  enterButton: 'button',
  exampleSearchClearButton: 'button',
  exampleSearchInput: 'input',
  exampleSelect: 'select',
  implementationSelect: 'select',
  executeButton: 'button',
  exportSvgButton: 'button',
  frameInput: 'input',
  frameInputLabelNumber: 'span',
  fullscreenButton: 'button',
  helpButton: 'button',
  labelAddButton: 'button',
  labelRemoveButton: 'button',
  outputArea: 'div',
  outputConsoleInput: 'input',
  outputOptionsButton: 'button',
  outputOptionsPopover: 'span',
  outputText: 'div',
  pauseButton: 'button',
  resetButton: 'button',
  resumeButton: 'button',
  showBasicInput: 'input',
  showCompiledInput: 'input',
  showOutputInput: 'input',
  standaloneButton: 'button',
  startSpeechButton: 'button',
  stopButton: 'button',
  userKeys: 'div'
};

const inputTypes: Record<string, string> = {
  autoCompileInput: 'checkbox',
  autoExecuteInput: 'checkbox',
  exampleSearchInput: 'text',
  frameInput: 'range',
  outputConsoleInput: 'checkbox',
  showBasicInput: 'checkbox',
  showCompiledInput: 'checkbox',
  showOutputInput: 'checkbox'
};

function mockHtmlElement(tagName: string, type?: string): HTMLElement {
  const element = { tagName } as HTMLElement;
  if (type !== undefined) {
    Object.assign(element, { type });
  }
  return element;
}

Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    document: {
      getElementById: (elementId: string) => {
        const tagName = elementTags[elementId];
        return tagName ? mockHtmlElement(tagName.toUpperCase(), inputTypes[elementId]) : null;
      }
    } as Document
  }
});

describe('UI Class', () => {
  it('should initialize without throwing', () => {
    expect(() => {
      new UI();
    }).not.toThrow();
  });

  it('should throw when a required element is missing', () => {
    vi.spyOn(window.document, 'getElementById').mockReturnValueOnce(null);

    expect(() => new UI()).toThrow('Missing HTML element with id "autoCompileInput"');
  });

  it('should throw when an element has the wrong tag', () => {
    vi.spyOn(window.document, 'getElementById').mockReturnValueOnce({ tagName: 'DIV' } as HTMLElement);

    expect(() => new UI()).toThrow('Expected <input> element with id "autoCompileInput", found <div>');
  });

  it('should throw when an input has the wrong type', () => {
    vi.spyOn(window.document, 'getElementById').mockReturnValueOnce(mockHtmlElement('INPUT', 'text'));

    expect(() => new UI()).toThrow('Expected <input type="checkbox"> with id "autoCompileInput", found type="text"');
  });

  it('UI should be a class or constructor function', () => {
    expect(typeof UI).toBe('function');
  });

  it('UI instance should have expected methods', () => {
    const ui = new UI();
    expect(ui).toBeDefined();
    // Add assertions for expected methods:
    // expect(typeof ui.render).toBe('function');
    // expect(typeof ui.init).toBe('function');
  });
});


describe('Program key controls', () => {
  interface MockElement {
    tagName: string;
    children: MockElement[];
    hidden: boolean;
    disabled: boolean;
    type: string;
    textContent: string;
    title: string;
    readonly childElementCount: number;
    appendChild(child: MockElement): number;
    replaceChildren(): void;
    querySelectorAll(selector: string): MockElement[];
    setAttribute(name: string, value: string): Map<string, string>;
    getAttribute(name: string): string | null;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
  }

  function mockElement(tagName = 'button', type = ''): MockElement {
    const attributes = new Map<string, string>();
    const children: MockElement[] = [];
    return {
      tagName: tagName.toUpperCase(),
      children,
      hidden: true,
      disabled: false,
      type,
      textContent: '',
      title: '',
      get childElementCount() { return children.length; },
      appendChild: (child: ReturnType<typeof mockElement>) => children.push(child),
      replaceChildren: () => { children.length = 0; },
      querySelectorAll: () => children,
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      getAttribute: (name: string) => attributes.get(name) ?? null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    };
  }

  function createUi() {
    const elements: Record<string, ReturnType<typeof mockElement>> = {};
    vi.stubGlobal('window', {
      document: {
        getElementById: (name: string) => elements[name] ??= mockElement(elementTags[name], inputTypes[name]),
        createElement: () => mockElement()
      }
    });
    const ui = new UI() as unknown as {
      compiledSource: string;
      beforeExecute(): void;
      afterExecute(): void;
      onUserKeyClick(event: Event): void;
      putKeysInBuffer(keys: string): void;
    };
    return { ui, keys: elements.userKeys };
  }

    afterEach(() => {
    vi.restoreAllMocks();
    //vi.unstubAllGlobals();
  });
 
  it('renders metadata as text with visible and accessible labels', () => {
    const { ui, keys } = createUi();
    ui.compiledSource = 'REM CPCBasic-keys: ["<","","&","",32,"Space",13,"Enter",240,"\\u2191",0,"Code 0"]';
    ui.beforeExecute();
    expect(keys.hidden).toBe(false);
    expect(keys.children.map(button => button.textContent)).toEqual(['<', '&', 'Space', 'Enter', '\u2191', 'Code 0']);
    expect(keys.children[4].getAttribute('aria-label')).toBe('\u2191'); //'Arrow Up'
    expect(keys.children[5].getAttribute('data-key')).toBe('0');
    expect(keys.children.every(button => button.type === 'button')).toBe(true);
  });
});


describe('User key declarations', () => {
  it('reads characters and CPC codes in declaration order', () => {
    const parseUserKeys = new UI().testGetMethods().parseUserKeys;
    expect(parseUserKeys('REM CPCBasic-keys: ["a","","d",""," ","",13,"",240,"",0,"",255,""]')).toEqual(
      [97, 100, 32, 13, 240, 0, 255].map(code => ({ code, text: "" }))
    );
  });

  it('supports numbered, indented, and apostrophe comments case-insensitively', () => {
    const parseUserKeys = new UI().testGetMethods().parseUserKeys;
    expect(parseUserKeys('  10 rem cpcbasic-keys: ["a","a"]\r\n20\'CPCBasic-keys: [44,44,"1","1"]\n\' CPCBasic-keys: ["x","x"]')).toEqual(
      [97, 44, 49, 120].map(code => ({ code, text: String.fromCharCode(code) }))
    );
  });

  it('ignores declarations inside statements, strings, and ordinary comments', () => {
    const parseUserKeys = new UI().testGetMethods().parseUserKeys;
    const keystring = 'CPCBasic-keys: [13,"E"]';
    expect(parseUserKeys(`REM ${keystring}`)).toEqual([{ code: 13, text: "E"}]);

    expect(parseUserKeys(`PRINT "${keystring}"\nPRINT 1: ${keystring}\nREM example ${keystring}`)).toEqual([]);
  });

});


describe('LocoBasic syntax highlighting', () => {
  function getWordStyle(word: string, syntax?: ConfigType['syntax']) {
    const mode = LocoBasicMode.getMode(syntax);
    if (!mode.startState) {
      throw new Error('LocoBasic mode must initialize tokenizer state');
    }
    const state = mode.startState(4);
    let position = 0;
    const matches = (pattern: string | RegExp, char: string) => {
      return typeof pattern === 'string' ? char === pattern : pattern.test(char);
    };
    const stream = {
      eatSpace: () => {
        const whitespace = word.slice(position).match(/^\s+/);
        if (!whitespace) {
          return false;
        }
        position += whitespace[0].length;
        return true;
      },
      next: () => word[position++],
      eat: (pattern: string | RegExp) => {
        const char = word[position];
        if (position < word.length && matches(pattern, char)) {
          position += 1;
          return char;
        }
        return undefined;
      },
      eatWhile: (pattern: string | RegExp) => {
        const start = position;
        while (position < word.length && matches(pattern, word[position])) {
          position += 1;
        }
        return position > start;
      },
      match: (pattern: string | RegExp) => {
        const rest = word.slice(position);
        const matched = typeof pattern === 'string'
          ? (rest.startsWith(pattern) ? pattern : undefined)
          : rest.match(pattern)?.[0];
        if (matched === undefined) {
          return null;
        }
        position += matched.length;
        return matched;
      },
      current: () => word.slice(0, position),
      skipToEnd: () => {
        position = word.length;
      }
    } as unknown as StringStream;
    return mode.token(stream, state);
  }

  it.each(['FUNCTION', 'SUB', 'SHARED', 'END', 'IF', 'CALL'])('highlights %s in uppercase and lowercase', (word) => {
    expect(getWordStyle(word)).toBe('keyword');
    expect(getWordStyle(word.toLowerCase())).toBe('keyword');
  });

  it.each(['FUNCTION', 'SUB', 'SHARED'])('highlights %s only in loco20', (word) => {
    for (const spelling of [word, word.toLowerCase()]) {
      expect(getWordStyle(spelling, 'loco20')).toBe('keyword');
      expect(getWordStyle(spelling, 'loco11')).toBe('variable');
    }
  });

  it.each(['END', 'IF', 'CALL', 'PRINT'])('highlights %s in both profiles', (word) => {
    for (const syntax of ['loco11', 'loco20'] as const) {
      expect(getWordStyle(word, syntax)).toBe('keyword');
      expect(getWordStyle(word.toLowerCase(), syntax)).toBe('keyword');
    }
  });

  it.each(['functionName', 'subTotal', 'sharedValue', 'setvec'])('keeps %s highlighted as an identifier', (word) => {
    expect(getWordStyle(word)).toBe('variable');
    expect(getWordStyle(word, 'loco11')).toBe('variable');
  });

  it.each(['.5', '3.14', '&FF', '&X101', '10e2'])('highlights %s as a number', (number) => {
    expect(getWordStyle(number)).toBe('number');
  });

  it('highlights operators, punctuation, and string literals', () => {
    expect(getWordStyle('<=')).toBe('operator');
    expect(getWordStyle('(')).toBeNull();
    expect(getWordStyle('"hello"')).toBe('string');
    expect(getWordStyle(' PRINT')).toBeNull();
  });

  it('leaves empty input and BASIC separators unstyled', () => {
    expect(getWordStyle('')).toBeNull();
    expect(getWordStyle(':')).toBeNull();
    expect(getWordStyle(';')).toBeNull();
  });

  it('recognizes comments, shorthand print, FN, and RSX commands', () => {
    expect(getWordStyle("' comment")).toBe('comment');
    expect(getWordStyle('rem comment')).toBe('comment');
    expect(getWordStyle('?')).toBe('keyword');
    expect(getWordStyle('fnvalue')).toBe('keyword');
    expect(getWordStyle('|DATE')).toBe('keyword');
    expect(getWordStyle('|unknown')).toBe('variable');
  });

  it('exposes a CodeMirror language for the selected syntax', () => {
    expect(LocoBasicMode.getLanguage()).toBeDefined();
    expect(LocoBasicMode.getLanguage('loco11')).toBeDefined();
  });
});
