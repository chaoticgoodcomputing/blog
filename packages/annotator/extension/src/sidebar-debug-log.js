// The fork's, loaded by the sidebar's page (sidebar-app.html.mustache) in a debug build alone, before
// anything else: the page's console, its uncaught errors, and the messages it is sent and sends (the
// guest's and the host's RPC with the sidebar: what a selection's "Annotate" asks of it), to the
// background script, which posts them to the service's debug log (src/background/debug-log.ts).

(() => {
  /** The longest a value is written out. */
  const MAX_VALUE = 4000;

  /** @param {unknown} value */
  const describe = value => {
    let text;
    if (value instanceof Error) {
      text = value.stack ? `${value}\n${value.stack}` : String(value);
    } else if (typeof value === 'string') {
      text = value;
    } else {
      try {
        text = JSON.stringify(value) ?? String(value);
      } catch {
        text = String(value);
      }
    }
    return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
  };

  /**
   * @param {string} level
   * @param {unknown[]} parts
   */
  const send = (level, parts) => {
    try {
      chrome.runtime
        .sendMessage({
          type: 'debug-log',
          level,
          message: parts.map(describe).join(' '),
          time: new Date().toISOString(),
        })
        // The background script answers no line: a promise of nothing, or of an error to drop.
        ?.catch?.(() => {});
    } catch {
      // The extension was reloaded under the page: there is no one to tell.
    }
  };

  // The console is the page's to log with: wrapped, so its lines reach the debug log too.
  /* eslint-disable no-console */
  for (const level of /** @type {const} */ (['log', 'info', 'warn', 'error', 'debug'])) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      send(level, args);
      original(...args);
    };
  }
  /* eslint-enable no-console */

  window.addEventListener('error', event =>
    send('error', ['uncaught', event.error ?? event.message]),
  );
  window.addEventListener('unhandledrejection', event =>
    send('error', ['unhandled rejection', event.reason]),
  );

  /**
   * An RPC call's arguments, without any annotation's `document`: a page's metadata, long enough
   * to cut off what matters, its target and anchoring.
   * @param {unknown} args
   */
  const withoutDocuments = args => {
    try {
      return JSON.parse(
        JSON.stringify(args, (key, value) => (key === 'document' ? '[document]' : value)),
      );
    } catch {
      return args;
    }
  };

  /**
   * A message as the log shows it: an RPC call by its method and arguments, anything else whole.
   * @param {any} data
   */
  const summarize = data =>
    data && typeof data === 'object' && typeof data.method === 'string'
      ? `${data.method}(${describe(withoutDocuments(data.arguments ?? []))})`
      : describe(data);

  // The frames' first messages, which hand the sidebar the ports the RPC runs over.
  window.addEventListener('message', event =>
    send('debug', [
      `window message from ${event.origin || '?'}`,
      `ports=${event.ports.length}`,
      summarize(event.data),
    ]),
  );

  // The RPC over those ports: the guest's calls (a selection's createAnnotation among them) and the
  // sidebar's own.
  // Typed loosely: the wrappers pass on whatever overload they were called with.
  const port = /** @type {any} */ (MessagePort.prototype);
  const postMessage = port.postMessage;
  /**
   * @this {MessagePort}
   * @param {any} data
   * @param {any[]} rest
   */
  port.postMessage = function (data, ...rest) {
    send('debug', ['port send', summarize(data)]);
    return postMessage.call(this, data, ...rest);
  };
  const addEventListener = port.addEventListener;
  /**
   * @this {MessagePort}
   * @param {string} type
   * @param {any} listener
   * @param {any[]} rest
   */
  port.addEventListener = function (type, listener, ...rest) {
    if (type === 'message' && typeof listener === 'function') {
      const original = listener;
      /**
       * @this {MessagePort}
       * @param {any} event
       */
      listener = function (event) {
        send('debug', ['port receive', summarize(event.data)]);
        return original.call(this, event);
      };
    }
    return addEventListener.call(this, type, listener, ...rest);
  };
  const onmessage = Object.getOwnPropertyDescriptor(port, 'onmessage');
  const setOnmessage = onmessage?.set;
  if (setOnmessage) {
    Object.defineProperty(port, 'onmessage', {
      ...onmessage,
      /**
       * @this {MessagePort}
       * @param {any} handler
       */
      set(handler) {
        setOnmessage.call(
          this,
          typeof handler === 'function'
            ? /**
               * @this {MessagePort}
               * @param {MessageEvent} event
               */
              function (event) {
                send('debug', ['port receive', summarize(event.data)]);
                return handler.call(this, event);
              }
            : handler,
        );
      },
    });
  }

  send('info', [`sidebar page started: ${location.href}`]);
})();
