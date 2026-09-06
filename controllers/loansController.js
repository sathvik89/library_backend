const prisma = require("../utils/dbConfig");
const {
  LOAN_DAYS,
  RENEW_DAYS,
  MAX_BOOKS_AT_ONCE,
  daysLate,
  fineFor,
  withLiveStatus,
  addDays,
  recomputeAvailability,
} = require("../utils/circulation");
const { notify, messages } = require("../utils/notify");

// The database is hosted far away, so these steps need longer than Prisma's
// 5 second default before it gives up.
const TX_OPTS = { timeout: 20000, maxWait: 10000 };

const loanInclude = {
  user: { select: { userID: true, userName: true, email: true, rollNo: true } },
  bookCopy: {
    include: {
      catalog: {
        select: { id: true, title: true, authorName: true, coverImg: true },
      },
    },
  },
};

// rollNo is a BigInt, which JSON cannot handle on its own.
function toJson(loan) {
  if (!loan) return loan;
  if (loan.user?.rollNo !== undefined && loan.user.rollNo !== null) {
    loan.user = { ...loan.user, rollNo: loan.user.rollNo.toString() };
  }
  return loan;
}

// Give a book to someone. The librarian scans or types the copy's barcode.
async function issueLoan(req, res) {
  try {
    const { userID, bookCopyID, barcode } = req.body || {};

    const borrowerId = Number(userID);
    if (!borrowerId || isNaN(borrowerId)) {
      return res.status(400).json({ success: false, message: "A valid userID is required." });
    }
    if (!bookCopyID && !barcode) {
      return res
        .status(400)
        .json({ success: false, message: "Provide a barcode or a bookCopyID." });
    }

    const result = await prisma.$transaction(async (tx) => {
      const borrower = await tx.users.findUnique({ where: { userID: borrowerId } });
      if (!borrower) return { error: { code: 404, message: "That member does not exist." } };

      const copy = await tx.bookCopies.findFirst({
        where: bookCopyID ? { bookCopyID: Number(bookCopyID) } : { barcode: String(barcode) },
        include: { catalog: true },
      });
      if (!copy) {
        return {
          error: { code: 404, message: "No copy found with that barcode." },
        };
      }
      if (copy.status !== "AVAILABLE") {
        return {
          error: {
            code: 409,
            message: `That copy is marked ${copy.status} and cannot be issued.`,
          },
        };
      }

      // Stops one person taking the whole shelf.
      const activeCount = await tx.loans.count({
        where: { userID: borrowerId, status: { in: ["ACTIVE", "OVERDUE"] } },
      });
      if (activeCount >= MAX_BOOKS_AT_ONCE) {
        return {
          error: {
            code: 409,
            message: `Member already has ${activeCount} books out (limit ${MAX_BOOKS_AT_ONCE}). Take one back first.`,
          },
        };
      }

      // Books reserved by other people are not free to hand out.
      const holds = await tx.reservations.findMany({
        where: { bookID: copy.catalogId, isActive: true },
        orderBy: { queuePosition: "asc" },
      });
      const ownHold = holds.find((h) => h.userID === borrowerId);
      if (!ownHold && holds.length > 0) {
        const freeCopies = await tx.bookCopies.count({
          where: { catalogId: copy.catalogId, status: "AVAILABLE" },
        });
        if (freeCopies <= holds.length) {
          return {
            error: {
              code: 409,
              message: `Every free copy of "${copy.catalog.title}" is reserved for someone else.`,
            },
          };
        }
      }

      const issueDate = new Date();
      const dueDate = addDays(issueDate, LOAN_DAYS);

      const loan = await tx.loans.create({
        data: {
          userID: borrowerId,
          bookCopyID: copy.bookCopyID,
          issueDate,
          dueDate,
          status: "ACTIVE",
          fine: 0,
        },
        include: loanInclude,
      });

      await tx.bookCopies.update({
        where: { bookCopyID: copy.bookCopyID },
        data: { status: "LOANED" },
      });

      // Their reservation has turned into a real loan.
      if (ownHold) {
        await tx.reservations.update({
          where: { reservationID: ownHold.reservationID },
          data: { status: "FULFILLED", isActive: false },
        });
      }

      await notify(tx, {
        userID: borrowerId,
        type: "DUE_REMINDER",
        message: messages.bookGiven(copy.catalog.title, dueDate),
      });

      await recomputeAvailability(tx, copy.catalogId);

      return { loan, fulfilledReservation: Boolean(ownHold) };
    }, TX_OPTS);

    if (result.error) {
      return res.status(result.error.code).json({ success: false, message: result.error.message });
    }

    return res.status(201).json({
      success: true,
      message: `"${result.loan.bookCopy.catalog.title}" issued to ${result.loan.user.userName}. Due ${result.loan.dueDate.toDateString()}.`,
      fulfilledReservation: result.fulfilledReservation,
      data: toJson(result.loan),
    });
  } catch (err) {
    console.error("Error issuing loan:", err);
    return res.status(500).json({ success: false, message: "Could not issue the book." });
  }
}

