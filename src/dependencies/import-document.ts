import type { ParseResult } from '../parser/parse-result.js';

/** A resolved and parsed OpenSCAD document. */
export interface ImportedDocument {
    /** Absolute path to the resolved document. */
    readonly filename: string;

    /** Original document contents. */
    readonly source: string;

    /** Parsed document, including any syntax errors. */
    readonly result: ParseResult;
}
