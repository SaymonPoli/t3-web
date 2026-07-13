const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const webpush = require("web-push");
const path = require("path");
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

// Schemas & Models
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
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

// Login / Find or create user
app.post("/api/users", async (req, res) => {
  try {
    const { username } = req.body;
    if (!username) {
      return res.status(400).json({ error: "Username is required" });
    }
    // Trim and normalize username
    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername) {
      return res.status(400).json({ error: "Username cannot be empty" });
    }
    
    let user = await User.findOne({ username: normalizedUsername });
    if (!user) {
      user = new User({ username: normalizedUsername });
      await user.save();
    }
    res.json(user);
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
