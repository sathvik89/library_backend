const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");

const router = express.Router();

// All librarian routes require authentication and LIBRARIAN or ADMIN role
router.use(verifyToken);
router.use(authorizeRole("LIBRARIAN", "ADMIN"));

// Example librarian routes
router.get("/dashboard", (req, res) => {
  return res.status(200).json({
    message: "Librarian dashboard data",
    user: req.user,
  });
});

router.get("/reservations", (req, res) => {
  return res.status(200).json({
    message: "List of all reservations",
    user: req.user,
  });
});

module.exports = router;

