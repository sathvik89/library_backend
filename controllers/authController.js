const prisma = require("../utils/dbConfig");

async function getCurrentUser(req, res) {
  try {
    const { userID } = req.user;

    const user = await prisma.users.findUnique({
      where: { userID },
      select: {
        userID: true,
        userName: true,
        email: true,
        role: true,
        phone: true,
        rollNo: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.status(200).json({
      userID: user.userID,
      userName: user.userName,
      email: user.email,
      role: user.role,
      phone: user.phone,
      rollNo: user.rollNo.toString(),
      role: user.role,
    });
  } catch (err) {
    console.error("Error in getCurrentUser:", err);
    return res.status(500).json({ message: "Server error. Please try again." });
  }
}

module.exports = { getCurrentUser };
