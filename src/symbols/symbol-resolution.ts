import type { SymbolSite } from './symbol-index.js';

/** Represents the result of resolving a symbol declaration. */
export type SymbolResolution =
    | {
          readonly status: 'resolved';
          readonly declaration: SymbolSite;
      }
    | {
          readonly status: 'unresolved';
      }
    | {
          readonly status: 'ambiguous';
      };
