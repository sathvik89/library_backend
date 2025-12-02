const prisma = require("../utils/dbConfig");

async function getCurrentUser(req, res) {
  try {
    const { userID } = req.user;

    const user = await prisma.users.findUnique({
      where: { userID },
      include: {
        loans: {
          orderBy: { issueDate: "desc" },
          include: {
            bookCopy: {
              include: {
                catalog: true,
              },
            },
          },
        },
        reservations: {
          orderBy: { reservationID: "desc" },
          include: {
            catalog: true,
          },
        },
        seatBookings: {
          orderBy: { startTime: "desc" },
          include: {
            seat: true,
          },
        },
        cabinBookings: {
          orderBy: { startTime: "desc" },
          include: {
            cabin: true,
          },
        },
        userFeedback: true,
        helpTickets: true,
        notifications: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (user.rollNo) user.rollNo = user.rollNo.toString();

    return res.status(200).json({
      userID: user.userID,
      userName: user.userName,
      email: user.email,
      role: user.role,
      phone: user.phone,
      rollNo: user.rollNo,
      loans: user.loans,
      reservations: user.reservations,
      seatBookings: user.seatBookings,
      cabinBookings: user.cabinBookings,
      userFeedback: user.userFeedback,
      helpTickets: user.helpTickets,
      notifications: user.notifications,
    });
  } catch (err) {
    console.error("Error in getCurrentUser:", err);
    return res.status(500).json({ message: "Server error. Please try again." });
  }
}

module.exports = { getCurrentUser };
