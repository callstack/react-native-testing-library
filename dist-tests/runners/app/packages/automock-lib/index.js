exports.version = 1;
exports.getAutomockValue = () => 'actual value';
Object.defineProperty(exports, 'nativeValue', {
  enumerable: true,
  get() {
    throw new Error('Native module is missing');
  },
});
