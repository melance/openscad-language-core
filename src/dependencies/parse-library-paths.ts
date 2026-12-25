import path from 'node:path';

/**
Parses an OPENSCADPATH value into an ordered collection
of absolute library directories.
*/
export function parseLibraryPaths(
    value: string | undefined,
    workingDirectory: string,
    paths: typeof path = path
): string[] {
    return value
        ? value
              .split(paths.delimiter)
              .map((entry) => paths.resolve(workingDirectory, entry))
        : [];
}
