import { assert, describe, expect, it } from 'vitest';

import {
    parseSource,
    resolveSite,
    type SymbolIndex,
    symbols,
} from '../../src/index.js';

function createIndex(source: string): SymbolIndex {
    const result = parseSource('test.scad', source);

    expect(result.errors).toHaveLength(0);
    assert.isDefined(result.ast);

    return symbols(result.ast);
}

function createIncompleteIndex(source: string): SymbolIndex {
    const result = parseSource('test.scad', source);

    expect(result.errors.length).toBeGreaterThan(0);
    assert.isDefined(result.ast);

    return symbols(result.ast);
}

describe('SymbolIndex', () => {
    describe('Module declarations', () => {
        it('indexes a module declaration', () => {
            const index = createIndex('module Wall() {}');

            const definitions = index.definitions('module', 'Wall');

            expect(definitions).toHaveLength(1);
            expect(definitions[0]?.name).toBe('Wall');
            expect(definitions[0]?.kind).toBe('module');
        });

        it('indexes multiple module declarations', () => {
            const index = createIndex(`
                module Wall() {}
                module Floor() {}
                module Ceiling() {}
            `);

            expect(index.declarations).toHaveLength(3);
        });

        it('resolves a module reference', () => {
            const index = createIndex(`
                module Wall() {}
                Wall();
            `);

            const [definition] = index.definitions('module', 'Wall');
            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('resolves a forward module reference', () => {
            const index = createIndex(`
                Wall();

                module Wall() {}
            `);

            const [definition] = index.definitions('module', 'Wall');
            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('returns undefined for an unresolved module', () => {
            const index = createIndex('Wall();');

            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });
    });

    describe('Function declarations', () => {
        it('indexes a function declaration', () => {
            const index = createIndex('function twice(x) = x * 2;');

            const definitions = index.definitions('function', 'twice');

            expect(definitions).toHaveLength(1);
            expect(definitions[0]?.name).toBe('twice');
            expect(definitions[0]?.kind).toBe('function');
        });

        it('resolves a function reference', () => {
            const index = createIndex(`
            function twice(x) = x * 2;

            result = twice(5);
        `);

            const [definition] = index.definitions('function', 'twice');
            const [reference] = index.sites('function', 'twice');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('resolves a forward function reference', () => {
            const index = createIndex(`
            result = twice(5);

            function twice(x) = x * 2;
        `);

            const [definition] = index.definitions('function', 'twice');
            const [reference] = index.sites('function', 'twice');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('returns undefined for an unresolved function', () => {
            const index = createIndex('result = twice(5);');

            const [reference] = index.sites('function', 'twice');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });

        it('resolves recursive function references', () => {
            const index = createIndex(`
            function factorial(n) =
                n <= 1 ? 1 : n * factorial(n - 1);
        `);

            const [definition] = index.definitions('function', 'factorial');
            const [reference] = index.sites('function', 'factorial');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('distinguishes modules and functions with identical names', () => {
            const index = createIndex(`
            module part() {}
            function part() = 1;

            part();
            result = part();
        `);

            const [moduleDefinition] = index.definitions('module', 'part');
            const [functionDefinition] = index.definitions('function', 'part');

            const [moduleReference] = index.sites('module', 'part');
            const [functionReference] = index.sites('function', 'part');

            assert.isDefined(moduleDefinition);
            assert.isDefined(functionDefinition);
            assert.isDefined(moduleReference);
            assert.isDefined(functionReference);

            expect(resolveSite(moduleReference)).toBe(moduleDefinition);
            expect(resolveSite(functionReference)).toBe(functionDefinition);
        });
    });

    describe('Nested scopes and shadowing', () => {
        it('indexes nested module declarations', () => {
            const index = createIndex(`
            module Wall() {
                module Brick() {}
            }
        `);

            expect(index.definitions('module', 'Wall')).toHaveLength(1);
            expect(index.definitions('module', 'Brick')).toHaveLength(1);
        });

        it('resolves a nested module within its parent', () => {
            const index = createIndex(`
            module Wall() {
                module Brick() {}

                Brick();
            }
        `);

            const [definition] = index.definitions('module', 'Brick');
            const [reference] = index.sites('module', 'Brick');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('prevents access to a nested module from outside its parent', () => {
            const index = createIndex(`
            module Wall() {
                module Brick() {}
            }

            Brick();
        `);

            const [reference] = index.sites('module', 'Brick');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });

        it('resolves a module from an enclosing scope', () => {
            const index = createIndex(`
            module Brick() {}

            module Wall() {
                Brick();
            }
        `);

            const [definition] = index.definitions('module', 'Brick');
            const [reference] = index.sites('module', 'Brick');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('prefers a nested declaration over an outer declaration', () => {
            const index = createIndex(`
            module Brick() {}

            module Wall() {
                module Brick() {}

                Brick();
            }

            Brick();
        `);

            const [outer, inner] = index.definitions('module', 'Brick');
            const [innerReference, outerReference] = index.sites(
                'module',
                'Brick'
            );

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(innerReference);
            assert.isDefined(outerReference);

            expect(resolveSite(innerReference)).toBe(inner);
            expect(resolveSite(outerReference)).toBe(outer);
        });

        it('isolates declarations between sibling scopes', () => {
            const index = createIndex(`
            module Wall() {
                module Brick() {}
            }

            module Floor() {
                Brick();
            }
        `);

            const [reference] = index.sites('module', 'Brick');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });

        it('supports shadowing of function declarations', () => {
            const index = createIndex(`
            function width() = 10;

            module Wall() {
                function width() = 20;

                inner = width();
            }

            outer = width();
        `);

            const [outer, inner] = index.definitions('function', 'width');
            const [innerReference, outerReference] = index.sites(
                'function',
                'width'
            );

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(innerReference);
            assert.isDefined(outerReference);

            expect(resolveSite(innerReference)).toBe(inner);
            expect(resolveSite(outerReference)).toBe(outer);
        });
    });

    describe('Variables and parameters', () => {
        it('resolves a variable reference', () => {
            const index = createIndex(`
            width = 10;
            result = width;
        `);

            const [definition] = index.definitions('variable', 'width');
            const [reference] = index.sites('variable', 'width');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('resolves a module parameter', () => {
            const index = createIndex(`
            module Wall(width) {
                cube(width);
            }
        `);

            const [definition] = index.definitions('parameter', 'width');
            const [reference] = index.sites('variable', 'width');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(definition.kind).toBe('parameter');
            expect(resolveSite(reference)).toBe(definition);
        });

        it('resolves a function parameter', () => {
            const index = createIndex(`
            function twice(x) = x * 2;
        `);

            const [definition] = index.definitions('parameter', 'x');
            const [reference] = index.sites('variable', 'x');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(definition.kind).toBe('parameter');
            expect(resolveSite(reference)).toBe(definition);
        });

        it('allows a parameter to shadow an outer variable', () => {
            const index = createIndex(`
            width = 10;

            module Wall(width) {
                cube(width);
            }

            result = width;
        `);

            const [outer, parameter] = index.definitions('variable', 'width');
            const [innerReference, outerReference] = index.sites(
                'variable',
                'width'
            );

            assert.isDefined(outer);
            assert.isDefined(parameter);
            assert.isDefined(innerReference);
            assert.isDefined(outerReference);

            expect(outer.kind).toBe('variable');
            expect(parameter.kind).toBe('parameter');

            expect(resolveSite(innerReference)).toBe(parameter);
            expect(resolveSite(outerReference)).toBe(outer);
        });

        it('resolves an initializer against the enclosing scope', () => {
            const index = createIndex(`
            width = 10;

            module Wall() {
                width = width + 1;
                cube(width);
            }
        `);

            const [outer, inner] = index.definitions('variable', 'width');
            const [initializer, reference] = index.sites('variable', 'width');

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(initializer);
            assert.isDefined(reference);

            expect(resolveSite(initializer)).toBe(outer);
            expect(resolveSite(reference)).toBe(inner);
        });

        it('prevents parameter access outside its declaration scope', () => {
            const index = createIndex(`
            module Wall(width) {}

            result = width;
        `);

            const [reference] = index.sites('variable', 'width');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });
    });

    describe('Named arguments', () => {
        it('indexes a named module argument', () => {
            const index = createIndex(`
            module Wall(width) {}

            Wall(width = 5);
        `);

            expect(index.labels).toHaveLength(1);

            const [label] = index.labels;

            assert.isDefined(label);

            expect(label.name).toBe('width');
            expect(label.owner?.name).toBe('Wall');
            expect(label.owner?.kind).toBe('module');
        });

        it('indexes a named function argument', () => {
            const index = createIndex(`
            function twice(x) = x * 2;

            result = twice(x = 5);
        `);

            expect(index.labels).toHaveLength(1);

            const [label] = index.labels;

            assert.isDefined(label);

            expect(label.name).toBe('x');
            expect(label.owner?.name).toBe('twice');
            expect(label.owner?.kind).toBe('function');
        });

        it('ignores positional arguments when indexing labels', () => {
            const index = createIndex(`
            module Wall(width) {}

            Wall(5);
        `);

            expect(index.labels).toHaveLength(0);
        });

        it('resolves the owner of a named argument', () => {
            const index = createIndex(`
            module Wall(width) {}

            Wall(width = 5);
        `);

            const [definition] = index.definitions('module', 'Wall');
            const [label] = index.labels;

            assert.isDefined(definition);
            assert.isDefined(label);
            assert.isDefined(label.owner);

            expect(resolveSite(label.owner)).toBe(definition);
        });

        it('distinguishes identical argument names on different modules', () => {
            const index = createIndex(`
            module Wall(width) {}
            module Floor(width) {}

            Wall(width = 1);
            Floor(width = 2);
        `);

            const [wall, floor] = index.labels;

            assert.isDefined(wall);
            assert.isDefined(floor);

            expect(wall.owner?.name).toBe('Wall');
            expect(floor.owner?.name).toBe('Floor');
        });

        it('distinguishes argument labels from variable references', () => {
            const index = createIndex(`
            width = 10;

            module Wall(width) {}

            Wall(width = width);
        `);

            const references = index.sites('variable', 'width');

            expect(index.labels).toHaveLength(1);
            expect(references).toHaveLength(1);

            const [reference] = references;
            const [globalVariable] = index.definitions('variable', 'width');

            assert.isDefined(reference);
            assert.isDefined(globalVariable);

            expect(resolveSite(reference)).toBe(globalVariable);
        });

        it('preserves labels for unresolved module calls', () => {
            const index = createIndex(`
            Unknown(width = 1);
        `);

            const [label] = index.labels;

            assert.isDefined(label);
            assert.isDefined(label.owner);

            expect(label.name).toBe('width');
            expect(resolveSite(label.owner)).toBeUndefined();
        });
    });

    describe('Let expressions', () => {
        it('resolves a local let binding', () => {
            const index = createIndex(`
            result = let(x = 5) x * 2;
        `);

            const [definition] = index.definitions('variable', 'x');
            const [reference] = index.sites('variable', 'x');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('allows bindings to reference earlier bindings', () => {
            const index = createIndex(`
            result = let(
                x = 5,
                y = x + 1
            ) y;
        `);

            const [x] = index.definitions('variable', 'x');
            const [y] = index.definitions('variable', 'y');

            const [xReference] = index.sites('variable', 'x');
            const [yReference] = index.sites('variable', 'y');

            assert.isDefined(x);
            assert.isDefined(y);
            assert.isDefined(xReference);
            assert.isDefined(yReference);

            expect(resolveSite(xReference)).toBe(x);
            expect(resolveSite(yReference)).toBe(y);
        });

        it('prevents bindings from referencing later bindings', () => {
            const index = createIndex(`
            result = let(
                x = y,
                y = 5
            ) x;
        `);

            const [reference] = index.sites('variable', 'y');

            assert.isDefined(reference);

            expect(resolveSite(reference)).toBeUndefined();
        });

        it('allows bindings to shadow enclosing variables', () => {
            const index = createIndex(`
            x = 10;

            result = let(x = x + 1) x;

            after = x;
        `);

            const [outer, inner] = index.definitions('variable', 'x');
            const [initializer, body, after] = index.sites('variable', 'x');

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(initializer);
            assert.isDefined(body);
            assert.isDefined(after);

            expect(resolveSite(initializer)).toBe(outer);
            expect(resolveSite(body)).toBe(inner);
            expect(resolveSite(after)).toBe(outer);
        });

        it('prevents bindings from escaping their let expression', () => {
            const index = createIndex(`
            result = let(x = 5) x;

            after = x;
        `);

            const [, outside] = index.sites('variable', 'x');

            assert.isDefined(outside);

            expect(resolveSite(outside)).toBeUndefined();
        });

        it('resolves bindings in a let module statement', () => {
            const index = createIndex(`
            let(x = 5)
                cube(x);
        `);

            const [definition] = index.definitions('variable', 'x');
            const [reference] = index.sites('variable', 'x');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
            expect(index.labels).toHaveLength(0);
        });
    });

    describe('For loops and list comprehensions', () => {
        it('resolves a module iterator', () => {
            const index = createIndex(`
            for (i = [0:2])
                cube(i);
        `);

            const [definition] = index.definitions('variable', 'i');
            const [reference] = index.sites('variable', 'i');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
            expect(index.labels).toHaveLength(0);
        });

        it('restricts an iterator to its list comprehension', () => {
            const index = createIndex(`
            result = [for (i = [0:2]) i * 2];

            after = i;
        `);

            const [definition] = index.definitions('variable', 'i');
            const [inside, outside] = index.sites('variable', 'i');

            assert.isDefined(definition);
            assert.isDefined(inside);
            assert.isDefined(outside);

            expect(resolveSite(inside)).toBe(definition);
            expect(resolveSite(outside)).toBeUndefined();
        });

        it('resolves nested iterators', () => {
            const index = createIndex(`
            result = [
                for (i = [0:2])
                    for (j = [0:i])
                        [i, j]
            ];
        `);

            const [index_] = index.definitions('variable', 'i');
            const [index__] = index.definitions('variable', 'j');

            const [range, body] = index.sites('variable', 'i');
            const [indexReference] = index.sites('variable', 'j');

            assert.isDefined(index_);
            assert.isDefined(index__);
            assert.isDefined(range);
            assert.isDefined(body);
            assert.isDefined(indexReference);

            expect(resolveSite(range)).toBe(index_);
            expect(resolveSite(body)).toBe(index_);
            expect(resolveSite(indexReference)).toBe(index__);
        });

        it('resolves sequential iterators', () => {
            const index = createIndex(`
            result = [
                for (i = [0:2], j = [0:i])
                    j
            ];
        `);

            const [index_] = index.definitions('variable', 'i');
            const [index__] = index.definitions('variable', 'j');

            const [indexReference] = index.sites('variable', 'i');
            const [indexReference_] = index.sites('variable', 'j');

            assert.isDefined(index_);
            assert.isDefined(index__);
            assert.isDefined(indexReference);
            assert.isDefined(indexReference_);

            expect(resolveSite(indexReference)).toBe(index_);
            expect(resolveSite(indexReference_)).toBe(index__);
        });

        it('resolves let bindings within a list comprehension', () => {
            const index = createIndex(`
            result = [
                for (i = [0:2])
                    let(x = i + 1)
                        x
            ];
        `);

            const [index_] = index.definitions('variable', 'i');
            const [x] = index.definitions('variable', 'x');

            const [indexReference] = index.sites('variable', 'i');
            const [xReference] = index.sites('variable', 'x');

            assert.isDefined(index_);
            assert.isDefined(x);
            assert.isDefined(indexReference);
            assert.isDefined(xReference);

            expect(resolveSite(indexReference)).toBe(index_);
            expect(resolveSite(xReference)).toBe(x);
        });

        it('allows an iterator to shadow an enclosing variable', () => {
            const index = createIndex(`
            i = 2;

            result = [for (i = [0:i]) i];

            after = i;
        `);

            const [outer, inner] = index.definitions('variable', 'i');
            const [range, body, after] = index.sites('variable', 'i');

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(range);
            assert.isDefined(body);
            assert.isDefined(after);

            expect(resolveSite(range)).toBe(outer);
            expect(resolveSite(body)).toBe(inner);
            expect(resolveSite(after)).toBe(outer);
        });

        it('resolves C-style loop iterator references', () => {
            const index = createIndex(`
        result = [
            for (i = 0; i < 3; i = i + 1)
                i
        ];

        after = i;
    `);

            const definitions = index.definitions('variable', 'i');
            const references = index.sites('variable', 'i');

            expect(definitions).toHaveLength(1);
            expect(references).toHaveLength(5);

            const [definition] = definitions;
            const [condition, assignment, increment, body, outside] =
                references;

            assert.isDefined(definition);
            assert.isDefined(condition);
            assert.isDefined(assignment);
            assert.isDefined(increment);
            assert.isDefined(body);
            assert.isDefined(outside);

            expect(resolveSite(condition)).toBe(definition);
            expect(resolveSite(assignment)).toBe(definition);
            expect(resolveSite(increment)).toBe(definition);
            expect(resolveSite(body)).toBe(definition);
            expect(resolveSite(outside)).toBeUndefined();
        });

        it('resolves multiple C-style loop iterators', () => {
            const index = createIndex(`
        result = [
            for (i = 0, j = 1; i < 3; i = i + 1, j = j + i)
                [i, j]
        ];
    `);

            const indexDefinitions = index.definitions('variable', 'i');
            const indexDefinitions_ = index.definitions('variable', 'j');

            expect(indexDefinitions).toHaveLength(1);
            expect(indexDefinitions_).toHaveLength(1);

            const [index_] = indexDefinitions;
            const [index__] = indexDefinitions_;

            assert.isDefined(index_);
            assert.isDefined(index__);

            const indexReferences = index.sites('variable', 'i');
            const indexReferences_ = index.sites('variable', 'j');

            expect(indexReferences).toHaveLength(5);
            expect(indexReferences_).toHaveLength(3);

            for (const reference of indexReferences) {
                expect(resolveSite(reference)).toBe(index_);
            }

            for (const reference of indexReferences_) {
                expect(resolveSite(reference)).toBe(index__);
            }
        });

        it('allows a C-style iterator to shadow an enclosing variable', () => {
            const index = createIndex(`
        i = 5;

        result = [
            for (i = i; i < 8; i = i + 1)
                i
        ];

        after = i;
    `);

            const definitions = index.definitions('variable', 'i');
            const references = index.sites('variable', 'i');

            expect(definitions).toHaveLength(2);
            expect(references).toHaveLength(6);

            const [outer, inner] = definitions;
            const [
                initializer,
                condition,
                assignment,
                increment,
                body,
                outside,
            ] = references;

            assert.isDefined(outer);
            assert.isDefined(inner);
            assert.isDefined(initializer);
            assert.isDefined(condition);
            assert.isDefined(assignment);
            assert.isDefined(increment);
            assert.isDefined(body);
            assert.isDefined(outside);

            expect(resolveSite(initializer)).toBe(outer);
            expect(resolveSite(condition)).toBe(inner);
            expect(resolveSite(assignment)).toBe(inner);
            expect(resolveSite(increment)).toBe(inner);
            expect(resolveSite(body)).toBe(inner);
            expect(resolveSite(outside)).toBe(outer);
        });
    });

    describe('Anonymous functions', () => {
        it('indexes anonymous function parameters', () => {
            const index = createIndex(`
            twice = function(x) x * 2;
        `);

            const [definition] = index.definitions('parameter', 'x');
            const [reference] = index.sites('variable', 'x');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(definition.kind).toBe('parameter');
            expect(resolveSite(reference)).toBe(definition);
        });

        it('resolves calls to variables containing functions', () => {
            const index = createIndex(`
            twice = function(x) x * 2;

            result = twice(5);
        `);

            const [definition] = index.definitions('variable', 'twice');
            const [reference] = index.sites('function', 'twice');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(definition.kind).toBe('variable');
            expect(resolveSite(reference)).toBe(definition);
        });

        it('allows parameters to shadow enclosing variables', () => {
            const index = createIndex(`
            x = 10;

            twice = function(x) x * 2;

            after = x;
        `);

            const [outer, parameter] = index.definitions('variable', 'x');
            const [inside, outside] = index.sites('variable', 'x');

            assert.isDefined(outer);
            assert.isDefined(parameter);
            assert.isDefined(inside);
            assert.isDefined(outside);

            expect(resolveSite(inside)).toBe(parameter);
            expect(resolveSite(outside)).toBe(outer);
        });

        it('captures variables from the enclosing scope', () => {
            const index = createIndex(`
            factor = 2;

            scale = function(x) x * factor;
        `);

            const [definition] = index.definitions('variable', 'factor');
            const [reference] = index.sites('variable', 'factor');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });

        it('isolates parameters between anonymous functions', () => {
            const index = createIndex(`
            f = function(x) x;
            g = function(x) x + 1;
        `);

            const [first, second] = index.definitions('parameter', 'x');
            const [firstReference, secondReference] = index.sites(
                'variable',
                'x'
            );

            assert.isDefined(first);
            assert.isDefined(second);
            assert.isDefined(firstReference);
            assert.isDefined(secondReference);

            expect(resolveSite(firstReference)).toBe(first);
            expect(resolveSite(secondReference)).toBe(second);
        });

        it('prevents parameters from escaping anonymous functions', () => {
            const index = createIndex(`
            f = function(x) x;

            after = x;
        `);

            const [, outside] = index.sites('variable', 'x');

            assert.isDefined(outside);

            expect(resolveSite(outside)).toBeUndefined();
        });
    });

    describe('Include and use identification', () => {
        it('identifies an include statement', () => {
            const index = createIndex(`
            include <BOSL2/std.scad>
        `);

            expect(index.imports).toMatchObject([
                {
                    filename: 'BOSL2/std.scad',
                    kind: 'include',
                },
            ]);
        });

        it('identifies a use statement', () => {
            const index = createIndex(`
            use <../Libraries/dungeonHelpers.scad>
        `);

            expect(index.imports).toMatchObject([
                {
                    filename: '../Libraries/dungeonHelpers.scad',
                    kind: 'use',
                },
            ]);
        });

        it('preserves import declaration order', () => {
            const index = createIndex(`
            include <BOSL2/std.scad>
            use <Libraries/helpers.scad>
            include <config.scad>
        `);

            expect(index.imports).toMatchObject([
                { filename: 'BOSL2/std.scad', kind: 'include' },
                { filename: 'Libraries/helpers.scad', kind: 'use' },
                { filename: 'config.scad', kind: 'include' },
            ]);
        });

        it('preserves duplicate imports', () => {
            const index = createIndex(`
            include <helpers.scad>
            include <helpers.scad>
        `);

            expect(index.imports).toHaveLength(2);
        });

        it('preserves paths containing spaces', () => {
            const index = createIndex(`
            include <My Libraries/Wall Tools.scad>
        `);

            expect(index.imports).toMatchObject([
                {
                    filename: 'My Libraries/Wall Tools.scad',
                    kind: 'include',
                },
            ]);
        });

        it('ignores imports within comments and strings', () => {
            const index = createIndex(`
            // include <first.scad>
            /* use <second.scad> */

            echo("include <third.scad>");
        `);

            expect(index.imports).toHaveLength(0);
        });

        it('returns an empty collection when no imports exist', () => {
            const index = createIndex(`
            module Wall() {
                cube(10);
            }
        `);

            expect(index.imports).toHaveLength(0);
        });

        it('preserves the include keyword token', () => {
            const index = createIndex('include <BOSL2/std.scad>');

            const [site] = index.imports;

            assert.isDefined(site);

            expect(site.keyword.lexeme).toBe('include');
        });

        it('preserves the use keyword token', () => {
            const index = createIndex('use <helpers.scad>');

            const [site] = index.imports;

            assert.isDefined(site);

            expect(site.keyword.lexeme).toBe('use');
        });

        it('preserves filename delimiters in the original token', () => {
            const index = createIndex('include <BOSL2/std.scad>');

            const [site] = index.imports;

            assert.isDefined(site);

            expect(site.filename).toBe('BOSL2/std.scad');
            expect(site.token.lexeme).toBe('<BOSL2/std.scad>');
        });

        it('preserves the source range of an import path', () => {
            const index = createIndex('include <BOSL2/std.scad>');

            const [site] = index.imports;

            assert.isDefined(site);

            expect(site.token.span.start.char).toBe(8);
            expect(site.token.span.end.char).toBe(24);
        });

        it('preserves import positions following comments', () => {
            const index = createIndex('// note\r\n  use <abc.scad>');

            const [site] = index.imports;

            assert.isDefined(site);

            expect(site.keyword.span.start.char).toBe(11);
            expect(site.token.span.start.char).toBe(15);
            expect(site.token.span.end.char).toBe(25);
        });
    });

    describe('Incomplete source handling', () => {
        it('marks valid source as complete', () => {
            const index = createIndex(`
            module Wall() {}
        `);

            expect(index.incomplete).toBe(false);
        });

        it('marks incomplete source as incomplete', () => {
            const index = createIncompleteIndex(`
            function f(x) =
        `);

            expect(index.incomplete).toBe(true);
        });

        it('preserves an unterminated module declaration', () => {
            const index = createIncompleteIndex(`
            module Wall() {
        `);

            expect(index.incomplete).toBe(true);
            expect(index.definitions('module', 'Wall')).toHaveLength(1);
        });

        it('preserves declarations preceding a syntax error', () => {
            const index = createIncompleteIndex(`
            module Wall() {}

            cube(
        `);

            expect(index.incomplete).toBe(true);
            expect(index.definitions('module', 'Wall')).toHaveLength(1);
        });

        it('preserves declarations following a syntax error', () => {
            const index = createIncompleteIndex(`
            height = ;

            module Wall() {}
        `);

            expect(index.incomplete).toBe(true);
            expect(index.definitions('module', 'Wall')).toHaveLength(1);
        });

        it('resolves references across a recoverable syntax error', () => {
            const index = createIncompleteIndex(`
            module Wall() {}

            height = ;

            Wall();
        `);

            const [definition] = index.definitions('module', 'Wall');
            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(index.incomplete).toBe(true);
            expect(resolveSite(reference)).toBe(definition);
        });

        it('preserves references preceding incomplete code', () => {
            const index = createIncompleteIndex(`
            module Wall() {}

            Wall();

            cube(
        `);

            const [definition] = index.definitions('module', 'Wall');
            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(definition);
            assert.isDefined(reference);

            expect(resolveSite(reference)).toBe(definition);
        });
    });

    describe('Symbol index caching', () => {
        it('reuses the index for the same AST', () => {
            const result = parseSource('test.scad', 'module Wall() {}');

            assert.isDefined(result.ast);

            const first = symbols(result.ast);
            const second = symbols(result.ast);

            expect(first).toBe(second);
        });

        it('creates separate indexes for different ASTs', () => {
            const first = createIndex('module Wall() {}');
            const second = createIndex('module Floor() {}');

            expect(first).not.toBe(second);
        });

        it('creates separate indexes for identical source parsed twice', () => {
            const source = 'module Wall() {}';

            const first = createIndex(source);
            const second = createIndex(source);

            expect(first).not.toBe(second);
        });

        it('isolates declarations between indexes', () => {
            const first = createIndex('module Wall() {}');
            const second = createIndex('module Floor() {}');

            expect(first.definitions('module', 'Wall')).toHaveLength(1);
            expect(first.definitions('module', 'Floor')).toHaveLength(0);

            expect(second.definitions('module', 'Wall')).toHaveLength(0);
            expect(second.definitions('module', 'Floor')).toHaveLength(1);
        });
    });

    describe('Ambiguous declarations', () => {
        it('identifies a unique declaration as unambiguous', () => {
            const index = createIndex('module Wall() {}');

            const [definition] = index.definitions('module', 'Wall');

            assert.isDefined(definition);

            expect(index.isAmbiguous(definition)).toBe(false);
        });

        it('identifies duplicate module declarations', () => {
            const index = createIndex(`
            module Wall() {}
            module Wall() {}
        `);

            const definitions = index.definitions('module', 'Wall');

            expect(definitions).toHaveLength(2);

            for (const definition of definitions) {
                expect(index.isAmbiguous(definition)).toBe(true);
            }
        });

        it('identifies duplicate function declarations', () => {
            const index = createIndex(`
            function width() = 10;
            function width() = 20;
        `);

            const definitions = index.definitions('function', 'width');

            expect(definitions).toHaveLength(2);

            for (const definition of definitions) {
                expect(index.isAmbiguous(definition)).toBe(true);
            }
        });

        it('allows identical names in different scopes', () => {
            const index = createIndex(`
            module Wall() {}

            module Room() {
                module Wall() {}
            }
        `);

            const definitions = index.definitions('module', 'Wall');

            expect(definitions).toHaveLength(2);

            for (const definition of definitions) {
                expect(index.isAmbiguous(definition)).toBe(false);
            }
        });

        it('allows modules and functions to share names', () => {
            const index = createIndex(`
            module part() {}
            function part() = 1;
        `);

            expect(index.declarations).toHaveLength(2);

            for (const declaration of index.declarations) {
                expect(index.isAmbiguous(declaration)).toBe(false);
            }
        });

        it('resolves ambiguity against an enclosing scope', () => {
            const index = createIndex(`
        module Wall() {}

        module Room() {
            Wall();
        }
    `);

            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(reference);

            expect(index.isAmbiguous(reference)).toBe(false);
        });

        it('detects ambiguous declarations in an enclosing scope', () => {
            const index = createIndex(`
        module Wall() {}
        module Wall() {}

        module Room() {
            Wall();
        }
    `);

            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(reference);

            expect(index.isAmbiguous(reference)).toBe(true);
        });

        it('allows a local declaration to shadow ambiguous declarations', () => {
            const index = createIndex(`
        module Wall() {}
        module Wall() {}

        module Room() {
            module Wall() {}

            Wall();
        }
    `);

            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(reference);

            expect(index.isAmbiguous(reference)).toBe(false);
        });

        it('detects ambiguous declarations referenced by an initializer', () => {
            const index = createIndex(`
        x = 1;
        x = 2;

        module Room() {
            x = x + 1;
        }
    `);

            const [reference] = index.sites('variable', 'x');

            assert.isDefined(reference);

            expect(index.isAmbiguous(reference)).toBe(true);
        });
    });

    describe('Token lookup', () => {
        it('returns the declaration associated with a token', () => {
            const index = createIndex('module Wall() {}');

            const [declaration] = index.declarations;

            assert.isDefined(declaration);

            expect(index.siteForToken(declaration.token)).toBe(declaration);
        });

        it('returns the reference associated with a token', () => {
            const index = createIndex(`
            module Wall() {}
            Wall();
        `);

            const [reference] = index.sites('module', 'Wall');

            assert.isDefined(reference);

            expect(index.siteForToken(reference.token)).toBe(reference);
        });

        it('returns the named argument associated with a token', () => {
            const index = createIndex('Wall(width = 10);');

            const [label] = index.labels;

            assert.isDefined(label);

            expect(index.siteForToken(label.token)).toBe(label);
        });

        it('returns undefined for tokens from another AST', () => {
            const first = createIndex('module Wall() {}');
            const second = createIndex('module Wall() {}');

            const [declaration] = first.declarations;

            assert.isDefined(declaration);

            expect(second.siteForToken(declaration.token)).toBeUndefined();
        });

        it('returns the same symbol instance on repeated lookups', () => {
            const index = createIndex('module Wall() {}');

            const [declaration] = index.declarations;

            assert.isDefined(declaration);

            const first = index.siteForToken(declaration.token);
            const second = index.siteForToken(declaration.token);

            expect(first).toBe(declaration);
            expect(second).toBe(first);
        });
    });
});
