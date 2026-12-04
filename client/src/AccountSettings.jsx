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

function PasswordInput({ show, onToggle, className = "", ...props }) {
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        {...props}
        className={`${inputCls} pr-16 ${className}`}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={show}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}
// ---- End shared helpers ----

function Card({ title, hint, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="p-6 sm:p-8">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-slate-600">{hint}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Card 1: display name + email                                        */
/* ------------------------------------------------------------------ */

function ProfileForm({ token, user, onUpdated }) {
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const name = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!name) return setError("Display name is required.");
    if (!EMAIL_RE.test(cleanEmail))
      return setError("Enter a valid email address.");
    if (name === user?.full_name && cleanEmail === user?.email)
      return setError("You haven't changed anything yet.");
    if (!currentPassword)
      return setError("Enter your current password to save changes.");

    setSaving(true);
    try {
      const res = await axios.put(
        `${API_URL}/account/profile`,
        {
          full_name: name,
          email: cleanEmail,
          current_password: currentPassword,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      onUpdated?.(res.data.admin);
      setFullName(res.data.admin.full_name);
      setEmail(res.data.admin.email);
      setCurrentPassword("");
      setSuccess(res.data.message);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update account details.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Account details"
      hint="Your display name and the email you sign in with."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {success && <Alert tone="success">{success}</Alert>}
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Display name" required>
            <input
              type="text"
              value={fullName}
              maxLength={100}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              className={inputCls}
            />
          </Field>
          <Field label="Email" required hint="Used to sign in.">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              className={inputCls}
            />
          </Field>
        </div>

        <Field
          label="Current password"
          required
          hint="Needed to confirm it's really you."
        >
          <PasswordInput
            show={showPassword}
            onToggle={() => setShowPassword((s) => !s)}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Card 2: change password                                             */
/* ------------------------------------------------------------------ */

function PasswordForm({ token }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!currentPassword) return setError("Enter your current password.");
    if (newPassword.length < 8)
      return setError("New password must be at least 8 characters.");
    if (newPassword !== confirmPassword)
      return setError("New password and confirmation do not match.");
    if (newPassword === currentPassword)
      return setError("New password must be different from the current one.");

    setSaving(true);
    try {
      const res = await axios.put(
        `${API_URL}/account/password`,
        {
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setSuccess(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to change password.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = () => setShowPassword((s) => !s);

  return (
    <Card
      title="Change password"
      hint="Choose a password you don't use anywhere else."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {success && <Alert tone="success">{success}</Alert>}
        {error && <Alert>{error}</Alert>}

        <Field label="Current password" required>
          <PasswordInput
            show={showPassword}
            onToggle={toggle}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New password" required hint="At least 8 characters.">
            <PasswordInput
              show={showPassword}
              onToggle={toggle}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirm new password" required>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className={inputCls}
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? "Updating…" : "Update password"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function AccountSettings({ token, user, onUpdated }) {
  const isSenior = user?.role === "USER";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      {isSenior && (
        <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          This changes your sign-in name and email only. The name printed on
          your OSCA ID card is kept by the municipal office. Your OSCA ID (
          {user?.card_id || "see My card"}) still works to sign in.
        </p>
      )}
      <ProfileForm token={token} user={user} onUpdated={onUpdated} />
      <PasswordForm token={token} />
    </div>
  );
}
