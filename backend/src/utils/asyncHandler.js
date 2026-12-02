/**
 * Wraps an async Express handler so rejected promises reach the error
 * middleware. Express 5 does this automatically, but keeping the wrapper makes
 * the intent explicit and protects any handler invoked from another helper.
 */
const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

module.exports = asyncHandler;
