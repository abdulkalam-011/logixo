'use strict';
const fs = require('node:fs');

const LEVELS = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };
const COLORS = { trace: 90, debug: 36, info: 32, warn: 33, error: 31, fatal: 35 };
const CENSOR = '[REDACTED]';

function serializeError(err) {
  return { ...err, type: err.name, message: err.message, stack: err.stack };
}

// JSON.stringify with redaction and support for errors, BigInt and circular values.
function stringify(record, redact) {
  const ancestors = [];
  return JSON.stringify(record, function (key, value) {
    if (key && redact.has(key.toLowerCase())) return CENSOR;
    if (typeof value === 'bigint') return value.toString();
    if (value === null || typeof value !== 'object') return value;
    while (ancestors.length && ancestors[ancestors.length - 1].out !== this) ancestors.pop();
    if (ancestors.some((a) => a.source === value)) return '[Circular]';
    const out = value instanceof Error ? serializeError(value) : value;
    ancestors.push({ source: value, out });
    return out;
  });
}

function formatPretty(line) {
  const { level, time, msg, ...rest } = JSON.parse(line);
  const label = `\x1b[${COLORS[level]}m${level.toUpperCase().padEnd(5)}\x1b[0m`;
  const extra = Object.keys(rest).length ? ' ' + JSON.stringify(rest) : '';
  return `${time} ${label} ${msg}${extra}`;
}

function createLogger(options = {}) {
  const {
    level = 'info',
    pretty = false,
    redact = [],
    base = {},
    file,
    destination,
  } = options;

  const check = (name) => {
    if (name !== 'silent' && !Object.hasOwn(LEVELS, name)) {
      throw new Error(`Unknown log level: ${name}`);
    }
    return name;
  };

  // Synchronous file writes: slower, but lines are not lost on a crash.
  const out = destination
    || (file ? { write: (text) => fs.appendFileSync(file, text) } : process.stdout);
  const hidden = new Set(redact.map((k) => k.toLowerCase()));

  function build(bindings, initialLevel) {
    let current = check(initialLevel);

    const logger = {
      get level() { return current; },
      set level(name) { current = check(name); },
      child: (extra = {}) => build({ ...bindings, ...extra }, current),
    };

    for (const [name, value] of Object.entries(LEVELS)) {
      logger[name] = (first, second) => {
        if (current === 'silent' || value < LEVELS[current]) return;

        let data = {};
        let msg = first;
        if (first instanceof Error) {
          data = { err: first };
          msg = second ?? first.message;
        } else if (first !== null && typeof first === 'object') {
          data = first;
          msg = second ?? '';
        }

        const record = {
          ...bindings,
          ...data,
          level: name,
          time: new Date().toISOString(),
          msg: String(msg ?? ''),
        };
        const line = stringify(record, hidden);
        out.write((pretty ? formatPretty(line) : line) + '\n');
      };
    }
    return logger;
  }

  return build(base, level);
}

// Express middleware: logs one line per finished request.
function httpLogger(logger) {
  return (req, res, next) => {
    const start = Date.now();
    req.log = logger;
    res.on('finish', () => {
      const status = res.statusCode;
      const name = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
      const path = (req.originalUrl || req.url).split('?')[0];
      logger[name]({ method: req.method, path, status, ms: Date.now() - start }, 'request completed');
    });
    next();
  };
}

module.exports = createLogger;
module.exports.createLogger = createLogger;
module.exports.httpLogger = httpLogger;
