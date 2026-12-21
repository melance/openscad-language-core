import type { CodeLocation, Token } from 'openscad-parser';

import type { SourcePosition } from '../types/source-position.js';
import type { SourceRange } from '../types/source-range.js';

/** Converts a parser location into a source position. */
export function toSourcePosition(location: CodeLocation): SourcePosition {
    return {
        offset: location.char,
        line: location.line,
        column: location.col,
    };
}

/** Converts a parser span into a source range. */
export function toSourceRange(span: Token['span']): SourceRange {
    return {
        start: toSourcePosition(span.start),
        end: toSourcePosition(span.end),
    };
}
