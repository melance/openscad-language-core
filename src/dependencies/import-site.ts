import type { Token } from 'openscad-parser';

/** Represents an OpenSCAD include or use statement. */
export interface ImportSite {
    /** Original filename without angle brackets. */
    readonly filename: string;

    /** Identifies the import behavior. */
    readonly kind: 'include' | 'use';

    /** Original include or use keyword. */
    readonly keyword: Token;

    /** Original filename token, including angle brackets. */
    readonly token: Token;
}
