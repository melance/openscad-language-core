/** Extracts library search paths from OpenSCAD --info output. */
export function parseLibraryInfo(output: string): string[] {
    const lines = output.split(/\r?\n/);

    const start = lines.findIndex(
        (line) => line.trim() === 'OpenSCAD library path:'
    );

    if (start === -1) return [];

    const directories: string[] = [];
    const sliced = lines.slice(start + 1);
    for (const line of sliced) {
        if (!line.trim() || !/^\s/.test(line)) break;

        directories.push(line.trim());
    }

    return directories;
}
