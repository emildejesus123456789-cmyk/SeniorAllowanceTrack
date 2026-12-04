const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

const JWT_SECRET = process.env.JWT_SECRET || "sat_dev_secret_key";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;

// --- Middleware ---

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

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ message: "Administrator access required." });
  }
  next();
};

// --- Helpers ---

const getNextCardId = async (conn, lock = false) => {
  const prefix = `OSCA-${new Date().getFullYear()}-`;

  const [rows] = await conn.query(
    `SELECT card_id
     FROM beneficiaries
     WHERE card_id LIKE ?
     ORDER BY CAST(SUBSTRING_INDEX(card_id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1 ${lock ? "FOR UPDATE" : ""}`,
    [`${prefix}%`],
  );

  let nextNumber = 1;
  if (rows.length > 0) {
    const lastSuffix = parseInt(rows[0].card_id.split("-").pop(), 10);
    if (!Number.isNaN(lastSuffix)) nextNumber = lastSuffix + 1;
  }

  return `${prefix}${String(nextNumber).padStart(4, "0")}`;
};

const resolveBeneficiaryId = async (req) => {
  if (req.user?.beneficiary_id) return req.user.beneficiary_id;
  if (!req.user?.admin_id) return null;

  const [adminRows] = await db.query(
    "SELECT beneficiary_id FROM admins WHERE admin_id = ? LIMIT 1",
    [req.user.admin_id],
  );
  return adminRows[0]?.beneficiary_id || null;
};

const getPasswordError = (password) => {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "Password must be 72 bytes or fewer.";
  }
  return null;
};

const normalizePhMobile = (value) => {
  const compact = String(value || "").replace(/[\s-]/g, "");
  const match = compact.match(/^(?:\+63|63|0)(9\d{9})$/);
  return match ? `0${match[1]}` : null;
};

// --- Auth + Self-Service ---

