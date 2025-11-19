const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// All admin routes require authentication and ADMIN role
router.use(verifyToken);
router.use(authorizeRole("ADMIN"));

// Example admin routes
router.get("/dashboard", (req, res) => {
  return res.status(200).json({
    message: "Admin dashboard data",
    user: req.user,
  });
});

router.get("/users", (req, res) => {
  return res.status(200).json({
    message: "List of all users",
    user: req.user,
  });
});

module.exports = router;

