export function isValidHandle(handle) {
  return typeof handle === 'string' && handle.trim().length > 0
}
