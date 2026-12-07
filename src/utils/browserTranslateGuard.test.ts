import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDomTranslationMutationError,
  patchNodePrototypeForBrowserTranslate,
} from './browserTranslateGuard';
import { detectInitialLocale } from '../contexts/LanguageContext';
import { translateAppError } from '../services/errorService';

class MockDomNode {
  name: string;
  parentNode: MockDomNode | null = null;
  children: MockDomNode[] = [];

  constructor(name: string) {
    this.name = name;
  }

  appendChild(child: MockDomNode): MockDomNode {
    if (child.parentNode) {
      const idx = child.parentNode.children.indexOf(child);
      if (idx >= 0) child.parentNode.children.splice(idx, 1);
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child: MockDomNode): MockDomNode {
    if (child.parentNode !== this) {
      throw new Error(
        "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.",
      );
    }
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    child.parentNode = null;
    return child;
  }

  insertBefore(newNode: MockDomNode, referenceNode: MockDomNode | null): MockDomNode {
    if (referenceNode && referenceNode.parentNode !== this) {
      throw new Error(
        "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
      );
    }
    if (!referenceNode) {
      return this.appendChild(newNode);
    }
    const idx = this.children.indexOf(referenceNode);
    newNode.parentNode = this;
    this.children.splice(idx, 0, newNode);
    return newNode;
  }
}

describe('browserTranslateGuard — resilience against browser auto-translate DOM mutations', () => {
  it('detects insertBefore and removeChild NotFoundError strings across languages', () => {
    assert.equal(
      isDomTranslationMutationError(
        new Error(
          "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
        ),
      ),
      true,
    );
    assert.equal(
      isDomTranslationMutationError(
        new Error(
          "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node.",
        ),
      ),
      true,
    );
    assert.equal(
      isDomTranslationMutationError(
        "No se pudo ejecutar 'insertBefore' en 'Nodo': El nodo ante el cual se va a insertar el nuevo nodo no es hijo de este nodo.",
      ),
      true,
    );
    assert.equal(isDomTranslationMutationError(new Error('Network timeout')), false);
  });

  it('safely handles insertBefore and removeChild when a browser translator wraps a React node in <font>', () => {
    class PatchedMockNode extends MockDomNode {}
    const installed = patchNodePrototypeForBrowserTranslate(PatchedMockNode.prototype);
    assert.equal(installed, true);
    // Idempotent second call
    assert.equal(patchNodePrototypeForBrowserTranslate(PatchedMockNode.prototype), false);

    const container = new PatchedMockNode('div');
    const fontWrapper = new PatchedMockNode('font');
    const textNode = new PatchedMockNode('#text');
    const sibling = new PatchedMockNode('span');
    const inserted = new PatchedMockNode('strong');

    // Simula navegador envolvendo #text dentro de <font>
    container.appendChild(fontWrapper);
    fontWrapper.appendChild(textNode);
    container.appendChild(sibling);

    // React tenta inserir antes de textNode (que agora é neto via <font>)
    assert.doesNotThrow(() => {
      container.insertBefore(inserted, textNode);
    });
    assert.equal(container.children[0], inserted);
    assert.equal(container.children[1], fontWrapper);

    // React tenta remover textNode (que agora está dentro de <font>)
    assert.doesNotThrow(() => {
      container.removeChild(textNode);
    });
    assert.equal(textNode.parentNode, null);

    // React tenta inserir antes de um nó completamente desconectado -> fallback seguro para appendChild
    const detached = new PatchedMockNode('detached');
    const fallbackNode = new PatchedMockNode('em');
    assert.doesNotThrow(() => {
      container.insertBefore(fallbackNode, detached);
    });
    assert.equal(container.children[container.children.length - 1], fallbackNode);
  });

  it('auto-detects browser locale when unsaved and respects saved preference or URL param', () => {
    assert.equal(detectInitialLocale(null, ['es-CL', 'en-US']), 'es-CL');
    assert.equal(detectInitialLocale(null, ['en-GB']), 'en-US');
    assert.equal(detectInitialLocale(null, ['fr-FR']), 'fr-FR');
    assert.equal(detectInitialLocale(null, ['it-IT']), 'it-IT');
    assert.equal(detectInitialLocale(null, ['pt-BR']), 'pt-BR');
    assert.equal(detectInitialLocale(null, ['de-DE']), 'pt-BR');

    // Saved preference takes priority over browser language
    assert.equal(detectInitialLocale('pt-BR', ['es-CL']), 'pt-BR');
    assert.equal(detectInitialLocale('fr-FR', ['pt-BR']), 'fr-FR');

    // Explicit ?lang= query overrides both
    assert.equal(detectInitialLocale('pt-BR', ['pt-BR'], 'es'), 'es-CL');
    assert.equal(detectInitialLocale('pt-BR', ['pt-BR'], 'en'), 'en-US');
  });

  it('translates insertBefore NotFoundError cleanly without leaking raw DOM internals', () => {
    const res = translateAppError(
      new Error(
        "Failed to execute 'insertBefore' on 'Node': The node before which the new node is to be inserted is not a child of this node.",
      ),
      { source: 'ErrorBoundary' },
    );
    assert.equal(res.level, 'warning');
    assert.match(res.title, /tradutor automático/i);
    assert.doesNotMatch(res.message, /insertBefore/i);
    assert.ok(res.actionHint && res.actionHint.includes('seletor nativo'));
  });
});
