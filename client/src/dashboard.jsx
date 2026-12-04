import { useState, useEffect } from "react";
import axios from "axios";
import Beneficiaries from "./beneficiary";
import Disbursements from "./disbursement";
import Reports from "./reports";
import Registration from "./registration";
import ManageBeneficiaries from "./manageBeneficiaries";
import AccountSettings from "./AccountSettings";

// ---- Shared helpers (inlined) ----
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGnAWmZ3UbJ_B2F0JEFklx7tjEDM74VL9xBFERwIHHupCzWp_FcYa8Cmc&s=10";

const formatPeso = (amount) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount || 0);

const ICONS = {
  grid: "M4 4h6v7H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 15h6v5H4z",
  users:
    "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3 3 0 0 1 0 5.6",
  userPlus:
    "M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19M9.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 8v6M16 11h6",
  user: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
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

// Order and grouping of the sidebar. `gap` draws a divider above the item.
const NAV = [
  {
    id: "dashboard",
    label: "Overview",
    icon: "grid",
    title: "Overview",
    desc: "Where municipal allowance funds stand and how much has been claimed.",
  },
  {
    id: "beneficiaries",
    label: "Beneficiaries",
    icon: "users",
    gap: true,
    title: "Beneficiaries",
    desc: "Open any row to see the senior citizen’s digital ID card.",
  },
  {
    id: "registration",
    label: "Register account",
    icon: "userPlus",
    title: "Register an account",
    desc: "Enroll a senior citizen, or create a new staff administrator login.",
  },
  {
    id: "manage",
    label: "Edit or remove",
    icon: "edit",
    title: "Edit or remove an account",
    desc: "Pick a beneficiary to update their details or delete the record.",
  },
  {
    id: "disbursements",
    label: "Deposits & withdrawals",
    icon: "swap",
    gap: true,
    title: "Deposits & withdrawals",
    desc: "Credit allowances and record cash claims.",
  },
  {
    id: "reports",
    label: "Reports",
    icon: "chart",
    title: "Reports",
    desc: "Filter the ledger by barangay, type or date, then export to CSV.",
  },
  {
    id: "account",
    label: "Account settings",
    icon: "user",
    gap: true,
    title: "Account settings",
    desc: "Change your display name, email or password.",
  },
];

const today = new Date().toLocaleDateString("en-PH", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/* ------------------------------------------------------------------ */
/* Overview tab                                                        */
/* ------------------------------------------------------------------ */

function Overview({ data, loading, error, onViewLedger }) {
  const { kpis, barangayBreakdown, recentTransactions } = data;
  const credited = Number(kpis.total_credited) || 0;
  const payoutRate =
    credited > 0
      ? Math.min(100, Math.round((kpis.total_withdrawn / credited) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {error && <Alert>{error}</Alert>}

      {/* Funds position: claimed (green) vs. still in accounts (gold) */}
      <section
        aria-busy={loading}
        className={`rounded-xl border border-slate-200 bg-white p-6 transition-opacity sm:p-8 ${
          loading ? "opacity-60" : ""
        }`}
      >
        <p className="text-sm text-slate-600">
          Total credited to senior accounts
        </p>
        <p className="mt-1 text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">
          {formatPeso(kpis.total_credited)}
        </p>

        <div
          role="img"
          aria-label={`${payoutRate}% of credited funds have been claimed as cash`}
          className={`mt-6 flex h-4 overflow-hidden rounded-full ${
            credited > 0 ? "bg-amber-300" : "bg-emerald-100"
          }`}
        >
          <div
            className="h-full bg-emerald-700 transition-[width] duration-700"
            style={{ width: `${payoutRate}%` }}
          />
        </div>

        <dl className="mt-6 grid gap-6 sm:grid-cols-3">
          <div>
            <dt className="flex items-center gap-2 text-sm text-slate-600">
              <span className="h-3 w-3 rounded-sm bg-emerald-700" />
              Claimed as cash
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {formatPeso(kpis.total_withdrawn)}
            </dd>
            <dd className="text-sm text-slate-600">
              {payoutRate}% of credited funds
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-2 text-sm text-slate-600">
              <span className="h-3 w-3 rounded-sm bg-amber-300" />
              Unclaimed balances
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {formatPeso(kpis.total_unclaimed_balance)}
            </dd>
            <dd className="text-sm text-slate-600">
              Held in beneficiary accounts
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-600">Active beneficiaries</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {kpis.total_beneficiaries}
            </dd>
            <dd className="text-sm text-slate-600">
              Registered senior citizens
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Barangay breakdown */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold">Claimed by barangay</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Green is paid out, gold is still in accounts.
          </p>

          {barangayBreakdown.length === 0 ? (
            <EmptyState
              title="No barangay data yet"
              hint="Register beneficiaries to see the breakdown."
            />
          ) : (
            <ul className="mt-5 space-y-4">
              {barangayBreakdown.map((b) => {
                const total =
                  Number(b.total_withdrawn) + Number(b.unclaimed_balance);
                const pct =
                  total > 0
                    ? Math.round((Number(b.total_withdrawn) / total) * 100)
                    : 0;
                return (
                  <li key={b.barangay}>
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{b.barangay}</p>
                        <p className="text-xs text-slate-600">
                          {b.senior_count} seniors
                        </p>
                      </div>
                      <p className="text-sm font-semibold tabular-nums">
                        {pct}%
                      </p>
                    </div>
                    <div
                      role="img"
                      aria-label={`${b.barangay}: ${pct}% claimed`}
                      className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-amber-300"
                    >
                      <div
                        className="h-full bg-emerald-700 transition-[width] duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent ledger */}
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-3">
          <div className="flex items-start justify-between gap-4 p-6 pb-4">
            <div>
              <h2 className="text-lg font-semibold">Recent ledger activity</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Latest deposits and cash withdrawals.
              </p>
            </div>
            <Button variant="secondary" onClick={onViewLedger}>
              View full ledger
            </Button>
          </div>

          {recentTransactions.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              hint="Deposits and withdrawals will appear here once recorded."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-y border-slate-200 bg-emerald-50 text-xs font-semibold text-emerald-900">
                  <tr>
                    <th className="px-6 py-2.5">Beneficiary</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-6 py-2.5">Claimed by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recentTransactions.map((tx) => (
                    <tr key={tx.transaction_id}>
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={tx.beneficiary_name} />
                          <div className="min-w-0">
                            <p className="font-medium">{tx.beneficiary_name}</p>
                            <p className="text-xs text-slate-600">
                              {tx.osca_id ?? tx.card_id}, {tx.barangay}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <TypeBadge type={tx.type} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Amount type={tx.type} value={tx.amount} />
                      </td>
                      <td className="px-6 py-3 text-slate-600">
                        {tx.claimed_by || "—"}
                        <p className="text-xs tabular-nums text-slate-400">
                          {tx.reference_no}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export default function Dashboard({ token, admin, onLogout, onAccountUpdate }) {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [navOpen, setNavOpen] = useState(false);
  const [data, setData] = useState({
    kpis: {
      total_beneficiaries: 0,
      total_credited: 0,
      total_withdrawn: 0,
      total_unclaimed_balance: 0,
    },
    barangayBreakdown: [],
    recentTransactions: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API_URL}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setData(res.data);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to fetch dashboard data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "dashboard") {
      fetchDashboard();
    }
  }, [token, activeTab]);

  const current = NAV.find((n) => n.id === activeTab);

  const goTo = (id) => {
    setActiveTab(id);
    setNavOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Mobile overlay */}
      {navOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col bg-emerald-900 text-emerald-100 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          navOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-5 py-5">
          <img
            src={LOGO_URL}
            alt="Municipality of Obando seal"
            className="h-10 w-10 shrink-0 rounded-full bg-white object-cover p-0.5"
          />
          <div className="min-w-0">
            <p className="text-base font-semibold leading-tight text-white">
              SeniorAllowanceTrack
            </p>
            <p className="text-xs text-emerald-200">Municipality of Obando</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main">
          {NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <div
                key={item.id}
                className={item.gap ? "mt-3 border-t border-white/10 pt-3" : ""}
              >
                <button
                  type="button"
                  onClick={() => goTo(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-700 text-white shadow-[inset_3px_0_0_var(--color-amber-400)]"
                      : "text-emerald-100 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon name={item.icon} size={18} className="shrink-0" />
                  {item.label}
                </button>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={admin?.full_name} className="h-9 w-9 text-xs" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {admin?.full_name}
              </p>
              <p className="truncate text-xs text-emerald-200">{admin?.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            <Icon name="logout" size={16} />
            Log out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="sticky top-0 z-20 flex h-14 items-center gap-3 bg-emerald-900 px-4 text-white lg:hidden">
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            aria-label="Open menu"
            className="-ml-2 rounded-lg p-2 hover:bg-white/10"
          >
            <Icon name="menu" size={20} />
          </button>
          <span className="text-base font-semibold">SeniorAllowanceTrack</span>
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-12 sm:px-8">
          <header className="flex flex-col gap-4 pb-6 pt-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight">
                {current?.title}
              </h1>
              <p className="mt-1 max-w-xl text-sm text-slate-600">
                {current?.desc}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <p className="hidden text-sm text-slate-600 md:block">{today}</p>
              {activeTab === "dashboard" && (
                <Button
                  variant="secondary"
                  icon="refresh"
                  onClick={fetchDashboard}
                  disabled={loading}
                >
                  Refresh
                </Button>
              )}
            </div>
          </header>

          {activeTab === "dashboard" && (
            <Overview
              data={data}
              loading={loading}
              error={error}
              onViewLedger={() => goTo("disbursements")}
            />
          )}
          {activeTab === "beneficiaries" && <Beneficiaries token={token} />}
          {activeTab === "registration" && <Registration token={token} />}
          {activeTab === "manage" && <ManageBeneficiaries token={token} />}
          {activeTab === "disbursements" && <Disbursements token={token} />}
          {activeTab === "reports" && <Reports token={token} />}
          {activeTab === "account" && (
            <AccountSettings
              token={token}
              user={admin}
              onUpdated={onAccountUpdate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
