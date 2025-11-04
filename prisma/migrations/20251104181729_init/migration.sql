-- CreateEnum
CREATE TYPE "Role" AS ENUM ('STUDENT', 'LIBRARIAN', 'ADMIN');

-- CreateEnum
CREATE TYPE "Genre" AS ENUM ('FICTION', 'NON_FICTION', 'MYSTERY', 'THRILLER', 'FANTASY', 'SCIENCE_FICTION', 'ROMANCE', 'HISTORICAL', 'HORROR', 'BIOGRAPHY', 'SELF_HELP', 'POETRY', 'DRAMA', 'ADVENTURE', 'CRIME', 'YOUNG_ADULT', 'CHILDREN', 'CLASSICS');

-- CreateEnum
CREATE TYPE "CopyStatus" AS ENUM ('AVAILABLE', 'LOANED', 'DAMAGED', 'LOST');

-- CreateEnum
CREATE TYPE "LoanStatus" AS ENUM ('ACTIVE', 'RETURNED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'FULFILLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('BOOKED', 'CHECKED_IN', 'AUTO_RELEASED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('PENDING', 'REVIEWED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('DUE_REMINDER', 'BOOKING_REMINDER', 'ANNOUNCEMENT');

-- CreateTable
CREATE TABLE "Users" (
    "userID" SERIAL NOT NULL,
    "userName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "phone" TEXT,
    "rollNo" BIGINT,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "authDetails" TEXT,

    CONSTRAINT "Users_pkey" PRIMARY KEY ("userID")
);

-- CreateTable
CREATE TABLE "BookCatalog" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "publisher" TEXT,
    "genre" "Genre" NOT NULL,
    "description" TEXT,
    "coverImg" TEXT,
    "ebookLink" TEXT,
    "totalCopies" INTEGER NOT NULL,
    "availableCopies" INTEGER NOT NULL,

    CONSTRAINT "BookCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookCopies" (
    "bookCopyID" SERIAL NOT NULL,
    "catalogId" INTEGER NOT NULL,
    "barcode" TEXT,
    "shelf" TEXT NOT NULL,
    "status" "CopyStatus" NOT NULL DEFAULT 'AVAILABLE',

    CONSTRAINT "BookCopies_pkey" PRIMARY KEY ("bookCopyID")
);

-- CreateTable
CREATE TABLE "Loans" (
    "loanID" SERIAL NOT NULL,
    "userID" INTEGER NOT NULL,
    "bookCopyID" INTEGER NOT NULL,
    "issueDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "fine" DOUBLE PRECISION DEFAULT 0,
    "status" "LoanStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "Loans_pkey" PRIMARY KEY ("loanID")
);

-- CreateTable
CREATE TABLE "Reservations" (
    "reservationID" SERIAL NOT NULL,
    "bookID" INTEGER NOT NULL,
    "userID" INTEGER NOT NULL,
    "queuePosition" INTEGER NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Reservations_pkey" PRIMARY KEY ("reservationID")
);

-- CreateTable
CREATE TABLE "Seats" (
    "seatID" SERIAL NOT NULL,
    "label" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Seats_pkey" PRIMARY KEY ("seatID")
);

-- CreateTable
CREATE TABLE "SeatBookings" (
    "bookingID" SERIAL NOT NULL,
    "userID" INTEGER NOT NULL,
    "seatID" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'BOOKED',
    "qrCheckIn" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SeatBookings_pkey" PRIMARY KEY ("bookingID")
);

-- CreateTable
CREATE TABLE "Cabins" (
    "cabinID" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Cabins_pkey" PRIMARY KEY ("cabinID")
);

-- CreateTable
CREATE TABLE "CabinBookings" (
    "bookingID" SERIAL NOT NULL,
    "cabinID" INTEGER NOT NULL,
    "userID" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'BOOKED',

    CONSTRAINT "CabinBookings_pkey" PRIMARY KEY ("bookingID")
);

-- CreateTable
CREATE TABLE "Announcements" (
    "announcementID" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Announcements_pkey" PRIMARY KEY ("announcementID")
);

-- CreateTable
CREATE TABLE "LibraryRules" (
    "ruleID" SERIAL NOT NULL,
    "content" TEXT NOT NULL,
    "versionNo" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LibraryRules_pkey" PRIMARY KEY ("ruleID")
);

-- CreateTable
CREATE TABLE "LibraryTimings" (
    "timingID" SERIAL NOT NULL,
    "dayOfWeek" TEXT NOT NULL,
    "openTime" TIMESTAMP(3) NOT NULL,
    "closeTime" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LibraryTimings_pkey" PRIMARY KEY ("timingID")
);

-- CreateTable
CREATE TABLE "UserFeedback" (
    "feedbackID" SERIAL NOT NULL,
    "userID" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "status" "FeedbackStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "UserFeedback_pkey" PRIMARY KEY ("feedbackID")
);

-- CreateTable
CREATE TABLE "HelpTickets" (
    "ticketID" SERIAL NOT NULL,
    "userID" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "priority" INTEGER NOT NULL,
    "assignedLibrarian" INTEGER,

    CONSTRAINT "HelpTickets_pkey" PRIMARY KEY ("ticketID")
);

-- CreateTable
CREATE TABLE "Notifications" (
    "notificationID" SERIAL NOT NULL,
    "userID" INTEGER NOT NULL,
    "type" "NotificationType" NOT NULL,
    "messagePayload" TEXT NOT NULL,
    "scheduledTime" TIMESTAMP(3) NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Notifications_pkey" PRIMARY KEY ("notificationID")
);

-- CreateIndex
CREATE UNIQUE INDEX "Users_userName_key" ON "Users"("userName");

-- CreateIndex
CREATE UNIQUE INDEX "Users_email_key" ON "Users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "BookCopies_barcode_key" ON "BookCopies"("barcode");

-- AddForeignKey
ALTER TABLE "BookCopies" ADD CONSTRAINT "BookCopies_catalogId_fkey" FOREIGN KEY ("catalogId") REFERENCES "BookCatalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loans" ADD CONSTRAINT "Loans_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loans" ADD CONSTRAINT "Loans_bookCopyID_fkey" FOREIGN KEY ("bookCopyID") REFERENCES "BookCopies"("bookCopyID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservations" ADD CONSTRAINT "Reservations_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reservations" ADD CONSTRAINT "Reservations_bookID_fkey" FOREIGN KEY ("bookID") REFERENCES "BookCatalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeatBookings" ADD CONSTRAINT "SeatBookings_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeatBookings" ADD CONSTRAINT "SeatBookings_seatID_fkey" FOREIGN KEY ("seatID") REFERENCES "Seats"("seatID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CabinBookings" ADD CONSTRAINT "CabinBookings_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CabinBookings" ADD CONSTRAINT "CabinBookings_cabinID_fkey" FOREIGN KEY ("cabinID") REFERENCES "Cabins"("cabinID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserFeedback" ADD CONSTRAINT "UserFeedback_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HelpTickets" ADD CONSTRAINT "HelpTickets_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifications" ADD CONSTRAINT "Notifications_userID_fkey" FOREIGN KEY ("userID") REFERENCES "Users"("userID") ON DELETE RESTRICT ON UPDATE CASCADE;
