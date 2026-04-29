const isDev = __DEV__;

export const logger = {
  log: (...args: unknown[]) => {
    if (isDev) console.log('[MemorySearch]', ...args);
  },
  warn: (...args: unknown[]) => {
    if (isDev) console.warn('[MemorySearch]', ...args);
  },
  error: (...args: unknown[]) => {
    if (isDev) console.error('[MemorySearch]', ...args);
  },
};