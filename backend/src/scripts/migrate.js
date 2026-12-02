/**
 * One-time data migration for the Phase 1 security revamp.
 *
 * Run this once against a database before deploying the new server:
 *   npm run migrate
 *
 * What it does:
 *   1. Lowercases existing user emails (skips collisions and reports them).
 *   2. Merges duplicate direct chats and moves their messages to the keeper.
 *   3. Adds the stable `directKey` used by the new unique index.
 *   4. Builds all model indexes.
 *   5. Invalidates every existing login session once.
 *
 * It is idempotent: running it twice is safe.
 */
require("dotenv").config();

const { connectDb, disconnectDb } = require("../lib/db");
const { ensureIndexes } = require("../lib/indexes");
const logger = require("../lib/logger");
const User = require("../models/User");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const RefreshToken = require("../models/RefreshToken");
const { directKeyFor } = require("../services/chatService");

const normalizeEmails = async () => {
  const users = await User.find({}).select("email");
  let updated = 0;
  const collisions = [];

  for (const user of users) {
    const normalized = user.email.toLowerCase();
    if (normalized === user.email) continue;

    const clash = await User.findOne({ email: normalized, _id: { $ne: user._id } });
    if (clash) {
      collisions.push(user.email);
      continue;
    }
    await User.updateOne({ _id: user._id }, { email: normalized });
    updated += 1;
  }

  return { updated, collisions };
};

const mergeDuplicateDirectChats = async () => {
  const directChats = await Chat.find({ isGroupChat: false }).select(
    "users latestMessage updatedAt createdAt",
  );

  const groups = new Map();
  for (const chat of directChats) {
    if (chat.users.length !== 2) continue;
    const key = directKeyFor(chat.users[0], chat.users[1]);
    const list = groups.get(key) || [];
    list.push(chat);
    groups.set(key, list);
  }

  let merged = 0;
  let keyed = 0;

  for (const [key, chats] of groups) {
    const keeper = chats
      .slice()
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];

    for (const chat of chats) {
      if (chat._id.equals(keeper._id)) continue;
      await Message.updateMany({ chat: chat._id }, { $set: { chat: keeper._id } });
      await Chat.deleteOne({ _id: chat._id });
      merged += 1;
    }

    if (!keeper.directKey) {
      await Chat.updateOne({ _id: keeper._id }, { $set: { directKey: key } });
    }
    keyed += 1;
  }

  return { groups: groups.size, merged, keyed };
};

const invalidateSessions = async () => {
  const users = await User.updateMany({}, { $inc: { tokenVersion: 1 } });
  const tokens = await RefreshToken.updateMany(
    { revokedAt: null },
    { revokedAt: new Date() },
  );
  return { users: users.modifiedCount, refreshTokens: tokens.modifiedCount };
};

const run = async () => {
  await connectDb();

  logger.info("Normalising user emails");
  const emails = await normalizeEmails();
  if (emails.collisions.length) {
    logger.warn(
      { collisions: emails.collisions },
      "Some emails could not be lowercased because another account already uses that address. Resolve these manually.",
    );
  }

  logger.info("Merging duplicate direct chats");
  const chats = await mergeDuplicateDirectChats();

  logger.info("Building indexes");
  await ensureIndexes({ strict: true });

  logger.info("Invalidating existing sessions");
  const sessions = await invalidateSessions();

  logger.info(
    {
      emailsUpdated: emails.updated,
      emailCollisions: emails.collisions.length,
      directChatGroups: chats.groups,
      duplicateChatsMerged: chats.merged,
      sessionsInvalidated: sessions.users,
      refreshTokensRevoked: sessions.refreshTokens,
    },
    "Migration complete",
  );

  await disconnectDb();
};

run().catch(async (error) => {
  logger.fatal({ err: error }, "Migration failed");
  await disconnectDb().catch(() => {});
  process.exit(1);
});
