let readCount = 0;

exports.getReadCount = () => readCount;
Object.defineProperty(exports, 'screen', {
  enumerable: true,
  get: () => {
    readCount += 1;
    return 'home';
  },
});
