/**
Represents a position within a source file.
All values are zero-based.
*/
export interface SourcePosition {
    /** Absolute character offset from the beginning of the file. */
    readonly offset: number;

    /** Line number within the file. */
    readonly line: number;

    /** Character offset from the beginning of the line. */
    readonly column: number;
}
