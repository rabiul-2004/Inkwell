const express = require("express");
const { z } = require("zod");
const { requireAuth } = require("../middlewares/auth");
const { validate, objectId } = require("../middlewares/validate");
const { searchLimiter } = require("../middlewares/rateLimit");
const controller = require("../controllers/userController");
const authController = require("../controllers/authController");
const authRoutes = require("./authRoutes");

const router = express.Router();

const searchQuery = z
  .object({
    search: z.string().trim().max(80).default(""),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

router.get(
  "/getuser",
  requireAuth,
  searchLimiter,
  validate({ query: searchQuery }),
  controller.search,
);

router.get(
  "/status/:userId",
  requireAuth,
  validate({ params: z.object({ userId: objectId }) }),
  controller.status,
);

// Legacy aliases kept so an older client keeps working during the revamp.
router.use("/", authRoutes);

module.exports = router;
