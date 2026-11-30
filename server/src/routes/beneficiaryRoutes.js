const express = require("express");
const router = express.Router();
const db = require("../config/db");

// GET: Load all beneficiaries
router.get("/", async (req, res) => {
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

// POST /api/beneficiaries - Register a new beneficiary with auto-generated OSCA ID
router.post("/", async (req, res) => {
  try {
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
    } = req.body;

    if (!full_name || !full_name.trim() || !barangay) {
      return res
        .status(400)
        .json({ message: "Full name and barangay are required." });
    }

    const currentYear = new Date().getFullYear();
    const prefix = `OSCA-${currentYear}-`;

    // Find the highest numeric suffix used for the current year
    const [latestRows] = await db.query(
      `SELECT card_id 
       FROM beneficiaries 
       WHERE card_id LIKE ? 
       ORDER BY CAST(SUBSTRING_INDEX(card_id, '-', -1) AS UNSIGNED) DESC 
       LIMIT 1`,
      [`${prefix}%`],
    );

    let nextNumber = 1;
    if (latestRows.length > 0) {
      const lastCardId = latestRows[0].card_id; // e.g., "OSCA-2026-0014"
      const lastSuffix = parseInt(lastCardId.split("-").pop(), 10);
      if (!Number.isNaN(lastSuffix)) {
        nextNumber = lastSuffix + 1;
      }
    }

    // Format as OSCA-2026-0001 (4-digit zero-padded)
    const generatedCardId = `${prefix}${String(nextNumber).padStart(4, "0")}`;

    const [result] = await db.query(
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

    res.status(201).json({
      message: "Beneficiary registered successfully.",
      beneficiary_id: result.insertId,
      card_id: generatedCardId,
    });
  } catch (error) {
    console.error("Error registering beneficiary:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message:
          "Duplicate OSCA ID conflict detected. Please try submitting again.",
      });
    }
    res.status(500).json({
      message: error.sqlMessage || "Failed to register new beneficiary.",
    });
  }
});

// PUT: Update an existing beneficiary
router.put("/:id", async (req, res) => {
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

// DELETE: Remove a beneficiary (deletes child transactions only if status is DECEASED)
router.delete("/:id", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      conn.release();
      return res.status(400).json({ message: "Invalid beneficiary ID." });
    }

    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT beneficiary_id, status FROM beneficiaries WHERE beneficiary_id = ?",
      [id],
    );

    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "Beneficiary not found." });
    }

    if (rows[0].status === "DECEASED") {
      await conn.query("DELETE FROM transactions WHERE beneficiary_id = ?", [
        id,
      ]);
    }

    const [result] = await conn.query(
      "DELETE FROM beneficiaries WHERE beneficiary_id = ?",
      [id],
    );

    await conn.commit();
    conn.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Beneficiary not found." });
    }

    res.json({ message: "Beneficiary deleted successfully" });
  } catch (error) {
    await conn.rollback();
    conn.release();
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
  }
});

module.exports = router;
