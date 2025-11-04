const prisma = require("../utils/dbConfig");

async function validateLoginInput(req, res, next) {
  const { username, email, password } = req.body;

  if (!username && !email) {
    return res
      .status(400)
      .json({ message: "Please provide username or email." });
  }
  if (!password) {
    return res.status(400).json({ message: "Password required." });
  }

  try {
    let user;
    if (username) {
      user = await prisma.users.findUnique({ where: { userName: username } });
    } else if (email) {
      user = await prisma.users.findUnique({ where: { email } });
    }
    if (!user) {
      return res
        .status(404)
        .json({ message: "User not found. Please register." });
    }
    req.user = user; //sending to controlerr
    next();
  } catch (error) {
    console.log(error);
    return res.status(500).send("Server error during login validation.");
  }
}

module.exports = validateLoginInput;
