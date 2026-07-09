import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@moneytracker.app";
const DEMO_PASSWORD = "password123";

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

async function main() {
  let user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });

  if (user) {
    console.log("Demo user already exists — clearing its purposes and transactions...");
    await prisma.transaction.deleteMany({ where: { userId: user.id } });
    await prisma.purpose.deleteMany({ where: { userId: user.id } });
  } else {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    user = await prisma.user.create({
      data: {
        name: "Amina",
        email: DEMO_EMAIL,
        passwordHash,
        currencySymbol: "$",
      },
    });
  }

  const general = await prisma.purpose.create({
    data: { userId: user.id, name: "General", color: "#1D5C3F", isDefault: true },
  });
  const schoolFees = await prisma.purpose.create({
    data: { userId: user.id, name: "School Fees", color: "#2E5C8A" },
  });
  const groceries = await prisma.purpose.create({
    data: { userId: user.id, name: "Groceries", color: "#B08900" },
  });
  const medicine = await prisma.purpose.create({
    data: { userId: user.id, name: "Medicine", color: "#7A4CA0" },
  });
  const rent = await prisma.purpose.create({
    data: { userId: user.id, name: "Rent", color: "#9C5B2E" },
  });

  await prisma.transaction.createMany({
    data: [
      // School Fees — spans last month and this month, healthy balance
      {
        userId: user.id,
        purposeId: schoolFees.id,
        type: "IN",
        amount: 600,
        note: "Term 2 fees",
        recipient: "Fatima",
        date: daysAgo(50),
      },
      {
        userId: user.id,
        purposeId: schoolFees.id,
        type: "OUT",
        amount: 400,
        note: "Tuition installment",
        recipient: "Greenwood Academy",
        date: daysAgo(47),
      },
      {
        userId: user.id,
        purposeId: schoolFees.id,
        type: "IN",
        amount: 200,
        note: "Extra tutoring top-up",
        recipient: "Uncle Kareem",
        date: daysAgo(6),
      },
      {
        userId: user.id,
        purposeId: schoolFees.id,
        type: "OUT",
        amount: 150,
        note: "Tutoring fees",
        recipient: "City Tutors",
        date: daysAgo(3),
      },

      // Groceries — spans last month and this month, healthy balance
      {
        userId: user.id,
        purposeId: groceries.id,
        type: "IN",
        amount: 250,
        note: "Monthly groceries budget",
        recipient: "Fatima",
        date: daysAgo(40),
      },
      {
        userId: user.id,
        purposeId: groceries.id,
        type: "OUT",
        amount: 90,
        note: "Weekly market run",
        recipient: "Fresh Mart",
        date: daysAgo(35),
      },
      {
        userId: user.id,
        purposeId: groceries.id,
        type: "OUT",
        amount: 60,
        note: "Vegetables and rice",
        recipient: "Fresh Mart",
        date: daysAgo(29),
      },
      {
        userId: user.id,
        purposeId: groceries.id,
        type: "IN",
        amount: 220,
        note: "Groceries budget",
        recipient: "Fatima",
        date: daysAgo(6),
      },
      {
        userId: user.id,
        purposeId: groceries.id,
        type: "OUT",
        amount: 55.5,
        note: "Weekly shopping",
        recipient: "Fresh Mart",
        date: daysAgo(2),
      },

      // Medicine — deliberately overspent, to show the red flag
      {
        userId: user.id,
        purposeId: medicine.id,
        type: "IN",
        amount: 150,
        note: "For grandma's prescriptions",
        recipient: "Fatima",
        date: daysAgo(20),
      },
      {
        userId: user.id,
        purposeId: medicine.id,
        type: "OUT",
        amount: 210,
        note: "Emergency pharmacy run — went over budget",
        recipient: "City Pharmacy",
        date: daysAgo(8),
      },

      // Rent — exactly balanced
      {
        userId: user.id,
        purposeId: rent.id,
        type: "IN",
        amount: 500,
        note: "This month's rent support",
        recipient: "Fatima",
        date: daysAgo(4),
      },
      {
        userId: user.id,
        purposeId: rent.id,
        type: "OUT",
        amount: 500,
        note: "Paid monthly rent",
        recipient: "Landlord Mr. Sheikh",
        date: daysAgo(1),
      },

      // General — a small cushion
      {
        userId: user.id,
        purposeId: general.id,
        type: "IN",
        amount: 100,
        note: "Just in case money",
        recipient: "Fatima",
        date: daysAgo(5),
      },
      {
        userId: user.id,
        purposeId: general.id,
        type: "OUT",
        amount: 25,
        note: "Transport to send remittance",
        recipient: "Self",
        date: daysAgo(1),
      },
    ],
  });

  console.log("Seed complete.");
  console.log(`Login with: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
