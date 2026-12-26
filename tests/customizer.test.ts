import { describe, expect, it } from 'vitest';

import { customizerParameters, parseSource } from '../src/index.js';

function parameters(code: string) {
    const result = parseSource('board.scad', code);
    return Array.from(
        customizerParameters(result),
        ([, parameter]) => parameter
    );
}
describe('Customizer', () => {
    it('recognizes simple literal controls and ignores computations', () => {
        const data = parameters(
            'a=true; b="hello"; c=-5; d=[-1,2,3,4]; e=[1,2,3,4,5]; f=1+1; g=[a,2]; h=undef; i=[]; j=sin(3);'
        );
        expect(data.map((d) => d.control)).toEqual([
            'Checkbox',
            'Text',
            'Number',
            'Vector',
        ]);
        expect(data[3]?.defaultValue).toEqual([-1, 2, 3, 4]);
    });
    it('tracks groups, Hidden and the first actual brace', () => {
        const data = parameters(
            [
                '// {',
                'a="{";',
                '/* [Hidden] */',
                'b=1;',
                '/* [Board Settings] */',
                '// Number of squares x,y',
                'Board_Size=[7,7];',
                'module m() { x=1; }',
                'c=4;',
            ].join('\r\n')
        );
        expect(data.map((d) => d.group)).toEqual([
            'Parameters',
            'Board Settings',
        ]);
        expect(data[1]?.defaultValue).toEqual([7, 7]);
    });
    it('handles sliders, numeric steps, text limits and vector bounds', () => {
        const data = parameters(
            'a=1; // [-3:0.5:10]\nb=3; // 2\nc="a"; // 10\nd=[1,2]; // [0:5]\ne=2; // [10]'
        );
        expect(data[0]).toMatchObject({
            control: 'Slider',
            minimum: -3,
            maximum: 10,
            step: 0.5,
        });
        expect(data[1]?.step).toBe(2);
        expect(data[2]?.maxLength).toBe(10);
        expect(data[3]).toMatchObject({
            control: 'Vector',
            minimum: 0,
            maximum: 5,
        });
        expect(data[4]?.maximum).toBe(10);
    });
    it('preserves option values and labels', () => {
        const data = parameters(
            'Render="b"; // [d:Demo,b:Board]\nx=1; // [1, 2, 3]'
        );
        expect(data[0]?.options?.[1]).toEqual({ value: 'b', label: 'Board' });
        expect(data[1]?.control).toBe('Dropdown');
    });
});
