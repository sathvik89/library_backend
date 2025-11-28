const prisma = require("../utils/dbConfig");
const bcrypt = require("bcrypt");

function convertBigInt(obj) {
  if (!obj) return obj;

  for (const key in obj) {
    if (typeof obj[key] === "bigint") {
      //since response is not getting sent when its bigint
      obj[key] = obj[key].toString();
    }
  }
  return obj;
}

async function updateUser(req, res) {
  try {
    let { userId } = req.params;
    let body = req.body || {};

    if (!userId || isNaN(Number(userId))) {
      return res.status(400).json({
        success: false,
        message: "Invalid userId.",
      });
    }

    userId = Number(userId);

    let existing = await prisma.users.findUnique({
      where: { userID: userId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const updateData = {};
    let passwordUpdated = false;

    // password change
    if (body.currentPassword && body.password) {
    //   console.log(body.currentPassword, body.password);
      const correct = await bcrypt.compare(
        body.currentPassword,
        existing.passwordHash
      );

      if (!correct) {
        return res.status(401).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }

      const hashed = await bcrypt.hash(body.password, 10);
      updateData.passwordHash = hashed;

      passwordUpdated = true;
    }

    for (const key in body) {
      if (key === "password" || key === "currentPassword") continue;
      if (body[key] !== undefined) {
        updateData[key] = body[key];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided to update.",
      });
    }

    let updatedUser = await prisma.users.update({
      where: { userID: userId },
      data: updateData,
    });

    updatedUser = convertBigInt(updatedUser);

    if (passwordUpdated) {
      return res.status(200).json({
        success: true,
        message: "Password updated successfully.",
        user: updatedUser,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.log(error);

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Email or Username already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update user.",
    });
  }
}

module.exports = { updateUser };
