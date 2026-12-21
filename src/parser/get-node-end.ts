import { ASTNode, Token } from 'openscad-parser';

/** Finds the exclusive ending offset of a node and its descendants. */
export function getNodeEnd(node: ASTNode): number {
    let end = 0;

    // Examine tokens belonging directly to this node.
    for (const token of Object.values(node.tokens).flat()) {
        if (token instanceof Token) {
            end = Math.max(end, token.span.end.char);
        }
    }

    // Examine descendant nodes.
    for (const value of Object.values(node)) {
        const children = Array.isArray(value) ? value : [value];

        for (const child of children) {
            if (child instanceof ASTNode) {
                end = Math.max(end, getNodeEnd(child));
            }
        }
    }

    return end;
}
