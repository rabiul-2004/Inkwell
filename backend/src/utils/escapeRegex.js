/**
 * Escapes user input before it is placed inside a MongoDB `$regex`.
 * This prevents regex injection and catastrophic backtracking (ReDoS).
 */
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { escapeRegex };
