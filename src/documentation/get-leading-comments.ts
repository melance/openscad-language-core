import {
    MultiLineComment,
    NewLineExtraToken,
    SingleLineComment,
} from 'openscad-parser';

import { getDeclarationKeyword } from '../symbols/get-declaration-keyword.js';
import type { SymbolSite } from '../symbols/symbol-index.js';

/** Extracts contiguous comments preceding a declaration. */
export function getLeadingComments(site: SymbolSite): string | undefined {
    const node = site.declarationNode;

    if (!node) return undefined;

    const keyword = getDeclarationKeyword(node);

    const { file } = keyword.span.start;

    if (!file) return undefined;

    const extras = keyword.extraTokens;

    let start: number | undefined;
    let newlines = 0;

    for (let index = extras.length - 1; index >= 0; index--) {
        const item = extras[index];

        if (item instanceof NewLineExtraToken) {
            newlines++;

            if (newlines > 1) break;

            continue;
        }

        if (
            !(item instanceof SingleLineComment) &&
            !(item instanceof MultiLineComment)
        ) {
            break;
        }

        // Region markers delimit documentation.
        if (
            item instanceof SingleLineComment &&
            /^\s*#(?:end)?region\b/.test(item.contents)
        ) {
            break;
        }

        // Comment positions begin immediately after the opening delimiter.
        const offset = item.pos.char - 2;
        const lineStart = item.pos.char - item.pos.col;

        // Exclude trailing comments belonging to preceding statements.
        if (file.code.slice(lineStart, offset).trim()) {
            break;
        }

        start = offset;
        newlines = 0;
    }

    return start === undefined
        ? undefined
        : file.code.slice(start, keyword.span.start.char).trimEnd();
}