router.post("/login", async (req, res) => {
  try {
    const { identifier, email, username, password } = req.body;
    const loginId = (identifier || email || username || "").trim();

    if (!loginId || !password) {
      return res
        .status(400)
        .json({ message: "Email or OSCA ID and password are required." });
    }

    const [rows] = await db.query(
      `SELECT a.admin_id,
              a.full_name,
              a.email,
              a.password_hash,
              a.role,
              a.beneficiary_id,
              b.card_id
       FROM admins a
       LEFT JOIN beneficiaries b ON a.beneficiary_id = b.beneficiary_id
       WHERE a.email = ? OR b.card_id = ?
       LIMIT 1`,
      [loginId, loginId],
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const account = rows[0];
    const isMatch = await bcrypt.compare(password, account.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      {
        admin_id: account.admin_id,
        role: account.role,
        beneficiary_id: account.beneficiary_id,
      },
      JWT_SECRET,
      { expiresIn: "12h" },
    );

    res.json({
      token,
      admin: {
        admin_id: account.admin_id,
        full_name: account.full_name,
        email: account.email,
        role: account.role,
        beneficiary_id: account.beneficiary_id,
        card_id: account.card_id || null,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Failed to log in." });
  }
});

router.get("/me", verifyToken, async (req, res) => {
  try {
    const beneficiaryId = await resolveBeneficiaryId(req);

    if (!beneficiaryId) {
      return res.status(404).json({
        message: "No senior citizen card is linked to this account.",
      });
    }

    const [rows] = await db.query(
      `SELECT *
       FROM beneficiaries
       WHERE beneficiary_id = ?
       LIMIT 1`,
      [beneficiaryId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Beneficiary record not found." });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("Error loading user card:", err);
    res.status(500).json({ message: "Failed to load card details." });
  }
});

const E_WALLETS = { GCASH: "GCash", MAYA: "Maya" };

router.post("/me/withdraw", verifyToken, async (req, res) => {
  if (req.user?.role !== "USER") {
    return res
      .status(403)
      .json({ message: "Only senior citizen accounts can use this." });
  }

  const walletLabel = E_WALLETS[String(req.body.wallet || "").toUpperCase()];
  const mobile = normalizePhMobile(req.body.mobile_number);
  const amount = Number(req.body.amount);

  if (!walletLabel) {
    return res.status(400).json({ message: "Choose a valid e-wallet." });
  }
  if (!mobile) {
    return res.status(400).json({
      message: "Enter a valid Philippine mobile number (e.g. 0917 123 4567).",
    });
  }
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    Number(amount.toFixed(2)) !== amount
  ) {
    return res.status(400).json({
      message: "Enter an amount greater than ₱0 with at most 2 decimals.",
    });
  }

  const conn = await db.getConnection();
  try {
    const beneficiaryId = await resolveBeneficiaryId(req);
    if (!beneficiaryId) {
      return res.status(404).json({
        message: "No senior citizen card is linked to this account.",
      });
    }

    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT account_balance, status FROM beneficiaries WHERE beneficiary_id = ? FOR UPDATE",
      [beneficiaryId],
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Beneficiary record not found." });
    }
    if (rows[0].status !== "ACTIVE") {
      await conn.rollback();
      return res
        .status(400)
        .json({ message: "This account is not active for withdrawals." });
    }

    const balance = Number(rows[0].account_balance);
    if (amount > balance) {
      await conn.rollback();
      return res
        .status(400)
        .json({ message: "Insufficient account balance for this withdrawal." });
    }

    const newBalance = Number((balance - amount).toFixed(2));
    const reference_no = `EW-${Date.now()}-${crypto.randomInt(1000, 10000)}`;

    await conn.query(
      `INSERT INTO transactions (reference_no, beneficiary_id, type, amount, balance_after, claimed_by, processed_by)
       VALUES (?, ?, 'WITHDRAWAL', ?, ?, ?, ?)`,
      [
        reference_no,
        beneficiaryId,
        amount,
        newBalance,
        `${walletLabel} ${mobile} (demo)`,
        req.user.admin_id,
      ],
    );

    await conn.query(
      "UPDATE beneficiaries SET account_balance = ? WHERE beneficiary_id = ?",
      [newBalance, beneficiaryId],
    );

    await conn.commit();

    res.status(201).json({
      message: "Withdrawal recorded (demo — no real e-wallet transfer).",
      reference_no,
      wallet: walletLabel,
      mobile_number: mobile,
      amount,
      new_balance: newBalance,
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error("Self-service withdrawal error:", err);
    res.status(500).json({ message: "Failed to process withdrawal." });
  } finally {
    conn.release();
  }
});

// --- Beneficiary Management ---

router.get("/next-id", verifyToken, requireAdmin, async (req, res) => {
  try {
    res.json({ next_card_id: await getNextCardId(db) });
  } catch (error) {
    console.error("Error computing next card id:", error);
    res.status(500).json({ message: "Failed to compute next OSCA ID." });
  }
});

router.get("/", verifyToken, requireAdmin, async (req, res) => {
  try {
    const [beneficiaries] = await db.query(
      "SELECT * FROM beneficiaries ORDER BY beneficiary_id DESC",
    );
    res.json(beneficiaries);
  } catch (error) {
    console.error("Error loading beneficiaries:", error);
    res.status(500).json({
      message: "Failed to load beneficiaries",
    });
  }
});

router.post("/", verifyToken, requireAdmin, async (req, res) => {
  const {
    full_name,
    contact_number,
    birthdate,
    sex,
    barangay,
    address,
    photo_url,
    representative_name,
    representative_relation,
    account_balance,
    status,
    email,
    password,
  } = req.body;

  if (!full_name || !full_name.trim() || !barangay) {
    return res
      .status(400)
      .json({ message: "Full name and barangay are required." });
  }

  const loginEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";
  const wantsAccount = Boolean(loginEmail || rawPassword);

  if (wantsAccount) {
    if (!loginEmail || !rawPassword) {
      return res.status(400).json({
        message:
          "Enter both an email and a password to create a portal account, or leave both blank.",
      });
    }
    if (!EMAIL_RE.test(loginEmail)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (rawPassword.length < 8) {
      return res
        .status(400)
        .json({ message: "Password must be at least 8 characters." });
    }
    if (Buffer.byteLength(rawPassword, "utf8") > 72) {
      return res
        .status(400)
        .json({ message: "Password must be 72 bytes or fewer." });
    }
    if (status === "DECEASED") {
      return res.status(400).json({
        message:
          "A portal account can't be created for a deceased beneficiary.",
      });
    }
  }

  const passwordHash = wantsAccount
    ? await bcrypt.hash(rawPassword, BCRYPT_ROUNDS)
    : null;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    if (wantsAccount) {
      const [existing] = await conn.query(
        "SELECT admin_id FROM admins WHERE email = ? LIMIT 1",
        [loginEmail],
      );
      if (existing.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          message: "That email is already used by another account.",
        });
      }
    }

    const generatedCardId = await getNextCardId(conn, true);

    const [result] = await conn.query(
      `INSERT INTO beneficiaries (
        card_id,
        full_name,
        contact_number,
        birthdate,
        sex,
        barangay,
        address,
        photo_url,
        representative_name,
        representative_relation,
        account_balance,
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generatedCardId,
        full_name.trim(),
        contact_number || null,
        birthdate || null,
        sex || "FEMALE",
        barangay,
        address || null,
        photo_url || null,
        representative_name || null,
        representative_relation || null,
        Number(account_balance) || 0,
        status || "ACTIVE",
      ],
    );

    if (wantsAccount) {
      await conn.query(
        `INSERT INTO admins (full_name, email, password_hash, role, beneficiary_id)
         VALUES (?, ?, ?, 'USER', ?)`,
        [full_name.trim(), loginEmail, passwordHash, result.insertId],
      );
    }

    await conn.commit();

    res.status(201).json({
      message: wantsAccount
        ? "Beneficiary registered and portal account created."
        : "Beneficiary registered successfully.",
      beneficiary_id: result.insertId,
      card_id: generatedCardId,
      account_created: wantsAccount,
      account_email: wantsAccount ? loginEmail : null,
    });
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error("Error registering beneficiary:", error);

    if (error.code === "ER_DUP_ENTRY") {
      const isEmailConflict = /email|admins/i.test(error.sqlMessage || "");
      return res.status(409).json({
        message: isEmailConflict
          ? "That email is already used by another account."
          : "Duplicate OSCA ID conflict detected. Please try submitting again.",
      });
    }
    res.status(500).json({
      message: error.sqlMessage || "Failed to register new beneficiary.",
    });
  } finally {
    conn.release();
  }
});

// Create admin account
router.post("/admins", verifyToken, requireAdmin, async (req, res) => {
  const { full_name, email, password, confirm_password } = req.body;

  const name = typeof full_name === "string" ? full_name.trim() : "";
  const loginEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const rawPassword = typeof password === "string" ? password : "";

  // Validation
  if (!name) {
    return res.status(400).json({ message: "Full name is required." });
  }
  if (name.length > 100) {
    return res
      .status(400)
      .json({ message: "Full name must be 100 characters or fewer." });
  }
  if (!loginEmail || !EMAIL_RE.test(loginEmail)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  const passwordError = getPasswordError(rawPassword);
  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }
  if (rawPassword !== confirm_password) {
    return res.status(400).json({ message: "Passwords do not match." });
  }

  try {
    // Duplicate email
    const [existing] = await db.query(
      "SELECT admin_id FROM admins WHERE email = ? LIMIT 1",
      [loginEmail],
    );
    if (existing.length > 0) {
      return res.status(409).json({
        message: "That email is already used by another account.",
      });
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

    const [result] = await db.query(
      `INSERT INTO admins (full_name, email, password_hash, role)
       VALUES (?, ?, ?, 'ADMIN')`,
      [name, loginEmail, passwordHash],
    );

    res.status(201).json({
      message: "Admin account created.",
      admin: {
        admin_id: result.insertId,
        full_name: name,
        email: loginEmail,
        role: "ADMIN",
      },
    });
  } catch (error) {
    console.error("Error creating admin account:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "That email is already used by another account.",
      });
    }
    res.status(500).json({ message: "Failed to create admin account." });
  }
});

router.put("/:id", verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      card_id,
      full_name,
      birthdate,
      barangay,
      photo_url,
      representative_name,
      representative_relation,
      account_balance,
      status,
    } = req.body;

    if (
      !Number.isInteger(Number(id)) ||
      Number(id) < 1 ||
      !card_id ||
      typeof card_id !== "string" ||
      !card_id.trim() ||
      !full_name ||
      typeof full_name !== "string" ||
      !full_name.trim() ||
      !birthdate ||
      !barangay ||
      typeof barangay !== "string" ||
      !barangay.trim()
    ) {
      return res.status(400).json({
        message: "Please enter valid beneficiary details.",
      });
    }

    const [result] = await db.query(
      `UPDATE beneficiaries
       SET card_id = ?,
           full_name = ?,
           birthdate = ?,
           barangay = ?,
           photo_url = ?,
           representative_name = ?,
           representative_relation = ?,
           account_balance = ?,
           status = ?
       WHERE beneficiary_id = ?`,
      [
        card_id.trim(),
        full_name.trim(),
        birthdate,
        barangay.trim(),
        photo_url && typeof photo_url === "string" && photo_url.trim()
          ? photo_url.trim()
          : null,
        representative_name ? representative_name.trim() : null,
        representative_relation ? representative_relation.trim() : null,
        Number.isFinite(Number(account_balance))
          ? Number(account_balance)
          : 0.0,
        status && ["ACTIVE", "DECEASED"].includes(status) ? status : "ACTIVE",
        Number(id),
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Beneficiary not found.",
      });
    }

    res.json({
      message: "Beneficiary updated successfully",
    });
  } catch (error) {
    console.error("Error updating beneficiary:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message:
          "That OSCA Card ID is already assigned to another beneficiary.",
      });
    }
    res.status(500).json({
      message: error.sqlMessage || "Failed to update beneficiary",
    });
  }
});

router.delete("/:id", verifyToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Invalid beneficiary ID." });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT beneficiary_id, status FROM beneficiaries WHERE beneficiary_id = ?",
      [id],
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Beneficiary not found." });
    }

    if (rows[0].status === "DECEASED") {
      await conn.query("DELETE FROM transactions WHERE beneficiary_id = ?", [
        id,
      ]);
    }

    await conn.query(
      "DELETE FROM admins WHERE beneficiary_id = ? AND role = 'USER'",
      [id],
    );

    const [result] = await conn.query(
      "DELETE FROM beneficiaries WHERE beneficiary_id = ?",
      [id],
    );

    await conn.commit();

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Beneficiary not found." });
    }

    res.json({ message: "Beneficiary deleted successfully" });
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error("Error deleting beneficiary:", error);

    if (error.code === "ER_ROW_IS_REFERENCED_2" || error.errno === 1451) {
      return res.status(400).json({
        message:
          "Cannot delete an ACTIVE beneficiary with existing transaction records. Set status to DECEASED first if you intend to purge their record.",
      });
    }

    res.status(500).json({
      message: error.sqlMessage || "Failed to delete beneficiary",
    });
  } finally {
    conn.release();
  }
});

module.exports = router;
