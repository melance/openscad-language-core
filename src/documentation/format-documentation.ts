import { formatBosl2Documentation } from './format-bosl2-documentation.js';

export interface DocumentationOptions {
    /** Contents of the library's .openscad_docsgen_rc file. */
    configuration?: string;
    /** Return an editor location for a known target, without the surrounding braces. */
    reference?: (name: string) => string | undefined;
}

/** Normalize extracted comments while preserving Markdown indentation. */
export function formatDocumentation(
    raw: string,
    options: DocumentationOptions = {}
): string {
    const comments = raw
        .replaceAll(/\r\n?/g, '\n')
        .matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g);

    const lines: string[] = [];

    for (const [comment] of comments) {
        if (comment.startsWith('//')) {
            lines.push(comment.slice(2).replace(/^ /, ''));
        } else {
            lines.push(...formatBlock(comment));
        }
    }

    const start = lines.findIndex((line) => line.trim());
    const end = lines.findLastIndex((line) => line.trim());

    const content = lines.slice(start, end + 1);
    return formatBosl2Documentation(content, options) ?? content.join('\n');
}

/** Remove block comment delimiters and common indentation. */
function formatBlock(comment: string): string[] {
    const body = comment.slice(2, -2).replace(/^\*(?=\s|$)/, '');
    const lines = body.split('\n');

    const first = lines.shift()?.trim() ?? '';

    if (!lines.at(-1)?.trim()) lines.pop();

    const content = lines.filter((line) => line.trim());

    if (content.length === 0) return first ? [first] : [];

    const decorated =
        comment.startsWith('/**') &&
        content.every((line) => /^\s*\*(?: |$)/.test(line));

    const indent = Math.min(...content.map((line) => line.search(/\S/)));

    const rest = lines.map((line) => {
        if (!line.trim()) return '';

        return decorated ? line.replace(/^\s*\* ?/, '') : line.slice(indent);
    });

    return first ? [first, ...rest] : rest;
}
