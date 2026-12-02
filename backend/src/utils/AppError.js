/**
 * An error that is safe to show to API clients.
 *
 * Any other thrown error is treated as a bug and gets a generic 500 response.
 */
class AppError extends Error {
  constructor(statusCode, message, code = "ERROR", details) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.expected = true;
  }
}

module.exports = AppError;
