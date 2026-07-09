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

describe("POST /auth/register", () => {
  it("creates a user with a General purpose and returns a token", async () => {
    const email = uniqueEmail("register");
    const res = await request(app).post("/auth/register").send({
      name: "Amina",
      email,
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(email);

    const purposes = await prisma.purpose.findMany({ where: { userId: res.body.user.id } });
    expect(purposes).toHaveLength(1);
    expect(purposes[0].name).toBe("General");
    expect(purposes[0].isDefault).toBe(true);
  });

  it("rejects duplicate emails", async () => {
    const email = uniqueEmail("dup");
    await request(app).post("/auth/register").send({ name: "A", email, password: "password123" });

    const res = await request(app)
      .post("/auth/register")
      .send({ name: "B", email, password: "password123" });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it("returns 409 (not 500) when two concurrent registrations race on the same email", async () => {
    const email = uniqueEmail("race");
    const attempt = () =>
      request(app).post("/auth/register").send({ name: "Racer", email, password: "password123" });

    const [first, second] = await Promise.all([attempt(), attempt()]);
    const statuses = [first.status, second.status].sort();

    expect(statuses).toEqual([201, 409]);
  });

  it("rejects invalid input with clear validation errors", async () => {
    const res = await request(app).post("/auth/register").send({
      name: "",
      email: "not-an-email",
      password: "123",
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(res.body.details.length).toBeGreaterThan(0);
  });
});

describe("POST /auth/login", () => {
  it("logs in with correct credentials", async () => {
    const email = uniqueEmail("login");
    await request(app).post("/auth/register").send({ name: "A", email, password: "password123" });

    const res = await request(app).post("/auth/login").send({ email, password: "password123" });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it("rejects wrong password without leaking which field was wrong", async () => {
    const email = uniqueEmail("wrongpw");
    await request(app).post("/auth/register").send({ name: "A", email, password: "password123" });

    const res = await request(app).post("/auth/login").send({ email, password: "wrongpass" });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid email or password/i);
  });

  it("rejects unknown email", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: uniqueEmail("nouser"), password: "password123" });

    expect(res.status).toBe(401);
  });
});

describe("Protected routes", () => {
  it("rejects requests without a token", async () => {
    const res = await request(app).get("/me");
    expect(res.status).toBe(401);
  });

  it("rejects requests with a malformed token", async () => {
    const res = await request(app).get("/me").set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });
});
