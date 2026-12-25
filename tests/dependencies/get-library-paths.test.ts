/* eslint-disable unicorn/prefer-string-raw */
import { posix, win32 } from 'node:path';

import { describe, expect, it } from 'vitest';

import { getLibraryPaths } from '../../src/index.js';

describe('getLibraryPaths', () => {
    it('returns an empty collection without configured paths', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
            },
            posix
        );

        expect(result).toEqual([]);
    });

    it('includes environment paths', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                environmentPaths: '/first:/second',
            },
            posix
        );

        expect(result).toEqual(['/first', '/second']);
    });

    it('includes the user library directory', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                userLibraryPath: '/user/libraries',
            },
            posix
        );

        expect(result).toEqual(['/user/libraries']);
    });

    it('includes the installation library directory', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                installationLibraryPath: '/installation/libraries',
            },
            posix
        );

        expect(result).toEqual(['/installation/libraries']);
    });

    it('preserves OpenSCAD search precedence', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                environmentPaths: '/first:/second',
                userLibraryPath: '/user/libraries',
                installationLibraryPath: '/installation/libraries',
            },
            posix
        );

        expect(result).toEqual([
            '/first',
            '/second',
            '/user/libraries',
            '/installation/libraries',
        ]);
    });

    it('eliminates duplicate directories', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                environmentPaths: '/first:/second:/first',
                userLibraryPath: '/second',
                installationLibraryPath: '/third',
            },
            posix
        );

        expect(result).toEqual(['/first', '/second', '/third']);
    });

    it('eliminates equivalent normalized paths', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: '/project',
                environmentPaths: './libraries',
                userLibraryPath: '/project/libraries',
            },
            posix
        );

        expect(result).toEqual(['/project/libraries']);
    });

    it('supports Windows library search paths', () => {
        const result = getLibraryPaths(
            {
                workingDirectory: 'C:\\Project',
                environmentPaths: 'C:\\Shared;D:\\Libraries;',
                userLibraryPath: 'E:\\Documents\\OpenSCAD\\libraries',
                installationLibraryPath:
                    'C:\\Program Files\\OpenSCAD\\libraries',
            },
            win32
        );

        expect(result).toEqual([
            'C:\\Shared',
            'D:\\Libraries',
            'C:\\Project',
            'E:\\Documents\\OpenSCAD\\libraries',
            'C:\\Program Files\\OpenSCAD\\libraries',
        ]);
    });
});
