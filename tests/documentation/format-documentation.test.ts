import { describe, expect, it } from 'vitest';

import { formatDocumentation } from '../../src/index.js';

describe('formatDocumentation', () => {
    it('removes single-line comment delimiters', () => {
        expect(formatDocumentation('// Wall')).toBe('Wall');
    });

    it('removes block comment delimiters', () => {
        expect(formatDocumentation('/* Wall */')).toBe('Wall');
    });

    it('handles mixed comment styles', () => {
        const source = '// A\n/* B */';

        expect(formatDocumentation(source)).toBe('A\nB');
    });

    it('normalizes Windows line endings', () => {
        const source = '// A\r\n  //\r\n  // B';

        expect(formatDocumentation(source)).toBe('A\n\nB');
    });

    it('removes leading and trailing empty lines', () => {
        const source = '//\n// Wall\n//';

        expect(formatDocumentation(source)).toBe('Wall');
    });

    it('returns an empty string for empty documentation', () => {
        expect(formatDocumentation('/**/')).toBe('');
    });

    it('preserves Markdown formatting in documentation blocks', () => {
        const source = `/**
 * **Width**
 * - Size
 */`;

        expect(formatDocumentation(source)).toBe('**Width**\n- Size');
    });

    it('preserves URLs within comments', () => {
        const source = '// https://example.com';

        expect(formatDocumentation(source)).toBe('https://example.com');
    });

    it('preserves indented code in single-line comments', () => {
        const source = `// Example:
//
//     Wall();`;

        expect(formatDocumentation(source)).toBe('Example:\n\n    Wall();');
    });

    it('preserves relative indentation in block comments', () => {
        const source = `/*
    Example:

        Wall();
*/`;

        expect(formatDocumentation(source)).toBe('Example:\n\n    Wall();');
    });

    it('preserves fenced OpenSCAD code blocks', () => {
        const source = [
            '/*',
            '    ```openscad',
            '    Wall();',
            '    ```',
            '*/',
        ].join('\n');

        const expected = ['```openscad', 'Wall();', '```'].join('\n');

        expect(formatDocumentation(source)).toBe(expected);
    });

    it('removes common indentation from undecorated block comments', () => {
        const source = `/*
    Wall();
    Floor();
*/`;

        expect(formatDocumentation(source)).toBe('Wall();\nFloor();');
    });
});
