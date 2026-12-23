module.exports = function (api) {
  const isTest = api.env('test');
  return {
    presets: ['babel-preset-expo'],
    plugins: isTest ? [transformImportMetaUrl] : [],
  };
};

// MSW 3 is ESM-only and reads `import.meta.url`, which does not exist in the CommonJS code that
// Jest runs.
function transformImportMetaUrl({ template }) {
  const fileUrl = template.expression(`require('url').pathToFileURL(__filename).href`);
  return {
    visitor: {
      MemberExpression(path) {
        const { object, property } = path.node;
        if (object.type === 'MetaProperty' && property.name === 'url') {
          path.replaceWith(fileUrl());
        }
      },
    },
  };
}
