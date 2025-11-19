const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// All student routes require authentication and STUDENT or ADMIN role
router.use(verifyToken);
router.use(authorizeRole("STUDENT", "ADMIN"));

// Example student routes
router.get("/dashboard", (req, res) => {
  return res.status(200).json({
    message: "Student dashboard data",
    user: req.user,
  });
});

router.get("/my-loans", (req, res) => {
  return res.status(200).json({
    message: "List of user's loans",
    user: req.user,
  });
});

module.exports = router;

