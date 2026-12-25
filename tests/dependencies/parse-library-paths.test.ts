/* eslint-disable unicorn/prefer-string-raw */
import { posix, win32 } from 'node:path';

import { describe, expect, it } from 'vitest';

import { parseLibraryPaths } from '../../src/index.js';

describe('parseLibraryPaths', () => {
    it('returns an empty collection for undefined values', () => {
        expect(parseLibraryPaths(undefined, '/project')).toEqual([]);
    });

    it('returns an empty collection for empty values', () => {
        expect(parseLibraryPaths('', '/project')).toEqual([]);
    });

    it('parses Windows library paths', () => {
        const result = parseLibraryPaths(
            'C:\\Libraries;D:\\OpenSCAD\\Libraries',
            'C:\\Project',
            win32
        );

        expect(result).toEqual(['C:\\Libraries', 'D:\\OpenSCAD\\Libraries']);
    });

    it('parses POSIX library paths', () => {
        const result = parseLibraryPaths(
            '/usr/share/openscad:/home/user/libraries',
            '/project',
            posix
        );

        expect(result).toEqual(['/usr/share/openscad', '/home/user/libraries']);
    });

    it('resolves relative Windows paths', () => {
        const result = parseLibraryPaths(
            'Libraries;..\\Shared',
            'C:\\Project',
            win32
        );

        expect(result).toEqual(['C:\\Project\\Libraries', 'C:\\Shared']);
    });

    it('resolves relative POSIX paths', () => {
        const result = parseLibraryPaths(
            'libraries:../shared',
            '/project',
            posix
        );

        expect(result).toEqual(['/project/libraries', '/shared']);
    });

    it('preserves directories containing spaces', () => {
        const result = parseLibraryPaths(
            'C:\\My Libraries;D:\\OpenSCAD Models',
            'C:\\Project',
            win32
        );

        expect(result).toEqual(['C:\\My Libraries', 'D:\\OpenSCAD Models']);
    });

    it('resolves trailing delimiters to the working directory', () => {
        const result = parseLibraryPaths(
            'C:\\Libraries;',
            'C:\\Project',
            win32
        );

        expect(result).toEqual(['C:\\Libraries', 'C:\\Project']);
    });

    it('resolves intermediate empty entries', () => {
        const result = parseLibraryPaths('/first::/second', '/project', posix);

        expect(result).toEqual(['/first', '/project', '/second']);
    });

    it('normalizes redundant path segments', () => {
        const result = parseLibraryPaths(
            '/libraries/../shared/./models',
            '/project',
            posix
        );

        expect(result).toEqual(['/shared/models']);
    });
});
