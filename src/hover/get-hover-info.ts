import { formatDocumentation } from '../documentation/format-documentation.js';
import { getLeadingComments } from '../documentation/get-leading-comments.js';
import type { ParseResult } from '../parser/parse-result.js';
import { toSourceRange } from '../parser/source-converter.js';
import { getAssignment } from '../symbols/get-assignment.js';
import { getSignature } from '../symbols/get-signature.js';
import { siteAt } from '../symbols/site-at.js';
import { symbols } from '../symbols/symbol-index.js';
import type { HoverInfo } from './hover-info.js';

/** Retrieves hover information for the symbol at a source offset. */
export function getHoverInfo(
    result: ParseResult,
    offset: number
): HoverInfo | undefined {
    if (!result.ast) return undefined;

    const site = siteAt(result, offset);

    if (!site) return undefined;

    const index = symbols(result.ast);
    const resolution = index.resolveDeclaration(site);

    if (resolution.status !== 'resolved') return undefined;

    const { declaration } = resolution;
    const { file } = declaration.token.span.start;

    if (!file) return undefined;

    const target =
        declaration.kind === 'parameter'
            ? (declaration.owner ?? declaration)
            : declaration;

    const signature = getSignature(target);
    const comments = getLeadingComments(target);
    const documentation = comments ? formatDocumentation(comments) : undefined;

    return {
        name: declaration.name,
        kind: declaration.kind,
        scope: index.getScope(declaration),
        range: toSourceRange(site.token.span),
        filename: file.path,
        declarationRange: toSourceRange(declaration.token.span),
        signature,
        assignment: getAssignment(declaration),
        documentation,
        rawDocumentation: comments,
    };
}
