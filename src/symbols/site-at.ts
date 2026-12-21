import type { ParseResult } from '../parser/parse-result.js';
import { tokenAt } from '../parser/token-at.js';
import { symbols, type SymbolSite } from './symbol-index.js';

/**
Returns the symbol site containing the specified source offset.
Returns undefined when no symbol or AST is available.
*/
export function siteAt(
    result: ParseResult,
    offset: number
): SymbolSite | undefined {
    if (!result.ast) return undefined;

    const token = tokenAt(result.tokens, offset);

    return token ? symbols(result.ast).siteForToken(token) : undefined;
}
