require("dotenv").config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
  database: process.env.DB_NAME || "proyectojs",
  port: Number(process.env.DB_PORT || 3306),
  waitForConnections: true,
  connectionLimit: 10,
});

// ===== helper: detectar columnas reales =====
let USERS_HAS_PASSWORD = null; // "password" o "password_" o null
let USERS_HAS_CREATED_AT = false;

async function detectUsersSchema() {
  const [cols] = await pool.execute("SHOW COLUMNS FROM usuarios");
  const names = cols.map(c => String(c.Field).toLowerCase());

  if (names.includes("password")) USERS_HAS_PASSWORD = "password";
  else if (names.includes("password_")) USERS_HAS_PASSWORD = "password_";
  else USERS_HAS_PASSWORD = null;

  USERS_HAS_CREATED_AT = names.includes("created_at");

  console.log("✅ usuarios.password col =", USERS_HAS_PASSWORD);
  console.log("✅ usuarios.created_at =", USERS_HAS_CREATED_AT);
}

detectUsersSchema().catch(e => console.log("SCHEMA DETECT ERROR:", e));

// --- DEBUG: salud + prueba de DB ---
app.get("/health", async (req, res) => {
  try {
    const [r1] = await pool.execute("SELECT 1 AS ok");
    res.json({
      ok: true,
      detected: { passwordCol: USERS_HAS_PASSWORD, hasCreatedAt: USERS_HAS_CREATED_AT },
      env: {
        DB_HOST: process.env.DB_HOST,
        DB_USER: process.env.DB_USER,
        DB_NAME: process.env.DB_NAME,
        DB_PORT: process.env.DB_PORT,
        JWT_SECRET_set: Boolean(process.env.JWT_SECRET),
      },
      db: r1,
    });
  } catch (e) {
    res.status(500).json({ ok: false, where: "db", detail: String(e.message || e) });
  }
});

// JWT middleware
function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ ok: false, error: "No token" });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ ok: false, error: "Token inválido" });
  }
}

// pages
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/panel", (req, res) => res.sendFile(path.join(__dirname, "panel.html")));

// --- AUTH: LOGIN ---
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ ok: false, error: "Faltan datos" });

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ ok: false, error: "JWT_SECRET no está definido en .env" });
    }

    if (!USERS_HAS_PASSWORD) {
      return res.status(500).json({ ok: false, error: "La tabla usuarios no tiene columna password/password_" });
    }

    const sql = `SELECT ID, CORREO, \`${USERS_HAS_PASSWORD}\` AS pwd FROM usuarios WHERE CORREO = ? LIMIT 1`;
    const [rows] = await pool.execute(sql, [email]);

    if (!rows.length) return res.status(401).json({ ok: false, error: "Usuario no existe" });

    const u = rows[0];
    if (String(password) !== String(u.pwd)) {
      return res.status(401).json({ ok: false, error: "Password incorrecto" });
    }

    const token = jwt.sign({ id: u.ID, email: u.CORREO }, process.env.JWT_SECRET, { expiresIn: "24h" });
    return res.json({ ok: true, token });
  } catch (e) {
    console.log("LOGIN ERROR:", e);
    return res.status(500).json({ ok: false, error: "Error servidor", detail: String(e.message || e) });
  }
});

// --- AUTH: REGISTER ---
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, nombre = "", apellido = "" } = req.body || {};
    if (!email || !password) return res.status(400).json({ ok: false, error: "Faltan datos" });

    if (!USERS_HAS_PASSWORD) {
      return res.status(500).json({ ok: false, error: "La tabla usuarios no tiene columna password/password_" });
    }

    const [exists] = await pool.execute("SELECT ID FROM usuarios WHERE CORREO = ? LIMIT 1", [email]);
    if (exists.length) return res.status(409).json({ ok: false, error: "Usuario ya existe" });

    // armamos INSERT según columnas reales
    const pwdCol = USERS_HAS_PASSWORD;

    if (USERS_HAS_CREATED_AT) {
      await pool.execute(
        `INSERT INTO usuarios (NOMBRE, APELLIDO, CORREO, \`${pwdCol}\`, created_at) VALUES (?,?,?,?,NOW())`,
        [nombre, apellido, email, password]
      );
    } else {
      await pool.execute(
        `INSERT INTO usuarios (NOMBRE, APELLIDO, CORREO, \`${pwdCol}\`) VALUES (?,?,?,?)`,
        [nombre, apellido, email, password]
      );
    }

    return res.json({ ok: true, msg: "Usuario creado" });
  } catch (e) {
    console.log("REGISTER ERROR:", e);
    return res.status(500).json({ ok: false, error: "Error servidor", detail: String(e.message || e) });
  }
});

// --- CRUD PRODUCTOS ---
app.get("/api/productos", auth, async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM productos ORDER BY id DESC");
    return res.json({ ok: true, productos: rows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Error list", detail: String(e.message || e) });
  }
});

app.post("/api/productos", auth, async (req, res) => {
  try {
    const { nombre, descripcion, precio, stock } = req.body || {};
    if (!nombre || precio === undefined) return res.status(400).json({ ok: false, error: "nombre y precio requeridos" });

    await pool.execute(
      "INSERT INTO productos (nombre, descripcion, precio, stock) VALUES (?,?,?,?)",
      [nombre, descripcion ?? null, Number(precio), stock === undefined ? 0 : Number(stock)]
    );

    return res.status(201).json({ ok: true, msg: "Producto creado" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Error create", detail: String(e.message || e) });
  }
});

app.put("/api/productos/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { nombre, descripcion, precio, stock } = req.body || {};

    await pool.execute(
      "UPDATE productos SET nombre=?, descripcion=?, precio=?, stock=? WHERE id=?",
      [nombre, descripcion ?? null, Number(precio), Number(stock ?? 0), id]
    );

    return res.json({ ok: true, msg: "Actualizado" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Error update", detail: String(e.message || e) });
  }
});

app.delete("/api/productos/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.execute("DELETE FROM productos WHERE id=?", [id]);
    return res.json({ ok: true, msg: "Eliminado" });
  } catch (e) {
    return res.status(500).json({ ok: false, error: "Error delete", detail: String(e.message || e) });
  }
});

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => console.log(`Servidor corriendo en http://localhost:${PORT}`));