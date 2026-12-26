import {
    LiteralExpr,
    MultiLineComment,
    UnaryOpExpr,
    VectorExpr,
} from 'openscad-parser';

import type { ParseResult } from './parser/parse-result.js';
import { symbols } from './symbols/symbol-index.js';

export interface CustomizerParameter {
    readonly group: string;
    readonly control:
        'Checkbox' | 'Number' | 'Slider' | 'Vector' | 'Text' | 'Dropdown';
    readonly defaultValue: number | boolean | string | readonly number[];
    readonly minimum?: number;
    readonly maximum?: number;
    readonly step?: number;
    readonly maxLength?: number;
    readonly options?: readonly { value: string; label: string }[];
}

function numeric(expression: unknown): number | undefined {
    if (
        expression instanceof LiteralExpr &&
        typeof expression.value === 'number'
    )
        return expression.value;
    if (
        expression instanceof UnaryOpExpr &&
        expression.right instanceof LiteralExpr &&
        typeof expression.right.value === 'number'
    ) {
        if (expression.tokens.operator.lexeme === '-')
            return -expression.right.value;
        if (expression.tokens.operator.lexeme === '+')
            return expression.right.value;
    }
    return undefined;
}
function literal(
    expression: unknown
): CustomizerParameter['defaultValue'] | undefined {
    if (
        expression instanceof LiteralExpr &&
        (typeof expression.value === 'string' ||
            typeof expression.value === 'boolean')
    )
        return expression.value;
    if (expression instanceof VectorExpr) {
        const items = expression.children.map((item) => numeric(item));
        return items.length > 0 &&
            items.length <= 4 &&
            items.every((n): n is number => n !== undefined)
            ? items
            : undefined;
    }
    return numeric(expression);
}
function numberValue(raw: string) {
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())
        ? Number(raw)
        : undefined;
}
function describe(
    group: string,
    defaultValue: CustomizerParameter['defaultValue'],
    spec: string
): CustomizerParameter {
    const base = { group, defaultValue };
    if (typeof defaultValue === 'boolean')
        return { ...base, control: 'Checkbox' };
    const inner = /^\[([^\]]+)\]/.exec(spec)?.[1]?.trim();
    const values = inner?.split(':').map((item) => numberValue(item));
    const limits = values?.every((v): v is number => v !== undefined)
        ? values
        : undefined;
    if (
        inner &&
        (typeof defaultValue === 'number' ||
            typeof defaultValue === 'string') &&
        (!limits || inner.includes(','))
    ) {
        const options = inner.split(',').map((item) => {
            const [value = '', ...label] = item.split(':');
            return {
                value: value.trim(),
                label: label.join(':').trim() || value.trim(),
            };
        });
        if (options.every((item) => item.value))
            return { ...base, control: 'Dropdown', options };
    }
    const increment = numberValue(spec);
    if (typeof defaultValue === 'string')
        return { ...base, control: 'Text', maxLength: increment };
    const isVector = typeof defaultValue !== 'number';
    if (limits && limits.length <= 3) {
        const minimum = limits.length === 1 ? 0 : limits[0]!;
        const maximum = limits.at(-1)!;
        const defaults =
            typeof defaultValue === 'number' ? [defaultValue] : defaultValue;
        return {
            ...base,
            control: isVector ? 'Vector' : 'Slider',
            minimum: Math.min(minimum, ...defaults),
            maximum: Math.max(maximum, ...defaults),
            step: limits.length === 3 ? limits[1] : undefined,
        };
    }
    return {
        ...base,
        control: isVector ? 'Vector' : 'Number',
        step: increment,
    };
}

const cache = new WeakMap<
    ParseResult,
    ReadonlyMap<number, CustomizerParameter>
>();
/** Eligible assignments keyed by declaration offset when this file is the main model. */
export function customizerParameters(
    result: ParseResult
): ReadonlyMap<number, CustomizerParameter> {
    const cached = cache.get(result);
    if (cached) return cached;
    const parameters = new Map<number, CustomizerParameter>();
    if (!result.ast) return parameters;
    const index = symbols(result.ast);
    const cutoff =
        result.tokens.find((t) => t.lexeme === '{')?.span.start.line ??
        Infinity;
    let group = 'Parameters';
    const groups = new Map<number, string>();
    for (const token of result.tokens) {
        if (token.span.start.line >= cutoff) break;
        for (const extra of token.extraTokens) {
            if (
                !(extra instanceof MultiLineComment) ||
                /[\r\n]/.test(extra.contents)
            )
                continue;
            const names = Array.from(
                extra.contents.matchAll(/\[([^\]]+)\]/g),
                (match) => match[1]!.trim()
            );
            if (names.length > 0) groups.set(extra.pos.line, names.join('-'));
        }
    }
    const headers = [...groups];
    let next = 0;
    for (const site of index.declarations) {
        const start = site.token.span.start;
        if (start.line >= cutoff) break;
        if (
            site.kind !== 'variable' ||
            site.scope !== index.root ||
            !site.assignmentNode?.tokens.semicolon
        )
            continue;
        while (next < headers.length && headers[next]![0] < start.line)
            group = headers[next++]![1];
        if (group === 'Hidden') continue;
        const value = literal(site.assignmentNode.value);
        if (value === undefined) continue;
        const end = site.assignmentNode.tokens.semicolon.span.end;
        const tail =
            end.line === start.line
                ? start.file?.code
                      .slice(end.char)
                      .match(/^[ \t]*\/\/([^\r\n]*)/)?.[1]
                      ?.trim()
                : '';
        parameters.set(start.char, describe(group, value, tail ?? ''));
    }
    cache.set(result, parameters);
    return parameters;
}
