import {
    AnonymousFunctionExpr,
    AssignmentNode,
    AssignmentNodeRole,
    ASTNode,
    BlockStmt,
    ErrorNode,
    FunctionCallExpr,
    FunctionDeclarationStmt,
    GroupingExpr,
    IncludeStmt,
    LcForCExpr,
    LcForExpr,
    LcLetExpr,
    LetExpr,
    LookupExpr,
    ModuleDeclarationStmt,
    ModuleInstantiationStmt,
    type ScadFile,
    type Token,
    UseStmt,
} from 'openscad-parser';

import type { ImportSite } from '../dependencies/import-site.js';
import type { SymbolResolution } from './symbol-resolution.js';
import type { SymbolScope } from './symbol-scope.js';

export type SymbolKind = 'module' | 'function' | 'variable' | 'parameter';
export interface SymbolSite {
    kind: SymbolKind;
    name: string;
    token: Token;
    scope: Scope;
    owner?: SymbolSite;
    isLabel?: boolean;
    declarationNode?: ModuleDeclarationStmt | FunctionDeclarationStmt;
    assignmentNode?: AssignmentNode;
}
interface Scope {
    parent?: Scope;
    initializer?: string;
    container?: SymbolScope;
    definitions: Map<string, SymbolSite[]>;
}
function scope(parent?: Scope): Scope {
    return {
        parent,
        container: parent?.container,
        definitions: new Map(),
    };
}
function key(kind: SymbolKind, name: string) {
    return (kind === 'module' ? 'module:' : 'value:') + name;
}
function add(map: Map<string, SymbolSite[]>, site: SymbolSite) {
    const id = key(site.kind, site.name);
    const list = map.get(id) ?? [];
    list.push(site);
    map.set(id, list);
}
function findCandidates(site: SymbolSite): readonly SymbolSite[] {
    const id = key(site.kind, site.name);

    for (
        let current: Scope | undefined = site.scope;
        current;
        current = current.parent
    ) {
        if (current.initializer === id) continue;

        const matches = current.definitions.get(id);

        if (matches) return matches;
    }

    return [];
}

/** Resolves a symbol reference to its declaration. */
export function resolveSite(site: SymbolSite): SymbolSite | undefined {
    return findCandidates(site)[0];
}
export class SymbolIndex {
    /** Lazily populated lookup of tokens to their corresponding symbols. */
    private sitesByToken?: Map<Token, SymbolSite>;
    readonly root = scope();
    readonly declarations: SymbolSite[] = [];
    readonly imports: ImportSite[] = [];
    readonly references = new Map<string, SymbolSite[]>();
    readonly bindings = new Map<string, SymbolSite[]>();
    readonly labels: SymbolSite[] = [];
    incomplete = false;
    constructor(ast: ScadFile) {
        this.visit(ast, this.root);
    }
    private declare(site: SymbolSite) {
        this.declarations.push(site);
        add(this.bindings, site);
        add(site.scope.definitions, site);
    }
    private visit(
        node: ASTNode,
        current: Scope,
        owner?: SymbolSite,
        isLocal = false
    ) {
        // Each binding sees earlier bindings and the outer scope, not itself.
        if (
            node instanceof LetExpr ||
            node instanceof LcLetExpr ||
            node instanceof LcForExpr ||
            node instanceof LcForCExpr ||
            (node instanceof ModuleInstantiationStmt &&
                ['for', 'intersection_for', 'let'].includes(node.name))
        ) {
            for (const argument of node.args) {
                if (argument.value) this.visit(argument.value, current);
                if (!argument.tokens.name) continue;
                current = scope(current);
                this.declare({
                    kind: 'variable',
                    name: argument.name,
                    scope: current,
                    token: argument.tokens.name,
                    assignmentNode: argument,
                });
            }
            if (node instanceof LcForCExpr) {
                this.visit(node.cond, current);

                for (const update of node.incrArgs) {
                    // An increment updates an existing iterator
                    if (update.tokens.name) {
                        add(this.references, {
                            kind: 'variable',
                            name: update.name,
                            scope: current,
                            token: update.tokens.name,
                        });
                    }
                    if (update.value) {
                        this.visit(update.value, current);
                    }
                }
            }
            const body =
                node instanceof ModuleInstantiationStmt
                    ? node.child
                    : node.expr;
            if (body) this.visit(body, current);
            return;
        }
        if (node instanceof ErrorNode) this.incomplete = true;
        if (node instanceof IncludeStmt || node instanceof UseStmt) {
            const isUse = node instanceof UseStmt;

            this.imports.push({
                filename: node.filename,
                kind: isUse ? 'use' : 'include',
                keyword: isUse
                    ? node.tokens.useKeyword
                    : node.tokens.includeKeyword,
                token: node.tokens.filename,
            });

            if (current !== this.root) this.incomplete = true;

            return;
        }
        if (
            node instanceof ModuleDeclarationStmt ||
            node instanceof FunctionDeclarationStmt
        ) {
            owner = {
                kind:
                    node instanceof ModuleDeclarationStmt
                        ? 'module'
                        : 'function',
                name: node.name,
                scope: current,
                token: node.tokens.name,
                declarationNode: node,
            };
            this.declare(owner);

            current = scope(current);

            current.container = {
                kind:
                    node instanceof ModuleDeclarationStmt
                        ? 'module'
                        : 'function',
                name: node.name,
                parent: current.container,
            };
        } else if (node instanceof ModuleInstantiationStmt) {
            if (node.name === 'assign') {
                current = scope(current);
                owner = undefined;
            } else {
                owner = {
                    kind: 'module',
                    name: node.name,
                    token: node.tokens.name,
                    scope: current,
                };
                add(this.references, owner);
            }
        } else if (node instanceof FunctionCallExpr) {
            let callee = node.callee;
            while (callee instanceof GroupingExpr) callee = callee.inner;
            if (callee instanceof LookupExpr) {
                const call: SymbolSite = {
                    kind: 'function',
                    name: callee.name,
                    scope: current,
                    token: callee.tokens.identifier,
                };
                add(this.references, call);
                for (const argument of node.args)
                    this.visit(argument, current, call);
                return;
            }
            owner = undefined;
        } else if (node instanceof LookupExpr) {
            add(this.references, {
                kind: 'variable',
                name: node.name,
                token: node.tokens.identifier,
                scope: current,
            });
        } else if (node instanceof AssignmentNode && node.tokens.name) {
            const site: SymbolSite = {
                kind: 'variable',
                name: node.name,
                scope: current,
                token: node.tokens.name,
                assignmentNode: node,
            };
            if (node.role === AssignmentNodeRole.ARGUMENT_DECLARATION) {
                this.declare({ ...site, kind: 'parameter', owner });
                current = {
                    ...current,
                    initializer: key('parameter', site.name),
                };
            } else if (
                owner &&
                node.role === AssignmentNodeRole.ARGUMENT_ASSIGNMENT
            ) {
                this.labels.push({ ...site, owner, isLabel: true });
            } else if (
                isLocal ||
                node.role !== AssignmentNodeRole.ARGUMENT_ASSIGNMENT
            ) {
                this.declare(site);
                // An initializer such as x = x + 1 reads the outer x.
                current = {
                    ...current,
                    initializer: key('variable', site.name),
                };
            } else {
                this.labels.push({ ...site, isLabel: true });
            }
        } else if (
            node instanceof BlockStmt ||
            node instanceof AnonymousFunctionExpr
        ) {
            current = scope(current);

            if (node instanceof AnonymousFunctionExpr) {
                current.container = {
                    kind: 'function',
                    parent: current.container,
                };
            }

            owner = undefined;
        }
        const isLocalArguments =
            node instanceof ModuleInstantiationStmt && node.name === 'assign';
        // Raw parser nodes store AST children directly or in arrays. Tokens and comments are separate.
        for (const value of Object.values(node)) {
            const children = Array.isArray(value) ? value : [value];
            for (const child of children) {
                if (child instanceof ASTNode)
                    this.visit(
                        child,
                        current,
                        child instanceof AssignmentNode ? owner : undefined,
                        isLocalArguments
                    );
            }
        }
    }

