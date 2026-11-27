import {
  flatChildNodes,
  flatContains,
  flatParentNode,
  flatTextContent,
  flatTextNodes,
  hasShadowTree,
  openShadowRoots,
} from '../flat-tree';

describe('annotator/util/flat-tree', () => {
  let container;

  /**
   * Create `<div class="host">` with an open shadow root containing `shadowHTML`
   * and light DOM children `lightHTML`.
   */
  function createHost(shadowHTML, lightHTML = '') {
    const host = document.createElement('div');
    host.className = 'host';
    host.innerHTML = lightHTML;
    host.attachShadow({ mode: 'open' }).innerHTML = shadowHTML;
    return host;
  }

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });

  describe('flatChildNodes', () => {
    it('returns child nodes of an element without a shadow root', () => {
      container.innerHTML = '<p>one</p>two';
      assert.deepEqual(flatChildNodes(container), [...container.childNodes]);
    });

    it("returns the shadow root's children for a shadow host", () => {
      const host = createHost('<p>shadow</p>', '<span>light</span>');
      container.append(host);
      assert.deepEqual(flatChildNodes(host), [...host.shadowRoot.childNodes]);
    });

    it('returns the assigned nodes of a slot', () => {
      const host = createHost('<slot></slot>', '<span>light</span>');
      container.append(host);
      const slot = host.shadowRoot.querySelector('slot');
      assert.deepEqual(flatChildNodes(slot), [...host.childNodes]);
    });

    it("returns a slot's fallback content when nothing is assigned to it", () => {
      const host = createHost('<slot>fallback</slot>');
      container.append(host);
      const slot = host.shadowRoot.querySelector('slot');
      assert.deepEqual(flatChildNodes(slot), [...slot.childNodes]);
    });

    it('returns child nodes of a closed shadow root host from the light DOM', () => {
      const host = document.createElement('div');
      host.innerHTML = 'light';
      host.attachShadow({ mode: 'closed' }).innerHTML = 'hidden';
      container.append(host);
      assert.deepEqual(flatChildNodes(host), [...host.childNodes]);
    });
  });

  describe('flatParentNode', () => {
    it('returns the parent of a node in the light DOM', () => {
      container.innerHTML = '<p>text</p>';
      const p = container.querySelector('p');
      assert.equal(flatParentNode(p), container);
    });

    it('returns the host for a top-level node in a shadow root', () => {
      const host = createHost('<p>shadow</p>');
      container.append(host);
      const p = host.shadowRoot.querySelector('p');
      assert.equal(flatParentNode(p), host);
    });

    it('returns the slot for a slotted node', () => {
      const host = createHost('<slot></slot>', '<span>light</span>');
      container.append(host);
      const span = host.querySelector('span');
      assert.equal(flatParentNode(span), host.shadowRoot.querySelector('slot'));
    });

    it('returns `null` for a light DOM child of a host which is not slotted', () => {
      const host = createHost('<p>shadow</p>', '<span>light</span>');
      container.append(host);
      assert.isNull(flatParentNode(host.querySelector('span')));
    });
  });

  describe('flatContains', () => {
    it('returns true for a node inside a shadow root of a descendant', () => {
      const host = createHost('<p>shadow</p>');
      container.append(host);
      const text = host.shadowRoot.querySelector('p').firstChild;
      assert.isTrue(flatContains(container, text));
      assert.isTrue(flatContains(container, container));
    });

    it('returns false for a node outside the element', () => {
      container.innerHTML = '<p>text</p>';
      assert.isFalse(flatContains(container.querySelector('p'), container));
    });
  });

  describe('flatTextContent', () => {
    it('returns `textContent` when there are no shadow roots', () => {
      container.innerHTML = '<p>one <b>two</b></p><!-- comment -->three';
      assert.equal(flatTextContent(container), container.textContent);
    });

    it('includes text in shadow roots, in place of the light DOM', () => {
      container.append(
        'before ',
        createHost('<p>shadow <slot></slot></p>', 'slotted'),
        ' after',
      );
      assert.equal(flatTextContent(container), 'before shadow slotted after');
    });

    it('includes text in nested shadow roots', () => {
      const outer = createHost('<p>outer </p>');
      outer.shadowRoot.querySelector('p').append(createHost('inner'));
      container.append(outer);
      assert.equal(flatTextContent(container), 'outer inner');
    });
  });

  describe('flatTextNodes', () => {
    it('returns text nodes in flat tree order', () => {
      container.append(
        'before ',
        createHost('<p>shadow <slot></slot></p>', 'slotted'),
        ' after',
      );
      assert.deepEqual(
        flatTextNodes(container).map(node => node.data),
        ['before ', 'shadow ', 'slotted', ' after'],
      );
    });
  });

  describe('hasShadowTree', () => {
    it('returns false if there are no shadow roots or slots', () => {
      container.innerHTML = '<p>text</p>';
      assert.isFalse(hasShadowTree(container));
    });

    it('returns true if a descendant is a shadow host', () => {
      container.append(createHost('shadow'));
      assert.isTrue(hasShadowTree(container));
    });

    it('returns true if a descendant is a slot', () => {
      const host = createHost('<div><slot></slot></div>');
      container.append(host);
      assert.isTrue(hasShadowTree(host.shadowRoot.querySelector('div')));
    });
  });

  describe('openShadowRoots', () => {
    it('returns open shadow roots, including nested ones', () => {
      const outer = createHost('<p></p>');
      const inner = createHost('inner');
      outer.shadowRoot.querySelector('p').append(inner);
      container.append(outer);
      assert.deepEqual(openShadowRoots(container), [
        outer.shadowRoot,
        inner.shadowRoot,
      ]);
    });

    it('returns an empty list if there are no shadow roots', () => {
      container.innerHTML = '<p>text</p>';
      assert.deepEqual(openShadowRoots(container), []);
    });
  });
});
