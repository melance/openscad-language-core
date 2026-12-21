import type { SourcePosition } from './source-position.js';

/** Represents a contiguous range within a source file. */
export interface SourceRange {
    /** Inclusive starting position. */
    readonly start: SourcePosition;

    /** Exclusive ending position. */
    readonly end: SourcePosition;
}
