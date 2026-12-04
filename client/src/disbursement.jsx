import { useState, useEffect } from "react";
import axios from "axios";

// ---- Shared helpers (inlined) ----
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const formatPeso = (amount) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount || 0);

const formatDateTime = (raw) => {
  if (!raw) return "";
  const d = new Date(raw);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
};

const ICONS = {
  grid: "M4 4h6v7H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 15h6v5H4z",
  users:
    "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3 3 0 0 1 0 5.6",
  userPlus:
    "M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19M9.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 8v6M16 11h6",
  edit: "M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14 7l3 3",
  swap: "M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7",
  chart: "M6 3h8l4 4v14H6zM14 3v4h4M9 17v-3M12 17v-5M15 17v-2",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M6 6l12 12M18 6 6 18",
  refresh: "M20 11a8 8 0 0 0-14-4M4 4v4h4M4 13a8 8 0 0 0 14 4M20 20v-4h-4",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  plus: "M12 5v14M5 12h14",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  check: "M5 12.5 10 17 19 7",
  alert:
    "M12 8v5M12 17h.01M10.3 4 2.7 17.5A2 2 0 0 0 4.4 20.5h15.2a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z",
};

function Icon({ name, size = 18, className = "" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

const inputCls =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/30 read-only:bg-slate-50 read-only:text-slate-600 disabled:opacity-60";

function Field({ label, hint, required, className = "", children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-slate-900">
        {label}
        {required && (
          <span className="text-red-600" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-xs text-slate-600">{hint}</span>
      )}
    </label>
  );
}

const BTN = {
  primary: "bg-emerald-700 text-white hover:bg-emerald-800",
  secondary:
    "border border-slate-200 bg-white text-slate-900 hover:bg-emerald-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
  dangerGhost: "text-red-700 hover:bg-red-50",
  ghost: "text-slate-600 hover:bg-emerald-50 hover:text-slate-900",
};

function Button({
  variant = "primary",
  icon,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BTN[variant]} ${className}`}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

const ALERT = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

function Alert({ tone = "error", className = "", children }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${ALERT[tone]} ${className}`}
    >
      <Icon
        name={tone === "success" ? "check" : "alert"}
        size={16}
        className="mt-0.5 shrink-0"
      />
      <div>{children}</div>
    </div>
  );
}

