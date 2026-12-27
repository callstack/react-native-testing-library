export function matchObjectProp<T extends Record<string, unknown>>(
  prop: T | undefined,
  matcher: T,
): boolean {
  if (!prop || Object.keys(matcher).length === 0) {
    return false;
  }

  return (
    Object.keys(prop).length !== 0 &&
    Object.keys(matcher).every((key) => prop[key] === matcher[key])
  );
}
