 # logixo

A small, zero-dependency JSON logger for Node.js 18 and later. It supports log levels, child loggers, redaction, optional pretty output, file or custom destinations, and Express-compatible request logging.

## Contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [API](#api)
- [Express middleware](#express-middleware)
- [TypeScript](#typescript)
- [Development](#development)
- [License](#license)

## Installation

```sh
npm install logixo
```

The package has no runtime dependencies and requires Node.js 18 or later.

## Quick start

```js
const createLogger = require('logixo');

const logger = createLogger({
  level: 'info',
  redact: ['password', 'token'],
  base: { service: 'api' },
});

logger.info('Server started');
logger.info({ userId: 42 }, 'User logged in');
logger.error(new Error('Database unavailable'), 'Request failed');

const ordersLogger = logger.child({ component: 'orders' });
ordersLogger.warn({ orderId: 'o-123' }, 'Order needs attention');
```

By default, each log entry is written to standard output as one JSON line. For example:

```json
{"service":"api","level":"info","time":"2025-01-01T12:00:00.000Z","msg":"Server started"}
```

The `time` value is generated when the entry is logged. The example timestamp is illustrative.

## API

### `createLogger(options?)`

Creates a logger. All options are optional.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `level` | `'trace' \| 'debug' \| 'info' \| 'warn' \| 'error' \| 'fatal' \| 'silent'` | `'info'` | Minimum level to write. `silent` disables all log methods. |
| `pretty` | `boolean` | `false` | Writes a human-readable line with an ANSI-colored level label instead of JSON. |
| `redact` | `string[]` | `[]` | Property names whose values should be replaced with `[REDACTED]`. Matching is case-insensitive and applies at any depth. |
| `base` | `Record<string, unknown>` | `{}` | Fields included in every entry from this logger. |
| `file` | `string` | — | Appends log lines to this file. Writes are synchronous. |
| `destination` | `{ write(text: string): unknown }` | `process.stdout` | Custom output destination. Its `write` method receives a complete line, including the trailing newline. When provided, it takes precedence over `file`. |

Log levels, from least to most severe: `trace`, `debug`, `info`, `warn`, `error`, `fatal`. A logger writes entries at its configured level and above. For example, `level: 'warn'` writes `warn`, `error`, and `fatal` entries.

### Logging methods

Each logger has `trace`, `debug`, `info`, `warn`, `error`, and `fatal` methods. They accept a message, structured data followed by a message, or an `Error` followed by an optional message:

```js
logger.info('Cache warmed');
logger.info({ records: 12 }, 'Import complete');
logger.error(new Error('Connection refused'));
logger.error(new Error('Connection refused'), 'Database request failed');
```

Structured fields are merged into the entry alongside the logger's bindings. The entry also contains:

- `level`: the method used
- `time`: an ISO 8601 timestamp
- `msg`: the message, converted to a string

When the first argument is an `Error`, it is added as the `err` field. Errors are serialized with their name (`type`), message, and stack. BigInt values are serialized as strings, and circular references are represented as `[Circular]`.

### Child loggers

`logger.child(bindings?)` creates a logger with additional fields. Child bindings override parent bindings with the same keys, and fields passed to a logging method override bindings. A child inherits its parent's current level when it is created.

```js
const requestLogger = logger.child({ requestId: 'req-42' });
requestLogger.info({ userId: 42 }, 'Request handled');
```

The `level` property can be read or changed on a logger. Setting it to an unsupported value throws an error. A child receives the parent's level at creation; changing one logger's level does not change the other's.

## Express middleware

`httpLogger(logger)` returns middleware compatible with Express. It attaches the logger to `req.log` and writes one entry when the response finishes. The entry includes the HTTP method, URL path without its query string, status code, and elapsed time in milliseconds. Responses with status codes of 500 or higher are logged at `error`, 400–499 at `warn`, and other statuses at `info`.

```js
const express = require('express');
const createLogger = require('logixo');

const app = express();
const logger = createLogger();

app.use(createLogger.httpLogger(logger));

app.get('/', (req, res) => {
  req.log.info('Handling home page');
  res.send('Hello');
});
```

Install Express separately if your application uses it; it is not a dependency of logixo.

## TypeScript

The package includes TypeScript declarations:

```ts
import createLogger = require('logixo');

const logger = createLogger({ level: 'debug' });
logger.info({ userId: 42 }, 'User logged in');

const middleware = createLogger.httpLogger(logger);
```


## License

MIT. See [LICENSE](./LICENSE).
#
