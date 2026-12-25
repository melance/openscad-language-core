import { resolve } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { resolveImport } from '../../src/index.js';

describe('resolveImport', () => {
    const project = resolve('project');
    const sourceFile = resolve(project, 'main.scad');
    const library = resolve('libraries');
    const external = resolve('external');

    it('resolves files relative to the importing file', async () => {
        const expected = resolve(project, 'helpers.scad');

        const result = await resolveImport(
            sourceFile,
            'helpers.scad',
            [],
            (filename) => filename === expected
        );

        expect(result).toBe(expected);
    });

    it('resolves files from library directories', async () => {
        const expected = resolve(library, 'BOSL2/std.scad');

        const result = await resolveImport(
            sourceFile,
            'BOSL2/std.scad',
            [library],
            (filename) => filename === expected
        );

        expect(result).toBe(expected);
    });

    it('prioritizes the importing directory', async () => {
        const files = new Set([
            resolve(project, 'helpers.scad'),
            resolve(library, 'helpers.scad'),
        ]);

        const result = await resolveImport(
            sourceFile,
            'helpers.scad',
            [library],
            (filename) => files.has(filename)
        );

        expect(result).toBe(resolve(project, 'helpers.scad'));
    });

    it('preserves library search order', async () => {
        const files = new Set([
            resolve(library, 'helpers.scad'),
            resolve(external, 'helpers.scad'),
        ]);

        const result = await resolveImport(
            sourceFile,
            'helpers.scad',
            [external, library],
            (filename) => files.has(filename)
        );

        expect(result).toBe(resolve(external, 'helpers.scad'));
    });

    it('resolves absolute paths directly', async () => {
        const expected = resolve(external, 'helpers.scad');
        const isFile = vi.fn(() => true);

        const result = await resolveImport(
            sourceFile,
            expected,
            [library],
            isFile
        );

        expect(result).toBe(expected);
        expect(isFile).toHaveBeenCalledExactlyOnceWith(expected);
    });

    it('resolves parent directory references', async () => {
        const expected = resolve(project, 'helpers.scad');

        const result = await resolveImport(
            resolve(project, 'tiles/wall.scad'),
            '../helpers.scad',
            [],
            (filename) => filename === expected
        );

        expect(result).toBe(expected);
    });

    it('returns undefined for missing files', async () => {
        const result = await resolveImport(
            sourceFile,
            'missing.scad',
            [library],
            () => false
        );

        expect(result).toBeUndefined();
    });

    it('avoids duplicate filesystem checks', async () => {
        const isFile = vi.fn(() => false);

        await resolveImport(
            sourceFile,
            'missing.scad',
            [project, library, library],
            isFile
        );

        expect(isFile).toHaveBeenCalledTimes(2);
    });

    it('stops searching after finding a matching file', async () => {
        const isFile = vi.fn(() => true);

        await resolveImport(
            sourceFile,
            'helpers.scad',
            [library, external],
            isFile
        );

        expect(isFile).toHaveBeenCalledTimes(1);
    });

    it('supports asynchronous file providers', async () => {
        const expected = resolve(library, 'helpers.scad');

        const result = await resolveImport(
            sourceFile,
            'helpers.scad',
            [library],
            (filename) => Promise.resolve(filename === expected)
        );

        expect(result).toBe(expected);
    });
});
