/**
 * Utilities for traversing the "flat tree" of a document.
 *
 * The flat tree is the tree that is rendered: a shadow host's children are the
 * children of its (open) shadow root rather than its light DOM children, and a
 * `<slot>`'s children are the nodes assigned to it. Text that is in an open
 * shadow root is part of the flat tree, whereas `textContent` and the DOM
 * traversal APIs only see the light DOM.
 *
 * See https://drafts.csswg.org/css-scoping/#flat-tree.
 *
 * Closed shadow roots are not accessible to scripts, so a host with a closed
 * shadow root is treated as if it had none.
 *
 * Nodes are tested by `nodeType`, not `instanceof`, so that nodes from other
 * frames are handled.
 */

function isElement(node: Node | null): node is Element {
  return node?.nodeType === Node.ELEMENT_NODE;
}

function isSlot(node: Node): node is HTMLSlotElement {
  return (
    isElement(node) && node.localName === 'slot' && 'assignedNodes' in node
  );
}

export function isShadowRoot(node: Node | null): node is ShadowRoot {
  return node?.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in node;
}

/**
 * Return the children of `node` in the flat tree.
 */
export function flatChildNodes(node: Node): Node[] {
  if (isElement(node) && node.shadowRoot) {
    return Array.from(node.shadowRoot.childNodes);
  }
  if (isSlot(node)) {
    const assigned = node.assignedNodes();
    if (assigned.length > 0) {
      return assigned;
    }
  }
  return Array.from(node.childNodes);
}

/**
 * Return the parent of `node` in the flat tree.
 *
 * Returns `null` if `node` has no parent, or if it is not part of the flat tree
 * because it is a light DOM child of a shadow host which is not assigned to a
 * slot.
 */
export function flatParentNode(node: Node): Node | null {
  const slot = (node as Element | Text).assignedSlot;
  if (slot) {
    return slot;
  }
  const parent = node.parentNode;
  if (isShadowRoot(parent)) {
    return parent.host;
  }
  if (isElement(parent) && parent.shadowRoot) {
    // `node` is in the light DOM of a host, but not assigned to a slot.
    return null;
  }
  return parent;
}

/**
 * Return the closest ancestor element of `node` in the flat tree.
 */
export function flatParentElement(node: Node): Element | null {
  let parent = flatParentNode(node);
  while (parent && !isElement(parent)) {
    parent = flatParentNode(parent);
  }
  return parent as Element | null;
}

/**
 * Return true if `node` is `ancestor` or is a descendant of `ancestor` in the
 * flat tree.
 */
export function flatContains(ancestor: Node, node: Node): boolean {
  let current: Node | null = node;
  while (current) {
    if (current === ancestor) {
      return true;
    }
    current = flatParentNode(current);
  }
  return false;
}

/**
 * Return true if the flat tree of `root` may differ from its DOM tree, because
 * `root` is or contains a shadow host or a slot.
 *
 * This is used to take a faster path, using the DOM tree, when they are the
 * same.
 */
export function hasShadowTree(root: Node): boolean {
  if (isElement(root) && (root.shadowRoot || isSlot(root))) {
    return true;
  }
  if (
    !(
      isElement(root) ||
      root.nodeType === Node.DOCUMENT_NODE ||
      isShadowRoot(root)
    )
  ) {
    return false;
  }
  for (const el of (root as ParentNode).querySelectorAll('*')) {
    if (el.shadowRoot || isSlot(el)) {
      return true;
    }
  }
  return false;
}

/**
 * Return the text nodes which are descendants of `root` in the flat tree, in
 * flat tree order.
 */
export function flatTextNodes(root: Node): Text[] {
  const nodes: Text[] = [];
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      nodes.push(node as Text);
      return;
    }
    for (const child of flatChildNodes(node)) {
      visit(child);
    }
  };
  visit(root);
  return nodes;
}

/**
 * Return the text of `node` in the flat tree.
 *
 * This is equivalent to `node.textContent` if `node` contains no shadow roots.
 * Like `textContent`, text in comments and processing instructions is
 * excluded.
 */
export function flatTextContent(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node as Text).data;
  }
  if (node.nodeType !== Node.ELEMENT_NODE && !isShadowRoot(node)) {
    return '';
  }
  if (!hasShadowTree(node)) {
    return node.textContent ?? '';
  }
  return flatTextNodes(node)
    .map(text => text.data)
    .join('');
}

/**
 * Return the open shadow roots of `root` and its descendants, including
 * shadow roots nested within other shadow roots, in tree order.
 */
export function openShadowRoots(root: Element | Document | ShadowRoot) {
  const roots: ShadowRoot[] = [];
  const visit = (node: Element | Document | ShadowRoot) => {
    const elements = isElement(node)
      ? [node, ...node.querySelectorAll('*')]
      : node.querySelectorAll('*');
    for (const el of elements) {
      if (el.shadowRoot) {
        roots.push(el.shadowRoot);
        visit(el.shadowRoot);
      }
    }
  };
  visit(root);
  return roots;
}