// Take a book back. The fine is worked out here and written down.
async function returnLoan(req, res) {
  try {
    const loanID = Number(req.params.loanId);
    if (!loanID || isNaN(loanID)) {
      return res.status(400).json({ success: false, message: "Invalid loan id." });
    }

    const result = await prisma.$transaction(async (tx) => {
      const loan = await tx.loans.findUnique({
        where: { loanID },
        include: { bookCopy: { include: { catalog: true } } },
      });
      if (!loan) return { error: { code: 404, message: "Loan not found." } };
      if (loan.status === "RETURNED") {
        return { error: { code: 409, message: "That loan was already returned." } };
      }

      const returnedOn = new Date();
      const late = daysLate(loan.dueDate, returnedOn);
      const fine = fineFor(loan.dueDate, returnedOn);

      const updated = await tx.loans.update({
        where: { loanID },
        data: { status: "RETURNED", fine },
        include: loanInclude,
      });

      // Damaged and lost copies are handled at the desk, not here.
      if (loan.bookCopy.status === "LOANED") {
        await tx.bookCopies.update({
          where: { bookCopyID: loan.bookCopyID },
          data: { status: "AVAILABLE" },
        });
      }

      // Tell the librarian who is next in line for this book.
      const nextInQueue = await tx.reservations.findFirst({
        where: { bookID: loan.bookCopy.catalogId, isActive: true },
        orderBy: { queuePosition: "asc" },
        include: { user: { select: { userID: true, userName: true } } },
      });

      await notify(tx, {
        userID: loan.userID,
        type: "DUE_REMINDER",
        message: messages.bookReturned(loan.bookCopy.catalog.title, fine),
      });

      // The next person waiting can now come and collect it.
      if (nextInQueue) {
        await notify(tx, {
          userID: nextInQueue.userID,
          type: "BOOKING_REMINDER",
          message: messages.bookReadyForYou(loan.bookCopy.catalog.title),
        });
      }

      await recomputeAvailability(tx, loan.bookCopy.catalogId);

      return { loan: updated, late, fine, nextInQueue };
    }, TX_OPTS);

    if (result.error) {
      return res.status(result.error.code).json({ success: false, message: result.error.message });
    }

    const title = result.loan.bookCopy.catalog.title;
    let message = `"${title}" returned.`;
    if (result.late > 0) {
      message += ` ${result.late} day${result.late === 1 ? "" : "s"} late — fine ₹${result.fine}.`;
    }
    if (result.nextInQueue) {
      message += ` Reserved next by ${result.nextInQueue.user.userName}.`;
    }

    return res.status(200).json({
      success: true,
      message,
      daysLate: result.late,
      fine: result.fine,
      nextInQueue: result.nextInQueue
        ? { userName: result.nextInQueue.user.userName, queuePosition: result.nextInQueue.queuePosition }
        : null,
      data: toJson(result.loan),
    });
  } catch (err) {
    console.error("Error returning loan:", err);
    return res.status(500).json({ success: false, message: "Could not return the book." });
  }
}

