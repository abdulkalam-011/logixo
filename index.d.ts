type Level = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

declare function createLogger(options?: createLogger.Options): createLogger.Logger;

declare namespace createLogger {
  interface Options {
    level?: Level | 'silent';
    pretty?: boolean;
    redact?: string[];
    base?: Record<string, unknown>;
    file?: string;
    destination?: { write(text: string): unknown };
  }
  type LogFn = (first: string | object, msg?: string) => void;
  interface Logger extends Record<Level, LogFn> {
    level: Level | 'silent';
    child(bindings?: Record<string, unknown>): Logger;
  }
  const createLogger: (options?: Options) => Logger;
  function httpLogger(logger: Logger): (req: any, res: any, next: () => void) => void;
}

export = createLogger;
