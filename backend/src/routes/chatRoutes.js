const express = require("express");
const { z } = require("zod");
const { requireAuth } = require("../middlewares/auth");
const { validate, objectId } = require("../middlewares/validate");
const controller = require("../controllers/chatController");

const router = express.Router();

const idBody = (shape) => z.object(shape).strict();

const groupMembers = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  },
  z.array(objectId).min(2, "Select at least two members").max(49),
);

router.post(
  "/accesschat",
  requireAuth,
  validate({ body: idBody({ userId: objectId }) }),
  controller.accessChat,
);

router.get(
  "/fetchallchats",
  requireAuth,
  validate({
    query: z
      .object({ limit: z.coerce.number().int().min(1).max(100).default(100) })
      .strict(),
  }),
  controller.fetchAllChats,
);

router.post(
  "/creategroupchat",
  requireAuth,
  validate({
    body: idBody({
      chatName: z.string().trim().min(2, "Group name is too short").max(80),
      groupMembers,
    }),
  }),
  controller.createGroupChat,
);

router.put(
  "/renamegroupchat",
  requireAuth,
  validate({
    body: idBody({
      chatId: objectId,
      chatName: z.string().trim().min(2, "Group name is too short").max(80),
    }),
  }),
  controller.renameGroup,
);

router.put(
  "/addtogroup",
  requireAuth,
  validate({ body: idBody({ chatId: objectId, userId: objectId }) }),
  controller.addToGroup,
);

router.put(
  "/removefromgroup",
  requireAuth,
  validate({ body: idBody({ chatId: objectId, userId: objectId }) }),
  controller.removeFromGroup,
);

router.put(
  "/transferadmin",
  requireAuth,
  validate({ body: idBody({ chatId: objectId, userId: objectId }) }),
  controller.transferAdmin,
);

router.put(
  "/markasread",
  requireAuth,
  validate({ body: idBody({ chatId: objectId }) }),
  controller.markAsRead,
);

module.exports = router;
