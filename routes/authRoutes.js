const express = require("express");
const { registerUser } = require("../controllers/registerController");
const { loginUser } = require("../controllers/loginController");
const validateRegisterInput = require("../middleware/validateRegisterInput");
const validateLoginInput = require("../middleware/validateLoginInput");

const router = express.Router();

router.post("/register", validateRegisterInput, registerUser);
router.post("/login", validateLoginInput, loginUser);

module.exports = router;
