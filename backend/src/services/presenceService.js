/**
 * Tracks every live socket per user. A user is only offline when their last
 * socket disconnects, which fixes the multi-tab presence bug.
 */
const socketsByUser = new Map();

const add = (userId, socketId) => {
  const id = userId.toString();
  const set = socketsByUser.get(id) || new Set();
  const wasOffline = set.size === 0;
  set.add(socketId);
  socketsByUser.set(id, set);
  return { firstConnection: wasOffline };
};

const remove = (userId, socketId) => {
  const id = userId.toString();
  const set = socketsByUser.get(id);
  if (!set) return { lastConnection: false };
  set.delete(socketId);
  if (set.size === 0) {
    socketsByUser.delete(id);
    return { lastConnection: true };
  }
  return { lastConnection: false };
};

const isOnline = (userId) => socketsByUser.has(userId.toString());

const onlineUserIds = () => [...socketsByUser.keys()];

module.exports = { add, remove, isOnline, onlineUserIds };
