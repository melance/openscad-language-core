import { assert, describe, expect, it } from 'vitest';

import {
    getSignature,
    parseSource,
    symbols,
    type SymbolSite,
} from '../../src/index.js';

function getDeclaration(source: string): SymbolSite {
    const result = parseSource('test.scad', source);

    expect(result.errors).toHaveLength(0);
    assert.isDefined(result.ast);

    const [declaration] = symbols(result.ast).declarations;

    assert.isDefined(declaration);

    return declaration;
}

describe('getSignature', () => {
    it('extracts a module signature', () => {
        const declaration = getDeclaration('module Wall() {}');

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall()');
    });

    it('extracts a function signature without its expression', () => {
        const declaration = getDeclaration('function twice(x) = x * 2;');

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('function twice(x)');
    });

    it('extracts a single-statement module signature', () => {
        const declaration = getDeclaration('module Wall(w) cube(w);');

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall(w)');
    });

    it('preserves default parameter expressions', () => {
        const declaration = getDeclaration(
            'function f(x = min(1, max(2, 3))) = x;'
        );

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('function f(x = min(1, max(2, 3)))');
    });

    it('preserves comments between parameters', () => {
        const declaration = getDeclaration(
            'module Wall(w, /* depth */ d = 3) {}'
        );

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall(w, /* depth */ d = 3)');
    });

    it('preserves multiline formatting', () => {
        const declaration = getDeclaration(
            '  module Wall(\r\n    w = 5\r\n) {}'
        );

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall(\r\n    w = 5\r\n)');
    });

    it('returns the correct source range', () => {
        const declaration = getDeclaration('module Wall() {}');

        const signature = getSignature(declaration);

        expect(signature?.range).toEqual({
            start: {
                offset: 0,
                line: 0,
                column: 0,
            },
            end: {
                offset: 13,
                line: 0,
                column: 13,
            },
        });
    });

    it('returns the correct multiline source range', () => {
        const declaration = getDeclaration(
            '  module Wall(\r\n    w = 5\r\n) {}'
        );

        const signature = getSignature(declaration);

        expect(signature?.range).toEqual({
            start: {
                offset: 2,
                line: 0,
                column: 2,
            },
            end: {
                offset: 28,
                line: 2,
                column: 1,
            },
        });
    });

    it('extracts a nested module signature', () => {
        const source = 'module Room() { module Wall() {} }';
        const result = parseSource('test.scad', source);

        assert.isDefined(result.ast);

        const [declaration] = symbols(result.ast).definitions('module', 'Wall');

        assert.isDefined(declaration);

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall()');
        expect(signature?.range.start.offset).toBe(16);
    });

    it('extracts a signature from an incomplete module body', () => {
        const result = parseSource('test.scad', 'module Wall() {');

        expect(result.errors.length).toBeGreaterThan(0);
        assert.isDefined(result.ast);

        const [declaration] = symbols(result.ast).declarations;

        assert.isDefined(declaration);

        const signature = getSignature(declaration);

        expect(signature?.text).toBe('module Wall()');
    });

    it('returns undefined for a variable declaration', () => {
        const declaration = getDeclaration('width = 10;');

        expect(getSignature(declaration)).toBeUndefined();
    });

    it('returns undefined for an unresolved reference site', () => {
        const source = 'module Wall(w) {} Wall(2);';
        const result = parseSource('test.scad', source);

        assert.isDefined(result.ast);

        const [reference] = symbols(result.ast).sites('module', 'Wall');

        assert.isDefined(reference);

        expect(getSignature(reference)).toBeUndefined();
    });
});
