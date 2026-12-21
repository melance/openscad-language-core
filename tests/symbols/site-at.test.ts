import { assert, describe, expect, it } from 'vitest';

import { parseSource, siteAt, symbols } from '../../src/index.js';

describe('siteAt', () => {
    it('identifies a module declaration', () => {
        const source = 'module Wall() {}';
        const result = parseSource('test.scad', source);

        const site = siteAt(result, source.indexOf('Wall'));

        assert.isDefined(site);

        expect(site.name).toBe('Wall');
        expect(site.kind).toBe('module');
    });

    it('identifies a module reference', () => {
        const source = 'module Wall() {} Wall();';
        const result = parseSource('test.scad', source);

        assert.isDefined(result.ast);

        const index = symbols(result.ast);
        const [reference] = index.sites('module', 'Wall');

        assert.isDefined(reference);

        expect(siteAt(result, source.lastIndexOf('Wall'))).toBe(reference);
    });

    it('identifies an identifier at any character position', () => {
        const source = 'module Wall() {}';
        const result = parseSource('test.scad', source);

        const start = source.indexOf('Wall');
        const site = siteAt(result, start);

        assert.isDefined(site);

        for (let index = 0; index < site.name.length; index++) {
            expect(siteAt(result, start + index)).toBe(site);
        }
    });

    it('distinguishes a named argument from its value', () => {
        const source = 'width = 5; Wall(width = width);';
        const result = parseSource('test.scad', source);

        assert.isDefined(result.ast);

        const index = symbols(result.ast);

        const [label] = index.labels;
        const [reference] = index.sites('variable', 'width');

        assert.isDefined(label);
        assert.isDefined(reference);

        const labelOffset = source.indexOf('width', source.indexOf('Wall'));
        const valueOffset = source.lastIndexOf('width');

        expect(siteAt(result, labelOffset)).toBe(label);
        expect(siteAt(result, valueOffset)).toBe(reference);
    });

    it('returns undefined for whitespace', () => {
        const result = parseSource('test.scad', 'module Wall() {}');

        expect(siteAt(result, 6)).toBeUndefined();
    });

    it('returns undefined for language keywords', () => {
        const result = parseSource('test.scad', 'module Wall() {}');

        expect(siteAt(result, 0)).toBeUndefined();
    });

    it('returns undefined for punctuation', () => {
        const source = 'module Wall() {}';
        const result = parseSource('test.scad', source);

        expect(siteAt(result, source.indexOf('('))).toBeUndefined();
    });

    it('returns undefined within comments', () => {
        const source = '// Wall\nmodule Wall() {}';
        const result = parseSource('test.scad', source);

        expect(siteAt(result, source.indexOf('Wall'))).toBeUndefined();
    });

    it('returns undefined within string literals', () => {
        const source = 'echo("Wall");';
        const result = parseSource('test.scad', source);

        expect(siteAt(result, source.indexOf('Wall'))).toBeUndefined();
    });

    it('identifies symbols in a partially parsed document', () => {
        const source = 'module Wall() {}\ncube(';
        const result = parseSource('test.scad', source);

        expect(result.errors.length).toBeGreaterThan(0);

        const site = siteAt(result, source.indexOf('Wall'));

        assert.isDefined(site);

        expect(site.name).toBe('Wall');
    });

    it('returns undefined when no AST is available', () => {
        const result = parseSource('test.scad', 'echo("unfinished');

        assert.isUndefined(result.ast);

        expect(siteAt(result, 0)).toBeUndefined();
    });
});
