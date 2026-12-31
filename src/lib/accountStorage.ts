// Guest keys retain their existing names. Signed-in caches never share those keys.
export const accountStorageKey = (base: string, uid?: string): string =>
  uid ? base + ':account:' + encodeURIComponent(uid) : base;
