import {
    CodeError,
    CodeFile,
    ErrorCollector,
    Lexer,
    Parser,
    type Token,
} from 'openscad-parser';

import type { ParseResult } from './parse-result.js';

/** Parses an OpenSCAD document into tokens and an abstract syntax tree. */
export function parseSource(filename: string, source: string): ParseResult {
    const file = new CodeFile(filename, source);
    const collector = new ErrorCollector();
    const lexer = new Lexer(file, collector);

    let tokens: Token[] = [];

    try {
        tokens = lexer.scan();

        if (collector.hasErrors()) {
            return {
                ast: undefined,
                tokens,
                errors: collector.errors,
            };
        }

        const parser = new Parser(file, tokens, collector);
        const ast = parser.parse();

        return {
            ast,
            tokens,
            errors: collector.errors,
        };
    } catch (error) {
        if (!(error instanceof CodeError)) {
            throw error;
        }

        if (!collector.errors.includes(error)) {
            collector.reportError(error);
        }

        return {
            ast: undefined,
            tokens,
            errors: collector.errors,
        };
    }
}
