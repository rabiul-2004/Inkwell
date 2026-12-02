const mongoose = require("mongoose");
const { MulterError } = require("multer");
const { ZodError } = require("zod");
const AppError = require("../utils/AppError");
const logger = require("../lib/logger");
const { config } = require("../config/env");

const notFound = (req, _res, next) => {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`, "NOT_FOUND"));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, _next) => {
  let status = 500;
  let message = "Something went wrong";
  let code = "INTERNAL_ERROR";
  let details;

  if (error instanceof AppError) {
    status = error.statusCode;
    message = error.message;
    code = error.code;
    details = error.details;
  } else if (error instanceof ZodError) {
    status = 422;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (error instanceof mongoose.Error.ValidationError) {
    status = 422;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = Object.values(error.errors).map((item) => ({
      path: item.path,
      message: item.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    status = 400;
    code = "INVALID_ID";
    message = "Invalid identifier";
  } else if (error?.code === 11000) {
    status = 409;
    code = "DUPLICATE";
    message = "That resource already exists";
  } else if (error instanceof MulterError) {
    status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = "UPLOAD_ERROR";
    message = error.message;
  } else if (error?.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request body is too large";
  } else if (error?.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Request body is not valid JSON";
  } else if (error?.type === "unauthorized") {
    status = 401;
    code = "AUTH_REQUIRED";
    message = "Authentication required";
  }

  if (status >= 500) {
    logger.error({ err: error, path: req.originalUrl, method: req.method }, "Unhandled error");
    // Never leak stack traces or database internals to clients.
    if (!config.isProduction && error?.message) {
      details = { cause: error.message };
    }
  }

  const payload = {
    success: false,
    message,
    error: { code, message, ...(details ? { details } : {}) },
  };

  return res.status(status).json(payload);
};

module.exports = { notFound, errorHandler };
