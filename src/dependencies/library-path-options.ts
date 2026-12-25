/** Configuration for OpenSCAD library path resolution. */
export interface LibraryPathOptions {
    /** Working directory used to resolve relative paths. */
    readonly workingDirectory: string;

    /** Raw OPENSCADPATH environment variable. */
    readonly environmentPaths?: string;

    /** User-specific OpenSCAD library directory. */
    readonly userLibraryPath?: string;

    /** OpenSCAD installation library directory. */
    readonly installationLibraryPath?: string;
}
