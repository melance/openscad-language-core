/** Normalize extracted comments while preserving Markdown indentation. */
export function formatDocumentation(raw: string): string {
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

    return lines.slice(start, end + 1).join('\n');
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