// Keep a book longer. Only allowed when nobody else is waiting for it.
async function renewLoan(req, res) {
  try {
    const loanID = Number(req.params.loanId);
    if (!loanID || isNaN(loanID)) {
      return res.status(400).json({ success: false, message: "Invalid loan id." });
    }

    const result = await prisma.$transaction(async (tx) => {
      const loan = await tx.loans.findUnique({
        where: { loanID },
        include: { bookCopy: { include: { catalog: true } } },
      });
      if (!loan) return { error: { code: 404, message: "Loan not found." } };

      // You can renew your own; librarians can renew anyone's.
      const isOwner = req.user.userID === loan.userID;
      const isStaff = req.user.role === "LIBRARIAN" || req.user.role === "ADMIN";
      if (!isOwner && !isStaff) {
        return { error: { code: 403, message: "You can only renew your own loans." } };
      }
      if (loan.status === "RETURNED") {
        return { error: { code: 409, message: "That book has already been returned." } };
      }
      if (daysLate(loan.dueDate) > 0) {
        return {
          error: { code: 409, message: "Overdue books cannot be renewed. Return it at the desk." },
        };
      }

      const waiting = await tx.reservations.count({
        where: { bookID: loan.bookCopy.catalogId, isActive: true },
      });
      if (waiting > 0) {
        return {
          error: {
            code: 409,
            message: `${waiting} member${waiting === 1 ? " is" : "s are"} waiting for this title, so it cannot be renewed.`,
          },
        };
      }

      const updated = await tx.loans.update({
        where: { loanID },
        data: { dueDate: addDays(loan.dueDate, RENEW_DAYS), status: "ACTIVE" },
        include: loanInclude,
      });

      return { loan: updated };
    }, TX_OPTS);

    if (result.error) {
      return res.status(result.error.code).json({ success: false, message: result.error.message });
    }

    return res.status(200).json({
      success: true,
      message: `Renewed. Now due ${result.loan.dueDate.toDateString()}.`,
      data: toJson(result.loan),
    });
  } catch (err) {
    console.error("Error renewing loan:", err);
    return res.status(500).json({ success: false, message: "Could not renew the loan." });
  }
}

// Everything the signed-in person has borrowed, past and present.
async function getMyLoans(req, res) {
  try {
    const stored = await prisma.loans.findMany({
      where: { userID: req.user.userID },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      include: loanInclude,
    });

    const loans = stored.map((loan) => withLiveStatus(loan));
    const out = loans.filter((l) => l.status !== "RETURNED");

    return res.status(200).json({
      success: true,
      summary: {
        active: out.length,
        overdue: out.filter((l) => l.status === "OVERDUE").length,
        outstandingFine: out.reduce((sum, l) => sum + l.fine, 0),
        limit: MAX_BOOKS_AT_ONCE,
      },
      data: loans.map(toJson),
    });
  } catch (err) {
    console.error("Error fetching loans:", err);
    return res.status(500).json({ success: false, message: "Could not load your loans." });
  }
}

// The desk view: every loan, searchable and paged.
async function getAllLoans(req, res) {
  try {
    const { page = 1, limit = 10, status, search = "", userID } = req.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));

    const where = {};
    if (userID) where.userID = Number(userID);

    // Being late is a fact about the due date, so filter on that rather than on
    // the status column, which is only as fresh as the last nightly check.
    const now = new Date();
    if (status === "RETURNED") {
      where.status = "RETURNED";
    } else if (status === "OVERDUE") {
      where.status = { in: ["ACTIVE", "OVERDUE"] };
      where.dueDate = { lt: now };
    } else if (status === "ACTIVE") {
      where.status = { in: ["ACTIVE", "OVERDUE"] };
      where.dueDate = { gte: now };
    }

    const q = search.trim();
    if (q) {
      where.OR = [
        { user: { userName: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { bookCopy: { barcode: { contains: q, mode: "insensitive" } } },
        { bookCopy: { catalog: { title: { contains: q, mode: "insensitive" } } } },
      ];
    }

    const total = await prisma.loans.count({ where });
    const stored = await prisma.loans.findMany({
      where,
      orderBy: { issueDate: "desc" },
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      include: loanInclude,
    });
    const loans = stored.map((loan) => withLiveStatus(loan, now));

    return res.status(200).json({
      success: true,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
      data: loans.map(toJson),
    });
  } catch (err) {
    console.error("Error fetching loans:", err);
    return res.status(500).json({ success: false, message: "Could not load loans." });
  }
}

module.exports = { issueLoan, returnLoan, renewLoan, getMyLoans, getAllLoans };
