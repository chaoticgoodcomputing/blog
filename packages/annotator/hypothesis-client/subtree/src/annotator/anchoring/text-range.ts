import {
  flatChildNodes,
  flatContains,
  flatParentElement,
  flatParentNode,
  flatTextContent,
  flatTextNodes,
  hasShadowTree,
  isShadowRoot,
} from '../util/flat-tree';
import { trimRange } from './trim-range';

// Text offsets in this module are offsets into the text of an element in the
// flat tree, which includes text in open shadow roots (see `util/flat-tree`).
// For an element that contains no shadow roots, this is its `textContent`.

/**
 * Return the combined length of text nodes contained in `node`.
 */
function nodeTextLength(node: Node): number {
  switch (node.nodeType) {
    case Node.ELEMENT_NODE:
    case Node.TEXT_NODE:
      // nb. `textContent` excludes text in comments and processing instructions
      // when called on a parent element, so we don't need to subtract that here.

      return flatTextContent(node).length;
    default:
      return 0;
  }
}

/**
 * Return the total length of the text of all previous siblings of `node`.
 */
function previousSiblingsTextLength(node: Node): number {
  const parent = flatParentNode(node);
  if (!parent) {
    let sibling = node.previousSibling;
    let length = 0;
    while (sibling) {
      length += nodeTextLength(sibling);
      sibling = sibling.previousSibling;
    }
    return length;
  }

  let length = 0;
  for (const sibling of flatChildNodes(parent)) {
    if (sibling === node) {
      break;
    }
    length += nodeTextLength(sibling);
  }
  return length;
}

/**
 * Return the text nodes in `element`, in flat tree order.
 */
function textNodesIn(element: Element): Iterable<Text> {
  if (hasShadowTree(element)) {
    return flatTextNodes(element);
  }
  const nodeIter = element.ownerDocument.createNodeIterator(
    element,
    NodeFilter.SHOW_TEXT,
  );
  return {
    *[Symbol.iterator]() {
      let node;
      while ((node = nodeIter.nextNode() as Text | null)) {
        yield node;
      }
    },
  };
}

/**
 * Return the nearest text node before or after `element` in the flat tree,
 * which is not within `element`.
 */
function adjacentTextNode(element: Element, forwards: boolean): Text | null {
  const root = element.getRootNode();

  if (!isShadowRoot(root) && !hasShadowTree(root)) {
    const tw = element.ownerDocument.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT,
    );
    tw.currentNode = element;
    return forwards
      ? (tw.nextNode() as Text | null)
      : (tw.previousNode() as Text | null);
  }

  // Walk the whole flat tree containing `element`, in order.
  let top: Node = element;
  for (let parent = flatParentNode(top); parent; parent = flatParentNode(top)) {
    top = parent;
  }

  let previous = null as Text | null;
  let passed = false;
  let found = null as Text | null;
  const visit = (node: Node): boolean => {
    if (node === element) {
      passed = true;
      return !forwards;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      if (passed) {
        found = node as Text;
        return true;
      }
      previous = node as Text;
      return false;
    }
    for (const child of flatChildNodes(node)) {
      if (visit(child)) {
        return true;
      }
    }
    return false;
  };
  visit(top);

  return forwards ? found : passed ? previous : null;
}

/**
 * Resolve one or more character offsets within an element to (text node,
 * position) pairs.
 *
 * @param element
 * @param offsets - Offsets, which must be sorted in ascending order
 * @throws {RangeError}
 */
