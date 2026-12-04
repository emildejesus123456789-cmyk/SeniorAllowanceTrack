import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import AccountSettings from "./AccountSettings";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;
const MAX_WITHDRAWAL_AMOUNT = 5000;

/* ------------------------------------------------------------------ */
/* Formatters                                                          */
/* ------------------------------------------------------------------ */

const formatPeso = (amount) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount || 0);

const formatDateDDMMYYYY = (rawDate) => {
  if (!rawDate) return "N/A";
  const isoMatch = String(rawDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day}-${month}-${year}`;
  }
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return "N/A";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}-${month}-${year}`;
};

/* ------------------------------------------------------------------ */
/* Withdrawal helpers                                                  */
/* ------------------------------------------------------------------ */

const WALLETS = [
  { id: "GCASH", label: "GCash" },
  { id: "MAYA", label: "Maya" },
];

const QR_EXPIRY_SECONDS = 300;

const normalizeMobile = (value) => {
  const compact = String(value || "").replace(/[\s-]/g, "");
  const match = compact.match(/^(?:\+63|63|0)(9\d{9})$/);
  return match ? `0${match[1]}` : null;
};

const formatMobile = (mobile) =>
  mobile
    ? `${mobile.slice(0, 4)} ${mobile.slice(4, 7)} ${mobile.slice(7)}`
    : "";

const formatCountdown = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/* ------------------------------------------------------------------ */
/* Mock QR code                                                        */
/* ------------------------------------------------------------------ */

const QR_CELLS = 25;

function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildMockMatrix(seed) {
  const rand = mulberry32(hashSeed(seed));
  const dark = Array.from({ length: QR_CELLS }, () =>
    Array(QR_CELLS).fill(false),
  );
  const reserved = Array.from({ length: QR_CELLS }, () =>
    Array(QR_CELLS).fill(false),
  );

  const placeFinder = (row0, col0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row0 + r;
        const cc = col0 + c;
        if (rr < 0 || cc < 0 || rr >= QR_CELLS || cc >= QR_CELLS) continue;
        reserved[rr][cc] = true;
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        if (!inside) continue;
        const ring = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        dark[rr][cc] = ring || core;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, QR_CELLS - 7);
  placeFinder(QR_CELLS - 7, 0);

  for (let r = 0; r < QR_CELLS; r++) {
    for (let c = 0; c < QR_CELLS; c++) {
      if (!reserved[r][c]) dark[r][c] = rand() > 0.5;
    }
  }
  return dark;
}

function MockQrCode({ seed }) {
  const matrix = useMemo(() => buildMockMatrix(seed), [seed]);
  const mid = QR_CELLS / 2;

  return (
    <svg
      viewBox={`-2 -2 ${QR_CELLS + 4} ${QR_CELLS + 4}`}
      role="img"
      aria-label="Sample QR code for demonstration only. It cannot be scanned."
      className="h-56 w-56 rounded-lg bg-white ring-1 ring-slate-300"
      shapeRendering="crispEdges"
    >
      <rect
        x="-2"
        y="-2"
        width={QR_CELLS + 4}
        height={QR_CELLS + 4}
        fill="#fff"
      />
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width="1"
              height="1"
              fill="#0f172a"
            />
          ) : null,
        ),
      )}
      <rect
        x={mid - 4.5}
        y={mid - 2}
        width="9"
        height="4"
        rx="0.6"
        fill="#fff"
      />
      <rect
        x={mid - 4.5}
        y={mid - 2}
        width="9"
        height="4"
        rx="0.6"
        fill="none"
        stroke="#047857"
        strokeWidth="0.3"
      />
      <text
        x={mid}
        y={mid + 0.9}
        textAnchor="middle"
        fontSize="2.2"
        fontWeight="700"
        fill="#047857"
        fontFamily="system-ui, sans-serif"
      >
        DEMO
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Withdraw view                                                       */
/* ------------------------------------------------------------------ */

const fieldCls =
  "h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/30";

