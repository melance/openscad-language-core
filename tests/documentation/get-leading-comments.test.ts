import { assert, describe, expect, it } from 'vitest';

import { getLeadingComments, parseSource, symbols } from '../../src/index.js';

function extractComments(source: string): string | undefined {
    const result = parseSource('test.scad', source);

    expect(result.errors).toHaveLength(0);
    assert.isDefined(result.ast);

    const declaration = symbols(result.ast).declarations.find(
        (site) => site.kind === 'module' || site.kind === 'function'
    );

    assert.isDefined(declaration);

    return getLeadingComments(declaration);
}

describe('getLeadingComments', () => {
    it('returns undefined for undocumented declarations', () => {
        const source = 'module Wall() {}';

        expect(extractComments(source)).toBeUndefined();
    });

    it('extracts a single-line comment', () => {
        const source = '// Wall\nmodule Wall() {}';

        expect(extractComments(source)).toBe('// Wall');
    });

    it('extracts consecutive single-line comments', () => {
        const source = '// First\n// Second\nmodule Wall() {}';

        expect(extractComments(source)).toBe('// First\n// Second');
    });

    it('extracts a block comment', () => {
        const source = '/* Wall */\nmodule Wall() {}';

        expect(extractComments(source)).toBe('/* Wall */');
    });

    it('extracts a documentation block', () => {
        const source = '/**\n * Wall\n */\nmodule Wall() {}';

        expect(extractComments(source)).toBe('/**\n * Wall\n */');
    });

    it('extracts function documentation', () => {
        const source = '// Twice\nfunction twice(x) = x * 2;';

        expect(extractComments(source)).toBe('// Twice');
    });
});
it('ignores comments separated by a blank line', () => {
    const source = '// Old\n\nmodule Wall() {}';

    expect(extractComments(source)).toBeUndefined();
});

it('stops at a blank line between comment groups', () => {
    const source = '// Old\n\n// Wall\nmodule Wall() {}';

    expect(extractComments(source)).toBe('// Wall');
});

it('excludes region markers', () => {
    const source = '//#region Walls\n// Wall\nmodule Wall() {}';

    expect(extractComments(source)).toBe('// Wall');
});

it('stops at an endregion marker', () => {
    const source = '// Old\n// #endregion\nmodule Wall() {}';

    expect(extractComments(source)).toBeUndefined();
});

it('excludes trailing comments from preceding statements', () => {
    const source = 'x = 2; // Tail\nmodule Wall() {}';

    expect(extractComments(source)).toBeUndefined();
});

it('preserves empty comment lines', () => {
    const source = '// A\n//\n// B\nmodule Wall() {}';

    expect(extractComments(source)).toBe('// A\n//\n// B');
});

it('preserves Windows line endings and internal indentation', () => {
    const source = '// First\r\n  // Second\r\n  module Wall() {}';

    expect(extractComments(source)).toBe('// First\r\n  // Second');
});

it('preserves a multiline documentation block', () => {
    const documentation = `/**
 * Creates a brick.
 *
 * Supports rounded edges.
 */`;

    const source = `${documentation}\nmodule Brick() {}`;

    expect(extractComments(source)).toBe(documentation);
});
