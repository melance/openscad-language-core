import type { FileExists } from './resolve-import.js';

/** Provides access to OpenSCAD source documents. */
export interface DocumentReader {
    /** Determines whether a document exists. */
    readonly isFile: FileExists;

    /**
    Reads the source text of a document.
    Returns undefined if the document is unavailable.
    */
    readonly readFile: (
        filename: string
    ) => string | undefined | Promise<string | undefined>;
}