function QrStep({ qr, onBack, onRegenerate, onConfirm, submitting, error }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const secondsLeft = Math.max(0, Math.ceil((qr.expiresAt - now) / 1000));
  const expired = secondsLeft === 0;

  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <div
        role="note"
        className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <strong className="font-semibold">Scan the QR code provided.</strong>
      </div>

      <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <MockQrCode seed={qr.seed} />

        <p
          className={`text-sm font-semibold tabular-nums ${
            expired ? "text-red-700" : "text-slate-700"
          }`}
          aria-live="polite"
        >
          {expired
            ? "This code has expired"
            : `Code expires in ${formatCountdown(secondsLeft)}`}
        </p>

        <dl className="w-full divide-y divide-slate-100 text-sm">
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">Amount</dt>
            <dd className="font-semibold text-slate-900">
              {formatPeso(qr.amount)}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">E-wallet</dt>
            <dd className="font-semibold text-slate-900">{qr.walletLabel}</dd>
          </div>
          <div className="flex justify-between py-2">
            <dt className="text-slate-600">Mobile number</dt>
            <dd className="font-semibold tabular-nums text-slate-900">
              {formatMobile(qr.mobile)}
            </dd>
          </div>
        </dl>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        {expired ? (
          <button
            type="button"
            onClick={onRegenerate}
            className="h-12 flex-1 rounded-lg bg-emerald-700 px-4 text-base font-semibold text-white hover:bg-emerald-800"
          >
            Get a new code
          </button>
        ) : (
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="h-12 flex-1 rounded-lg bg-emerald-700 px-4 text-base font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Recording…" : "Payout received"}
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="h-12 flex-1 rounded-lg border border-slate-300 bg-white px-4 text-base font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
        >
          Change details
        </button>
      </div>
    </div>
  );
}

