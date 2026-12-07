/**
 * Defesa global contra crashes de DOM causados por tradutores automáticos de navegador
 * (Google Translate, Microsoft Edge Translate, Safari Translate) e extensões que
 * envolvem nós de texto em `<font>` ou reestruturam filhos gerenciados pelo React.
 *
 * Sem essa proteção, o reconciliador do React lança:
 * "NotFoundError: Failed to execute 'insertBefore' on 'Node': The node before which
 * the new node is to be inserted is not a child of this node."
 * ou
 * "NotFoundError: Failed to execute 'removeChild' on 'Node': The node to be removed
 * is not a child of this node."
 */

export function isDomTranslationMutationError(error: unknown): boolean {
  const raw =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message || '')
          : String(error ?? '');

  const normalized = raw.toLowerCase();
  const isInsertBeforeMismatch =
    normalized.includes('insertbefore') &&
    (normalized.includes('not a child of this node') ||
      normalized.includes('no es hijo de este nodo') ||
      normalized.includes('não é filho deste nó') ||
      normalized.includes('notfounderror'));

  const isRemoveChildMismatch =
    normalized.includes('removechild') &&
    (normalized.includes('not a child of this node') ||
      normalized.includes('no es hijo de este nodo') ||
      normalized.includes('não é filho deste nó') ||
      normalized.includes('notfounderror'));

  return isInsertBeforeMismatch || isRemoveChildMismatch;
}

export interface PatchableNodePrototype {
  removeChild: (child: any) => any;
  insertBefore: (newNode: any, referenceNode: any) => any;
  appendChild?: (node: any) => any;
}

const GUARD_INSTALLED_SYMBOL = '__dmBrowserTranslateGuardInstalled__';

/**
 * Sobe a árvore a partir de `node` procurando um ancestral que seja filho direto de `parent`.
 * Isso acontece quando tradutores envolvem um TextNode do React dentro de `<font><font>...</font></font>`.
 */
function findDirectChildAncestor(parent: any, node: any): any | null {
  let cursor = node;
  let depth = 0;
  while (cursor && depth < 12) {
    if (cursor.parentNode === parent) {
      return cursor;
    }
    cursor = cursor.parentNode;
    depth += 1;
  }
  return null;
}

/**
 * Aplica proteção idempotente em `removeChild` e `insertBefore` no protótipo de `Node`
 * (aceita um protótipo customizado para testes unitários em Node.js).
 */
export function patchNodePrototypeForBrowserTranslate(proto: PatchableNodePrototype): boolean {
  if (!proto || (proto as any)[GUARD_INSTALLED_SYMBOL]) {
    return false;
  }

  const originalRemoveChild = proto.removeChild;
  const originalInsertBefore = proto.insertBefore;

  if (typeof originalRemoveChild !== 'function' || typeof originalInsertBefore !== 'function') {
    return false;
  }

  proto.removeChild = function patchedRemoveChild(this: any, child: any) {
    if (child && child.parentNode !== this) {
      // Se o nó foi envolvido por um <font> do tradutor dentro deste mesmo container,
      // removemos de seu pai real (ou ignoramos com segurança se já foi desconectado).
      const directAncestor = findDirectChildAncestor(this, child);
      if (directAncestor && child.parentNode && typeof child.parentNode.removeChild === 'function') {
        try {
          return originalRemoveChild.call(child.parentNode, child);
        } catch {
          return child;
        }
      }
      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('[DOMGuard] Ignorando removeChild em nó movido por extensão/tradutor.');
      }
      return child;
    }
    return originalRemoveChild.call(this, child);
  };

  proto.insertBefore = function patchedInsertBefore(this: any, newNode: any, referenceNode: any) {
    if (referenceNode && referenceNode.parentNode !== this) {
      // Se o nó de referência foi encapsulado por um <font> do tradutor dentro deste pai,
      // inserimos imediatamente antes do wrapper filho direto para manter a ordem correta.
      const directAncestor = findDirectChildAncestor(this, referenceNode);
      if (directAncestor && directAncestor.parentNode === this) {
        return originalInsertBefore.call(this, newNode, directAncestor);
      }

      if (typeof console !== 'undefined' && typeof console.warn === 'function') {
        console.warn('[DOMGuard] Ajustando insertBefore em nó movido por extensão/tradutor.');
      }

      // Fallback seguro: anexa ao final do container em vez de lançar NotFoundError e derrubar o React.
      if (typeof this.appendChild === 'function') {
        try {
          return this.appendChild(newNode);
        } catch {
          return newNode;
        }
      }
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode);
  };

  (proto as any)[GUARD_INSTALLED_SYMBOL] = true;
  return true;
}

/**
 * Instala a proteção global no navegador antes do `createRoot().render(...)`.
 */
export function installBrowserTranslateDomGuard(): boolean {
  if (typeof window === 'undefined' || typeof Node === 'undefined' || !Node.prototype) {
    return false;
  }
  return patchNodePrototypeForBrowserTranslate(Node.prototype as unknown as PatchableNodePrototype);
}
