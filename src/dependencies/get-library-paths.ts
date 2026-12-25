import path from 'node:path';

import type { LibraryPathOptions } from './library-path-options.js';
import { parseLibraryPaths } from './parse-library-paths.js';

/** Builds the ordered OpenSCAD library search paths. */
export function getLibraryPaths(
    options: LibraryPathOptions,
    paths: typeof path = path
): string[] {
    const {
        workingDirectory,
        environmentPaths,
        userLibraryPath,
        installationLibraryPath,
    } = options;

    const directories = new Set(
        parseLibraryPaths(environmentPaths, workingDirectory, paths)
    );

    if (userLibraryPath) {
        directories.add(paths.resolve(workingDirectory, userLibraryPath));
    }

    if (installationLibraryPath) {
        directories.add(
            paths.resolve(workingDirectory, installationLibraryPath)
        );
    }

    return [...directories];
}
