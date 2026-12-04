import { useState, useEffect } from "react";
import axios from "axios";

// ---- Shared helpers (inlined) ----
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGnAWmZ3UbJ_B2F0JEFklx7tjEDM74VL9xBFERwIHHupCzWp_FcYa8Cmc&s=10";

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

const formatDate = (raw) => {
  if (!raw) return "N/A";
  const d = new Date(raw);
  return Number.isNaN(d.getTime())
    ? "N/A"
    : d.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
};

const titleCase = (s = "") =>
  s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "";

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

function StatusBadge({ status }) {
  const on = status === "ACTIVE";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        on ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${on ? "bg-emerald-700" : "bg-slate-500"}`}
      />
      {titleCase(status)}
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

function filterBeneficiaries(
  list,
  { searchTerm, selectedBarangay, sortOrder },
) {
  const q = searchTerm.toLowerCase();
  return list
    .filter(
      (b) =>
        `${b.card_id} ${b.full_name} ${b.barangay}`.toLowerCase().includes(q) &&
        (selectedBarangay === "ALL" || b.barangay === selectedBarangay),
    )
    .sort((a, b) => {
      if (sortOrder === "BARANGAY_ASC")
        return a.barangay.localeCompare(b.barangay);
      if (sortOrder === "BARANGAY_DESC")
        return b.barangay.localeCompare(a.barangay);
      return 0;
    });
}

function BeneficiaryFilters({
  searchTerm,
  setSearchTerm,
  selectedBarangay,
  setSelectedBarangay,
  sortOrder,
  setSortOrder,
  onRefresh,
  loading,
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative min-w-0 flex-1 sm:min-w-64">
        <Icon
          name="search"
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
        />
        <input
          type="search"
          aria-label="Search beneficiaries"
          placeholder="Search by name, card ID or barangay"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={`${inputCls} pl-9`}
        />
      </div>
      <select
        aria-label="Filter by barangay"
        value={selectedBarangay}
        onChange={(e) => setSelectedBarangay(e.target.value)}
        className={`${inputCls} sm:w-auto`}
      >
        <option value="ALL">All barangays</option>
        {OBANDO_BARANGAYS.map((brgy) => (
          <option key={brgy} value={brgy}>
            {brgy}
          </option>
        ))}
      </select>
      <select
        aria-label="Sort order"
        value={sortOrder}
        onChange={(e) => setSortOrder(e.target.value)}
        className={`${inputCls} sm:w-auto`}
      >
        <option value="DEFAULT">Latest added</option>
        <option value="BARANGAY_ASC">Barangay A–Z</option>
        <option value="BARANGAY_DESC">Barangay Z–A</option>
      </select>
      <Button
        variant="secondary"
        icon="refresh"
        onClick={onRefresh}
        disabled={loading}
      >
        Refresh
      </Button>
    </div>
  );
}

function BeneficiaryTable({ rows, total, loading, onSelect }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {loading ? (
        <LoadingBlock label="Loading beneficiaries…" />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No beneficiaries found"
          hint="Try a different name or barangay, or clear the search box."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-emerald-50 text-xs font-semibold text-emerald-900">
                <tr>
                  <th className="px-4 py-3">Senior citizen</th>
                  <th className="px-4 py-3">Barangay</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((b) => (
                  <tr
                    key={b.beneficiary_id}
                    tabIndex={0}
                    onClick={() => onSelect(b)}
                    onKeyDown={(e) => e.key === "Enter" && onSelect(b)}
                    className="cursor-pointer transition-colors hover:bg-emerald-50/70 focus-visible:bg-emerald-50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={b.full_name} src={b.photo_url} />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">
                            {b.full_name}
                          </p>
                          <p className="text-xs tabular-nums text-slate-600">
                            {b.card_id}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{b.barangay}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatPeso(b.account_balance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
            Showing {rows.length} of {total} seniors
          </p>
        </>
      )}
    </div>
  );
}
// ---- End shared helpers ----

function Detail({ label, value, className = "" }) {
  return (
    <div className={className}>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">{value || "N/A"}</dd>
    </div>
  );
}

function DigitalId({ b, onClose }) {
  const representative = b.representative_name
    ? `${b.representative_name}${b.representative_relation ? ` (${b.representative_relation})` : ""}`
    : "None";

  return (
    <div className="overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between gap-4 bg-emerald-800 px-6 py-4 text-white">
        <div className="flex items-center gap-3">
          <img
            src={LOGO_URL}
            alt=""
            className="h-10 w-10 rounded-full bg-white object-cover p-0.5"
          />
          <div>
            <p className="text-xs text-emerald-200">
              Republic of the Philippines
            </p>
            <p className="text-base font-semibold leading-tight">
              Municipality of Obando
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ID card"
          className="rounded-lg p-2 text-emerald-100 transition-colors hover:bg-white/10"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
      <div className="h-1.5 bg-amber-400" />

      <div className="bg-emerald-50 p-6">
        <p className="text-sm font-semibold text-emerald-800">
          Senior Citizen Digital ID
        </p>

        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
          <div className="shrink-0 text-center">
            <Avatar
              name={b.full_name}
              src={b.photo_url}
              rounded="rounded-xl"
              className="h-44 w-36 text-4xl ring-4 ring-white"
            />
            <div className="mt-3">
              <StatusBadge status={b.status} />
            </div>
          </div>

          <div className="w-full min-w-0 flex-1">
            <p className="text-xs text-slate-600">OSCA card ID no.</p>
            <p className="text-xl font-semibold tabular-nums">{b.card_id}</p>

            <p className="mt-3 text-xs text-slate-600">Full name</p>
            <p className="text-2xl font-semibold leading-tight text-emerald-900">
              {b.full_name}
            </p>

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
              <Detail label="Sex" value={b.sex} />
              <Detail label="Birth date" value={formatDate(b.birthdate)} />
              <Detail label="Contact number" value={b.contact_number} />
              <Detail label="Barangay" value={b.barangay} />
              <Detail
                label="Address"
                value={b.address}
                className="col-span-2"
              />
              <Detail
                label="Representative"
                value={representative}
                className="col-span-2"
              />
            </dl>
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div>
            <p className="text-xs text-slate-600">Account balance</p>
            <p className="text-2xl font-semibold tabular-nums text-emerald-800">
              {formatPeso(b.account_balance)}
            </p>
          </div>
          <p className="text-xs text-slate-600">
            Registered {formatDate(b.created_at)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Beneficiaries({ token }) {
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBarangay, setSelectedBarangay] = useState("ALL");
  const [sortOrder, setSortOrder] = useState("DEFAULT");

  const [selectedBeneficiary, setSelectedBeneficiary] = useState(null);

  const fetchBeneficiaries = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API_URL}/beneficiaries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBeneficiaries(res.data);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load beneficiaries.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBeneficiaries();
  }, [token]);

  const rows = filterBeneficiaries(beneficiaries, {
    searchTerm,
    selectedBarangay,
    sortOrder,
  });

  return (
    <div className="space-y-5">
      <BeneficiaryFilters
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedBarangay={selectedBarangay}
        setSelectedBarangay={setSelectedBarangay}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        onRefresh={fetchBeneficiaries}
        loading={loading}
      />

      {error && <Alert>{error}</Alert>}

      <BeneficiaryTable
        rows={rows}
        total={beneficiaries.length}
        loading={loading}
        onSelect={setSelectedBeneficiary}
      />

      {selectedBeneficiary && (
        <Modal
          label="Digital ID card"
          width="max-w-2xl"
          scroll
          onClose={() => setSelectedBeneficiary(null)}
        >
          <DigitalId
            b={selectedBeneficiary}
            onClose={() => setSelectedBeneficiary(null)}
          />
        </Modal>
      )}
    </div>
  );
}
