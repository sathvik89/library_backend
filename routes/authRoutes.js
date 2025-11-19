const express = require("express");
const { registerUser } = require("../controllers/registerController");
const { loginUser } = require("../controllers/loginController");
const { getCurrentUser } = require("../controllers/authController");
const validateRegisterInput = require("../middleware/validateRegisterInput");
const validateLoginInput = require("../middleware/validateLoginInput");
const verifyToken = require("../middleware/verifyToken");

const router = express.Router();

router.post("/register", validateRegisterInput, registerUser);
router.post("/login", validateLoginInput, loginUser);
router.get("/me", verifyToken, getCurrentUser);

module.exports = router;
