const bcrypt = require("bcrypt");
const prisma = require("../utils/dbConfig");

async function registerUser(req, res) {
  console.log("IN controller");
  try {
    const { username, email, password, phone, rollNo, role } = req.body;

    let existingUser = await prisma.users.findUnique({
      where: { userName: username },
    });
    let existingEmail = await prisma.users.findUnique({ where: { email } });

    if (existingUser) {
      return res.status(409).json({ message: "Username is already taken." });
    }
    if (existingEmail) {
      return res.status(409).json({ message: "Email is already registered." });
    }
    const hash = await bcrypt.hash(password, 10);
    const newUser = await prisma.users.create({
      data: {
        userName: username,
        email,
        passwordHash: hash,
        phone,
        rollNo,
        role: role,
      },
    });
    console.log(newUser);
    return res.status(201).json({
      message: `Success! User "${newUser.userName}" registered.`,
      userID: newUser.userID,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

module.exports = { registerUser };
