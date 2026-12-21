/** Describes the enclosing scope of a symbol declaration. */
export type SymbolScope =
    | {
          readonly kind: 'global' | 'local';
      }
    | {
          readonly kind: 'module' | 'function';
          readonly name?: string;
          readonly parent?: SymbolScope;
      };
