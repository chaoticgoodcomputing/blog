import { chromeAPI } from './chrome-api';
import settings from './settings';

/**
 * The fork's debug log: in a debug build alone (`settings.debugLog`, set by `DEBUG_LOG=1`), what
 * the background script does, and what the extension's own pages log (`src/sidebar-debug-log.js`),
 * posted to the service's `/debug/log`, which the Annotator plugin writes to Obsidian's console
 * (`packages/annotator/plugin/src/server.ts`). Neither page nor console of the browser is needed
 * to read it. In any other build, nothing here does anything.
 */

/** A line of the log, from one of the extension's pages, to the background script. */
export type DebugLogMessage = {
  type: 'debug-log';
  level: string;
  message: string;
  time?: string;
};

type Line = { time: string; source: string; level: string; message: string };

/** The longest a value is written out, so a page's whole body can't fill the log. */
const MAX_VALUE = 2000;

/** How long lines are kept, to post a burst of them at once. */
const FLUSH_DELAY = 250;

const pending: Line[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;

/** A value as a line of the log shows it: an error with its stack, anything else as JSON. */
export function describe(value: unknown): string {
  let text: string;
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
}

function enqueue(line: Line) {
  if (!settings.debugLog) {
    return;
  }
  pending.push(line);
  flushTimer ??= setTimeout(flush, FLUSH_DELAY);
}

async function flush() {
  flushTimer = undefined;
  const lines = pending.splice(0);
  try {
    await fetch(`${settings.serviceUrl}debug/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines }),
    });
  } catch (error) {
    // The service is Obsidian's: not running, the lines are lost, and the browser's console says so.
    console.warn('Annotator debug log: could not reach the service', error);
  }
}

function write(level: string, message: string, details: unknown[]) {
  const text = [message, ...details.map(describe)].join(' ');
  enqueue({ time: new Date().toISOString(), source: 'background', level, message: text });
}

/** Logs what the background script does, in a debug build. */
export function debugLog(message: string, ...details: unknown[]) {
  write('info', message, details);
}

/** Logs what went wrong in the background script, in a debug build. */
export function debugError(message: string, ...details: unknown[]) {
  write('error', message, details);
}

/**
 * Which of the extension's pages sent a message: its path's file, without `.html` (`app`, the
 * sidebar; `notebook`; `viewer`, PDF.js), and its tab's ID.
 */
function sourceOf(sender: chrome.runtime.MessageSender) {
  const page = sender.url
    ? (new URL(sender.url).pathname.split('/').pop() ?? '').replace(/\.html$/, '')
    : '?';
  const name = page === 'app' ? 'sidebar' : page || '?';
  return sender.tab?.id === undefined ? name : `${name} tab=${sender.tab.id}`;
}

/**
 * Starts the debug log, in a debug build: takes the lines of the extension's own pages, and logs
 * the background script's own uncaught errors.
 */
export function startDebugLog() {
  if (!settings.debugLog) {
    return;
  }
  const ownPages = chromeAPI.runtime.getURL('/');
  chromeAPI.runtime.onMessage.addListener((message: DebugLogMessage, sender) => {
    if (message?.type !== 'debug-log') {
      return false;
    }
    if (sender.id !== chromeAPI.runtime.id || !sender.url?.startsWith(ownPages)) {
      return false;
    }
    enqueue({
      time: message.time ?? new Date().toISOString(),
      source: sourceOf(sender),
      level: String(message.level),
      message: describe(message.message),
    });
    return false;
  });

  globalThis.addEventListener?.('error', event =>
    debugError('uncaught', event.error ?? event.message),
  );
  globalThis.addEventListener?.('unhandledrejection', event =>
    debugError('unhandled rejection', event.reason),
  );

  debugLog(`started: ${chromeAPI.runtime.getURL('/')}, service ${settings.serviceUrl}`);
}
