const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const createLogger = require('..');

function setup(options) {
  const lines = [];
  const logger = createLogger({ ...options, destination: { write: (t) => lines.push(t) } });
  return { logger, lines, last: () => JSON.parse(lines.at(-1)) };
}

test('filters by level', () => {
  const { logger, lines } = setup({ level: 'warn' });
  logger.info('no');
  logger.error('yes');
  assert.strictEqual(lines.length, 1);
});

test('rejects unknown levels', () => {
  assert.throws(() => createLogger({ level: 'loud' }));
});

test('redacts, handles errors, circular values and BigInt', () => {
  const { logger, last } = setup({ redact: ['password'] });
  const shared = { a: 1 };
  const loop = { user: { Password: 'x' }, big: 1n, one: shared, two: shared };
  loop.self = loop;
  logger.info(loop, 'hi');
  assert.strictEqual(last().user.Password, '[REDACTED]');
  assert.strictEqual(last().self.self, '[Circular]');
  assert.deepStrictEqual(last().two, { a: 1 });
  logger.error(new Error('boom'));
  assert.strictEqual(last().err.message, 'boom');
  assert.strictEqual(last().msg, 'boom');
});

test('child loggers add context', () => {
  const { logger, last } = setup();
  logger.child({ service: 'orders' }).info('ok');
  assert.strictEqual(last().service, 'orders');
});

test('http middleware logs status without query string', () => {
  const { logger, last } = setup();
  const res = Object.assign(new EventEmitter(), { statusCode: 404 });
  createLogger.httpLogger(logger)({ method: 'GET', url: '/a?token=1' }, res, () => {});
  res.emit('finish');
  assert.strictEqual(last().level, 'warn');
  assert.strictEqual(last().path, '/a');
});
