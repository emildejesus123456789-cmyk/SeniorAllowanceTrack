import { useState } from "react";
import axios from "axios";
import Dashboard from "./dashboard";
import UserCardView from "./UserCardView";

const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

const LOGO_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGnAWmZ3UbJ_B2F0JEFklx7tjEDM74VL9xBFERwIHHupCzWp_FcYa8Cmc&s=10";

const HERO_URL =
  "https://alchetron.com/cdn/obando-bulacan-6dd7a5fc-a038-4f4e-88b0-901d9ffbd4b-resize-750.jpg";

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

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("sat_token") || "");
  const [admin, setAdmin] = useState(() => {
    const saved = localStorage.getItem("sat_admin");
    return saved ? JSON.parse(saved) : null;
  });

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await axios.post(`${API_URL}/beneficiaries/login`, {
        email,
        password,
      });
      localStorage.setItem("sat_token", res.data.token);
      localStorage.setItem("sat_admin", JSON.stringify(res.data.admin));
      setToken(res.data.token);
      setAdmin(res.data.admin);
    } catch (err) {
      setError(
        err.response?.data?.message || "Login failed. Check your server.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAccountUpdate = (updated) => {
    const next = { ...admin, ...updated };
    localStorage.setItem("sat_admin", JSON.stringify(next));
    setAdmin(next);
  };

  const handleLogout = () => {
    localStorage.removeItem("sat_token");
    localStorage.removeItem("sat_admin");
    setToken("");
    setAdmin(null);
  };

  if (!token || !admin) {
    return (
      <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
        {/* Photo panel (desktop) */}
        <section className="relative hidden overflow-hidden bg-emerald-900 lg:block">
          <img
            src={HERO_URL}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-linear-to-t from-emerald-900 via-emerald-900/65 to-emerald-900/10" />
          <div className="relative flex h-full flex-col justify-between p-12 text-white">
            <div className="flex items-center gap-3">
              <img
                src={LOGO_URL}
                alt="Municipality of Obando seal"
                className="h-10 w-10 rounded-full bg-white object-cover p-0.5"
              />
              <span className="text-sm font-semibold">
                Municipality of Obando
              </span>
            </div>
            <div className="max-w-md">
              <h2 className="text-4xl font-semibold leading-tight">
                Allowance records for Obando’s senior citizens.
              </h2>
              <p className="mt-4 text-emerald-100">
                Register seniors, credit allowances and record cash claims in
                one place.
              </p>
            </div>
          </div>
        </section>

        {/* Sign-in form */}
        <section className="flex flex-col justify-center bg-slate-50 px-6 py-10 sm:px-16">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-10 flex items-center gap-3">
              <img
                src={LOGO_URL}
                alt="Municipality of Obando seal"
                className="h-10 w-10 rounded-full bg-white object-cover p-0.5 ring-1 ring-slate-200"
              />
              <div>
                <p className="text-base font-semibold leading-tight">
                  SeniorAllowanceTrack
                </p>
                <p className="text-xs text-slate-600">Municipality of Obando</p>
              </div>
            </div>

            <h1 className="text-3xl font-semibold">Sign in</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Sign in with your administrator or beneficiary account.
            </p>

            {error && <Alert className="mt-6">{error}</Alert>}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <Field label="Email">
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@sat.gov.ph"
                  className={inputCls}
                />
              </Field>

              <Field label="Password">
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputCls} pr-16`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </Field>

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </div>
        </section>
      </div>
    );
  }

  if (admin?.role === "USER") {
    return (
      <UserCardView
        token={token}
        user={admin}
        onLogout={handleLogout}
        onAccountUpdate={handleAccountUpdate}
      />
    );
  }

  return (
    <Dashboard
      token={token}
      admin={admin}
      onLogout={handleLogout}
      onAccountUpdate={handleAccountUpdate}
    />
  );
}
