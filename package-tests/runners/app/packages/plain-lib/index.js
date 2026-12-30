exports.getPlainValue = () => 'actual value';
const circular = require('./circular');
exports.getOtherPlainValue = () => circular.otherValue;
