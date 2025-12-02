const prisma = require("../utils/dbConfig");
const bcrypt = require("bcrypt");

//helper to convert int to string before sending the response to frontend
function convertBigInt(obj) {
  if (!obj) return obj;
  if (Array.isArray(obj)) return obj.map(convertBigInt);
  for (const key in obj) {
    if (typeof obj[key] === "bigint") {
      obj[key] = obj[key].toString();
    } else if (typeof obj[key] === "object" && obj[key] !== null) {
      convertBigInt(obj[key]);
    }
  }
  return obj;
}
const SORT_FIELD_ALIASES = {
  username: "userName",
  email: "email",
  role: "role",
  userName: "userName",
};

function buildOrder(sortBy = "") {
  if (!sortBy || typeof sortBy !== "string") return undefined;
  const token = sortBy.trim();
  const parts = token
    .split(",")
    .map((i) => i.trim())
    .filter(Boolean);
  const order = [];
  for (const p of parts) {
    const [rawField, rawDir] = p.split("_").map((x) => x.trim());
    const dir = (rawDir || "asc").toLowerCase();
    if (dir !== "asc" && dir !== "desc") continue;
    const mapped = SORT_FIELD_ALIASES[rawField];
    if (!mapped) continue;
    order.push({ [mapped]: dir });
  }
  if (order.length === 0) return undefined;
  return order.length === 1 ? order[0] : order;
}

async function getAllUsers(req, res) {
  try {
    const { page = 1, limit = 10, search = "", role, sortBy } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));

    const where = {};
    const q = (search || "").trim();
    if (q) {
      where.OR = [
        { userName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ];
    }
    if (role) {
      where.role = role;
    }

    const orderBy = buildOrder(sortBy);
    const total = await prisma.users.count({ where });

    const users = await prisma.users.findMany({
      where,
      orderBy,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      select: {
        userID: true,
        userName: true,
        email: true,
        phone: true,
        rollNo: true,
        role: true,
      },
    });

    convertBigInt(users);

    return res.status(200).json({
      success: true,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
      data: users,
    });
  } catch (err) {
    console.error("Error in getAllUsers:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users. Please try again later.",
    });
  }
}

async function getUserById(req, res) {
  try {
    const id = Number(req.params.userId);
    if (isNaN(id) || id <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid user ID." });
    }

    const user = await prisma.users.findUnique({
      where: { userID: id },
      select: {
        userID: true,
        userName: true,
        email: true,
        phone: true,
        rollNo: true,
        role: true,
        loans: {
          take: 50,
          include: {
            bookCopy: {
              include: {
                catalog: {
                  select: { id: true, title: true, authorName: true },
                },
              },
            },
          },
        },
        reservations: {
          take: 50,
          include: {
            catalog: { select: { id: true, title: true, authorName: true } },
          },
        },
        seatBookings: { take: 50 },
        cabinBookings: { take: 50 },
      },
    });

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }

    convertBigInt(user);
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    console.error("Error in getUserById:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user details. Please try again.",
    });
  }
}

async function updateUser(req, res) {
  try {
    let { userId } = req.params;
    const body = req.body || {};

    if (!userId || isNaN(Number(userId))) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userId." });
    }

    userId = Number(userId);

    const existing = await prisma.users.findUnique({
      where: { userID: userId },
    });

    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }
    const updateData = {};
    if (body.userName && body.userName !== existing.userName) {
      const conflict = await prisma.users.findFirst({
        where: { userName: { equals: body.userName, mode: "insensitive" } },
      });
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: "Username already exists. Pick a different one.",
        });
      }
      updateData.userName = body.userName;
    }

    if (body.phone !== undefined) updateData.phone = body.phone;
    if (body.rollNo !== undefined && body.rollNo !== null) {
      try {
        updateData.rollNo = BigInt(body.rollNo);
      } catch {
        updateData.rollNo = Number(body.rollNo);
      }
    } else if (body.rollNo === null) {
      updateData.rollNo = null;
    }

    // role (only if provided)
    if (body.role !== undefined) updateData.role = body.role;
    if (body.email && body.email !== existing.email) {
      // ignore changes to email
      console.warn("Email change attempted but ignored by updateUser.");
    }

    // Password change: only owner can change their password by providing currentPassword
    let passwordUpdated = false;
    if (body.currentPassword && body.password) {
      // only allow if requester is the same user (owner)
      if (!req.user || req.user.userID !== userId) {
        return res.status(403).json({
          success: false,
          message: "Password can only be changed by the account owner.",
        });
      }

      const correct = await bcrypt.compare(
        body.currentPassword,
        existing.passwordHash
      );
      if (!correct) {
        return res
          .status(401)
          .json({ success: false, message: "Current password is incorrect." });
      }
      const hashed = await bcrypt.hash(body.password, 10);
      updateData.passwordHash = hashed;
      passwordUpdated = true;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided to update.",
      });
    }

    const updatedUser = await prisma.users.update({
      where: { userID: userId },
      data: updateData,
      select: {
        userID: true,
        userName: true,
        email: true,
        phone: true,
        rollNo: true,
        role: true,
      },
    });

    convertBigInt(updatedUser);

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
    console.error("Error in updateUser:", error);
    if (error.code === "P2002") {
      return res
        .status(409)
        .json({ success: false, message: "Username already exists." });
    }
    return res
      .status(500)
      .json({ success: false, message: "Failed to update user." });
  }
}

async function deleteUser(req, res) {
  try {
    let { userId } = req.params;
    if (!userId || isNaN(Number(userId))) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userId." });
    }
    userId = Number(userId);

    const existing = await prisma.users.findUnique({
      where: { userID: userId },
    });
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "User not found." });
    }
    //delte all the relations fist
    await prisma.loans.deleteMany({ where: { userID: userId } });
    await prisma.reservations.deleteMany({ where: { userID: userId } });
    await prisma.seatBookings.deleteMany({ where: { userID: userId } });
    await prisma.cabinBookings.deleteMany({ where: { userID: userId } });
    await prisma.userFeedback.deleteMany({ where: { userID: userId } });
    await prisma.helpTickets.deleteMany({ where: { userID: userId } });
    await prisma.notifications.deleteMany({ where: { userID: userId } });

    const deleted = await prisma.users.delete({ where: { userID: userId } });

    return res.status(200).json({
      success: true,
      message: `User "${deleted.userName}" (ID: ${deleted.userID}) deleted successfully.`,
      data: convertBigInt(deleted),
    });
  } catch (err) {
    console.error("Error in deleteUser:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user. Please try again.",
    });
  }
}

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
};
