'use strict';

// The conditions that Jest 30 uses for `require` with the preset of React Native. If a package lists
// `node` before `react-native`, Jest selects the `node` file.
const CONDITIONS = new Set(['require', 'node', 'react-native', 'default']);

/**
 * Finds the target of a subpath, such as `.` or `./button`, in the `exports` of a package.
 * Follows https://nodejs.org/api/esm.html#resolution-algorithm-specification.
 */
function resolvePackageExports(exports, subpath) {
  const isSubpathMap = isObject(exports) && Object.keys(exports).some((key) => key.startsWith('.'));
  const targets = isSubpathMap ? exports : { '.': exports };
  if (Object.hasOwn(targets, subpath) && !subpath.includes('*')) {
    return selectTarget(targets[subpath], '');
  }

  const [pattern] = Object.keys(targets)
    .filter((key) => matchesPattern(key, subpath))
    .sort((a, b) => b.indexOf('*') - a.indexOf('*') || b.length - a.length);
  if (!pattern) {
    return undefined;
  }
  const [prefix, suffix] = pattern.split('*');
  return selectTarget(
    targets[pattern],
    subpath.slice(prefix.length, subpath.length - suffix.length),
  );
}

function hasReactNativeCondition(exports) {
  return (
    isObject(exports) &&
    Object.entries(exports).some(
      ([key, target]) =>
        (key === 'react-native' && target !== null) || hasReactNativeCondition(target),
    )
  );
}

function matchesPattern(pattern, subpath) {
  const [prefix, suffix] = pattern.split('*');
  return (
    suffix !== undefined &&
    subpath.length >= pattern.length &&
    subpath.startsWith(prefix) &&
    subpath.endsWith(suffix)
  );
}

/** Returns `null` for a target that the package blocks, and `undefined` if no condition matches. */
function selectTarget(target, patternMatch) {
  if (typeof target === 'string') {
    return target.replaceAll('*', () => patternMatch);
  }
  if (Array.isArray(target)) {
    return firstDefined(target, (item) => selectTarget(item, patternMatch) ?? undefined);
  }
  if (isObject(target)) {
    const conditions = Object.keys(target).filter((condition) => CONDITIONS.has(condition));
    return firstDefined(conditions, (condition) => selectTarget(target[condition], patternMatch));
  }
  return target;
}

function firstDefined(items, getValue) {
  for (const item of items) {
    const value = getValue(item);
    if (value !== undefined) {
      return value;
    }
  }
  return undefined;
}

function isObject(value) {
  return typeof value === 'object' && value !== null;
}

module.exports = { hasReactNativeCondition, resolvePackageExports };
