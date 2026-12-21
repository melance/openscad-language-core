import { ErrorNode, ModuleDeclarationStmt, TokenType } from 'openscad-parser';
import { assert, describe, expect, it } from 'vitest';

import { parseSource } from '../../src/index.js';

describe('parseSource', () => {
    it('parses valid OpenSCAD source', () => {
        const source = 'module WallTile() {}';

        const result = parseSource('test.scad', source);

        expect(result.errors).toHaveLength(0);
        assert.isDefined(result.ast);
        expect(result.ast.statements).toHaveLength(1);

        const statement = result.ast.statements[0];

        assert.instanceOf(statement, ModuleDeclarationStmt);
        expect(statement.name).toBe('WallTile');
    });

    it('preserves lexical tokens in source order', () => {
        const source = 'module WallTile() {}';

        const result = parseSource('test.scad', source);

        expect(result.tokens.map((token) => token.lexeme)).toEqual([
            'module',
            'WallTile',
            '(',
            ')',
            '{',
            '}',
            '',
        ]);

        expect(result.tokens.at(-1)?.type).toBe(TokenType.Eot);
    });

    it('preserves the AST after a recoverable syntax error', () => {
        const source = 'height = ;\nmodule WallTile() {}';

        const result = parseSource('test.scad', source);

        expect(result.errors).toHaveLength(1);
        assert.isDefined(result.ast);
        expect(result.ast.statements).toHaveLength(2);

        const [invalid, valid] = result.ast.statements;

        assert.instanceOf(invalid, ErrorNode);
        assert.instanceOf(valid, ModuleDeclarationStmt);

        expect(valid.name).toBe('WallTile');
    });

    it('handles an unterminated string', () => {
        const source = 'echo("Unterminated';

        const result = parseSource('test.scad', source);

        expect(result.ast).toBeUndefined();
        expect(result.tokens).toHaveLength(0);
        expect(result.errors).toHaveLength(1);
    });

    it('handles an empty document', () => {
        const result = parseSource('test.scad', '');

        expect(result.errors).toHaveLength(0);

        assert.isDefined(result.ast);

        expect(result.ast.statements).toHaveLength(0);
        expect(result.tokens).toHaveLength(1);
        expect(result.tokens[0]?.type).toBe(TokenType.Eot);
    });

    it('preserves declarations preceding incomplete code', () => {
        const source = 'module Wall() {}\ncube(';

        const result = parseSource('test.scad', source);

        expect(result.errors.length).toBeGreaterThan(0);
        assert.isDefined(result.ast);

        const declaration = result.ast.statements[0];

        assert.instanceOf(declaration, ModuleDeclarationStmt);
        expect(declaration.name).toBe('Wall');
    });

    it('preserves an incomplete module declaration', () => {
        const source = 'module Wall() {';

        const result = parseSource('test.scad', source);

        expect(result.errors.length).toBeGreaterThan(0);
        assert.isDefined(result.ast);

        const declaration = result.ast.statements[0];

        assert.instanceOf(declaration, ModuleDeclarationStmt);
        expect(declaration.name).toBe('Wall');
    });

    it('handles an incomplete function expression', () => {
        const source = 'function f(x) =';

        const result = parseSource('test.scad', source);

        expect(result.errors.length).toBeGreaterThan(0);
        assert.isDefined(result.ast);
        expect(result.ast.statements[0]).toBeInstanceOf(ErrorNode);
    });
});
