import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { promises as fs } from "fs";
import nodemailer from "nodemailer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 5173);

app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

// ---------- Optional .env loader (no extra dependency) ----------
// Loads simple KEY=VALUE lines from .env in project root.
// This keeps the setup easy on Windows without requiring extra packages.
const loadDotEnv = async () => {
  const envPath = path.join(__dirname, ".env");
  try {
    const raw = await fs.readFile(envPath, "utf8");
    raw.split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const idx = trimmed.indexOf("=");
      if (idx <= 0) return;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    });
  } catch {
    // no .env is okay
  }
};

// Load .env early so email/port config is available.
await loadDotEnv();

// Startup email configuration check (no secrets printed)
const smtpDebug = () => {
  const host = process.env.SMTP_HOST ? "set" : "missing";
  const user = process.env.SMTP_USER ? "set" : "missing";
  const pass = process.env.SMTP_PASS ? "set" : "missing";
  const port = process.env.SMTP_PORT ? String(process.env.SMTP_PORT) : "missing";
  const secure = process.env.SMTP_SECURE ? String(process.env.SMTP_SECURE) : "missing";
  const to = process.env.QUOTE_TO_EMAIL ? "set" : "missing";
  const ok =
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_SECURE !== undefined &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.QUOTE_TO_EMAIL;
  // eslint-disable-next-line no-console
  console.log(`[email] SMTP config: ${ok ? "ready" : "not ready"} (host=${host}, user=${user}, pass=${pass}, port=${port}, secure=${secure}, to=${to})`);
};

smtpDebug();

