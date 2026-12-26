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

describe('BOSL2 documentation', () => {
    it('aligns positional and named arguments in one left-aligned table', () => {
        const result = formatDocumentation(
            [
                '// Function&Module: xcopies()',
                '// Arguments:',
                '//   spacing = Distance between copies.',
                '//   n = Count.',
                '//   ---',
                '//   l, sp = Placement.',
            ].join('\r\n')
        );
        expect(result).toContain(
            '| By&nbsp;position | What&nbsp;it&nbsp;does |'
        );
        expect(result).toContain('| `spacing` | Distance between copies. |');
        expect(result).toContain('| `n` | Count. |');
        expect(result.split('| :--- | :--- |')).toHaveLength(2);
        expect(result).toContain(
            '| `n` | Count. |\n| **By&nbsp;name** | **What&nbsp;it&nbsp;does** |\n| `l`, `sp` | Placement. |'
        );
        expect(result).toContain('| `l`, `sp` | Placement. |');
        expect(result).not.toMatch(/^---$/m);
    });

    it('keeps repeated usage sections, descriptions and nested examples separate', () => {
        const result = formatDocumentation(
            [
                '// Module: tile()',
                '// Usage:',
                '//   tile(1);',
                '//   tile(2);',
                '// Usage: With a child',
                '//   tile() CHILDREN;',
                '// Description:',
                '//   First *line*.',
                '//   Second `line`.',
                '// Example(Spin):',
                '//   tile() {',
                '//       cube(1);',
                '//   }',
            ].join('\n')
        );
        expect(result).toContain('```scad\ntile(1);\ntile(2);\n```');
        expect(result).toContain('**Usage** — With a child\n\n```scad');
        expect(result).toContain('First *line*.  \nSecond `line`.');
        expect(result).toContain('tile() {\n    cube(1);\n}');
    });

    it('leaves ordinary Markdown headings and code alone', () => {
        const markdown = 'Overview\n---\n\n```scad\nModule: sample()\n```';
        expect(
            formatDocumentation(
                markdown
                    .split('\n')
                    .map((line) => '// ' + line)
                    .join('\n')
            )
        ).toBe(markdown);
    });
});

describe('DocsGen configuration', () => {
    it('reads numbered lists and custom tables without dropping literal equals or pipes', () => {
        const config = [
            'DefineHeader(NumList;ItemOnly): Steps',
            'DefineHeader(Table;Headers=Name|Meaning||^Key|Value): Options',
        ].join('\n');
        const result = formatDocumentation(
            [
                '// Module: example()',
                '// Steps:',
                '//   First',
                '//   Second',
                '// Options:',
                '//   Width = x=2 | y=3',
                '//   ---',
                '//   mode = auto',
            ].join('\n'),
            { configuration: config }
        );
        expect(result).toContain('1. First\n1. Second');
        expect(result).toContain(String.raw`| Width | x=2 \| y=3 |`);
        expect(result).toContain('| Key | Value |');
        expect(result).toContain('| `mode` | auto |');
    });

    it('links known references, leaves unknown terms readable and preserves code', () => {
        const result = formatDocumentation(
            [
                '// Function: test()',
                '// Description:',
                '//   See {{foo()}} and {{unknown}}.',
                '//   .',
                '//   Leave `{{foo()}}` alone.',
                '// Example(Spin):',
                '//   echo("{{foo()}}");',
                '// Example(Hide):',
                '//   hidden();',
            ].join('\n'),
            {
                reference: (name) =>
                    name === 'foo()' ? 'file:///example.scad#L2' : undefined,
            }
        );
        expect(result).toContain(
            '[`foo()`](<file:///example.scad#L2>) and `unknown`.'
        );
        expect(result).toContain('\n\nLeave `{{foo()}}` alone.');
        expect(result).toContain('echo("{{foo()}}");');
        expect(result).not.toContain('hidden();');
    });

    it('keeps named-only arguments and ignores malformed definitions', () => {
        const result = formatDocumentation(
            '// Module: m()\n// Arguments:\n//   ---\n//   a = A',
            { configuration: 'DefineHeader(Table): Arguments' }
        );
        expect(result).toContain('| By&nbsp;name |');
        expect(result).not.toContain('By&nbsp;position');
    });
});
