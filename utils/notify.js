// Messages the library sends to a person: a book is ready, a reservation was
// turned down, a book is due back soon.
//
// The schema offers three kinds, so we use them for what they most nearly mean:
//   BOOKING_REMINDER -> anything about a reservation
//   DUE_REMINDER     -> anything about a book you are holding
//   ANNOUNCEMENT     -> general library news
//
// Pass `tx` when you are already inside a transaction so the message is only
// saved if the rest of the work succeeds.

const { tellUser } = require("./realtime");

async function notify(db, { userID, type, message }) {
  const saved = await db.notifications.create({
    data: {
      userID,
      type,
      messagePayload: message,
      scheduledTime: new Date(),
      isRead: false,
    },
  });

  tellUser(userID, "notification:new", saved);
  return saved;
}

const messages = {
  reservationPlaced: (title) =>
    `You reserved "${title}". We will let you know when it is ready to collect.`,

  bookGiven: (title, dueDate) =>
    `You collected "${title}". Please return it by ${dueDate.toDateString()}.`,

  reservationRejected: (title) =>
    `Your reservation for "${title}" was turned down by the library. Please ask at the desk if you need it.`,

  reservationCancelled: (title) => `You cancelled your reservation for "${title}".`,

  bookReadyForYou: (title) =>
    `"${title}" has just come back and is ready for you to collect.`,

  bookReturned: (title, fine) =>
    fine > 0
      ? `You returned "${title}". A late fee of ₹${fine} is due.`
      : `You returned "${title}". Thank you.`,
};

module.exports = { notify, messages };
