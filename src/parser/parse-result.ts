import type { CodeError, ScadFile, Token } from 'openscad-parser';

/** Represents the results of parsing an OpenSCAD document. */
export interface ParseResult {
    /** Abstract syntax tree, if parsing succeeded. */
    readonly ast: ScadFile | undefined;

    /** Ordered collection of lexical tokens. */
    readonly tokens: readonly Token[];

    /** Errors encountered during lexing and parsing. */
    readonly errors: readonly CodeError[];
}
