const dotenv = require("dotenv");
dotenv.config();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

async function loginUser(req, res) {
  try {
    const { password } = req.body;
    const user = req.user; //from middleware

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return res.status(400).json({ message: "Incorrect password." });
    }

    const token = jwt.sign(
      { userID: user.userID, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      message: `Login successful! Welcome ${user.userName}`,
      token,
      userID: user.userID,
      email: user.email,
      role: user.role,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send("Login error. Please try again.");
  }
}

module.exports = { loginUser };
