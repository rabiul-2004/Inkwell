/**
 * Defence in depth against NoSQL/operator injection.
 *
 * Validation already rejects non-string values on every endpoint. This layer
 * removes keys that look like MongoDB operators (`$where`) or dotted paths so
 * no object ever reaches a query builder with attacker-controlled structure.
 */
const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const clean = (value, depth = 0) => {
  if (depth > 8) return;
  if (Array.isArray(value)) {
    value.forEach((item) => clean(item, depth + 1));
    return;
  }
  if (!isPlainObject(value)) return;

  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor") {
      delete value[key];
      continue;
    }
    clean(value[key], depth + 1);
  }
};

const sanitizeRequest = (req, _res, next) => {
  clean(req.body);
  clean(req.params);
  clean(req.query);
  return next();
};

module.exports = { sanitizeRequest };
