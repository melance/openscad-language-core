import { assert, describe, expect, it } from 'vitest';

import { getAssignment, parseSource, symbols } from '../../src/index.js';

function extractAssignment(source: string, name: string): string | undefined {
    const result = parseSource('test.scad', source);

    expect(result.errors).toHaveLength(0);
    assert.isDefined(result.ast);

    const declaration = symbols(result.ast).declarations.find(
        (site) => site.name === name
    );

    assert.isDefined(declaration);

    return getAssignment(declaration);
}

describe('getAssignment', () => {
    it('extracts a variable assignment', () => {
        const source = 'width = 10;';

        expect(extractAssignment(source, 'width')).toBe('width = 10;');
    });

    it('preserves multiline assignments', () => {
        const source = `width = [
    1,
    2
];`;

        expect(extractAssignment(source, 'width')).toBe(source);
    });

    it('returns undefined for parameters without defaults', () => {
        const source = 'module Wall(width) {}';

        expect(extractAssignment(source, 'width')).toBeUndefined();
    });

    it('extracts arithmetic expressions without trailing commas', () => {
        const source = 'module Wall(width = 1 + 2 * 3, height = 5) {}';

        expect(extractAssignment(source, 'width')).toBe('width = 1 + 2 * 3');
    });

    it('preserves nested function calls', () => {
        const source = 'function f(rounding = min(10, max(2, 3))) = rounding;';

        expect(extractAssignment(source, 'rounding')).toBe(
            'rounding = min(10, max(2, 3))'
        );
    });

    it('preserves ternary expressions', () => {
        const source = 'module Wall(width = true ? 5 : 10) {}';

        expect(extractAssignment(source, 'width')).toBe(
            'width = true ? 5 : 10'
        );
    });

    it('extracts let binding assignments', () => {
        const source = 'result = let(width = 5) width;';

        expect(extractAssignment(source, 'width')).toBe('width = 5');
    });

    it('extracts iterator assignments', () => {
        const source = 'for (width = [0:10]) cube(width);';

        expect(extractAssignment(source, 'width')).toBe('width = [0:10]');
    });

    it('excludes named argument assignments', () => {
        const source = 'module Wall(width = 10) {} Wall(width = 20);';
        const result = parseSource('test.scad', source);

        assert.isDefined(result.ast);

        const [label] = symbols(result.ast).labels;

        assert.isDefined(label);

        expect(getAssignment(label)).toBeUndefined();
    });
});
