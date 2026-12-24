const express = require("express");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcrypt");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const initSqlJs = require("sql.js");
require("dotenv").config();

const jobsData = require("./jobsData");

const app = express();

// Middleware: read JSON data from request body
app.use(express.json());

// Allow frontend websites to call this backend API
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Secret key used to create and check login tokens
const jwtSecret = process.env.JWT_SECRET || "MY_SECRET_TOKEN";

// SQLite database file path (powered by sql.js - works everywhere without native C++ build errors)
const dbPath = path.join(__dirname, "jobby.sqlite");
let db = null;
let lastDbError = null;

// Helper: save the SQLite database file to disk
const saveDatabase = () => {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
};

// Helper: run a SELECT query and get all matching rows as objects
const queryAll = (sql, params = []) => {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
};

// Helper: run a SELECT query and get the first matching row (or null)
const queryOne = (sql, params = []) => {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
};

// Helper: run INSERT / UPDATE / DELETE and save to disk
const runQuery = (sql, params = []) => {
  db.run(sql, params);
  saveDatabase();
};

// Middleware: check if the user sent a valid JWT token
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "Authorization header missing" });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Token missing" });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

// Simple health-check route so opening the backend URL in a browser shows status
app.get("/", (req, res) => {
  if (!db) {
    return res.json({
      message: "Jobby backend is running!",
      dbType: "sqlite",
      database: "disconnected",
      error: lastDbError,
    });
  }

  try {
    const row = queryOne("SELECT COUNT(*) AS count FROM jobs");
    return res.json({
      message: "Jobby backend is running!",
      dbType: "sqlite",
      database: "sqlite connected",
      jobsCount: row ? row.count : 0,
    });
  } catch (err) {
    return res.json({
      message: "Jobby backend is running!",
      dbType: "sqlite",
      database: "sqlite error",
      error: err.message,
    });
  }
});

// REGISTER API
app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  const cleanUsername = username ? username.trim() : "";

  if (!cleanUsername || !password) {
    return res.status(400).json({ message: "Username and password are required" });
  }

  if (password.length < 8) {
    return res
      .status(400)
      .json({ message: "Password must be at least 8 characters" });
  }

  try {
    if (!db) {
      return res.status(500).json({ message: "Database is not connected" });
    }

    const existingUser = queryOne(
      "SELECT id FROM users WHERE username = ?",
      [cleanUsername]
    );

    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    runQuery("INSERT INTO users (username, password) VALUES (?, ?)", [
      cleanUsername,
      hashedPassword,
    ]);

    return res.status(201).json({ message: "User registered successfully!" });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ message: "Server error. Please try again." });
  }
});

// LOGIN API
app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const cleanUsername = username ? username.trim() : "";

  if (!cleanUsername || !password) {
    return res.status(400).json({ message: "Username and password are required" });
  }

  try {
    if (!db) {
      return res.status(500).json({ message: "Database is not connected" });
    }

    const user = queryOne("SELECT * FROM users WHERE username = ?", [
      cleanUsername,
    ]);

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid password" });
    }

    const token = jwt.sign({ username: user.username }, jwtSecret, {
      expiresIn: "30d",
    });

    return res.json({ message: "Login success!", jwt_token: token });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Server error. Please try again." });
  }
});

// Helper: convert frontend filter names (like FULLTIME) to DB values ("Full Time")
const normalizeEmploymentType = (type) => {
  const cleaned = type
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/_/g, "");

  const typeMap = {
    fulltime: "Full Time",
    parttime: "Part Time",
    freelance: "Freelance",
    internship: "Internship",
  };

  return typeMap[cleaned];
};

// GET ALL JOBS (with optional filters)
app.get("/jobs", verifyToken, (req, res) => {
  try {
    if (!db) {
      return res.status(500).json({ message: "Database is not connected" });
    }

    const { employment_type, minimum_package, search } = req.query;

    let query = "SELECT * FROM jobs WHERE 1=1";
    const params = [];

    // 1. Employment type filter
    if (employment_type) {
      const types = employment_type
        .split(",")
        .map(normalizeEmploymentType)
        .filter(Boolean);

      if (types.length > 0) {
        const placeholders = types.map(() => "?").join(",");
        query += ` AND employment_type IN (${placeholders})`;
        params.push(...types);
      }
    }

    // 2. Minimum salary filter (converts "19 LPA" to 1900000)
    if (minimum_package) {
      const minSalary = Number(minimum_package);

      if (!Number.isNaN(minSalary) && minSalary > 0) {
        query += " AND (CAST(package_per_annum AS REAL) * 100000) >= ?";
        params.push(minSalary);
      }
    }

    // 3. Search filter (matches job title or description)
    if (search && search.trim() !== "") {
      const searchText = `%${search.trim()}%`;
      query += " AND (title LIKE ? OR job_description LIKE ?)";
      params.push(searchText, searchText);
    }

    const jobs = queryAll(query, params);
    return res.json(jobs);
  } catch (err) {
    console.error("Error fetching jobs:", err);
    return res.status(500).json({ message: "Error fetching jobs" });
  }
});

// GET SINGLE JOB BY ID
app.get("/jobs/:id", verifyToken, (req, res) => {
  try {
    if (!db) {
      return res.status(500).json({ message: "Database is not connected" });
    }

    const job = queryOne("SELECT * FROM jobs WHERE id = ?", [req.params.id]);

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    return res.json(job);
  } catch (err) {
    console.error("Error fetching job details:", err);
    return res.status(500).json({ message: "Error fetching job" });
  }
});

// Create SQLite tables and add sample jobs if the jobs table is empty
const setupDatabase = async () => {
  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      title TEXT,
      rating INTEGER,
      company_logo_url TEXT,
      company_website_url TEXT,
      location TEXT,
      job_description TEXT,
      employment_type TEXT,
      package_per_annum TEXT
    )
  `);

  const countRow = queryOne("SELECT COUNT(*) AS count FROM jobs");

  if (!countRow || countRow.count === 0) {
    const insertSql = `
      INSERT OR IGNORE INTO jobs (
        id,
        title,
        rating,
        company_logo_url,
        company_website_url,
        location,
        job_description,
        employment_type,
        package_per_annum
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const job of jobsData) {
      db.run(insertSql, [
        job.id,
        job.title,
        job.rating,
        job.company_logo_url,
        job.company_website_url,
        job.location,
        job.job_description,
        job.employment_type,
        job.package_per_annum,
      ]);
    }

    console.log(`Seeded ${jobsData.length} jobs into SQLite`);
  } else {
    // Also update existing jobs if their company website URL is still empty
    for (const job of jobsData) {
      db.run(
        "UPDATE jobs SET company_website_url = ? WHERE id = ? AND (company_website_url IS NULL OR company_website_url = '')",
        [job.company_website_url, job.id]
      );
    }
  }

  saveDatabase();
  console.log("SQLite database (sql.js) connected");
};

// Connect to SQLite and start server
const startServer = async () => {
  try {
    await setupDatabase();
    lastDbError = null;
  } catch (err) {
    db = null;
    lastDbError = err.message || String(err);
    console.error("SQLite setup failed:", lastDbError);
  }

  const port = process.env.PORT || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on port ${port}`);
  });
};

startServer();
