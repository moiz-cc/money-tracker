import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { resetDb, uniqueEmail } from "./helpers";

const app = createApp();

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function registerUser(prefix: string) {
  const email = uniqueEmail(prefix);
  const res = await request(app)
    .post("/auth/register")
    .send({ name: "Tester", email, password: "password123" });
  return { token: res.body.token as string, userId: res.body.user.id as string };
}

async function getGeneralPurposeId(token: string) {
  const res = await request(app).get("/purposes").set("Authorization", `Bearer ${token}`);
  return res.body[0].id as string;
}

describe("POST /transactions", () => {
  it("creates an IN transaction and reflects it in purpose totals", async () => {
    const { token } = await registerUser("txn-in");
    const purposeId = await getGeneralPurposeId(token);

    const res = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "IN", amount: 100, note: "Money received" });

    expect(res.status).toBe(201);
    expect(res.body.type).toBe("IN");
    expect(res.body.amount).toBe(100);

    const purposesRes = await request(app)
      .get("/purposes")
      .set("Authorization", `Bearer ${token}`);
    const general = purposesRes.body[0];
    expect(general.received).toBe(100);
    expect(general.sent).toBe(0);
    expect(general.remaining).toBe(100);
  });

  it("flags a purpose as overspent when OUT exceeds IN", async () => {
    const { token } = await registerUser("overspend");
    const purposeId = await getGeneralPurposeId(token);

    await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "IN", amount: 50 });

    await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "OUT", amount: 80, recipient: "Shop" });

    const purposesRes = await request(app)
      .get("/purposes")
      .set("Authorization", `Bearer ${token}`);
    const general = purposesRes.body[0];

    expect(general.remaining).toBe(-30);
    expect(general.isOverspent).toBe(true);
  });

  it("rejects a negative or zero amount", async () => {
    const { token } = await registerUser("negamount");
    const purposeId = await getGeneralPurposeId(token);

    const res = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "IN", amount: -5 });

    expect(res.status).toBe(400);
  });

  it("rejects a transaction for a purpose that does not belong to the user", async () => {
    const { token: tokenA } = await registerUser("ownerA");
    const { token: tokenB } = await registerUser("ownerB");
    const purposeIdOfB = await getGeneralPurposeId(tokenB);

    const res = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ purposeId: purposeIdOfB, type: "IN", amount: 10 });

    expect(res.status).toBe(400);
  });
});

describe("GET /transactions/:id", () => {
  it("returns the full transaction with its purpose", async () => {
    const { token } = await registerUser("get-one");
    const purposeId = await getGeneralPurposeId(token);

    const created = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "IN", amount: 42, recipient: "Fatima", note: "Test receipt" });

    const res = await request(app)
      .get(`/transactions/${created.body.id}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.amount).toBe(42);
    expect(res.body.recipient).toBe("Fatima");
    expect(res.body.purpose.id).toBe(purposeId);
  });

  it("returns 404 for a transaction that does not exist", async () => {
    const { token } = await registerUser("get-missing");

    const res = await request(app)
      .get("/transactions/does-not-exist")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe("GET /transactions?month=", () => {
  it("rejects an out-of-range month instead of silently wrapping to another month", async () => {
    const { token } = await registerUser("bad-month");

    const res = await request(app)
      .get("/transactions?month=2024-13")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it("accepts a valid month", async () => {
    const { token } = await registerUser("good-month");

    const res = await request(app)
      .get("/transactions?month=2024-12")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
  });
});

describe("DELETE /purposes/:id", () => {
  it("reassigns transactions to General instead of deleting them", async () => {
    const { token } = await registerUser("reassign");

    const purposeRes = await request(app)
      .post("/purposes")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Medicine" });
    const purposeId = purposeRes.body.id;

    const txnRes = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ purposeId, type: "IN", amount: 40 });

    const deleteRes = await request(app)
      .delete(`/purposes/${purposeId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(deleteRes.status).toBe(200);

    const txn = await prisma.transaction.findUnique({ where: { id: txnRes.body.id } });
    expect(txn?.purposeId).toBe(deleteRes.body.reassignedTo);
  });

  it("refuses to delete the General purpose", async () => {
    const { token } = await registerUser("nodeletegeneral");
    const purposeId = await getGeneralPurposeId(token);

    const res = await request(app)
      .delete(`/purposes/${purposeId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});
