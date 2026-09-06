const prisma = require("../utils/dbConfig");

// Everything the library has told this person, newest first.
async function getMyNotifications(req, res) {
  try {
    const { limit = 50 } = req.query;

    const notifications = await prisma.notifications.findMany({
      where: { userID: req.user.userID },
      orderBy: { scheduledTime: "desc" },
      take: Math.min(100, Math.max(1, Number(limit) || 50)),
    });

    return res.status(200).json({
      success: true,
      unread: notifications.filter((n) => !n.isRead).length,
      data: notifications,
    });
  } catch (err) {
    console.error("Error loading notifications:", err);
    return res
      .status(500)
      .json({ success: false, message: "Could not load your messages." });
  }
}

// Mark one as read. You can only touch your own.
async function markRead(req, res) {
  try {
    const notificationID = Number(req.params.notificationId);
    if (!notificationID || isNaN(notificationID)) {
      return res.status(400).json({ success: false, message: "Invalid message id." });
    }

    const updated = await prisma.notifications.updateMany({
      where: { notificationID, userID: req.user.userID },
      data: { isRead: true },
    });

    if (updated.count === 0) {
      return res.status(404).json({ success: false, message: "Message not found." });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error("Error marking message read:", err);
    return res.status(500).json({ success: false, message: "Could not update the message." });
  }
}

async function markAllRead(req, res) {
  try {
    const updated = await prisma.notifications.updateMany({
      where: { userID: req.user.userID, isRead: false },
      data: { isRead: true },
    });
    return res.status(200).json({ success: true, marked: updated.count });
  } catch (err) {
    console.error("Error marking messages read:", err);
    return res.status(500).json({ success: false, message: "Could not update your messages." });
  }
}

module.exports = { getMyNotifications, markRead, markAllRead };
