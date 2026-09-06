const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const {
  getMyNotifications,
  markRead,
  markAllRead,
} = require("../controllers/notificationsController");

const router = express.Router();
router.use(verifyToken);

router.get("/", getMyNotifications);
router.patch("/read-all", markAllRead);
router.patch("/:notificationId/read", markRead);

module.exports = router;
