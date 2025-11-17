import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import * as schema from "./schema";

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  console.log("Seeding database...\n");

  // Create Super Admin
  const adminPassword = await bcrypt.hash("admin123456", 12);
  const [admin] = await db
    .insert(schema.users)
    .values({
      email: "adwaitkeshari288@gmail.com",
      name: "Adwait Keshari",
      passwordHash: adminPassword,
      role: "super_admin",
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.users.email })
    .returning();

  if (admin) {
    console.log(`Created Super Admin: ${admin.email} (password: admin123456)`);
  } else {
    console.log("Super Admin already exists: admin@nicast.in");
  }

  // Create Marketing Lead
  const mktPassword = await bcrypt.hash("marketing123", 12);
  const [mktLead] = await db
    .insert(schema.users)
    .values({
      email: "marketing@nicast.in",
      name: "Rajesh Kumar",
      passwordHash: mktPassword,
      role: "marketing_lead",
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.users.email })
    .returning();

  if (mktLead) {
    console.log(`Created Marketing Lead: ${mktLead.email} (password: marketing123)`);
  }

  // Create Marketing Member
  const mktMemberPassword = await bcrypt.hash("member123", 12);
  const [mktMember] = await db
    .insert(schema.users)
    .values({
      email: "priya@nicast.in",
      name: "Priya Sharma",
      passwordHash: mktMemberPassword,
      role: "marketing_member",
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.users.email })
    .returning();

  if (mktMember) {
    console.log(`Created Marketing Member: ${mktMember.email} (password: member123)`);
  }

  // Create QNPD Engineer
  const qnpdPassword = await bcrypt.hash("qnpd123456", 12);
  const [qnpdEng] = await db
    .insert(schema.users)
    .values({
      email: "qnpd@nicast.in",
      name: "Amit Patel",
      passwordHash: qnpdPassword,
      role: "qnpd_engineer",
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.users.email })
    .returning();

  if (qnpdEng) {
    console.log(`Created QNPD Engineer: ${qnpdEng.email} (password: qnpd123456)`);
  }

  // Create Viewer
  const viewerPassword = await bcrypt.hash("viewer123456", 12);
  const [viewer] = await db
    .insert(schema.users)
    .values({
      email: "viewer@nicast.in",
      name: "Finance Team",
      passwordHash: viewerPassword,
      role: "viewer",
      isActive: true,
    })
    .onConflictDoNothing({ target: schema.users.email })
    .returning();

  if (viewer) {
    console.log(`Created Viewer: ${viewer.email} (password: viewer123456)`);
  }

  // Create sample clients
  const sampleClients = [
    { companyName: "Tata Motors Ltd", contactName: "Vikram Singh", contactEmail: "vikram@tatamotors.com", tier: "A" },
    { companyName: "Mahindra & Mahindra", contactName: "Suresh Iyer", contactEmail: "suresh@mahindra.com", tier: "A" },
    { companyName: "Ashok Leyland", contactName: "Mohammed Khan", contactEmail: "khan@ashokleyland.com", tier: "B" },
    { companyName: "Bajaj Auto", contactName: "Ananya Rao", contactEmail: "ananya@bajajauto.com", tier: "B" },
    { companyName: "TVS Motor Company", contactName: "Karthik Menon", contactEmail: "karthik@tvsmotor.com", tier: "C" },
  ];

  for (const client of sampleClients) {
    const [created] = await db
      .insert(schema.clients)
      .values(client)
      .onConflictDoNothing()
      .returning();

    if (created) {
      console.log(`Created client: ${created.companyName}`);
    }
  }

  // Create sample material rates
  const materials = [
    { materialName: "EN8 Steel", materialCode: "EN8", ratePerUnit: "85.50", unit: "kg", currency: "INR" },
    { materialName: "SS 304 Stainless Steel", materialCode: "SS304", ratePerUnit: "245.00", unit: "kg", currency: "INR" },
    { materialName: "Forged Steel", materialCode: "FS001", ratePerUnit: "120.00", unit: "kg", currency: "INR" },
    { materialName: "EN19 Alloy Steel", materialCode: "EN19", ratePerUnit: "135.00", unit: "kg", currency: "INR" },
    { materialName: "Aluminium 6061", materialCode: "AL6061", ratePerUnit: "310.00", unit: "kg", currency: "INR" },
    { materialName: "Cast Iron GG25", materialCode: "GG25", ratePerUnit: "65.00", unit: "kg", currency: "INR" },
    { materialName: "Brass CuZn39Pb3", materialCode: "BR003", ratePerUnit: "520.00", unit: "kg", currency: "INR" },
    { materialName: "Titanium Grade 5", materialCode: "TI-G5", ratePerUnit: "4200.00", unit: "kg", currency: "INR" },
  ];

  for (const material of materials) {
    const [created] = await db
      .insert(schema.materialRates)
      .values(material)
      .onConflictDoNothing()
      .returning();

    if (created) {
      console.log(`Created material rate: ${created.materialName} @ ₹${created.ratePerUnit}/${created.unit}`);
    }
  }

  console.log("\nSeed complete!");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
