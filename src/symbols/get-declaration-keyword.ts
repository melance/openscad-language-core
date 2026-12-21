import type {
    FunctionDeclarationStmt,
    ModuleDeclarationStmt,
    Token,
} from 'openscad-parser';

/** Returns the keyword token introducing a declaration. */
export function getDeclarationKeyword(
    node: ModuleDeclarationStmt | FunctionDeclarationStmt
): Token {
    const { tokens } = node;

    return 'moduleKeyword' in tokens
        ? tokens.moduleKeyword
        : tokens.functionKeyword;
}
