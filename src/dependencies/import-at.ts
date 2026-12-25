import { TokenType } from 'openscad-parser';

import type { ParseResult } from '../parser/parse-result.js';
import { tokenAt } from '../parser/token-at.js';
import { symbols } from '../symbols/symbol-index.js';
import type { ImportSite } from './import-site.js';

/** Retrieves the import path containing the supplied source offset. */
export function importAt(
    result: ParseResult,
    offset: number
): ImportSite | undefined {
    if (!result.ast) return undefined;

    const token = tokenAt(result.tokens, offset);

    return token?.type === TokenType.FilenameInChevrons
        ? symbols(result.ast).imports.find((site) => site.token === token)
        : undefined;
}
