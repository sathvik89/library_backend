const dotenv = require("dotenv");
dotenv.config();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

async function loginUser(req, res) {
  try {
    const { password } = req.body;
    const user = req.user;

    const passwordString = String(password);
    const valid = await bcrypt.compare(passwordString, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ message: "Incorrect password." });
    }

    const token = jwt.sign(
      { userID: user.userID, role: user.role, userName: user.userName },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      message: `Login successful! Welcome ${user.userName}`,
      token,
      username:user.userName,
      userID: user.userID,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    console.log(err);
    return res.status(500).send("Login error. Please try again.");
  }
}

module.exports = { loginUser };
