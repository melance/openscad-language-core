import {
    MultiLineComment,
    NewLineExtraToken,
    SingleLineComment,
} from 'openscad-parser';

import { getDeclarationKeyword } from '../symbols/get-declaration-keyword.js';
import type { SymbolSite } from '../symbols/symbol-index.js';

const callableHeader =
    /^\s*\/\/\s*(Function&Module|Module|Function):\s*(\$?\w+)\b/;

/** Match a named BOSL2 block to its declaration, including paired implementations. */
export function getLeadingComments(site: SymbolSite): string | undefined {
    if (site.kind === 'variable' && site.assignmentNode)
        return precedingComments(site);
    const node = site.declarationNode;
    if (!node) return undefined;

    const direct = precedingComments(site);
    if (direct) {
        const header = callableHeader.exec(direct);
        if (!header || isMatchingHeader(header, site)) return direct;
    }

    // A module can follow a same-name no_function() stub, and vice versa.
    // Only cross the immediately preceding counterpart, never unrelated code.
    const start = getDeclarationKeyword(node).span.start;
    if (!start.file) return undefined;
    for (const group of site.scope.definitions.values()) {
        for (const other of group) {
            const previous = other.declarationNode;
            if (
                !previous ||
                other.name !== site.name ||
                other.kind === site.kind
            )
                continue;
            const end =
                'stmt' in previous
                    ? previous.stmt.span.end.char
                    : previous.span.end.char;
            if (
                end > start.char ||
                start.file.code.slice(end, start.char).trim()
            )
                continue;
            const block = precedingComments(other);
            const header = block && callableHeader.exec(block);
            if (header && isMatchingHeader(header, site)) return block;
        }
    }
    return undefined;
}

function isMatchingHeader(header: RegExpExecArray, site: SymbolSite): boolean {
    return (
        header[2] === site.name &&
        (header[1] === 'Function&Module' ||
            header[1]?.toLowerCase() === site.kind)
    );
}

function precedingComments(site: SymbolSite): string | undefined {
    const node = site.declarationNode;

    const keyword = node ? getDeclarationKeyword(node) : site.token;

    const { file } = keyword.span.start;

    if (!file) return undefined;

    const extras = keyword.extraTokens;

    let start: number | undefined;
    let newlines = 0;
    let isSeparated = false;

    for (let index = extras.length - 1; index >= 0; index--) {
        const item = extras[index];

        if (item instanceof NewLineExtraToken) {
            newlines++;

            if (newlines > 1) {
                if (start !== undefined) break;
                isSeparated = true;
            }

            continue;
        }

        if (
            !(item instanceof SingleLineComment) &&
            !(item instanceof MultiLineComment)
        ) {
            break;
        }

        // A Customizer group label is separate from the variable description.
        if (
            site.kind === 'variable' &&
            item instanceof MultiLineComment &&
            /^\s*\[[^\]\r\n]+\]\s*$/.test(item.contents)
        )
            break;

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

    if (start === undefined) return undefined;
    const block = file.code.slice(start, keyword.span.start.char).trimEnd();
    return isSeparated && !callableHeader.test(block) ? undefined : block;
}
