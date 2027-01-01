const express = require("express");
const path = require("node:path");
const { Pool } = require("pg");
const nodemailer = require("nodemailer");

const app = express();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgres://navport:navport_dev_password@127.0.0.1:5433/navport",
  max: 5,
  connectionTimeoutMillis: 3000,
});
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
const mailer = smtpConfigured
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpPort === 465,
      requireTLS: smtpPort !== 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 15000,
    })
  : null;
const notificationTo = process.env.CONTACT_NOTIFY_TO || "navaneethan4535@gmail.com";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("PORT must be an integer between 1 and 65535.");
  process.exit(1);
}
if (mailer && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
  console.error("SMTP_PORT must be an integer between 1 and 65535.");
  process.exit(1);
}

let sendingNotifications = false;
async function deliverPendingNotifications() {
  if (!mailer || sendingNotifications) return;
  sendingNotifications = true;
  try {
    while (true) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows } = await client.query(
          "SELECT id, name, email, message, created_at FROM contact_messages WHERE emailed_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED",
        );
        if (!rows.length) {
          await client.query("COMMIT");
          break;
        }
        const item = rows[0];
        await mailer.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: notificationTo,
          replyTo: item.email,
          subject: `New Navport contact message #${item.id}`,
          text: `Name: ${item.name}\nEmail: ${item.email}\nReceived: ${item.created_at.toISOString()}\n\n${item.message}`,
        });
        await client.query("UPDATE contact_messages SET emailed_at = NOW() WHERE id = $1", [item.id]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    }
  } catch (error) {
    console.error("Unable to email contact messages:", error.message);
  } finally {
    sendingNotifications = false;
  }
}

app.disable("x-powered-by");
app.get("/healthz", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "database unavailable" });
  }
});
app.get("/api/projects", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT slug, title, summary, language, url FROM projects ORDER BY display_order, id",
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Unable to load projects:", error.message);
    res.status(503).json({ error: "Projects are temporarily unavailable." });
  }
});
app.use(express.json({ limit: "16kb" }));
app.use("/assets", express.static(path.join(__dirname, "assets"), { fallthrough: false }));
const recentMessages = new Map();
app.post("/api/contact", async (req, res) => {
  const { name, email, message, website } = req.body || {};
  if (website) return res.status(201).json({ status: "received" });
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 120 ||
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof message !== "string" ||
    message.trim().length < 10 ||
    message.trim().length > 5000
  )
    return res
      .status(400)
      .json({
        error:
          "Please enter a name, valid email, and message of at least 10 characters.",
      });
  const now = Date.now();
  const key = req.ip;
  if (now - (recentMessages.get(key) || 0) < 30000) {
    return res
      .status(429)
      .json({ error: "Please wait a moment before sending another message." });
  }
  try {
    await pool.query(
      "INSERT INTO contact_messages (name, email, message) VALUES ($1, $2, $3)",
      [name.trim(), email.trim(), message.trim()],
    );
    recentMessages.set(key, now);
    void deliverPendingNotifications();
    res.status(201).json({ status: "received" });
  } catch (error) {
    console.error("Unable to save message:", error.message);
    res
      .status(503)
      .json({ error: "Message could not be saved. Please try again." });
  }
});
for (const file of ["three.module.js", "three.core.js"]) {
  app.get(`/vendor/${file}`, (_req, res) => {
    res
      .type("text/javascript")
      .sendFile(path.join(__dirname, "node_modules/three/build", file));
  });
}

// Serve only public assets; never expose project files or node_modules.
for (const file of ["index.html", "styles.css", "script.js"]) {
  app.get(
    file === "index.html" ? ["/", "/index.html"] : `/${file}`,
    (_req, res) => {
      res.sendFile(path.join(__dirname, file));
    },
  );
}
app.get("/favicon.ico", (_req, res) => res.status(204).end());
app.use((_req, res) => res.status(404).type("text").send("Not found"));

const server = app.listen(port, host, () => {
  console.log(`Navport running at http://localhost:${port}`);
  if (!mailer) console.warn("Contact email is not configured; messages remain queued in PostgreSQL.");
  else void deliverPendingNotifications();
});
const notificationTimer = setInterval(() => void deliverPendingNotifications(), 30000);
notificationTimer.unref();
server.on("error", (error) => {
  console.error(`Unable to start Navport: ${error.message}`);
  process.exit(1);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    clearInterval(notificationTimer);
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  });
}
