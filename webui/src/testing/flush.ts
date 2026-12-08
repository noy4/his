/** Lets pending promise continuations and effects finish (one macrotask turn). */
export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}