function WithdrawView({ token, card, onWithdrawn }) {
  const balance = Number(card.account_balance) || 0;
  const isActive = card.status === "ACTIVE";

  const [step, setStep] = useState("form");
  const [amount, setAmount] = useState("");
  const [wallet, setWallet] = useState("GCASH");
  const [mobile, setMobile] = useState(() =>
    normalizeMobile(card.contact_number) ? card.contact_number : "",
  );
  const [confirmMobile, setConfirmMobile] = useState("");
  const [formError, setFormError] = useState("");
  const [qr, setQr] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const generateQr = (details) => {
    setQr({
      ...details,
      seed: `${card.card_id}|${details.wallet}|${details.amount}|${Date.now()}`,
      expiresAt: Date.now() + QR_EXPIRY_SECONDS * 1000,
    });
    setSubmitError("");
    setStep("qr");
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    setFormError("");

    const amountNum = Number(amount);
    if (!amount || !Number.isFinite(amountNum) || amountNum <= 0) {
      setFormError("Enter the amount you want to withdraw.");
      return;
    }
    if (Number(amountNum.toFixed(2)) !== amountNum) {
      setFormError("Use at most 2 decimal places, for example 500.50.");
      return;
    }
    if (amountNum > MAX_WITHDRAWAL_AMOUNT) {
      setFormError(`Amount can't exceed ${formatPeso(MAX_WITHDRAWAL_AMOUNT)}.`);
      return;
    }
    if (amountNum > balance) {
      setFormError(
        `You can withdraw up to ${formatPeso(balance)}. Enter a smaller amount.`,
      );
      return;
    }

    const normalized = normalizeMobile(mobile);
    if (!normalized) {
      setFormError("Enter a valid mobile number, for example 0917 123 4567.");
      return;
    }
    if (normalizeMobile(confirmMobile) !== normalized) {
      setFormError(
        "The mobile numbers don’t match. Re-enter the confirmation.",
      );
      return;
    }

    generateQr({
      amount: amountNum,
      wallet,
      walletLabel: WALLETS.find((w) => w.id === wallet).label,
      mobile: normalized,
    });
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await axios.post(
        `${API_URL}/beneficiaries/me/withdraw`,
        {
          amount: qr.amount,
          wallet: qr.wallet,
          mobile_number: qr.mobile,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setReceipt(res.data);
      onWithdrawn(res.data.new_balance);
      setStep("done");
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          "We couldn’t record this withdrawal. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setAmount("");
    setConfirmMobile("");
    setFormError("");
    setQr(null);
    setReceipt(null);
    setStep("form");
  };

  if (step === "done" && receipt) {
    return (
      <div className="mx-auto w-full max-w-md space-y-5">
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center"
        >
          <h2 className="text-xl font-bold text-emerald-900">
            Withdrawal recorded
          </h2>
          <p className="mt-1 text-sm text-emerald-900">
            {formatPeso(receipt.amount)} to {receipt.wallet}{" "}
            {formatMobile(receipt.mobile_number)}
          </p>
        </div>

        <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-6 py-2 text-sm shadow-sm">
          <div className="flex justify-between py-3">
            <dt className="text-slate-600">Reference no.</dt>
            <dd className="font-mono font-semibold text-slate-900">
              {receipt.reference_no}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-600">Remaining balance</dt>
            <dd className="font-semibold text-emerald-700">
              {formatPeso(receipt.new_balance)}
            </dd>
          </div>
        </dl>

        <p className="text-center text-xs text-slate-600">
          Demo only. No real e-wallet transfer was made.
        </p>

        <button
          type="button"
          onClick={resetForm}
          className="h-12 w-full rounded-lg border border-slate-300 bg-white text-base font-semibold text-slate-900 hover:bg-slate-50"
        >
          Make another withdrawal
        </button>
      </div>
    );
  }

  if (step === "qr" && qr) {
    return (
      <QrStep
        qr={qr}
        onBack={() => setStep("form")}
        onRegenerate={() => generateQr(qr)}
        onConfirm={handleConfirm}
        submitting={submitting}
        error={submitError}
      />
    );
  }

  return (
    <form
      onSubmit={handleGenerate}
      noValidate
      className="mx-auto w-full max-w-md space-y-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-600">Available balance</p>
        <p className="mt-1 text-3xl font-bold tabular-nums text-emerald-700">
          {formatPeso(balance)}
        </p>
      </div>

      {!isActive && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          This account is not active, so withdrawals are turned off.
        </div>
      )}

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label
            htmlFor="wd-amount"
            className="mb-1.5 block text-sm font-medium text-slate-900"
          >
            Amount to withdraw (₱)
          </label>
          <div className="flex gap-2">
            <input
              id="wd-amount"
              type="number"
              inputMode="decimal"
              min="1"
              max={MAX_WITHDRAWAL_AMOUNT}
              step="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                const nextVal = e.target.value;
                setAmount(nextVal);
                if (Number(nextVal) > MAX_WITHDRAWAL_AMOUNT) {
                  setFormError(
                    `Amount can't exceed ${formatPeso(MAX_WITHDRAWAL_AMOUNT)}.`,
                  );
                } else {
                  setFormError("");
                }
              }}
              disabled={!isActive}
              className={fieldCls}
            />
            <button
              type="button"
              onClick={() => {
                const maxAllowed = Math.min(balance, MAX_WITHDRAWAL_AMOUNT);
                setAmount(maxAllowed > 0 ? maxAllowed.toFixed(2) : "");
                setFormError("");
              }}
              disabled={!isActive || balance <= 0}
              className="h-12 shrink-0 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-900 hover:bg-emerald-50 disabled:opacity-50"
            >
              Withdraw all
            </button>
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 block text-sm font-medium text-slate-900">
            E-wallet
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {WALLETS.map((w) => (
              <label
                key={w.id}
                className={`flex h-12 cursor-pointer items-center justify-center rounded-lg border text-base font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-emerald-700/40 ${
                  wallet === w.id
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="wallet"
                  value={w.id}
                  checked={wallet === w.id}
                  onChange={() => setWallet(w.id)}
                  disabled={!isActive}
                  className="sr-only"
                />
                {w.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="wd-mobile"
            className="mb-1.5 block text-sm font-medium text-slate-900"
          >
            E-wallet mobile number
          </label>
          <input
            id="wd-mobile"
            type="tel"
            autoComplete="tel"
            placeholder="0917 123 4567"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            disabled={!isActive}
            className={fieldCls}
          />
        </div>

        <div>
          <label
            htmlFor="wd-mobile-confirm"
            className="mb-1.5 block text-sm font-medium text-slate-900"
          >
            Confirm mobile number
          </label>
          <input
            id="wd-mobile-confirm"
            type="tel"
            placeholder="Type the number again"
            value={confirmMobile}
            onChange={(e) => setConfirmMobile(e.target.value)}
            disabled={!isActive}
            className={fieldCls}
          />
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {formError}
        </div>
      )}

      <button
        type="submit"
        disabled={!isActive || balance <= 0}
        className="h-12 w-full rounded-lg bg-emerald-700 text-base font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Show withdrawal QR code
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Card view                                                           */
/* ------------------------------------------------------------------ */

function CardDetails({ card }) {
  return (
    <div className="bg-white w-full max-w-2xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-amber-400 text-black px-6 py-4 text-center">
        <p className="text-[11px] uppercase tracking-wider font-semibold text-black/70">
          Republic of the Philippines • Municipality of Obando
        </p>
        <h2 className="text-base font-bold uppercase">
          Senior Citizen Digital ID Card
        </h2>
      </div>

      <div className="p-6 flex flex-col sm:flex-row gap-6 items-center sm:items-start">
        <div className="shrink-0 flex flex-col items-center">
          <p className="text-[11px] text-slate-500 font-semibold uppercase">
            OSCA Card ID No.
          </p>
          <p className="text-sm font-mono font-bold text-slate-900 mb-2">
            {card.card_id}
          </p>
          <img
            src={
              card.photo_url || "https://via.placeholder.com/140?text=No+Photo"
            }
            alt={card.full_name}
            className="w-36 h-40 object-cover rounded-xl border border-slate-200 bg-slate-100"
          />
          <span className="mt-2 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700">
            {card.status}
          </span>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-left">
          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Full Name
            </p>
            <p className="text-sm font-bold text-slate-900">{card.full_name}</p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Account Balance
            </p>
            <p className="text-base font-bold text-emerald-700">
              {formatPeso(card.account_balance)}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Birth Date
            </p>
            <p className="text-sm text-slate-700 font-medium">
              {formatDateDDMMYYYY(card.birthdate)}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Sex
            </p>
            <p className="text-sm text-slate-700 font-medium">{card.sex}</p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Barangay
            </p>
            <p className="text-sm text-slate-700 font-medium">
              {card.barangay}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Contact Number
            </p>
            <p className="text-sm text-slate-700 font-medium">
              {card.contact_number || "N/A"}
            </p>
          </div>

          <div className="sm:col-span-2">
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Address
            </p>
            <p className="text-sm text-slate-700 font-medium">
              {card.address || "N/A"}
            </p>
          </div>

          <div className="sm:col-span-2 pt-2 border-t border-slate-100">
            <p className="text-[11px] text-slate-400 font-semibold uppercase">
              Authorized Representative
            </p>
            <p className="text-sm text-slate-700 font-medium">
              {card.representative_name || "None"}
              {card.representative_relation &&
                ` (${card.representative_relation})`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main portal shell                                                   */
/* ------------------------------------------------------------------ */

const TABS = [
  { id: "card", label: "My card" },
  { id: "withdraw", label: "Withdraw" },
  { id: "account", label: "Account settings" },
];

export default function UserCardView({
  token,
  user,
  onLogout,
  onAccountUpdate,
}) {
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState("card");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const fetchMyCard = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await axios.get(`${API_URL}/beneficiaries/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCard(res.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load your card details.",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchMyCard();
  }, [token]);

  const handleWithdrawn = (newBalance) =>
    setCard((prev) => (prev ? { ...prev, account_balance: newBalance } : prev));

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="bg-emerald-600 text-white px-4 sm:px-6 py-4 flex items-center justify-between shadow-md z-20">
        <div className="flex items-center gap-3">
          {card && (
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700/80 hover:bg-emerald-700 transition"
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                {sidebarOpen ? (
                  <path d="M6 6l12 12M18 6 6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          )}
          <div>
            <h1 className="text-lg font-bold leading-tight">
              SeniorAllowanceTrack
            </h1>
            <p className="text-xs text-emerald-100">
              Municipality of Obando • Beneficiary Portal
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs hidden sm:inline">{user?.full_name}</span>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 bg-emerald-800 hover:bg-rose-600 text-xs font-semibold rounded-lg transition"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {card && sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/40 z-20 md:hidden"
            aria-hidden="true"
          />
        )}

        {card && (
          <aside
            aria-label="Portal sections"
            className={`fixed inset-y-0 left-0 top-[68px] z-30 w-60 shrink-0 border-r border-slate-200 bg-white p-4 transition-transform duration-200 md:static md:translate-x-0 ${
              sidebarOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="mb-4 rounded-xl bg-slate-50 p-3 border border-slate-200/80">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                OSCA ID
              </p>
              <p className="font-mono text-xs font-bold text-slate-800 mt-0.5">
                {card.card_id}
              </p>
            </div>

            <nav className="space-y-1">
              {TABS.map((tab) => {
                const active = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setView(tab.id);
                      setSidebarOpen(false);
                    }}
                    aria-current={active ? "page" : undefined}
                    className={`w-full flex items-center rounded-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                      active
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-700/20"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        )}

        <main className="flex-1 p-6 flex items-start justify-center">
          {view === "account" ? (
            <AccountSettings
              token={token}
              user={{ ...user, card_id: card?.card_id || user?.card_id }}
              onUpdated={onAccountUpdate}
            />
          ) : loading ? (
            <p className="text-sm text-slate-500">
              Loading your card details...
            </p>
          ) : error ? (
            <div className="bg-white p-6 rounded-xl border border-red-200 text-sm text-red-600 max-w-md w-full text-center">
              {error}
            </div>
          ) : view === "withdraw" ? (
            <WithdrawView
              token={token}
              card={card}
              onWithdrawn={handleWithdrawn}
            />
          ) : (
            <CardDetails card={card} />
          )}
        </main>
      </div>
    </div>
  );
}
