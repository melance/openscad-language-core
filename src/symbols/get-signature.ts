import { toSourcePosition } from '../parser/source-converter.js';
import { getDeclarationKeyword } from './get-declaration-keyword.js';
import type { SymbolSite } from './symbol-index.js';
import type { SymbolSignature } from './symbol-signature.js';

/** Extracts the original signature of a module or function declaration. */
export function getSignature(site: SymbolSite): SymbolSignature | undefined {
    const node = site.declarationNode;

    if (!node) return undefined;

    const keyword = getDeclarationKeyword(node);
    const start = keyword.span.start;

    if (!start.file) return undefined;

    const end = node.tokens.secondParen.span.end;

    return {
        text: start.file.code.slice(start.char, end.char),
        range: {
            start: toSourcePosition(start),
            end: toSourcePosition(end),
        },
    };
}
