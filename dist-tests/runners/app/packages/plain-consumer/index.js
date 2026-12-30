exports.conditionLib = require('condition-lib');
exports.getContext = () => require('condition-lib/context').context;
exports.getNodeFirstEntry = () => require('condition-lib/node-first').entry;
exports.getStorage = () => require('condition-lib/features/storage').storage;
exports.getButton = () => require('platform-plain-lib/Button').button;
exports.getEnvUrl = () => require('@env').API_URL;
