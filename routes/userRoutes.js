const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require("../controllers/userController");

const router = express.Router();
router.use(verifyToken);

router.get("/", authorizeRole("ADMIN"), getAllUsers);
router.get("/:userId", authorizeRole("ADMIN"), getUserById);
router.delete("/delete/:userId", authorizeRole("ADMIN"), deleteUser);
router.patch(
  "/update/:userId",
  authorizeRole("ADMIN", "STUDENT", "LIBRARIAN"),
  updateUser
);

module.exports = router;
