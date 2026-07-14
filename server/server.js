const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const webpush = require("web-push");
const path = require("path");
const crypto = require("crypto");
const chaves = require("./chaves.json");

const app = express();
const PORT = process.env.PORT || 4500;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/marketing-campaign";

app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch(err => console.error("Could not connect to MongoDB:", err));

// CPF validation helper
function validateCPF(cpf) {
  const cleanCPF = cpf.replace(/\D/g, "");
  if (cleanCPF.length !== 11 || /^(\d)\1{10}$/.test(cleanCPF)) {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cleanCPF.charAt(9))) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
  }
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cleanCPF.charAt(10))) return false;

  return true;
}

// Password hashing helper
function hashPassword(password, salt) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString("hex");
  }
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { salt, hash };
}

// Schemas & Models
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  cpf: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  passwordSalt: { type: String, required: true },
  pushSubscription: { type: Object, default: null }
});
const User = mongoose.model("User", UserSchema);

const QRCodeSchema = new mongoose.Schema({
  code: { type: String, required: true },
  username: { type: String, required: true },
  scanDate: { type: Date, default: Date.now }
});
QRCodeSchema.index({ code: 1, username: 1 }, { unique: true });
const QRCode = mongoose.model("QRCode", QRCodeSchema);

// Set VAPID details
const SUBJECT = "mailto:fabio.rocha@gmail.com";
webpush.setVapidDetails(SUBJECT, chaves.publicKey, chaves.privateKey);

// API Routes

// User Registration
app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, cpf, password } = req.body;
    if (!username || !cpf || !password) {
      return res.status(400).json({ error: "Nome de usuário, CPF e senha são obrigatórios." });
    }

    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername) {
      return res.status(400).json({ error: "O nome de usuário não pode ser vazio." });
    }

    const cleanCPF = cpf.replace(/\D/g, "");
    if (!validateCPF(cleanCPF)) {
      return res.status(400).json({ error: "CPF inválido." });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres." });
    }

    // Check if CPF already exists
    const existingCpf = await User.findOne({ cpf: cleanCPF });
    if (existingCpf) {
      return res.status(400).json({ error: "CPF já cadastrado." });
    }

    // Check if Username already exists
    const existingUsername = await User.findOne({ username: normalizedUsername });
    if (existingUsername) {
      return res.status(400).json({ error: "Nome de usuário já cadastrado." });
    }

    // Hash password
    const { salt, hash } = hashPassword(password);

    const user = new User({
      username: normalizedUsername,
      cpf: cleanCPF,
      passwordHash: hash,
      passwordSalt: salt
    });

    await user.save();
    res.status(201).json({ username: user.username, cpf: user.cpf });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// User Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { cpf, password } = req.body;
    if (!cpf || !password) {
      return res.status(400).json({ error: "CPF e senha são obrigatórios." });
    }

    const cleanCPF = cpf.replace(/\D/g, "");
    const user = await User.findOne({ cpf: cleanCPF });
    if (!user) {
      return res.status(401).json({ error: "CPF ou senha incorretos." });
    }

    const { hash } = hashPassword(password, user.passwordSalt);
    if (hash !== user.passwordHash) {
      return res.status(401).json({ error: "CPF ou senha incorretos." });
    }

    res.json({ username: user.username, cpf: user.cpf });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update/Save Push Subscription
app.post("/api/users/:username/subscribe", async (req, res) => {
  try {
    const { username } = req.params;
    const { subscription } = req.body;
    
    const normalizedUsername = username.trim().toLowerCase();
    let user = await User.findOne({ username: normalizedUsername });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    user.pushSubscription = subscription;
    await user.save();
    res.json({ message: "Subscription saved successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Register a scanned QR-Code
app.post("/api/qrcodes", async (req, res) => {
  try {
    const { username, code } = req.body;
    if (!username || !code) {
      return res.status(400).json({ error: "Username and code are required" });
    }
    
    const normalizedUsername = username.trim().toLowerCase();
    // Check if user exists
    const user = await User.findOne({ username: normalizedUsername });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    // Check if already registered by this user
    const existing = await QRCode.findOne({ code, username: normalizedUsername });
    if (existing) {
      return res.status(400).json({ error: "Este QR-Code já foi cadastrado por você!" });
    }
    
    const qrRecord = new QRCode({ code, username: normalizedUsername });
    await qrRecord.save();
    res.status(201).json(qrRecord);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get registered QR-Codes for a user
app.get("/api/qrcodes", async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) {
      return res.status(400).json({ error: "Username is required" });
    }
    
    const normalizedUsername = username.trim().toLowerCase();
    const qrCodes = await QRCode.find({ username: normalizedUsername }).sort({ scanDate: -1 });
    res.json(qrCodes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve frontend in production (if built)
app.use(express.static(path.join(__dirname, "../client/dist")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/dist/index.html"), (err) => {
    if (err) {
      res.status(200).send("Backend server is running. Front-end not built yet.");
    }
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
