import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

async function updateAdmin() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL required");

  const sql = neon(databaseUrl);

  console.log("Updating admin email to adwaitkeshari288@gmail.com...");

  // Update admin email
  await sql`UPDATE users SET email = 'adwaitkeshari288@gmail.com', name = 'Adwait Keshari' WHERE email = 'admin@nicast.in'`;

  // Reset password to ensure it works
  const hash = await bcrypt.hash("admin123456", 12);
  await sql`UPDATE users SET password_hash = ${hash} WHERE email = 'adwaitkeshari288@gmail.com'`;

  console.log("Done! Login with:");
  console.log("  Email: adwaitkeshari288@gmail.com");
  console.log("  Password: admin123456");

  // List all users
  const users = await sql`SELECT email, name, role FROM users ORDER BY created_at`;
  console.log("\nAll users:");
  for (const u of users) {
    console.log(`  ${String(u.role).padEnd(20)} ${String(u.email).padEnd(40)} ${u.name}`);
  }
}

updateAdmin().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
