# openscad-language-core

Shared TypeScript library for parsing OpenSCAD, resolving symbols and imports, formatting BOSL2 documentation, and identifying Customizer parameters. It runs without VS Code or the OpenSCAD executable.

## Install

    pnpm add openscad-language-core

## Example

    import { parseSource, getHoverInfo } from 'openscad-language-core';

    const source = 'width = 12;\necho(width);';
    const result = parseSource('model.scad', source);
    const hover = getHoverInfo(result, source.lastIndexOf('width'));
    console.log(hover?.assignment); // width = 12;

The package provides ES modules and TypeScript declarations. Offsets are zero-based. Check result.errors when parsing incomplete input. Import resolution takes library paths and a file lookup callback from the host.

## Development

    pnpm install --frozen-lockfile
    pnpm check
    pnpm pack

The prepack script compiles the public entry point and declarations. Inspect the tarball and test it in a consumer before publishing a new version.

## License

MIT
