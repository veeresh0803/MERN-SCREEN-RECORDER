const express = require("express");
const cors = require("cors");
const multer = require("multer");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Upload folder
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// SQLite setup
const db = new sqlite3.Database("./database.db", (err) => {
  if (err) {
    console.error("Error opening DB", err.message);
  } else {
    console.log("Connected to SQLite DB ✅");
    db.run(
      `CREATE TABLE IF NOT EXISTS recordings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT,
        filepath TEXT,
        filesize INTEGER,
        createdAt TEXT
      )`
    );
  }
});

// ================== ROUTES ==================

// Upload recording
app.post("/api/recordings", upload.single("video"), (req, res) => {
  const { filename, path: filepath, size } = req.file;
  const createdAt = new Date().toISOString();

  db.run(
    `INSERT INTO recordings (filename, filepath, filesize, createdAt) VALUES (?,?,?,?)`,
    [filename, filepath, size, createdAt],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        message: "Recording uploaded successfully",
        recording: { id: this.lastID, filename, filepath, size, createdAt },
      });
    }
  );
});

// Get all recordings
app.get("/api/recordings", (req, res) => {
  db.all(`SELECT * FROM recordings ORDER BY createdAt DESC`, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Stream a recording by ID
app.get("/api/recordings/:id", (req, res) => {
  const id = req.params.id;
  db.get(`SELECT * FROM recordings WHERE id = ?`, [id], (err, row) => {
    if (err || !row) {
      return res.status(404).json({ error: "Recording not found" });
    }
    res.sendFile(path.resolve(row.filepath));
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
