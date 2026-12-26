import type { DocumentationOptions } from './format-documentation.js';

interface Section {
    name: string;
    modifiers: string[];
    title: string;
    body: string[];
}

const declaration =
    /^(?:Function&Module|Function|Module|Constant|Variable):\s*\$?\w+/;
const heading = /^([A-Za-z][\w &-]*)(?:\(([^)]*)\))?:\s*(.*)$/;

/** Remove BOSL2's section indent, keeping indentation within examples. */
function bodyLines(lines: string[]): string[] {
    const content = lines.filter((line) => line.trim());
    const width = Math.min(...content.map((line) => line.search(/\S/)));
    return lines.map((line) => line.slice(width).trimEnd());
}

interface Header {
    type: string;
    tables?: string[][];
}

/** Accept presentation directives only. No configuration paths or commands are executed. */
function headers(config = '') {
    const definitions = new Map<string, Header>([
        [
            'Arguments',
            {
                type: 'Table',
                tables: [
                    ['^By position', 'What it does'],
                    ['^By name', 'What it does'],
                ],
            },
        ],
        ['Continues', { type: 'Headerless' }],
    ]);
    for (const line of config.split(/\r?\n/)) {
        const match = /^DefineHeader\(([^)]*)\):\s*(.+)$/.exec(line);
        if (!match) continue;
        const fields = match[1]!.split(';').map((field) => field.trim());
        const type = fields.find((field) =>
            [
                'BulletList',
                'NumList',
                'Table',
                'Headerless',
                'Text',
                'Label',
                'Generic',
                'Example',
                'Figure',
            ].includes(field)
        );
        if (!type) continue;
        const tables = fields
            .find((field) => field.startsWith('Headers='))
            ?.slice(8)
            .split('||')
            .map((group) => group.split('|').map((label) => label.trim()));
        if (type === 'Table' && !tables?.every((group) => group.length > 1))
            continue;
        definitions.set(match[2]!.trim(), { type, tables });
    }
    return definitions;
}

function inline(text: string, options: DocumentationOptions): string {
    return text.replaceAll(
        /`[^`]*`|\{\{([\w$]+(?:\(\))?)\}\}/g,
        (original, name?: string) => {
            if (!name) return original;
            const url = options.reference?.(name);
            const label = '`' + name + '`';
            return url ? '[' + label + '](<' + url + '>)' : label;
        }
    );
}

function row(cells: string[]) {
    return (
        '| ' +
        cells.map((cell) => cell.replaceAll('|', String.raw`\|`)).join(' | ') +
        ' |'
    );
}

function renderTables(
    lines: string[],
    tables: string[][],
    options: DocumentationOptions,
    isArguments: boolean
): string {
    const groups: string[][] = [[]];
    for (const line of lines) {
        if (line.trim() === '---') groups.push([]);
        else if (line.trim()) groups.at(-1)!.push(line);
    }
    // Keep both argument groups in one Markdown table so their columns share widths.
    const isShared =
        isArguments &&
        tables.every((columns) => columns.length === tables[0]?.length);
    let isStarted = false;
    return groups
        .map((group, index) => {
            if (group.length === 0) return '';
            const columns = tables[index] ?? tables.at(-1)!;
            const rows = group.map((line) => {
                // Only the first N-1 equals signs separate columns. Defaults may contain "=".
                const cells = line.split('=');
                const values = columns.map((column, index_) => {
                    const value = (
                        index_ === columns.length - 1
                            ? cells.join('=')
                            : (cells.shift() ?? '')
                    ).trim();
                    return value && column.startsWith('^')
                        ? value
                              .split(/,\s*/)
                              .map((part) => '`' + part + '`')
                              .join(', ')
                        : inline(value, options);
                });
                return row(values);
            });
            const headings = columns.map((column) => {
                const label = column.replace(/^\^/, '');
                return isArguments ? label.replaceAll(' ', '&nbsp;') : label;
            });
            if (isShared && isStarted)
                return [
                    row(headings.map((label) => '**' + label + '**')),
                    ...rows,
                ].join('\n');
            isStarted = true;
            return [
                row(headings),
                row(columns.map(() => (isArguments ? ':---' : '---'))),
                ...rows,
            ].join('\n');
        })
        .filter(Boolean)
        .join(isShared ? '\n' : '\n\n');
}

function renderSection(
    section: Section,
    header: Header | undefined,
    options: DocumentationOptions
): string {
    const { name, title, body, modifiers } = section;
    const type = header?.type ?? name;
    const label =
        type === 'Headerless'
            ? ''
            : '**' +
              name +
              '**' +
              (title ? ' — ' + inline(title, options) : '');
    const lines = bodyLines(body);
    const text = lines.join('\n').trimEnd();
    if (!text) return label;
    let content: string;
    if (['Usage', 'Example', 'Examples', 'Figure', 'Figures'].includes(type)) {
        if (modifiers.includes('Hide')) return '';
        const fence = text.includes('```') ? '~~~' : '```';
        content = [fence + 'scad', text, fence].join('\n');
    } else if (header?.tables) {
        content = renderTables(
            lines,
            header.tables,
            options,
            name === 'Arguments'
        );
    } else if (['BulletList', 'NumList'].includes(type)) {
        const prefix = type === 'NumList' ? '1. ' : '- ';
        content = lines
            .filter(Boolean)
            .map((line) => prefix + inline(line, options))
            .join('\n');
    } else {
        let fence = '';
        content = lines
            .map((line, index) => {
                const marker = /^`{3,}|^~{3,}/.exec(line)?.[0];
                if (marker) {
                    if (!fence) fence = marker;
                    else if (marker.startsWith(fence)) fence = '';
                    return line;
                }
                if (fence || line.startsWith(' '.repeat(4))) return line;
                if (line === '.') return '';
                return (
                    inline(line, options) +
                    (line && lines.at(index + 1) ? '  ' : '')
                );
            })
            .join('\n')
            .trimEnd();
    }
    return [label, content].filter(Boolean).join('\n\n');
}

export function formatBosl2Documentation(
    lines: readonly string[],
    options: DocumentationOptions
): string | undefined {
    if (!declaration.test(lines[0] ?? '')) return undefined;
    const definitions = headers(options.configuration);
    const sections: Section[] = [];
    for (const line of lines) {
        const match = heading.exec(line);
        if (match) {
            sections.push({
                name: match[1]!.trim(),
                modifiers: (match[2] ?? '')
                    .split(',')
                    .map((value) => value.trim()),
                title: match[3]!.trim(),
                body: [],
            });
        } else {
            sections.at(-1)?.body.push(line);
        }
    }
    return sections
        .map((section) =>
            renderSection(section, definitions.get(section.name), options)
        )
        .filter(Boolean)
        .join('\n\n');
}
