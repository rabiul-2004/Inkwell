const express = require("express");
const { z } = require("zod");
const { requireAuth } = require("../middlewares/auth");
const { validate, objectId } = require("../middlewares/validate");
const controller = require("../controllers/messageController");

const router = express.Router();

router.post(
  "/sendmessage",
  requireAuth,
  validate({
    body: z
      .object({
        chatId: objectId,
        content: z.string().trim().min(1, "Message cannot be empty").max(2000),
        clientId: z.string().max(64).optional(),
      })
      .strict(),
  }),
  controller.sendMessage,
);

router.get(
  "/:chatId",
  requireAuth,
  validate({
    params: z.object({ chatId: objectId }),
    query: z
      .object({
        before: z.string().max(64).optional(),
        limit: z.coerce.number().int().min(1).max(100).default(30),
      })
      .strict(),
  }),
  controller.allMessages,
);

module.exports = router;
