const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const JWT_SECRET = process.env.JWT_SECRET || "sat_dev_secret_key";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;
const MAX_NAME_LENGTH = 100;

/* ------------------------------------------------------------------ */
/* Middleware                                                          */
/* ------------------------------------------------------------------ */

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Access token required." });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

router.use(verifyToken);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const loadAccountWithHash = async (adminId) => {
  const [rows] = await db.query(
    `SELECT admin_id, full_name, email, password_hash, role, beneficiary_id
     FROM admins
     WHERE admin_id = ?
     LIMIT 1`,
    [adminId],
  );
  return rows[0] || null;
};

const loadPublicAccount = async (adminId) => {
  const [rows] = await db.query(
    `SELECT a.admin_id,
            a.full_name,
            a.email,
            a.role,
            a.beneficiary_id,
            b.card_id
     FROM admins a
     LEFT JOIN beneficiaries b ON a.beneficiary_id = b.beneficiary_id
     WHERE a.admin_id = ?
     LIMIT 1`,
    [adminId],
  );
  if (rows.length === 0) return null;
  return { ...rows[0], card_id: rows[0].card_id || null };
};

const getPasswordError = (password) => {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "Password must be 72 bytes or fewer.";
  }
  return null;
};

/* ------------------------------------------------------------------ */
/* GET /api/account  ->  current account details                       */
/* ------------------------------------------------------------------ */

router.get("/", async (req, res) => {
  try {
    const account = await loadPublicAccount(req.user.admin_id);
    if (!account) {
      return res.status(404).json({ message: "Account not found." });
    }
    res.json({ admin: account });
  } catch (err) {
    console.error("Error loading account:", err);
    res.status(500).json({ message: "Failed to load account details." });
  }
});

/* ------------------------------------------------------------------ */
/* PUT /api/account/profile  ->  change display name and/or email      */
/* ------------------------------------------------------------------ */

router.put("/profile", async (req, res) => {
  const { full_name, email, current_password } = req.body;

  const name = typeof full_name === "string" ? full_name.trim() : "";
  const loginEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";

  // Validation
  if (!name) {
    return res.status(400).json({ message: "Display name is required." });
  }
  if (name.length > MAX_NAME_LENGTH) {
    return res.status(400).json({
      message: `Display name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    });
  }
  if (!loginEmail || !EMAIL_RE.test(loginEmail)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (typeof current_password !== "string" || !current_password) {
    return res
      .status(400)
      .json({ message: "Enter your current password to save changes." });
  }

  try {
    const account = await loadAccountWithHash(req.user.admin_id);
    if (!account) {
      return res.status(404).json({ message: "Account not found." });
    }

    const isMatch = await bcrypt.compare(
      current_password,
      account.password_hash,
    );
    if (!isMatch) {
      return res
        .status(403)
        .json({ message: "Current password is incorrect." });
    }

    if (name === account.full_name && loginEmail === account.email) {
      return res.status(400).json({ message: "No changes to save." });
    }

    if (loginEmail !== account.email) {
      const [taken] = await db.query(
        "SELECT admin_id FROM admins WHERE email = ? AND admin_id <> ? LIMIT 1",
        [loginEmail, account.admin_id],
      );
      if (taken.length > 0) {
        return res.status(409).json({
          message: "That email is already used by another account.",
        });
      }
    }

    await db.query(
      "UPDATE admins SET full_name = ?, email = ? WHERE admin_id = ?",
      [name, loginEmail, account.admin_id],
    );

    res.json({
      message: "Account details updated.",
      admin: await loadPublicAccount(account.admin_id),
    });
  } catch (err) {
    console.error("Error updating profile:", err);

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "That email is already used by another account.",
      });
    }
    res.status(500).json({ message: "Failed to update account details." });
  }
});

/* ------------------------------------------------------------------ */
/* PUT /api/account/password  ->  change password                      */
/* ------------------------------------------------------------------ */

router.put("/password", async (req, res) => {
  const { current_password, new_password, confirm_password } = req.body;

  // Validation
  if (typeof current_password !== "string" || !current_password) {
    return res.status(400).json({ message: "Enter your current password." });
  }
  if (typeof new_password !== "string" || !new_password) {
    return res.status(400).json({ message: "Enter a new password." });
  }

  const passwordError = getPasswordError(new_password);
  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }
  if (new_password !== confirm_password) {
    return res
      .status(400)
      .json({ message: "New password and confirmation do not match." });
  }
  if (new_password === current_password) {
    return res.status(400).json({
      message: "New password must be different from the current password.",
    });
  }

  try {
    const account = await loadAccountWithHash(req.user.admin_id);
    if (!account) {
      return res.status(404).json({ message: "Account not found." });
    }

    const isMatch = await bcrypt.compare(
      current_password,
      account.password_hash,
    );
    if (!isMatch) {
      return res
        .status(403)
        .json({ message: "Current password is incorrect." });
    }

    const newHash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
    await db.query("UPDATE admins SET password_hash = ? WHERE admin_id = ?", [
      newHash,
      account.admin_id,
    ]);

    res.json({ message: "Password changed successfully." });
  } catch (err) {
    console.error("Error changing password:", err);
    res.status(500).json({ message: "Failed to change password." });
  }
});

module.exports = router;
