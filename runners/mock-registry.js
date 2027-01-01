'use strict';

const nodeModule = require('node:module');
const path = require('node:path');

/** Keeps the mocks from `jest.mock()`: their factories, their values, and the calls that added them. */
function createMockRegistry({ projectRoot, resolver }) {
  const factories = new Map();
  const values = new Map();
  const pendingFiles = new Set();
  const virtualFiles = new Set();
  const calls = [];

  /** Returns the mocked file, or `undefined` if there is no such module. */
  function add({ createDefaultMock, factory, from, isVirtual, request }) {
    const actualFilename = resolver.resolveFilename(request, from);
    const canBeVirtual = isVirtual && !actualFilename && !nodeModule.isBuiltin(request);
    const filename = canBeVirtual ? getVirtualFilename(request, from) : actualFilename;
    if (!filename) {
      return undefined;
    }

    if (canBeVirtual) {
      virtualFiles.add(filename);
    }
    factories.set(filename, factory ?? (() => createDefaultMock(filename)));
    values.delete(filename);
    calls.push({ filename, from, request });
    return filename;
  }

  function getValue(filename) {
    if (!values.has(filename)) {
      values.set(filename, createValue(filename));
    }
    return values.get(filename);
  }

  function createValue(filename) {
    const isNested = pendingFiles.has(filename);
    pendingFiles.add(filename);
    try {
      return factories.get(filename)();
    } finally {
      if (!isNested) {
        pendingFiles.delete(filename);
      }
    }
  }

  /** Finds a mock from `jest.mock(name, factory, { virtual: true })` for a module that does not exist. */
  function resolveVirtual(request, from) {
    const filename = getVirtualFilename(request, from);
    return virtualFiles.has(filename) ? filename : undefined;
  }

  /** The file that a missing module would have, so a virtual mock is like the mock of a file. */
  function getVirtualFilename(request, from) {
    const directory = request.startsWith('.')
      ? path.dirname(from)
      : path.join(projectRoot, 'node_modules');
    return path.resolve(directory, request);
  }

  /** Finds a mocked file whose factory still runs, so the request is a circular import in the actual module. */
  function resolvePending(request, from) {
    const filename = pendingFiles.size > 0 ? resolver.resolveFilename(request, from) : undefined;
    return pendingFiles.has(filename) ? filename : undefined;
  }

  return {
    add,
    /** The calls that mock files which the runner loads. The runner can select another file for the request. */
    getRunnerCalls: () =>
      calls.filter(({ filename }) => virtualFiles.has(filename) || !resolver.isManaged(filename)),
    getValue,
    has: (filename) => factories.has(filename),
    resolvePending,
    resolveVirtual,
  };
}

/** Same rules as the automock of Jest: mock functions and classes, empty arrays, other values as they are. */
function automock(value, fn, mocks = new Map()) {
  const isFunction = typeof value === 'function';
  if (!isFunction && (value === null || typeof value !== 'object')) {
    return value;
  }
  if (mocks.has(value)) {
    return mocks.get(value);
  }

  const mock = isFunction ? fn() : Array.isArray(value) ? [] : {};
  mocks.set(value, mock);
  if (Array.isArray(value)) {
    return mock;
  }
  for (const key of getMockableKeys(value)) {
    mock[key] = automock(value[key], fn, mocks);
  }
  if (isFunction && value.prototype) {
    for (const key of getMockableKeys(value.prototype)) {
      mock.prototype[key] = automock(value.prototype[key], fn, mocks);
    }
  }
  return mock;
}

const SKIPPED_KEYS = new Set(['arguments', 'caller', 'constructor', 'length', 'name', 'prototype']);

/**
 * Own and inherited keys, because class methods are not enumerable. As in Jest, a mock does not have the
 * getters, except in an ES module, where Babel exports the values with getters.
 */
function getMockableKeys(value) {
  const keys = new Set();
  for (
    let object = value;
    object && object !== Object.prototype && object !== Function.prototype;
    object = Object.getPrototypeOf(object)
  ) {
    for (const key of Object.getOwnPropertyNames(object)) {
      const isGetter = Object.getOwnPropertyDescriptor(object, key).get !== undefined;
      if (!SKIPPED_KEYS.has(key) && (!isGetter || object.__esModule)) {
        keys.add(key);
      }
    }
  }
  return keys;
}

module.exports = { automock, createMockRegistry };
