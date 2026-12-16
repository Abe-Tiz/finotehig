/**
 * Tiny debug logger.
 * Only prints in dev mode, unless `force` is true.
 *
 * Usage:
 *   import { debug } from '@/lib/debug';
 *   const log = debug('rbac-builder');
 *   log.info('loaded roles', roles);
 *   log.warn('missing permission');
 *   log.err('save failed', e);
 */
export function debug(scope) {
  const enabled = import.meta.env.DEV;

  const prefix = `[${scope}]`;
  const emit = (fn, ...args) => {
    if (!enabled) return;
    // eslint-disable-next-line no-console
    fn(prefix, ...args);
  };

  return {
    log:  (...a) => emit(console.log,   ...a),
    info: (...a) => emit(console.info,  ...a),
    warn: (...a) => emit(console.warn,  ...a),
    err:  (...a) => emit(console.error, ...a),
    group: (label, fn) => {
      if (!enabled) return fn?.();
      // eslint-disable-next-line no-console
      console.group?.(`${prefix} ${label}`);
      try { return fn?.(); }
      finally {
        // eslint-disable-next-line no-console
        console.groupEnd?.();
      }
    },
  };
}