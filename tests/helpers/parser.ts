import {
    AssignmentNode,
    CodeFile,
    FunctionDeclarationStmt,
    ModuleDeclarationStmt,
    ParsingHelper,
    type Statement,
} from 'openscad-parser';
import { assert, expect } from 'vitest';

export function parseStatement(source: string): Statement {
    const file = new CodeFile('test.scad', source);
    const [ast, errors] = ParsingHelper.parseFile(file);

    expect(errors.errors).toHaveLength(0);

    assert.isNotNull(ast);

    expect(ast.statements).toHaveLength(1);

    const statement = ast.statements[0];

    assert.isDefined(statement);

    return statement;
}

export function parseModule(source: string): ModuleDeclarationStmt {
    const statement = parseStatement(source);

    assert.instanceOf(statement, ModuleDeclarationStmt);

    return statement;
}

export function parseFunction(source: string): FunctionDeclarationStmt {
    const statement = parseStatement(source);

    assert.instanceOf(statement, FunctionDeclarationStmt);

    return statement;
}

export function parseAssignment(source: string): AssignmentNode {
    const statement = parseStatement(source);

    assert.instanceOf(statement, AssignmentNode);

    return statement;
}
