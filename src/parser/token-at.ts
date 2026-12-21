import type { Token } from 'openscad-parser';

/**
Finds the token containing the specified character offset.

Token spans use inclusive starts and exclusive ends.
Returns undefined when the offset falls between tokens.
*/
export function tokenAt(
    tokens: readonly Token[],
    offset: number
): Token | undefined {
    if (!Number.isSafeInteger(offset) || offset < 0) {
        return undefined;
    }

    let low = 0;
    let high = tokens.length;

    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        const token = tokens[middle];

        if (!token) return undefined;

        const { start, end } = token.span;

        if (offset < start.char) {
            high = middle;
        } else if (offset >= end.char) {
            low = middle + 1;
        } else {
            return token;
        }
    }

    return undefined;
}
