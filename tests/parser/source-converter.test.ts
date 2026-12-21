import { describe, expect, it } from 'vitest';

import { toSourcePosition, toSourceRange } from '../../src/index.js';
import { parseModule } from '../helpers/parser.js';

describe('Source Converter', () => {
    it('converts a parser location into a source position', () => {
        const source = 'module WallTile() {}';

        const statement = parseModule(source);
        const { start } = statement.tokens.name.span;

        expect(toSourcePosition(start)).toEqual({
            offset: 7,
            line: 0,
            column: 7,
        });
    });

    it('converts a parser span into a source range', () => {
        const source = '// Example\r\n    module WallTile() {}';

        const statement = parseModule(source);
        const { span } = statement.tokens.name;

        expect(toSourceRange(span)).toEqual({
            start: {
                offset: 23,
                line: 1,
                column: 11,
            },
            end: {
                offset: 31,
                line: 1,
                column: 19,
            },
        });
    });
});
