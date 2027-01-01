// Many Jest resolvers try one request, and use another request if the first one fails
module.exports = (request, options) => {
  try {
    return options.defaultResolver(`${request}.web`, options);
  } catch {
    return options.defaultResolver(request, options);
  }
};
