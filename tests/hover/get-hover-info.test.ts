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

    describe('Declaration scope', () => {
        it('identifies global variables', () => {
            const source = 'width = 10; result = width;';
            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.scope).toEqual({
                kind: 'global',
            });
        });

        it('identifies module variables', () => {
            const source = `
            module Wall() {
                width = 10;
                cube(width);
            }
        `;

            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.scope).toEqual({
                kind: 'module',
                name: 'Wall',
            });
        });

        it('identifies function parameters', () => {
            const source = 'function twice(x) = x * 2;';

            const hover = hoverAt(source, source.lastIndexOf('x'));

            expect(hover.scope).toEqual({
                kind: 'function',
                name: 'twice',
            });
        });

        it('preserves the complete nested module hierarchy', () => {
            const source = `
            module Wall() {
                module Brick() {
                    depth = 5;
                    cube(depth);
                }
            }
        `;

            const hover = hoverAt(source, source.lastIndexOf('depth'));

            expect(hover.scope).toEqual({
                kind: 'module',
                name: 'Brick',
                parent: {
                    kind: 'module',
                    name: 'Wall',
                },
            });
        });

        it('uses the declaring scope instead of the referencing scope', () => {
            const source = `
            module Wall() {
                width = 10;

                module Brick() {
                    cube(width);
                }
            }
        `;

            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.scope).toEqual({
                kind: 'module',
                name: 'Wall',
            });
        });

        it('preserves function scope within let expressions', () => {
            const source = 'function twice(x) = let(y = x * 2) y;';

            const hover = hoverAt(source, source.lastIndexOf('y'));

            expect(hover.scope).toEqual({
                kind: 'function',
                name: 'twice',
            });
        });

        it('identifies anonymous function scope', () => {
            const source = 'f = function(x) x;';

            const hover = hoverAt(source, source.lastIndexOf('x'));

            expect(hover.scope).toEqual({
                kind: 'function',
            });
        });

        it('identifies standalone local bindings', () => {
            const source = 'result = let(x = 1) x;';

            const hover = hoverAt(source, source.lastIndexOf('x'));

            expect(hover.scope).toEqual({
                kind: 'local',
            });
        });

        it('identifies the declaring scope of named arguments', () => {
            const source = `
            module Wall(width) {}

            Wall(width = 10);
        `;

            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.scope).toEqual({
                kind: 'module',
                name: 'Wall',
            });
        });
    });

    describe('Assignment expressions', () => {
        it('retrieves the assignment for a variable reference', () => {
            const source = 'width = 10; cube(width);';
            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.assignment).toBe('width = 10;');
        });

        it('retrieves the declared default for a named argument', () => {
            const source = 'module Wall(width = 10) {} Wall(width = 20);';
            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.assignment).toBe('width = 10');
            expect(hover.signature?.text).toBe('module Wall(width = 10)');
        });

        it('retains the signature for parameters without defaults', () => {
            const source = 'module Wall(width) {} Wall(width = 20);';
            const hover = hoverAt(source, source.lastIndexOf('width'));

            expect(hover.assignment).toBeUndefined();
            expect(hover.signature?.text).toBe('module Wall(width)');
        });
    });
});

describe('BOSL2 paired declaration documentation', () => {
    it('assigns module documentation past the function stub without moving the declaration', () => {
        const source = [
            '// Module: stroke()',
            '// Synopsis: Draws a line.',
            'function stroke(path, width=1) = no_function("stroke");',
            '',
            'module stroke(path, width=1) {}',
            'stroke([]);',
            'x = stroke([]);',
        ].join('\r\n');
        const module = hoverAt(source, source.indexOf('stroke([]);'));
        expect(module.documentation).toContain('Draws a line.');
        expect(module.signature?.text).toContain('module stroke');
        expect(module.declarationRange.start.offset).toBe(
            source.indexOf('stroke(path', source.indexOf('module stroke'))
        );
        expect(
            hoverAt(source, source.lastIndexOf('stroke')).documentation
        ).toBeUndefined();
    });

    it('supports an explicitly shared block and preserves each signature', () => {
        const source =
            '// Function&Module: pair()\n\nmodule pair() { echo(1); }\nfunction pair(x) = x;';
        const module = hoverAt(source, source.indexOf('pair() {'));
        const function_ = hoverAt(source, source.lastIndexOf('pair'));
        expect(module.documentation).toContain('pair()');
        expect(function_.documentation).toBe(module.documentation);
        expect(function_.signature?.text).toBe('function pair(x)');
    });

    it('passes function documentation over an adjacent module stub', () => {
        const source =
            '// Function: point()\nmodule point() {}\nfunction point() = 1;';
        expect(
            hoverAt(source, source.lastIndexOf('point')).documentation
        ).toContain('point()');
        expect(
            hoverAt(source, source.indexOf('point() {')).documentation
        ).toBeUndefined();
    });

    it.each([
        '// Ordinary comment',
        '// Module: other()',
        '// Function: stroke()',
    ])('does not share %s with a module', (heading) => {
        const source = heading + '\nfunction stroke() = 1;\nmodule stroke() {}';
        expect(
            hoverAt(source, source.lastIndexOf('stroke')).documentation
        ).toBeUndefined();
    });

    it('does not cross unrelated statements', () => {
        const source =
            '// Module: stroke()\nfunction stroke() = 1;\nx=2;\nmodule stroke() {}';
        expect(
            hoverAt(source, source.lastIndexOf('stroke')).documentation
        ).toBeUndefined();
    });
});

describe('Variable documentation', () => {
    it('shows the leading comment at the assignment and references', () => {
        const source =
            '// Number of squares x,y\r\nBoard_Size=[7,7];\r\necho(Board_Size);';
        for (const offset of [
            source.indexOf('Board_Size'),
            source.lastIndexOf('Board_Size'),
        ]) {
            const hover = hoverAt(source, offset);
            expect(hover.documentation).toBe('Number of squares x,y');
            expect(hover.assignment).toBe('Board_Size=[7,7];');
        }
    });
    it('uses comments from the nearest declaration', () => {
        const source =
            '// Outer\nx=1;\nmodule m(){\n    /* Inner */\n    x=2;\n    echo(x);\n}';
        expect(hoverAt(source, source.lastIndexOf('x')).documentation).toBe(
            'Inner'
        );
    });
    it.each(['// Detached\n\n', 'a=1; // Previous\n', '// #region Settings\n'])(
        'ignores unrelated comments in %s',
        (prefix) => {
            const source = prefix + 'width=5;';
            expect(
                hoverAt(source, source.indexOf('width')).documentation
            ).toBeUndefined();
        }
    );
});