function Modal({
  onClose,
  title,
  subtitle,
  label,
  width = "max-w-md",
  scroll = false,
  lockBackdrop = false,
  children,
}) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      onMouseDown={(e) => {
        if (!lockBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || label || "Dialog"}
        className={`flex max-h-[92vh] w-full flex-col rounded-2xl bg-white shadow-2xl ${width}`}
      >
        {title && (
          <div className="flex shrink-0 items-start justify-between gap-4 rounded-t-2xl border-b border-slate-200 px-6 py-4">
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
              {subtitle && (
                <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 rounded-lg p-2 text-slate-600 transition-colors hover:bg-emerald-50 hover:text-slate-900"
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        <div className={`min-h-0 ${scroll ? "overflow-y-auto" : ""}`}>
          {children}
        </div>
      </div>
    </div>
  );
}

function TypeBadge({ type }) {
  const dep = type === "DEPOSIT";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        dep ? "bg-sky-100 text-sky-700" : "bg-amber-100 text-amber-800"
      }`}
    >
      {dep ? "Deposit" : "Withdrawal"}
    </span>
  );
}

function Amount({ type, value, className = "" }) {
  const dep = type === "DEPOSIT";
  return (
    <span
      className={`font-semibold tabular-nums ${
        dep ? "text-sky-700" : "text-amber-800"
      } ${className}`}
    >
      {dep ? "+" : "−"}
      {formatPeso(value)}
    </span>
  );
}

function Avatar({
  name = "",
  src,
  className = "h-9 w-9 text-xs",
  rounded = "rounded-full",
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const initials = name
    .replace(/,/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        className={`${className} ${rounded} shrink-0 bg-emerald-100 object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} ${rounded} inline-flex shrink-0 items-center justify-center bg-emerald-100 font-semibold text-emerald-800`}
    >
      {initials || "SC"}
    </span>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-emerald-200 border-t-emerald-700" />
  );
}

function LoadingBlock({ label }) {
  return (
    <div
      className="flex items-center justify-center gap-3 py-16 text-sm text-slate-600"
      role="status"
    >
      <Spinner />
      {label}
    </div>
  );
}

function EmptyState({ title, hint }) {
  return (
    <div className="px-6 py-16 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {hint && (
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">{hint}</p>
      )}
    </div>
  );
}
// ---- End shared helpers ----

const TYPES = [
  { value: "DEPOSIT", label: "Deposit", sub: "Credit allowance" },
  { value: "WITHDRAWAL", label: "Withdrawal", sub: "Cash payout" },
];

export default function Disbursements({ token }) {
  const [transactions, setTransactions] = useState([]);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Single transaction modal
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    beneficiary_id: "",
    type: "DEPOSIT",
    amount: "",
    claimed_by: "",
  });

  // Typed beneficiary search
  const [beneficiaryQuery, setBeneficiaryQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Batch deposit modal (all active beneficiaries)
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchData, setBatchData] = useState({
    amount: "",
    claimed_by: "Municipal Batch Treasury",
  });
  const [batchError, setBatchError] = useState("");
  const [batchSubmitting, setBatchSubmitting] = useState(false);

  const activeBeneficiaries = beneficiaries.filter(
    (b) => b.status === "ACTIVE",
  );

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [txRes, benRes] = await Promise.all([
        axios.get(`${API_URL}/transactions`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API_URL}/beneficiaries`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      setTransactions(txRes.data);
      setBeneficiaries(benRes.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load disbursement records.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleOpenModal = () => {
    setSuccessMsg("");
    setFormData({
      beneficiary_id: "",
      type: "DEPOSIT",
      amount: "",
      claimed_by: "",
    });
    setBeneficiaryQuery("");
    setShowSuggestions(false);
    setFormError("");
    setShowModal(true);
  };

  const handleSelectBeneficiary = (b) => {
    setFormData({ ...formData, beneficiary_id: b.beneficiary_id });
    setBeneficiaryQuery(`${b.full_name} (${b.card_id})`);
    setShowSuggestions(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.beneficiary_id) {
      setFormError(
        "Please type and select an active beneficiary from the list.",
      );
      return;
    }

    setSubmitting(true);

    try {
      await axios.post(`${API_URL}/transactions`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setShowModal(false);
      setSuccessMsg("Transaction recorded and beneficiary balance updated.");
      fetchData();
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Failed to process transaction.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBatchModal = () => {
    setSuccessMsg("");
    setBatchData({
      amount: "",
      claimed_by: "Municipal Batch Treasury",
    });
    setBatchError("");
    setShowBatchModal(true);
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setBatchError("");

    const numericAmount = Number(batchData.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setBatchError("Please enter a valid deposit amount greater than ₱0.");
      return;
    }

    if (activeBeneficiaries.length === 0) {
      setBatchError("There are no active beneficiaries to credit.");
      return;
    }

    setBatchSubmitting(true);
    try {
      const res = await axios.post(
        `${API_URL}/transactions/batch-deposit`,
        batchData,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setShowBatchModal(false);
      setSuccessMsg(
        res.data.message ||
          `Deposited ${formatPeso(numericAmount)} to ${activeBeneficiaries.length} active beneficiaries.`,
      );
      fetchData();
    } catch (err) {
      setBatchError(
        err.response?.data?.message || "Failed to process batch deposit.",
      );
    } finally {
      setBatchSubmitting(false);
    }
  };

  const filteredTransactions = transactions.filter((tx) =>
    `${tx.reference_no} ${tx.beneficiary_name} ${tx.barangay} ${tx.type}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase()),
  );

  const matchingBeneficiaries = activeBeneficiaries.filter((b) =>
    `${b.full_name} ${b.card_id} ${b.barangay}`
      .toLowerCase()
      .includes(beneficiaryQuery.toLowerCase()),
  );

  const selectedBen = beneficiaries.find(
    (b) => b.beneficiary_id === formData.beneficiary_id,
  );

  const batchTotalPreview =
    (Number(batchData.amount) > 0 ? Number(batchData.amount) : 0) *
    activeBeneficiaries.length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
          />
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search by reference no., name or barangay"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${inputCls} pl-9 lg:max-w-md`}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleOpenBatchModal}>
            Deposit to all active ({activeBeneficiaries.length})
          </Button>
          <Button icon="plus" onClick={handleOpenModal}>
            New transaction
          </Button>
        </div>
      </div>

      {successMsg && <Alert tone="success">{successMsg}</Alert>}
      {error && <Alert>{error}</Alert>}

      {/* Ledger */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <LoadingBlock label="Loading transactions…" />
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            title="No transactions found"
            hint={
              searchTerm
                ? "Nothing matches your search. Try a different name or reference number."
                : "Record a deposit or withdrawal to start the ledger."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-emerald-50 text-xs font-semibold text-emerald-900">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Beneficiary</th>
                    <th className="px-4 py-3">Barangay</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Claimed by</th>
                    <th className="px-4 py-3">Processed by</th>
                    <th className="px-4 py-3">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTransactions.map((tx) => (
                    <tr
                      key={tx.transaction_id}
                      className="hover:bg-emerald-50/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDateTime(tx.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{tx.beneficiary_name}</p>
                        <p className="text-xs tabular-nums text-slate-600">
                          {tx.card_id}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {tx.barangay}
                      </td>
                      <td className="px-4 py-3">
                        <TypeBadge type={tx.type} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Amount type={tx.type} value={tx.amount} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {tx.claimed_by || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {tx.processed_by_name}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                        {tx.reference_no}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
              Showing {filteredTransactions.length} of {transactions.length}{" "}
              transactions
            </p>
          </>
        )}
      </div>

      {/* Batch deposit modal */}
      {showBatchModal && (
        <Modal
          onClose={() => setShowBatchModal(false)}
          title="Deposit to all active beneficiaries"
          subtitle={`Credits ${activeBeneficiaries.length} active senior citizen accounts.`}
          lockBackdrop
        >
          <form onSubmit={handleBatchSubmit} className="space-y-4 p-6">
            {batchError && <Alert>{batchError}</Alert>}

            <Field label="Amount per beneficiary (₱)" required>
              <input
                type="number"
                step="0.01"
                min="1"
                max="5000"
                required
                placeholder="e.g. 1000.00"
                value={batchData.amount}
                onChange={(e) =>
                  setBatchData({ ...batchData, amount: e.target.value })
                }
                className={inputCls}
              />
            </Field>

            <Field label="Source or remarks">
              <input
                type="text"
                placeholder="e.g. Monthly municipal allowance"
                value={batchData.claimed_by}
                onChange={(e) =>
                  setBatchData({ ...batchData, claimed_by: e.target.value })
                }
                className={inputCls}
              />
            </Field>

            <dl className="space-y-2 rounded-xl bg-emerald-50 p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Active beneficiaries</dt>
                <dd className="font-semibold tabular-nums">
                  {activeBeneficiaries.length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Amount per senior</dt>
                <dd className="font-semibold tabular-nums">
                  {formatPeso(batchData.amount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-emerald-200 pt-2">
                <dt className="font-semibold">Total to be credited</dt>
                <dd className="text-lg font-semibold tabular-nums text-emerald-800">
                  {formatPeso(batchTotalPreview)}
                </dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button
                variant="secondary"
                onClick={() => setShowBatchModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={batchSubmitting || activeBeneficiaries.length === 0}
              >
                {batchSubmitting
                  ? "Crediting…"
                  : `Deposit ${formatPeso(batchData.amount)} to all`}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* New transaction modal */}
      {showModal && (
        <Modal
          onClose={() => setShowModal(false)}
          title="New transaction"
          subtitle="Credit an allowance or record a cash payout."
          lockBackdrop
        >
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {formError && <Alert>{formError}</Alert>}

            {/* Beneficiary search */}
            <div className="relative">
              <Field label="Beneficiary" required>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    placeholder="Type a name, card ID or barangay"
                    value={beneficiaryQuery}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setBeneficiaryQuery(e.target.value);
                      setFormData({ ...formData, beneficiary_id: "" });
                      setShowSuggestions(true);
                    }}
                    className={`${inputCls} pr-9`}
                  />
                  {beneficiaryQuery && (
                    <button
                      type="button"
                      aria-label="Clear beneficiary"
                      onClick={() => {
                        setBeneficiaryQuery("");
                        setFormData({ ...formData, beneficiary_id: "" });
                        setShowSuggestions(true);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-600 hover:bg-emerald-50 hover:text-slate-900"
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )}
                </div>
              </Field>

              {selectedBen && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                  <Icon name="check" size={14} />
                  Selected. Current balance{" "}
                  <span className="tabular-nums">
                    {formatPeso(selectedBen.account_balance)}
                  </span>
                </p>
              )}

              {showSuggestions && !formData.beneficiary_id && (
                <div className="absolute left-0 right-0 z-10 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
                  {matchingBeneficiaries.length === 0 ? (
                    <p className="px-3.5 py-3 text-sm text-slate-600">
                      No active beneficiary matches “{beneficiaryQuery}”.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {matchingBeneficiaries.map((b) => (
                        <li key={b.beneficiary_id}>
                          <button
                            type="button"
                            onClick={() => handleSelectBeneficiary(b)}
                            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-emerald-50"
                          >
                            <Avatar
                              name={b.full_name}
                              src={b.photo_url}
                              className="h-8 w-8 text-xs"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {b.full_name}
                              </span>
                              <span className="block text-xs text-slate-600">
                                {b.card_id}, Brgy. {b.barangay}
                              </span>
                            </span>
                            <span className="text-sm font-semibold tabular-nums text-emerald-800">
                              {formatPeso(b.account_balance)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Type */}
            <div>
              <p className="mb-1.5 text-sm font-medium">Transaction type</p>
              <div
                role="radiogroup"
                aria-label="Transaction type"
                className="grid grid-cols-2 gap-1 rounded-lg bg-emerald-50 p-1"
              >
                {TYPES.map((t) => {
                  const on = formData.type === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() =>
                        setFormData({ ...formData, type: t.value })
                      }
                      className={`rounded-md px-3 py-2 text-left transition-colors ${
                        on
                          ? "bg-white ring-1 ring-slate-200"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span className="block text-sm font-semibold">
                        {t.label}
                      </span>
                      <span className="block text-xs text-slate-600">
                        {t.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Amount" required hint="Up to ₱5,000 per transaction.">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-600">
                  ₱
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max="5000"
                  required
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (Number(val) > 5000) {
                      setFormError("Amount can’t exceed ₱5,000.");
                    } else {
                      setFormError("");
                    }
                    setFormData({ ...formData, amount: val });
                  }}
                  className={`${inputCls} pl-7 tabular-nums`}
                />
              </div>
            </Field>

            {formData.type === "WITHDRAWAL" && (
              <Field label="Claimed by">
                <input
                  type="text"
                  placeholder="Self, or the representative’s name"
                  value={formData.claimed_by}
                  onChange={(e) =>
                    setFormData({ ...formData, claimed_by: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="secondary" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving…" : "Save transaction"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
