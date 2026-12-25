import { describe, expect, it } from 'vitest';

import { parseLibraryInfo } from '../../src/index.js';

describe('parseLibraryInfo', () => {
    it('extracts library directories', () => {
        const output = [
            'OpenSCAD library path:',
            '  /first',
            '  /second',
            '  /third',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual([
            '/first',
            '/second',
            '/third',
        ]);
    });

    it('preserves search order', () => {
        const output = [
            'OpenSCAD library path:',
            '  /zebra',
            '  /apple',
            '  /middle',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual([
            '/zebra',
            '/apple',
            '/middle',
        ]);
    });

    it('supports Windows line endings', () => {
        const output = [
            'OpenSCAD library path:',
            '  C:/Libraries',
            '  D:/Shared',
        ].join('\r\n');

        expect(parseLibraryInfo(output)).toEqual(['C:/Libraries', 'D:/Shared']);
    });

    it('preserves spaces in directory names', () => {
        const output = [
            'OpenSCAD library path:',
            '  C:/Program Files/OpenSCAD (Nightly)/libraries',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual([
            'C:/Program Files/OpenSCAD (Nightly)/libraries',
        ]);
    });

    it('ignores preceding information', () => {
        const output = [
            'OpenSCAD Version: 2026.11.30',
            'OPENSCADPATH: /custom',
            'OpenSCAD library path:',
            '  /libraries',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual(['/libraries']);
    });

    it('stops at the following section', () => {
        const output = [
            'OpenSCAD library path:',
            '  /libraries',
            '',
            'OpenSCAD font path:',
            '  /fonts',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual(['/libraries']);
    });

    it('stops at an unindented line', () => {
        const output = [
            'OpenSCAD library path:',
            '  /libraries',
            'OpenSCAD font path:',
            '  /fonts',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual(['/libraries']);
    });

    it('returns an empty collection for missing library information', () => {
        expect(parseLibraryInfo('OpenSCAD Version: 2021.01')).toEqual([]);
    });

    it('returns an empty collection for empty output', () => {
        expect(parseLibraryInfo('')).toEqual([]);
    });

    it('returns an empty collection for an empty library section', () => {
        const output = [
            'OpenSCAD library path:',
            '',
            'OpenSCAD font path:',
        ].join('\n');

        expect(parseLibraryInfo(output)).toEqual([]);
    });
});
