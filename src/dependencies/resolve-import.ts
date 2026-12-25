import { dirname, isAbsolute, normalize, resolve } from 'node:path';

/** Determines whether a candidate path represents an available file. */
export type FileExists = (filename: string) => boolean | Promise<boolean>;

/**
Resolves an OpenSCAD import against the importing file's
directory and an ordered collection of library paths.
*/
export async function resolveImport(
    sourceFile: string,
    filename: string,
    libraryPaths: readonly string[],
    isFile: FileExists
): Promise<string | undefined> {
    if (!filename) return undefined;

    const candidates = isAbsolute(filename)
        ? [normalize(filename)]
        : [dirname(sourceFile), ...libraryPaths].map((directory) =>
              resolve(directory, filename)
          );

    const uniqueCandidates = new Set(candidates);

    for (const candidate of uniqueCandidates) {
        if (await isFile(candidate)) return candidate;
    }

    return undefined;
}
