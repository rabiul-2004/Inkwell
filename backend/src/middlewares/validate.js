const { z } = require("zod");
const AppError = require("../utils/AppError");

const objectId = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid id");

const email = z.string().trim().toLowerCase().email().max(254);
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

const pagination = {
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: z.string().trim().max(64).optional(),
};

/**
 * Replaces req[part] with the parsed value. Rejecting unknown keys keeps
 * clients from smuggling MongoDB operators (e.g. { email: { $ne: null } }).
 */
const validate = (schemas) => (req, _res, next) => {
  try {
    for (const part of ["body", "query", "params"]) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }));
        throw new AppError(422, "Validation failed", "VALIDATION_ERROR", details);
      }
      // In Express 5 req.query is a getter; mutate it instead of replacing it.
      if (part === "query") {
        for (const key of Object.keys(req.query)) delete req.query[key];
        Object.assign(req.query, result.data);
      } else {
        req[part] = result.data;
      }
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = { validate, objectId, email, password, pagination };