    /** Determines whether a collection contains a unique declaration. */
    private resolveCandidates(
        candidates: readonly SymbolSite[]
    ): SymbolResolution {
        if (candidates.length > 1) {
            return { status: 'ambiguous' };
        }

        const declaration = candidates[0];

        if (!declaration) {
            return { status: 'unresolved' };
        }

        return {
            status: 'resolved',
            declaration,
        };
    }

    /** Resolves a named argument to its owner's parameter declaration. */
    private resolveArgument(site: SymbolSite): SymbolResolution {
        if (!site.owner) {
            return { status: 'unresolved' };
        }

        const owner = this.resolveCandidates(findCandidates(site.owner));

        if (owner.status !== 'resolved') {
            return owner;
        }

        const parameters = this.definitions('parameter', site.name).filter(
            (parameter) =>
                parameter.kind === 'parameter' &&
                parameter.owner === owner.declaration
        );

        return this.resolveCandidates(parameters);
    }

    /** Returns the symbol associated with a lexical token. */
    siteForToken(token: Token): SymbolSite | undefined {
        if (!this.sitesByToken) {
            const sites = new Map<Token, SymbolSite>();

            for (const site of this.declarations) {
                sites.set(site.token, site);
            }

            for (const references of this.references.values()) {
                for (const site of references) {
                    sites.set(site.token, site);
                }
            }

            for (const site of this.labels) {
                sites.set(site.token, site);
            }

            this.sitesByToken = sites;
        }

        return this.sitesByToken.get(token);
    }

    /** Resolves a symbol site to its declaration. */
    resolveDeclaration(site: SymbolSite): SymbolResolution {
        return site.isLabel
            ? this.resolveArgument(site)
            : this.resolveCandidates(findCandidates(site));
    }

    /** Retrieves the enclosing scope of a symbol declaration. */
    getScope(site: SymbolSite): SymbolScope {
        return (
            site.scope.container ?? {
                kind: site.scope.parent ? 'local' : 'global',
            }
        );
    }

    /** Determines whether a symbol lacks a unique declaration. */
    /** Determines whether a symbol lacks a unique declaration. */
    isAmbiguous(site: SymbolSite): boolean {
        return this.resolveDeclaration(site).status !== 'resolved';
    }
    sites(kind: SymbolKind, name: string) {
        return this.references.get(key(kind, name)) ?? [];
    }
    definitions(kind: SymbolKind, name: string) {
        return this.bindings.get(key(kind, name)) ?? [];
    }
}
const cache = new WeakMap<ScadFile, SymbolIndex>();
export function symbols(ast: ScadFile) {
    let index = cache.get(ast);
    if (!index) {
        index = new SymbolIndex(ast);
        cache.set(ast, index);
    }
    return index;
}
