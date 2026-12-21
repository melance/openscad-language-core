import { getNodeEnd } from '../parser/get-node-end.js';
import type { SymbolSite } from './symbol-index.js';

/** Extracts the original assignment expression of a declaration. */
export function getAssignment(site: SymbolSite): string | undefined {
    const node = site.assignmentNode;

    if (!node?.value || site.isLabel) return undefined;

    const start = site.token.span.start;

    if (!start.file) return undefined;

    const end = node.tokens.semicolon?.span.end.char ?? getNodeEnd(node.value);

    return end <= start.char
        ? undefined
        : start.file.code.slice(start.char, end);
}
