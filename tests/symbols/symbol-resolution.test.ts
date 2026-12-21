import { assert, describe, expect, it } from 'vitest';

import {
    parseSource,
    siteAt,
    type SymbolResolution,
    symbols,
} from '../../src/index.js';

function resolveAt(source: string, offset: number): SymbolResolution {
    const result = parseSource('test.scad', source);

    expect(result.errors).toHaveLength(0);
    assert.isDefined(result.ast);

    const site = siteAt(result, offset);

    assert.isDefined(site);

    return symbols(result.ast).resolveDeclaration(site);
}

describe('Symbol resolution', () => {
    it('resolves a module declaration to itself', () => {
        const source = 'module Wall() {}';

        const result = resolveAt(source, source.indexOf('Wall'));

        assert(result.status === 'resolved');

        expect(result.declaration.name).toBe('Wall');
        expect(result.declaration.kind).toBe('module');
    });

    it('resolves a module reference', () => {
        const source = `
            module Wall() {}

            Wall();
        `;

        const result = resolveAt(source, source.lastIndexOf('Wall'));

        assert(result.status === 'resolved');

        expect(result.declaration.kind).toBe('module');
        expect(result.declaration.token.span.start.char).toBe(
            source.indexOf('Wall')
        );
    });

    it('resolves a function reference', () => {
        const source = `
            function twice(x) = x * 2;

            result = twice(5);
        `;

        const result = resolveAt(source, source.lastIndexOf('twice'));

        assert(result.status === 'resolved');

        expect(result.declaration.kind).toBe('function');
        expect(result.declaration.name).toBe('twice');
    });

    it('resolves a variable reference', () => {
        const source = `
            width = 10;

            height = width;
        `;

        const result = resolveAt(source, source.lastIndexOf('width'));

        assert(result.status === 'resolved');

        expect(result.declaration.kind).toBe('variable');
        expect(result.declaration.name).toBe('width');
    });

    it('resolves a parameter reference', () => {
        const source = `
            module Wall(width) {
                cube(width);
            }
        `;

        const result = resolveAt(source, source.lastIndexOf('width'));

        assert(result.status === 'resolved');

        expect(result.declaration.kind).toBe('parameter');
        expect(result.declaration.owner?.name).toBe('Wall');
    });

    it('identifies an unresolved reference', () => {
        const source = 'Unknown();';

        const result = resolveAt(source, source.indexOf('Unknown'));

        expect(result.status).toBe('unresolved');
    });

    it('identifies an ambiguous reference', () => {
        const source = `
            module Wall() {}
            module Wall() {}

            Wall();
        `;

        const result = resolveAt(source, source.lastIndexOf('Wall'));

        expect(result.status).toBe('ambiguous');
    });

    describe('Named argument resolution', () => {
        it('resolves a named module argument to its parameter', () => {
            const source = `
            module Wall(width) {}

            Wall(width = 10);
        `;

            const result = resolveAt(source, source.lastIndexOf('width'));

            assert(result.status === 'resolved');

            expect(result.declaration.kind).toBe('parameter');
            expect(result.declaration.name).toBe('width');
            expect(result.declaration.owner?.name).toBe('Wall');
        });

        it('resolves a named function argument to its parameter', () => {
            const source = `
            function twice(x) = x * 2;

            result = twice(x = 5);
        `;

            const result = resolveAt(source, source.lastIndexOf('x'));

            assert(result.status === 'resolved');

            expect(result.declaration.kind).toBe('parameter');
            expect(result.declaration.name).toBe('x');
            expect(result.declaration.owner?.name).toBe('twice');
        });

        it('distinguishes an argument label from its value', () => {
            const source = `
            width = 10;

            module Wall(width) {}

            Wall(width = width);
        `;

            const label = resolveAt(source, source.lastIndexOf('width ='));
            const value = resolveAt(source, source.lastIndexOf('width'));

            assert(label.status === 'resolved');
            assert(value.status === 'resolved');

            expect(label.declaration.kind).toBe('parameter');
            expect(value.declaration.kind).toBe('variable');

            expect(label.declaration.token.span.start.char).toBe(
                source.indexOf('width', source.indexOf('module'))
            );

            expect(value.declaration.token.span.start.char).toBe(
                source.indexOf('width')
            );
        });

        it('distinguishes parameters belonging to different modules', () => {
            const source = `
            module Wall(width) {}
            module Floor(width) {}

            Wall(width = 10);
            Floor(width = 20);
        `;

            const wall = resolveAt(source, source.indexOf('width = 10'));
            const floor = resolveAt(source, source.indexOf('width = 20'));

            assert(wall.status === 'resolved');
            assert(floor.status === 'resolved');

            expect(wall.declaration.owner?.name).toBe('Wall');
            expect(floor.declaration.owner?.name).toBe('Floor');
        });

        it('returns unresolved for an unknown parameter', () => {
            const source = `
            module Wall(width) {}

            Wall(height = 10);
        `;

            const result = resolveAt(source, source.indexOf('height'));

            expect(result.status).toBe('unresolved');
        });

        it('returns unresolved for an unknown owner', () => {
            const source = 'Unknown(width = 10);';

            const result = resolveAt(source, source.indexOf('width'));

            expect(result.status).toBe('unresolved');
        });

        it('returns ambiguous for an ambiguous owner', () => {
            const source = `
            module Wall(width) {}
            module Wall(width) {}

            Wall(width = 10);
        `;

            const result = resolveAt(source, source.lastIndexOf('width'));

            expect(result.status).toBe('ambiguous');
        });

        it('does not resolve an unknown parameter to a global variable', () => {
            const source = `
            height = 10;

            module Wall(width) {}

            Wall(height = 20);
        `;

            const result = resolveAt(source, source.lastIndexOf('height'));

            expect(result.status).toBe('unresolved');
        });
    });
});
