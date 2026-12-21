import { assert, describe, expect, it } from 'vitest';

import { getHoverInfo, type HoverInfo, parseSource } from '../../src/index.js';

function hoverAt(source: string, offset: number): HoverInfo {
    const result = parseSource('test.scad', source);
    const hover = getHoverInfo(result, offset);

    assert.isDefined(hover);

    return hover;
}

describe('getHoverInfo', () => {
    it('retrieves hover information for a module declaration', () => {
        const source = 'module Wall() {}';
        const hover = hoverAt(source, source.indexOf('Wall'));

        expect(hover.name).toBe('Wall');
        expect(hover.kind).toBe('module');
        expect(hover.filename).toBe('test.scad');
        expect(hover.signature?.text).toBe('module Wall()');
        expect(hover.documentation).toBeUndefined();
    });

    it('retrieves hover information for a module invocation', () => {
        const source = `
            // Creates a wall.
            module Wall(width) {}

            Wall(10);
        `;

        const hover = hoverAt(source, source.lastIndexOf('Wall'));

        expect(hover.name).toBe('Wall');
        expect(hover.kind).toBe('module');
        expect(hover.signature?.text).toBe('module Wall(width)');
        expect(hover.documentation).toBe('Creates a wall.');
    });

    it('retrieves hover information for a function call', () => {
        const source = `
            /** Double. */
            function twice(x) = x * 2;

            result = twice(3);
        `;

        const hover = hoverAt(source, source.lastIndexOf('twice'));

        expect(hover.name).toBe('twice');
        expect(hover.kind).toBe('function');
        expect(hover.signature?.text).toBe('function twice(x)');
        expect(hover.documentation).toBe('Double.');
    });

    it('retrieves hover information for a variable', () => {
        const source = `
            width = 10;
            height = width;
        `;

        const hover = hoverAt(source, source.lastIndexOf('width'));

        expect(hover.name).toBe('width');
        expect(hover.kind).toBe('variable');
        expect(hover.signature).toBeUndefined();
        expect(hover.declarationRange.start.offset).toBe(
            source.indexOf('width')
        );
    });

    it('retrieves the owning signature for a parameter', () => {
        const source = `
        // Creates a wall.
        module Wall(width) {
            cube(width);
        }
    `;

        const hover = hoverAt(source, source.lastIndexOf('width'));

        expect(hover.name).toBe('width');
        expect(hover.kind).toBe('parameter');
        expect(hover.signature?.text).toBe('module Wall(width)');
        expect(hover.documentation).toBe('Creates a wall.');
    });

    it('distinguishes named arguments from argument values', () => {
        const source = `
        width = 5;

        module Wall(width) {}

        Wall(width = width);
    `;

        const label = hoverAt(source, source.lastIndexOf('width ='));
        const value = hoverAt(source, source.lastIndexOf('width'));

        expect(label.kind).toBe('parameter');
        expect(label.signature?.text).toBe('module Wall(width)');

        expect(value.kind).toBe('variable');
        expect(value.signature).toBeUndefined();

        expect(label.declarationRange).not.toEqual(value.declarationRange);
    });

    it('distinguishes hover, declaration and signature ranges', () => {
        const source =
            '// Wall docs\r\nmodule Wall(width) {}\r\nWall(width = 5);';

        const hover = hoverAt(source, source.lastIndexOf('Wall'));

        expect(hover.range).toEqual({
            start: { offset: 37, line: 2, column: 0 },
            end: { offset: 41, line: 2, column: 4 },
        });

        expect(hover.declarationRange).toEqual({
            start: { offset: 21, line: 1, column: 7 },
            end: { offset: 25, line: 1, column: 11 },
        });

        expect(hover.signature?.range).toEqual({
            start: { offset: 14, line: 1, column: 0 },
            end: { offset: 32, line: 1, column: 18 },
        });
    });

    it('returns undefined for unresolved identifiers', () => {
        const source = 'Unknown();';
        const result = parseSource('test.scad', source);

        expect(getHoverInfo(result, 0)).toBeUndefined();
    });

    it('returns undefined for ambiguous identifiers', () => {
        const source = `
        module Wall() {}
        module Wall() {}

        Wall();
    `;

        const result = parseSource('test.scad', source);

        expect(
            getHoverInfo(result, source.lastIndexOf('Wall'))
        ).toBeUndefined();
    });

    it('returns undefined for whitespace', () => {
        const result = parseSource('test.scad', 'module Wall() {}');

        expect(getHoverInfo(result, 6)).toBeUndefined();
    });

    it('returns undefined when no AST is available', () => {
        const result = parseSource('test.scad', 'echo("unfinished');

        assert.isUndefined(result.ast);

        expect(getHoverInfo(result, 0)).toBeUndefined();
    });

    it('provides hover information during recoverable syntax errors', () => {
        const source = 'module Wall() {} Wall(); cube(';
        const hover = hoverAt(source, source.lastIndexOf('Wall'));

        expect(hover.name).toBe('Wall');
        expect(hover.kind).toBe('module');
        expect(hover.signature?.text).toBe('module Wall()');
    });
});