function resolveOffsets(
  element: Element,
  ...offsets: number[]
): Array<{ node: Text; offset: number }> {
  let nextOffset = offsets.shift();
  const nodeIter = textNodesIn(element)[Symbol.iterator]();
  const nextNode = () => nodeIter.next().value ?? null;
  const results = [];

  let currentNode: Text | null = nextNode();
  let textNode;
  let length = 0;

  // Find the text node containing the `nextOffset`th character from the start
  // of `element`.
  while (nextOffset !== undefined && currentNode) {
    textNode = currentNode;
    if (length + textNode.data.length > nextOffset) {
      results.push({ node: textNode, offset: nextOffset - length });
      nextOffset = offsets.shift();
    } else {
      currentNode = nextNode();
      length += textNode.data.length;
    }
  }

  // Boundary case.
  while (nextOffset !== undefined && textNode && length === nextOffset) {
    results.push({ node: textNode, offset: textNode.data.length });
    nextOffset = offsets.shift();
  }

  if (nextOffset !== undefined) {
    throw new RangeError('Offset exceeds text length');
  }

  return results;
}

/**
 * When resolving a TextPosition, specifies the direction to search for the
 * nearest text node if `offset` is `0` and the element has no text.
 */
export enum ResolveDirection {
  FORWARDS = 1,
  BACKWARDS,
}

/**
 * Represents an offset within the text content of an element.
 *
 * This position can be resolved to a specific descendant node in the current
 * DOM subtree of the element using the `resolve` method.
 */
export class TextPosition {
  public element: Element;
  public offset: number;

  constructor(element: Element, offset: number) {
    if (offset < 0) {
      throw new Error('Offset is invalid');
    }

    /** Element that `offset` is relative to. */
    this.element = element;

    /** Character offset from the start of the element's `textContent`. */
    this.offset = offset;
  }

  /**
   * Return a copy of this position with offset relative to a given ancestor
   * element.
   *
   * @param parent - Ancestor of `this.element`
   */
  relativeTo(parent: Element): TextPosition {
    if (!flatContains(parent, this.element)) {
      throw new Error('Parent is not an ancestor of current element');
    }

    let el = this.element;
    let offset = this.offset;
    while (el !== parent) {
      offset += previousSiblingsTextLength(el);
      el = flatParentElement(el)!;
    }

    return new TextPosition(el, offset);
  }

  /**
   * Resolve the position to a specific text node and offset within that node.
   *
   * Throws if `this.offset` exceeds the length of the element's text. In the
   * case where the element has no text and `this.offset` is 0, the `direction`
   * option determines what happens.
   *
   * Offsets at the boundary between two nodes are resolved to the start of the
   * node that begins at the boundary.
   *
   * @param options.direction - Specifies in which direction to search for the
   *                            nearest text node if `this.offset` is `0` and
   *                            `this.element` has no text. If not specified an
   *                            error is thrown.
   *
   * @throws {RangeError}
   */
  resolve(options: { direction?: ResolveDirection } = {}): {
    node: Text;
    offset: number;
  } {
    try {
      return resolveOffsets(this.element, this.offset)[0];
    } catch (err) {
      if (this.offset === 0 && options.direction !== undefined) {
        const forwards = options.direction === ResolveDirection.FORWARDS;
        const text = adjacentTextNode(this.element, forwards);
        if (!text) {
          throw err;
        }
        return { node: text, offset: forwards ? 0 : text.data.length };
      } else {
        throw err;
      }
    }
  }

  /**
   * Construct a `TextPosition` that refers to the `offset`th character within
   * `node`.
   */
  static fromCharOffset(node: Node, offset: number): TextPosition {
    switch (node.nodeType) {
      case Node.TEXT_NODE:
        return TextPosition.fromPoint(node, offset);
      case Node.ELEMENT_NODE:
        return new TextPosition(node as Element, offset);
      default:
        throw new Error('Node is not an element or text node');
    }
  }