// Basic request logger (small + helpful in dev)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    // eslint-disable-next-line no-console
    console.log(`${req.method} ${req.url} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// ---------- Email (SMTP) ----------
const getSmtpTransport = () => {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  const secure =
    process.env.SMTP_SECURE !== undefined ? String(process.env.SMTP_SECURE).toLowerCase() === "true" : undefined;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !port || secure === undefined || !user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
};

const smtpVerify = async () => {
  const transport = getSmtpTransport();
  if (!transport) return;
  try {
    await transport.verify();
    // eslint-disable-next-line no-console
    console.log("[email] SMTP verify: OK");
  } catch (err) {
    const code = err?.code ? String(err.code) : "";
    const response = err?.response ? String(err.response) : "";
    const responseCode = err?.responseCode ? String(err.responseCode) : "";
    // eslint-disable-next-line no-console
    console.log(
      `[email] SMTP verify: FAILED${code ? ` (code=${code})` : ""}${responseCode ? ` (responseCode=${responseCode})` : ""}${response ? ` (response=${response})` : ""}`
    );
  }
};

await smtpVerify();

const quoteToEmail = () => process.env.QUOTE_TO_EMAIL || "suhaspradeepkumar@gmail.com";
const mailFromName = () => process.env.MAIL_FROM_NAME || "Karnataka Travel & Tours";

const sendQuoteEmail = async (record) => {
  const transport = getSmtpTransport();
  if (!transport) return { sent: false, reason: "SMTP not configured" };

  const fromUser = process.env.SMTP_USER;
  const subject = `New tour enquiry: ${record.destination}`;
  const text = [
    "New enquiry received:",
    "",
    `ID: ${record.id}`,
    `Time: ${record.createdAt}`,
    `Name: ${record.name}`,
    `Contact: ${record.contact}`,
    `Destination: ${record.destination}`,
    "",
    "Message:",
    record.message,
    "",
    `IP: ${record.ip}`,
    `User-Agent: ${record.userAgent}`,
  ].join("\n");

  await transport.sendMail({
    from: `"${mailFromName()}" <${fromUser}>`,
    to: quoteToEmail(),
    replyTo: record.contact.includes("@") ? record.contact : undefined,
    subject,
    text,
  });

  return { sent: true };
};

// ---------- Data (could be moved to DB later) ----------
const destinations = [
  {
    title: "Bengaluru",
    image: "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Modern City",
    bestFor: "City life, shopping, tech hubs"
  },
  {
    title: "Mysuru",
    image: "https://images.unsplash.com/photo-1599661046289-e31897846e41?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Heritage",
    bestFor: "Palace & culture, festivals"
  },
  {
    title: "Coorg",
    image: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Hill Station",
    bestFor: "Nature & coffee plantations"
  },
  {
    title: "Chikmagalur",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Mountains",
    bestFor: "Trekking, coffee estates"
  },
  {
    title: "Hampi",
    image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Historic",
    bestFor: "Temples, ancient ruins"
  },
  {
    title: "Gokarna",
    image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
    region: "Beach",
    bestFor: "Relaxation, surfing"
  }
];

const packages = [
  {
    id: "hampi-heritage",
    title: "Hampi & Heritage Loop",
    duration: "5 Days / 4 Nights",
    priceFrom: 14999,
    includes: ["Guided heritage walks", "Sunrise viewpoint plan", "Local stays"],
    regionTags: ["Hampi", "Badami", "Aihole"],
    bgA: "#f97316",
    bgB: "#f43f5e",
    blurb: "A temple-and-sunrise itinerary with balanced travel days and photo stops.",
    imageUrl:
      "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "mysuru-coorg",
    title: "Mysuru, Coorg & Wayanad",
    duration: "7 Days / 6 Nights",
    priceFrom: 27999,
    includes: ["Coffee estate experiences", "Fort + waterfalls", "Scenic drives"],
    regionTags: ["Mysuru", "Coorg", "Hill views"],
    bgA: "#65d6b6",
    bgB: "#38bdf8",
    blurb: "Royal Mysuru evenings plus misty Coorg days and relaxed hill-country travel.",
    imageUrl:
      "https://images.unsplash.com/photo-1599661046289-e31897846e41?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "coastal-karnataka",
    title: "Coastal Karnataka (Udupi / Mangalore)",
    duration: "4 Days / 3 Nights",
    priceFrom: 18999,
    includes: ["Beach time", "Temple visits", "Local seafood stops"],
    regionTags: ["Udupi", "Malpe", "Mangalore"],
    bgA: "#60a5fa",
    bgB: "#a78bfa",
    blurb: "Sea breezes, temple heritage, and coastal food—perfect for short holidays.",
    imageUrl:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "chikmagalur-coffee",
    title: "Chikmagalur & Coffee Trails",
    duration: "3 Days / 2 Nights",
    priceFrom: 9999,
    includes: ["Coffee tasting plan", "Waterfall day", "Scenic viewpoints"],
    regionTags: ["Chikmagalur", "Nature trails"],
    bgA: "#22c55e",
    bgB: "#60a5fa",
    blurb: "A compact nature getaway—coffee, waterfalls, and calm hill routes.",
    imageUrl:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "gokarna-beach",
    title: "Gokarna & Beach Escape",
    duration: "4 Days / 3 Nights",
    priceFrom: 16999,
    includes: ["Beach hopping route", "Temple + sunset plan", "Local stays"],
    regionTags: ["Gokarna", "Beaches"],
    bgA: "#38bdf8",
    bgB: "#2dd4bf",
    blurb: "From Om Beach to Half Moon—relaxed days with a well-planned route.",
    imageUrl:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "wildlife-kabini",
    title: "Wildlife: Bandipur / Kabini Safari",
    duration: "6 Days / 5 Nights",
    priceFrom: 34999,
    includes: ["Jeep safari scheduling", "Nature stays", "Trail planning"],
    regionTags: ["Bandipur", "Kabini"],
    bgA: "#fbbf24",
    bgB: "#22c55e",
    blurb: "A wildlife-focused trip with comfortable stays and guided safari planning.",
    imageUrl:
      "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "badami-belur",
    title: "Ancient Temples: Badami → Belur",
    duration: "6 Days / 5 Nights",
    priceFrom: 24999,
    includes: ["Temple circuit guidance", "History walk", "Route planning"],
    regionTags: ["Badami", "Aihole", "Belur"],
    bgA: "#34d399",
    bgB: "#60a5fa",
    blurb: "Heritage at its best—ancient architecture with smooth travel sequencing.",
    imageUrl:
      "https://images.unsplash.com/photo-1564507592333-c60657eea523?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
  {
    id: "custom-karnataka",
    title: "Customize My Own Karnataka Trip",
    duration: "Any (2–10+ Days)",
    priceFrom: 7999,
    includes: ["Curated route options", "Day-by-day plan", "Help during booking"],
    regionTags: ["All over Karnataka"],
    bgA: "#4f8cff",
    bgB: "#6ee7ff",
    blurb: "Tell us your dates, interests, and budget—we tailor the itinerary for you.",
    imageUrl:
      "https://images.unsplash.com/photo-1526772662000-3f88f10405ff?ixlib=rb-4.0.3&auto=format&fit=crop&w=1600&q=80",
  },
];

// ---------- API ----------
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.get("/api/destinations", (req, res) => res.json({ destinations }));
app.get("/api/packages", (req, res) => res.json({ packages }));

const dataDir = path.join(__dirname, "data");
const quotesFile = path.join(dataDir, "quotes.jsonl");

const ensureDataDir = async () => {
  await fs.mkdir(dataDir, { recursive: true });
};

const isNonEmpty = (v) => typeof v === "string" && v.trim().length > 0;

app.post("/api/quotes", async (req, res) => {
  const body = req.body ?? {};
  const name = String(body.name ?? "").trim();
  const contact = String(body.contact ?? body.email ?? "").trim();
  const destination = String(body.destination ?? "").trim();
  const message = String(body.message ?? "").trim();

  if (!isNonEmpty(name) || !isNonEmpty(contact) || !isNonEmpty(destination) || !isNonEmpty(message)) {
    return res.status(400).json({
      ok: false,
      error: "Missing required fields: name, contact, destination, message",
    });
  }

  const record = {
    id: `q_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    name,
    contact,
    destination,
    message,
    userAgent: req.get("user-agent") || "",
    ip: req.ip,
  };

  try {
    await ensureDataDir();
    await fs.appendFile(quotesFile, JSON.stringify(record) + "\n", "utf8");

    // Best-effort email: saving to disk is the source of truth.
    let email = { sent: false };
    try {
      email = await sendQuoteEmail(record);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Email send failed:", err?.message || err);
      email = { sent: false, reason: "Email send failed" };
    }

    return res.json({ ok: true, id: record.id, email });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(err);
    return res.status(500).json({ ok: false, error: "Failed to save quote" });
  }
});

// ---------- Static frontend ----------
app.use(express.static(__dirname, { extensions: ["html"] }));

// SPA-ish fallback to index.html (so hash routes still work)
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

await loadDotEnv();

app.listen(Number(process.env.PORT || PORT), () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${Number(process.env.PORT || PORT)}`);
});

