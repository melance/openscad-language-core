import type { SymbolKind } from '../symbols/symbol-index.js';
import type { SymbolSignature } from '../symbols/symbol-signature.js';
import type { SourceRange } from '../types/source-range.js';

/** Editor-independent information describing a hovered symbol. */
export interface HoverInfo {
    /** Name of the resolved symbol. */
    readonly name: string;

    /** Kind of the resolved declaration. */
    readonly kind: SymbolKind;

    /** Range of the identifier being hovered. */
    readonly range: SourceRange;

    /** Path of the file containing the declaration. */
    readonly filename: string;

    /** Range of the identifier at its declaration. */
    readonly declarationRange: SourceRange;

    /** Original declaration signature, when available. */
    readonly signature?: SymbolSignature;

    /** Formatted Markdown documentation, when available. */
    readonly documentation?: string;
}
