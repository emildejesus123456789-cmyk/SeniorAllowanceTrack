import { useState } from "react";
import axios from "axios";

// ---- Shared helpers ----
const API_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ICONS = {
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
};

function Button({ variant = "primary", className = "", children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BTN[variant]} ${className}`}
    >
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
// ---- End shared helpers ----

const INITIAL_FORM = {
  full_name: "",
  email: "",
  password: "",
  confirm_password: "",
};

export default function AdminAccountForm({ token, onSuccess }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    setFormData(INITIAL_FORM);
    setShowPassword(false);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const full_name = formData.full_name.trim();
    const email = formData.email.trim().toLowerCase();

    if (!full_name) return setError("Full name is required.");
    if (!EMAIL_RE.test(email)) return setError("Enter a valid email address.");
    if (formData.password.length < 8)
      return setError("Password must be at least 8 characters.");
    if (formData.password !== formData.confirm_password)
      return setError("Passwords do not match.");

    setSubmitting(true);
    try {
      const res = await axios.post(
        `${API_URL}/beneficiaries/admins`,
        {
          full_name,
          email,
          password: formData.password,
          confirm_password: formData.confirm_password,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setSuccessMsg(
        `${res.data.admin.full_name} can now sign in as an administrator with ${res.data.admin.email}.`,
      );
      setFormData(INITIAL_FORM);
      setShowPassword(false);
      onSuccess?.();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to create admin account.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {successMsg && <Alert tone="success">{successMsg}</Alert>}
      {error && <Alert>{error}</Alert>}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="space-y-6 p-6 sm:p-8">
          <div>
            <h3 className="text-base font-semibold">Staff login</h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Administrators can register seniors, record deposits and
              withdrawals, and create other admin accounts. No senior citizen
              record is created.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <input
                type="text"
                name="full_name"
                autoComplete="off"
                maxLength={100}
                placeholder="e.g. Maria Santos"
                value={formData.full_name}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
            <Field label="Email" required hint="They will sign in with this.">
              <input
                type="email"
                name="email"
                autoComplete="off"
                placeholder="name@obando.gov.ph"
                value={formData.email}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
            <Field label="Password" required hint="At least 8 characters.">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`${inputCls} pr-16`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </Field>
            <Field label="Confirm password" required>
              <input
                type={showPassword ? "text" : "password"}
                name="confirm_password"
                autoComplete="new-password"
                value={formData.confirm_password}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:px-8">
          <Button variant="secondary" onClick={handleReset}>
            Clear form
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create admin account"}
          </Button>
        </div>
      </form>
    </div>
  );
}
