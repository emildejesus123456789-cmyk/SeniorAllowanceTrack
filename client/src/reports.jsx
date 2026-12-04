import { useState, useEffect } from "react";
import axios from "axios";

// ---- Shared helpers (inlined) ----
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const OBANDO_BARANGAYS = [
  "Binuangan",
  "Catanghalan",
  "Hulo",
  "Lawa",
  "Paco",
  "Pag-asa",
  "Paliwas",
  "Panghulo",
  "Poblacion",
  "Salambao",
  "Tawiran",
];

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

// Properly escape cells for CSV (handles commas, quotes, and newlines)
const escapeCsvCell = (value) => {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
};

export default function Reports({ token }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filter states
  const [selectedBarangay, setSelectedBarangay] = useState("ALL");
  const [selectedType, setSelectedType] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchReportData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API_URL}/transactions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setTransactions(res.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load financial report data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [token]);

  // Apply filters
  const filteredTransactions = transactions.filter((tx) => {
    const matchesBarangay =
      selectedBarangay === "ALL" || tx.barangay === selectedBarangay;

    const matchesType = selectedType === "ALL" || tx.type === selectedType;

    const txDate = tx.created_at ? new Date(tx.created_at) : null;
    const matchesStart =
      !startDate || (txDate && txDate >= new Date(`${startDate}T00:00:00`));
    const matchesEnd =
      !endDate || (txDate && txDate <= new Date(`${endDate}T23:59:59`));

    return matchesBarangay && matchesType && matchesStart && matchesEnd;
  });

  // Summary metrics for the currently filtered report
  const totalDeposits = filteredTransactions
    .filter((t) => t.type === "DEPOSIT")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalWithdrawals = filteredTransactions
    .filter((t) => t.type === "WITHDRAWAL")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const netFlow = totalDeposits - totalWithdrawals;

  const hasFilters =
    selectedBarangay !== "ALL" ||
    selectedType !== "ALL" ||
    startDate ||
    endDate;

  // Download filtered transactions as a .csv file
  const handleDownloadCsv = () => {
    if (filteredTransactions.length === 0) return;

    const headers = [
      "Reference No.",
      "Beneficiary Name",
      "OSCA Card ID",
      "Barangay",
      "Type",
      "Amount (PHP)",
      "Balance After (PHP)",
      "Claimed By",
      "Processed By",
      "Date / Time",
    ];

    const rows = filteredTransactions.map((tx) => [
      tx.reference_no,
      tx.beneficiary_name,
      tx.card_id,
      tx.barangay,
      tx.type,
      Number(tx.amount || 0).toFixed(2),
      tx.balance_after !== undefined && tx.balance_after !== null
        ? Number(tx.balance_after).toFixed(2)
        : "",
      tx.claimed_by || "",
      tx.processed_by_name || "",
      tx.created_at ? new Date(tx.created_at).toLocaleString() : "",
    ]);

    // Add summary rows at the bottom of the CSV
    const summaryRows = [
      [],
      ["Report Summary"],
      ["Total Deposits (PHP)", totalDeposits.toFixed(2)],
      ["Total Withdrawals (PHP)", totalWithdrawals.toFixed(2)],
      ["Net Flow (PHP)", netFlow.toFixed(2)],
      ["Record Count", filteredTransactions.length],
    ];

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.map(escapeCsvCell).join(",")),
      ...summaryRows.map((r) => r.map(escapeCsvCell).join(",")),
    ].join("\n");

    // UTF-8 BOM ensures Excel opens Peso/special characters cleanly
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);

    const brgySlug =
      selectedBarangay === "ALL"
        ? "All-Barangays"
        : selectedBarangay.replace(/\s+/g, "-");
    const dateStamp = new Date().toISOString().slice(0, 10);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `Obando-SeniorAllowance-Report-${brgySlug}-${dateStamp}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetFilters = () => {
    setSelectedBarangay("ALL");
    setSelectedType("ALL");
    setStartDate("");
    setEndDate("");
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Barangay">
            <select
              value={selectedBarangay}
              onChange={(e) => setSelectedBarangay(e.target.value)}
              className={inputCls}
            >
              <option value="ALL">All barangays</option>
              {OBANDO_BARANGAYS.map((brgy) => (
                <option key={brgy} value={brgy}>
                  {brgy}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Transaction type">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className={inputCls}
            >
              <option value="ALL">All types</option>
              <option value="DEPOSIT">Deposits only</option>
              <option value="WITHDRAWAL">Withdrawals only</option>
            </select>
          </Field>

          <Field label="From date">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="To date">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <Button
            variant="ghost"
            onClick={handleResetFilters}
            disabled={!hasFilters}
          >
            Reset filters
          </Button>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              icon="refresh"
              onClick={fetchReportData}
              disabled={loading}
            >
              Refresh
            </Button>
            <Button
              icon="download"
              onClick={handleDownloadCsv}
              disabled={loading || filteredTransactions.length === 0}
            >
              Download CSV ({filteredTransactions.length})
            </Button>
          </div>
        </div>
      </section>

      {error && <Alert>{error}</Alert>}

      {/* Summary: one panel, three figures */}
      <dl className="grid divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <dt className="flex items-center gap-2 text-sm text-slate-600">
            <span className="h-3 w-3 rounded-sm bg-sky-700" />
            Deposits in this report
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-sky-700">
            {formatPeso(totalDeposits)}
          </dd>
        </div>
        <div className="p-5">
          <dt className="flex items-center gap-2 text-sm text-slate-600">
            <span className="h-3 w-3 rounded-sm bg-amber-500" />
            Withdrawals in this report
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-amber-800">
            {formatPeso(totalWithdrawals)}
          </dd>
        </div>
        <div className="p-5">
          <dt className="text-sm text-slate-600">
            Net flow (deposits − withdrawals)
          </dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {formatPeso(netFlow)}
          </dd>
        </div>
      </dl>

      {/* Preview table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <LoadingBlock label="Building report preview…" />
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            title="No records match these filters"
            hint="Widen the date range or reset the filters to see more transactions."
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
              {filteredTransactions.length} of {transactions.length} records
              match the current filters.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
