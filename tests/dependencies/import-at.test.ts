import { describe, expect, it } from 'vitest';

import { importAt, parseSource } from '../../src/index.js';

describe('importAt', () => {
    it('identifies an include path', () => {
        const source = 'include <BOSL2/std.scad>';
        const result = parseSource('test.scad', source);

        const site = importAt(result, source.indexOf('BOSL2'));

        expect(site?.filename).toBe('BOSL2/std.scad');
        expect(site?.kind).toBe('include');
    });

    it('identifies a use path', () => {
        const source = 'use <helpers.scad>';
        const result = parseSource('test.scad', source);

        const site = importAt(result, source.indexOf('helpers'));

        expect(site?.filename).toBe('helpers.scad');
        expect(site?.kind).toBe('use');
    });

    it('identifies the correct import among multiple imports', () => {
        const source = `
            include <first.scad>
            use <second.scad>
            include <third.scad>
        `;

        const result = parseSource('test.scad', source);
        const site = importAt(result, source.indexOf('second'));

        expect(site?.filename).toBe('second.scad');
        expect(site?.kind).toBe('use');
    });

    it('includes the opening angle bracket', () => {
        const source = 'include <helpers.scad>';
        const result = parseSource('test.scad', source);

        const site = importAt(result, source.indexOf('<'));

        expect(site?.filename).toBe('helpers.scad');
    });

    it('includes the closing angle bracket', () => {
        const source = 'include <helpers.scad>';
        const result = parseSource('test.scad', source);

        const site = importAt(result, source.indexOf('>'));

        expect(site?.filename).toBe('helpers.scad');
    });

    it('ignores import keywords', () => {
        const source = 'include <helpers.scad>';
        const result = parseSource('test.scad', source);

        expect(importAt(result, 0)).toBeUndefined();
    });

    it('ignores whitespace before the path', () => {
        const source = 'include <helpers.scad>';
        const result = parseSource('test.scad', source);

        expect(importAt(result, 7)).toBeUndefined();
    });

    it('ignores commented imports', () => {
        const source = '// include <helpers.scad>';
        const result = parseSource('test.scad', source);

        expect(importAt(result, source.indexOf('helpers'))).toBeUndefined();
    });

    it('returns undefined for incomplete imports', () => {
        const source = 'include <BOSL2/sha';
        const result = parseSource('test.scad', source);

        expect(importAt(result, source.indexOf('BOSL2'))).toBeUndefined();
    });

    it('respects exclusive ending offsets', () => {
        const source = 'include <helpers.scad>';
        const result = parseSource('test.scad', source);

        expect(importAt(result, source.length)).toBeUndefined();
    });
});
