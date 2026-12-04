import { useState, useRef, useEffect } from "react";
import axios from "axios";
import AdminAccountForm from "./AdminAccountForm";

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
// ---- End shared helpers ----

const INITIAL_FORM = {
  full_name: "",
  contact_number: "",
  birthdate: "",
  sex: "FEMALE",
  barangay: "Poblacion",
  address: "",
  photo_url: "",
  representative_name: "",
  representative_relation: "",
  account_balance: "0.00",
  status: "ACTIVE",
  email: "",
  password: "",
  confirm_password: "",
};

function Section({ title, hint, children }) {
  return (
    <section className="border-t border-slate-200 pt-6 first:border-0 first:pt-0">
      <h3 className="text-base font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-sm text-slate-600">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function BeneficiaryForm({ token, onSuccess }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [nextCardId, setNextCardId] = useState("Auto-generated on save");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [facingMode, setFacingMode] = useState("environment"); // "user" (front) or "environment" (rear)
  const [photoFailed, setPhotoFailed] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const fetchNextCardId = async () => {
    try {
      const res = await axios.get(`${API_URL}/beneficiaries/next-id`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNextCardId(res.data.next_card_id);
    } catch {
      setNextCardId("Auto-generated on save");
    }
  };

  useEffect(() => {
    fetchNextCardId();
  }, [token]);

  useEffect(() => {
    setPhotoFailed(false);
  }, [formData.photo_url]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async (desiredFacing = facingMode) => {
    setCameraError("");
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        "Camera access is not supported in this browser or context (use localhost or HTTPS).",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: desiredFacing },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraOpen(true);

      // Attach stream once <video> mounts
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError(
        err.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser settings."
          : "Unable to access camera. Check if another app is using it.",
      );
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, width, height);

    // Compress slightly as JPEG data URL so payload stays lightweight
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setFormData((prev) => ({ ...prev, photo_url: dataUrl }));
    stopCamera();
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextFacing);
    startCamera(nextFacing);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPG, PNG, WEBP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        stopCamera();
        setFormData((prev) => ({ ...prev, photo_url: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleReset = () => {
    stopCamera();
    setCameraError("");
    setFormData(INITIAL_FORM);
    setShowPassword(false);
    setError("");
    fetchNextCardId();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!formData.full_name.trim()) {
      setError("Full Name is required.");
      return;
    }

    const balanceNum = Number(formData.account_balance);
    if (!Number.isFinite(balanceNum) || balanceNum < 0) {
      setError("Initial balance must be ₱0.00 or higher.");
      return;
    }

    // Optional portal account: email + password go together or not at all.
    const email = formData.email.trim().toLowerCase();
    const wantsAccount = Boolean(email || formData.password);
    if (wantsAccount) {
      if (!email || !formData.password) {
        setError(
          "Enter both an email and a password for the portal account, or leave both blank.",
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("Enter a valid email address.");
        return;
      }
      if (formData.password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (formData.password !== formData.confirm_password) {
        setError("Passwords do not match.");
        return;
      }
      if (formData.status === "DECEASED") {
        setError(
          "A portal account can't be created for a deceased beneficiary.",
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      // confirm_password is a UI-only field; never send it to the server.
      const { confirm_password: _confirm, ...rest } = formData;
      const payload = {
        ...rest,
        email: wantsAccount ? email : undefined,
        password: wantsAccount ? formData.password : undefined,
        full_name: formData.full_name.trim(),
        contact_number: formData.contact_number.trim() || null,
        birthdate: formData.birthdate || null,
        address: formData.address.trim() || null,
        photo_url: formData.photo_url.trim() || null,
        representative_name: formData.representative_name.trim() || null,
        representative_relation:
          formData.representative_relation.trim() || null,
        account_balance: balanceNum,
      };

      const res = await axios.post(`${API_URL}/beneficiaries`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const assignedId = res.data.card_id || nextCardId;

      setSuccessMsg(
        `Registered ${payload.full_name} with OSCA ID ${assignedId} in Brgy. ${payload.barangay}.` +
          (res.data.account_created
            ? ` Portal account created for ${res.data.account_email}.`
            : ""),
      );
      setFormData(INITIAL_FORM);
      setShowPassword(false);
      fetchNextCardId();

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to register new beneficiary.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isDataPhoto = formData.photo_url.startsWith("data:image");
  const hasPhoto = formData.photo_url.trim() && !photoFailed;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {successMsg && <Alert tone="success">{successMsg}</Alert>}
      {error && <Alert>{error}</Alert>}

      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[240px_1fr]">
          {/* ID photo */}
          <div className="flex flex-col items-center gap-4 lg:border-r lg:border-slate-200 lg:pr-8">
            <div className="text-center">
              <h3 className="text-base font-semibold">ID photo</h3>
              <p className="mt-0.5 text-sm text-slate-600">
                Take a photo or upload one.
              </p>
            </div>

            {cameraOpen ? (
              <div className="w-full space-y-3">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-48 w-full rounded-xl bg-slate-900 object-cover ring-2 ring-emerald-700"
                />
                <div className="flex flex-wrap justify-center gap-2">
                  <Button icon="camera" onClick={handleCapturePhoto}>
                    Take photo
                  </Button>
                  <Button variant="secondary" onClick={handleSwitchCamera}>
                    Flip
                  </Button>
                  <Button variant="dangerGhost" onClick={stopCamera}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {hasPhoto ? (
                  <img
                    src={formData.photo_url}
                    alt="Beneficiary preview"
                    onError={() => setPhotoFailed(true)}
                    className="h-48 w-40 rounded-xl bg-emerald-50 object-cover ring-1 ring-slate-200"
                  />
                ) : (
                  <div className="flex h-48 w-40 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50 text-center text-sm text-slate-600">
                    <Icon
                      name="camera"
                      size={28}
                      className="text-emerald-700"
                    />
                    {photoFailed ? "Photo couldn’t be loaded" : "No photo yet"}
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-2">
                  <Button icon="camera" onClick={() => startCamera(facingMode)}>
                    Open camera
                  </Button>
                  <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-slate-200 px-4 text-sm font-semibold transition-colors hover:bg-emerald-50">
                    Upload file
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {formData.photo_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, photo_url: "" }))
                    }
                    className="text-sm font-medium text-red-700 hover:underline"
                  >
                    Remove photo
                  </button>
                )}
              </>
            )}

            <canvas ref={canvasRef} className="hidden" />

            {cameraError && (
              <Alert className="w-full text-xs">{cameraError}</Alert>
            )}

            <Field label="Photo URL" className="w-full">
              <input
                type="text"
                name="photo_url"
                placeholder="https://example.com/photo.jpg"
                value={
                  isDataPhoto
                    ? "Captured from camera, ready to save"
                    : formData.photo_url
                }
                readOnly={isDataPhoto}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
          </div>

          {/* Details */}
          <div className="space-y-6">
            <Section title="Personal details">
              <Field
                label="OSCA card ID"
                hint="Assigned automatically when you save."
              >
                <input
                  type="text"
                  readOnly
                  value={nextCardId}
                  className={`${inputCls} font-semibold tabular-nums text-emerald-800`}
                />
              </Field>
              <Field label="Full name" required>
                <input
                  type="text"
                  name="full_name"
                  required
                  placeholder="Last name, first name, middle initial"
                  value={formData.full_name}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
              <Field label="Birth date" required>
                <input
                  type="date"
                  name="birthdate"
                  required
                  value={formData.birthdate}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
              <Field label="Sex" required>
                <select
                  name="sex"
                  value={formData.sex}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                </select>
              </Field>
              <Field label="Contact number">
                <input
                  type="tel"
                  name="contact_number"
                  placeholder="09XX XXX XXXX"
                  value={formData.contact_number}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
            </Section>

            <Section title="Residence in Obando">
              <Field label="Barangay" required>
                <select
                  name="barangay"
                  value={formData.barangay}
                  onChange={handleChange}
                  className={inputCls}
                >
                  {OBANDO_BARANGAYS.map((brgy) => (
                    <option key={brgy} value={brgy}>
                      {brgy}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="House no., street or sitio">
                <input
                  type="text"
                  name="address"
                  placeholder="e.g. 123 M.H. del Pilar St."
                  value={formData.address}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
            </Section>

            <Section
              title="Authorized representative"
              hint="Optional. Fill this in if someone else claims on their behalf."
            >
              <Field label="Representative name">
                <input
                  type="text"
                  name="representative_name"
                  value={formData.representative_name}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
              <Field label="Relationship to senior">
                <input
                  type="text"
                  name="representative_relation"
                  placeholder="e.g. Son, daughter, spouse"
                  value={formData.representative_relation}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
            </Section>

            <Section
              title="Portal account"
              hint="Optional. Lets the senior sign in to view their card and balance. Leave blank to register without a login."
            >
              <Field label="Email" className="sm:col-span-2">
                <input
                  type="email"
                  name="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
              <Field label="Password" hint="At least 8 characters.">
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={formData.password}
                    onChange={handleChange}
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
              <Field label="Confirm password">
                <input
                  type={showPassword ? "text" : "password"}
                  name="confirm_password"
                  autoComplete="new-password"
                  value={formData.confirm_password}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
            </Section>

            <Section title="Account">
              <Field label="Initial balance (₱)">
                <input
                  type="number"
                  name="account_balance"
                  step="0.01"
                  min="0"
                  value={formData.account_balance}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
              <Field label="Account status">
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="DECEASED">Deceased</option>
                </select>
              </Field>
            </Section>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:px-8">
          <Button variant="secondary" onClick={handleReset}>
            Clear form
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Register senior citizen"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Account type toggle                                                 */
/* ------------------------------------------------------------------ */

const ACCOUNT_TYPES = [
  {
    id: "BENEFICIARY",
    label: "New Beneficiary Account",
    hint: "Enroll a senior citizen",
    icon: "userPlus",
  },
  {
    id: "ADMIN",
    label: "New Admin Account",
    hint: "Create a staff login",
    icon: "users",
  },
];

function AccountTypeToggle({ value, onChange }) {
  return (
    <div
      role="group"
      aria-label="Account type"
      className="grid gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 sm:grid-cols-2"
    >
      {ACCOUNT_TYPES.map((type) => {
        const active = value === type.id;
        return (
          <button
            key={type.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(type.id)}
            className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700/40 ${
              active
                ? "bg-emerald-700 text-white"
                : "text-slate-800 hover:bg-emerald-50"
            }`}
          >
            <Icon name={type.icon} size={20} className="shrink-0" />
            <span>
              <span className="block text-sm font-semibold">{type.label}</span>
              <span
                className={`block text-xs ${
                  active ? "text-emerald-100" : "text-slate-600"
                }`}
              >
                {type.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function RegisterAccount({ token, onSuccess }) {
  const [accountType, setAccountType] = useState("BENEFICIARY");

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <AccountTypeToggle value={accountType} onChange={setAccountType} />
      {accountType === "ADMIN" ? (
        <AdminAccountForm token={token} onSuccess={onSuccess} />
      ) : (
        <BeneficiaryForm token={token} onSuccess={onSuccess} />
      )}
    </div>
  );
}
