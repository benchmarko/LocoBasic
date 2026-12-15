import type { ActionDict, Node } from "ohm-js";
import { describe, it, expect } from 'vitest';
import { Parser } from '../src/Parser';

describe('Parser Module', () => {
    const evalString = (node: Node): string => {
        const evaluate = node.eval as (this: Node) => unknown;
        const result = evaluate.call(node);
        if (typeof result !== "string") {
            throw new TypeError("Expected parser action to return a string");
        }
        return result;
    };

    const grammarString = `
        G {
            Exp = AddExp
            AddExp = AddExp "+" PriExp  -- plus
                   | PriExp
            PriExp = digit
        }
    `;

    const semanticsMap: ActionDict<string> = {
        // Exp: semantic implicitly defined

        AddExp_plus(n1: Node, plusLit: Node, n2: Node) {
            return `${evalString(n1)} + ${evalString(n2)}`;
        },
        PriExp(n: Node) {
            return n.sourceString;
        }
    };

    it('should create a Parser instance successfully', () => {
        const parser = new Parser(grammarString, semanticsMap);
        expect(parser).toBeInstanceOf(Parser);
    });

    it('should parse and evaluate a valid input', () => {
        const parser = new Parser(grammarString, semanticsMap);
        const result = parser.parseAndEval('1+2');
        expect(result).toBe('1 + 2');
    });

    it('should return an error message for invalid input', () => {
        const parser = new Parser(grammarString, semanticsMap);
        const result = parser.parseAndEval('1+');
        expect(result).toContain('ERROR: Parsing failed');
    });

    it('should handle empty input gracefully', () => {
        const parser = new Parser(grammarString, semanticsMap);
        const result = parser.parseAndEval('');
        expect(result).toContain('ERROR: Parsing failed');
    });

    it('should reuse the matcher for incremental parsing', () => {
        const parser = new Parser(grammarString, semanticsMap);
        parser.parseAndEval('1+2');
        const result = parser.parseAndEval('1+2+3');
        expect(result).toBe('1 + 2 + 3');
    });
});