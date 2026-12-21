import { describe, expect, it } from 'vitest';

import { parseSource, tokenAt } from '../../src/index.js';

describe('tokenAt', () => {
    const source = 'module Wall() {}';
    const { tokens } = parseSource('test.scad', source);

    it('finds the first token', () => {
        expect(tokenAt(tokens, 0)?.lexeme).toBe('module');
    });

    it('finds the beginning of an identifier', () => {
        expect(tokenAt(tokens, 7)?.lexeme).toBe('Wall');
    });

    it('finds the middle of an identifier', () => {
        expect(tokenAt(tokens, 9)?.lexeme).toBe('Wall');
    });

    it('finds the final character of an identifier', () => {
        expect(tokenAt(tokens, 10)?.lexeme).toBe('Wall');
    });

    it('respects exclusive ending offsets', () => {
        expect(tokenAt(tokens, 11)?.lexeme).toBe('(');
    });

    it('returns undefined for whitespace', () => {
        expect(tokenAt(tokens, 6)).toBeUndefined();
    });

    it('returns undefined for negative offsets', () => {
        expect(tokenAt(tokens, -1)).toBeUndefined();
    });

    it('returns undefined for fractional offsets', () => {
        expect(tokenAt(tokens, 7.5)).toBeUndefined();
    });

    it('returns undefined at the end of the document', () => {
        expect(tokenAt(tokens, source.length)).toBeUndefined();
    });

    it('returns undefined beyond the end of the document', () => {
        expect(tokenAt(tokens, 100)).toBeUndefined();
    });

    it('handles an empty token collection', () => {
        expect(tokenAt([], 0)).toBeUndefined();
    });

    it('returns the original token instance', () => {
        expect(tokenAt(tokens, 7)).toBe(tokens[1]);
    });
});
