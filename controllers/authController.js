const prisma = require("../utils/dbConfig");

// Who is signed in.
//
// This used to pull in loans, seat bookings, cabin bookings, feedback, tickets
// and every notification. Prisma runs one query per relation, and the database
// is a long way away, so that was eight round trips before the page could show
// anything. It now fetches what the dashboard actually reads: the person, their
// open reservations, and a count of unread messages. Loans and messages have
// their own endpoints.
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
        reservations: {
          where: { isActive: true },
          orderBy: { queuePosition: "asc" },
          include: {
            catalog: {
              select: { id: true, title: true, authorName: true, coverImg: true },
            },
          },
        },
        _count: {
          select: {
            notifications: { where: { isRead: false } },
            loans: { where: { status: { in: ["ACTIVE", "OVERDUE"] } } },
          },
        },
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
      rollNo: user.rollNo ? user.rollNo.toString() : null,
      reservations: user.reservations,
      unreadNotifications: user._count.notifications,
      activeLoans: user._count.loans,
    });
  } catch (err) {
    console.error("Error in getCurrentUser:", err);
    return res.status(500).json({ message: "Server error. Please try again." });
  }
}

module.exports = { getCurrentUser };
