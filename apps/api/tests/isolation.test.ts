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

describe("Cross-user data isolation", () => {
  it("never returns another user's purposes", async () => {
    const { token: tokenA } = await registerUser("isoA");
    const { token: tokenB } = await registerUser("isoB");

    await request(app)
      .post("/purposes")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Secret Purpose A" });

    const resB = await request(app).get("/purposes").set("Authorization", `Bearer ${tokenB}`);
    const names = resB.body.map((p: { name: string }) => p.name);

    expect(names).not.toContain("Secret Purpose A");
  });

  it("never returns another user's transactions", async () => {
    const { token: tokenA } = await registerUser("isoTxnA");
    const { token: tokenB } = await registerUser("isoTxnB");

    const purposesA = await request(app).get("/purposes").set("Authorization", `Bearer ${tokenA}`);
    await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ purposeId: purposesA.body[0].id, type: "IN", amount: 999 });

    const resB = await request(app)
      .get("/transactions")
      .set("Authorization", `Bearer ${tokenB}`);

    expect(resB.body).toHaveLength(0);
  });

  it("blocks fetching another user's transaction by id via update", async () => {
    const { token: tokenA } = await registerUser("isoUpdA");
    const { token: tokenB } = await registerUser("isoUpdB");

    const purposesA = await request(app).get("/purposes").set("Authorization", `Bearer ${tokenA}`);
    const txnA = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ purposeId: purposesA.body[0].id, type: "IN", amount: 50 });

    const res = await request(app)
      .patch(`/transactions/${txnA.body.id}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ amount: 1 });

    expect(res.status).toBe(404);
  });

  it("blocks fetching another user's transaction receipt by id", async () => {
    const { token: tokenA } = await registerUser("isoGetA");
    const { token: tokenB } = await registerUser("isoGetB");

    const purposesA = await request(app).get("/purposes").set("Authorization", `Bearer ${tokenA}`);
    const txnA = await request(app)
      .post("/transactions")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ purposeId: purposesA.body[0].id, type: "IN", amount: 50 });

    const res = await request(app)
      .get(`/transactions/${txnA.body.id}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(404);
  });

  it("blocks deleting another user's purpose", async () => {
    const { token: tokenA } = await registerUser("isoDelA");
    const { token: tokenB } = await registerUser("isoDelB");

    const purposeA = await request(app)
      .post("/purposes")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "Only Mine" });

    const res = await request(app)
      .delete(`/purposes/${purposeA.body.id}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(404);
  });
});