  /**
   * Construct a `TextPosition` representing the range start or end point (node, offset).
   *
   * @param node
   * @param offset - Offset within the node
   */
  static fromPoint(node: Node, offset: number): TextPosition {
    switch (node.nodeType) {
      case Node.TEXT_NODE: {
        if (offset < 0 || offset > (node as Text).data.length) {
          throw new Error('Text node offset is out of range');
        }

        const parent = flatParentElement(node);
        if (!parent) {
          throw new Error('Text node has no parent');
        }

        // Get the offset from the start of the parent element.
        const textOffset = previousSiblingsTextLength(node) + offset;

        return new TextPosition(parent, textOffset);
      }
      case Node.ELEMENT_NODE: {
        if (offset < 0 || offset > node.childNodes.length) {
          throw new Error('Child node offset is out of range');
        }

        // Get the text length before the `offset`th child of element.
        let textOffset = 0;
        for (let i = 0; i < offset; i++) {
          textOffset += nodeTextLength(node.childNodes[i]);
        }

        return new TextPosition(node as Element, textOffset);
      }
      case Node.DOCUMENT_FRAGMENT_NODE: {
        // A point in a shadow root is a point in its host's text.
        if (!isShadowRoot(node)) {
          throw new Error('Point is not in an element or text node');
        }
        if (offset < 0 || offset > node.childNodes.length) {
          throw new Error('Child node offset is out of range');
        }
        let textOffset = 0;
        for (let i = 0; i < offset; i++) {
          textOffset += nodeTextLength(node.childNodes[i]);
        }
        return new TextPosition(node.host, textOffset);
      }
      default:
        throw new Error('Point is not in an element or text node');
    }
  }
}

/**
 * Represents a region of a document as a (start, end) pair of `TextPosition` points.
 *
 * Representing a range in this way allows for changes in the DOM content of the
 * range which don't affect its text content, without affecting the text content
 * of the range itself.
 */
export class TextRange {
  public start: TextPosition;
  public end: TextPosition;

  constructor(start: TextPosition, end: TextPosition) {
    this.start = start;
    this.end = end;
  }

  /**
   * Create a new TextRange whose `start` and `end` are computed relative to
   * `element`. `element` must be an ancestor of both `start.element` and
   * `end.element`.
   */
  relativeTo(element: Element): TextRange {
    return new TextRange(
      this.start.relativeTo(element),
      this.end.relativeTo(element),
    );
  }

  /**
   * Resolve this TextRange to a (DOM) Range.
   *
   * The resulting DOM Range will always start and end in a `Text` node.
   * Hence `TextRange.fromRange(range).toRange()` can be used to "shrink" a
   * range to the text it contains.
   *
   * May throw if the `start` or `end` positions cannot be resolved to a range.
   */
  toRange(): Range {
    let start;
    let end;

    if (
      this.start.element === this.end.element &&
      this.start.offset <= this.end.offset
    ) {
      // Fast path for start and end points in same element.
      [start, end] = resolveOffsets(
        this.start.element,
        this.start.offset,
        this.end.offset,
      );
    } else {
      start = this.start.resolve({
        direction: ResolveDirection.FORWARDS,
      });
      end = this.end.resolve({ direction: ResolveDirection.BACKWARDS });
    }

    // A DOM Range cannot span more than one tree. Setting its end in another
    // tree would silently collapse it.
    if (start.node.getRootNode() !== end.node.getRootNode()) {
      throw new RangeError('Text range spans more than one shadow tree');
    }

    const range = new Range();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range;
  }

  /**
   * Create a TextRange from a (DOM) Range
   */
  static fromRange(range: Range): TextRange {
    const start = TextPosition.fromPoint(
      range.startContainer,
      range.startOffset,
    );
    const end = TextPosition.fromPoint(range.endContainer, range.endOffset);
    return new TextRange(start, end);
  }

  /**
   * Create a TextRange representing the `start`th to `end`th characters in
   * `root`
   */
  static fromOffsets(root: Element, start: number, end: number): TextRange {
    return new TextRange(
      new TextPosition(root, start),
      new TextPosition(root, end),
    );
  }

  /**
   * Return a new Range representing `range` trimmed of any leading or trailing
   * whitespace
   */
  static trimmedRange(range: Range): Range {
    return trimRange(TextRange.fromRange(range).toRange());
  }
}
