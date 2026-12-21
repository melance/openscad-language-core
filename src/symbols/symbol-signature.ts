import type { SourceRange } from '../types/source-range.js';

/** Represents the original signature of a symbol declaration. */
export interface SymbolSignature {
    /** Original declaration text, including default parameter values. */
    readonly text: string;

    /** Source range occupied by the signature. */
    readonly range: SourceRange;
}
