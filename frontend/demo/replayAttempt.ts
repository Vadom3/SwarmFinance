// Only the demo build substitutes this for the product's polling hook.
export const useAttempt: typeof import('../src/useAttempt').useAttempt =
  () => ({ paused: false, refresh: () => {} })
