const express = require("express");
const bcrypt = require("bcrypt");
const cors = require("cors");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");
require("dotenv").config();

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

// Database pool (automatically reconnects if a connection drops)
let db = null;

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
  res.json({
    message: "Jobby backend is running!",
    database: db ? "connected" : "disconnected",
  });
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

    const [rows] = await db.query(
      "SELECT id FROM users WHERE username = ?",
      [cleanUsername]
    );

    if (rows.length > 0) {
      return res.status(409).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.query("INSERT INTO users (username, password) VALUES (?, ?)", [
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

    const [rows] = await db.query("SELECT * FROM users WHERE username = ?", [
      cleanUsername,
    ]);

    const user = rows[0];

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
app.get("/jobs", verifyToken, async (req, res) => {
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
        query += `
          AND (
            CAST(SUBSTRING_INDEX(package_per_annum, ' ', 1) AS DECIMAL(10,2)) * 100000
          ) >= ?
        `;
        params.push(minSalary);
      }
    }

    // 3. Search filter (matches job title or description)
    if (search && search.trim() !== "") {
      const searchText = `%${search.trim()}%`;
      query += " AND (title LIKE ? OR job_description LIKE ?)";
      params.push(searchText, searchText);
    }

    const [jobs] = await db.query(query, params);
    return res.json(jobs);
  } catch (err) {
    console.error("Error fetching jobs:", err);
    return res.status(500).json({ message: "Error fetching jobs" });
  }
});

// GET SINGLE JOB BY ID
app.get("/jobs/:id", verifyToken, async (req, res) => {
  try {
    if (!db) {
      return res.status(500).json({ message: "Database is not connected" });
    }

    const [rows] = await db.query("SELECT * FROM jobs WHERE id = ?", [
      req.params.id,
    ]);

    if (rows.length === 0) {
      return res.status(404).json({ message: "Job not found" });
    }

    return res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching job details:", err);
    return res.status(500).json({ message: "Error fetching job" });
  }
});

// Connect to database and start server (always start server after all routes are defined)
const startServer = async () => {
  try {
    if (!process.env.MY_SQL_URL) {
      console.log("MY_SQL_URL is missing in environment variables");
    } else {
      const pool = mysql.createPool({
        uri: process.env.MY_SQL_URL,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
      });

      // Test connection and make sure tables exist before marking DB as connected
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(255) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS jobs (
          id VARCHAR(255) PRIMARY KEY,
          title VARCHAR(255),
          rating INT,
          company_logo_url TEXT,
          company_website_url TEXT,
          location VARCHAR(255),
          job_description TEXT,
          employment_type VARCHAR(255),
          package_per_annum VARCHAR(255)
        )
      `);

      db = pool;
      console.log("Database connected");
    }
  } catch (err) {
    db = null;
    console.error("DB connection failed:", err.code || err.message);
  }

  const port = process.env.PORT || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on port ${port}`);
  });
};

startServer();
