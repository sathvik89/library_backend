// routes/userRoutes.js
const express = require("express");
const verifyToken = require("../middleware/verifyToken");
const authorizeRole = require("../middleware/authorizeRole");
const { updateUser } = require("../controllers/userController");

const router = express.Router();

router.use(verifyToken);

router.use(authorizeRole("ADMIN", "STUDENT"));

router.patch("/update/:userId", updateUser);

module.exports = router;
