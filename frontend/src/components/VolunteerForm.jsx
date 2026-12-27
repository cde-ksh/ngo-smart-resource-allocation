import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { createVolunteer, setStoredVolunteer } from "../api/api";

const SKILL_TAXONOMY = [
  "Medical Aid",
  "First Aid",
  "Emergency Triage",
  "Search & Rescue",
  "Flood Rescue",
  "Food Distribution",
  "Water Purification",
  "Shelter Setup",
  "Logistics",
  "Transport",
  "Supply Chain",
  "Counseling",
];

const ROLE_OPTIONS = [
  "Field Responder",
  "Medical Volunteer",
  "Logistics Coordinator",
  "Rescue Specialist",
  "Food & Shelter Support",
  "Driver / Transport",
  "Community Outreach",
  "Counselor",
].map((label) => ({ value: label, label }));

const TRANSPORT_OPTIONS = [
  "Public Transit",
  "Own 2-Wheeler (Bike)",
  "Own 4-Wheeler (Car)",
  "Van / Utility Vehicle",
  "On Foot / Local Area",
].map((label) => ({ value: label, label }));

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
].map((label) => ({ value: label, label }));

const INPUT_CLASS =
  "w-full rounded-xl border border-[#A9CDB8] bg-white/80 px-3.5 py-2.5 text-sm text-[#123B36] placeholder:text-[#3E615B]/60 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition";

const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1";

function RoundedDropdown({ value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef(null);
  const activeOption = options.find((o) => o.value === value) || null;

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const toggleOpen = () => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const needed = Math.min(options.length * 38 + 12, 240);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUp(spaceBelow < needed && spaceAbove > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggleOpen}
        className={`${INPUT_CLASS} flex items-center justify-between gap-2 cursor-pointer text-left`}
      >
        <span
          className={`truncate ${
            activeOption ? "text-[#123B36]" : "text-[#3E615B]/60"
          }`}
        >
          {activeOption?.label || placeholder}
        </span>
        <span
          className={`text-[10px] transition-transform shrink-0 ${
            open ? "rotate-180" : ""
          }`}
        >
          ▼
        </span>
      </button>
      {open && (
        <ul
          className={`absolute left-0 right-0 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-56 py-1 ${
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {options.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between transition cursor-pointer ${
                  opt.value === value
                    ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                    : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <span className="text-xs">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function VolunteerForm() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    role: "",
    availability: true,
    state: "",
    district: "",
    transport: "",
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanedName = formData.name.trim();
    if (cleanedName.length < 2 || !/^[a-zA-Z\s.'-]+$/.test(cleanedName)) {
      setError("Please enter a valid full name (at least 2 letters).");
      return;
    }

    const cleanedPhone = formData.phone.replace(/[\s\-()]+/g, "").trim();
    if (!/^\+?[0-9]{10,15}$/.test(cleanedPhone)) {
      setError("Please enter a valid phone number (10 to 15 digits).");
      return;
    }

    const cleanedEmail = formData.email.trim();
    if (
      !cleanedEmail ||
      cleanedEmail.includes("..") ||
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanedEmail)
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    if (selectedSkills.length === 0) {
      setError("Please select at least one skill.");
      return;
    }

    if (!formData.role) {
      setError("Please select a role.");
      return;
    }

    if (!formData.transport) {
      setError("Please select your transport option.");
      return;
    }

    if (
      formData.district.trim().length < 2 ||
      !/^[a-zA-Z\s.'-]+$/.test(formData.district.trim())
    ) {
      setError("Please enter a valid district (at least 2 letters).");
      return;
    }

    if (!formData.state) {
      setError("Please select a state.");
      return;
    }

    if (formData.address.trim().length < 5) {
      setError("Please enter a valid address (at least 5 characters).");
      return;
    }

    setSubmitting(true);

    try {
      const res = await createVolunteer({
        ...formData,
        name: cleanedName,
        phone: cleanedPhone,
        email: cleanedEmail,
        skills: selectedSkills.join(", "),
        district: formData.district.trim(),
        address: formData.address.trim(),
      });
      if (res?.data) {
        setStoredVolunteer(res.data);
      }
      navigate("/volunteer-dashboard");
    } catch (err) {
      setError(err.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex items-center justify-center p-6">
      <div className="w-full max-w-xl bg-white/75 backdrop-blur-md border border-white/80 rounded-3xl p-8 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)]">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-[#3E615B] hover:text-[#123B36] mb-5 flex items-center text-sm font-medium cursor-pointer transition"
        >
          <ArrowLeft size={16} className="mr-1.5" />
          Back
        </button>

        <h2 className="text-3xl font-fraunces font-bold mb-1.5 text-[#123B36]">
          Volunteer Registration
        </h2>
        <p className="text-[#3E615B] text-sm mb-6">
          Join the field response network to receive mission allocations.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className={LABEL_CLASS}>Full Name *</label>
              <input
                name="name"
                placeholder="e.g. Aarav Sharma"
                value={formData.name}
                onChange={handleChange}
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone Number *</label>
              <input
                name="phone"
                placeholder="e.g. +91 9876543210"
                value={formData.phone}
                onChange={handleChange}
                className={INPUT_CLASS}
                required
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Email Address *</label>
            <input
              type="email"
              name="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              className={INPUT_CLASS}
              required
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>
              Skills *{" "}
              <span className="font-normal normal-case text-[#3E615B]/80">
                (select one or more)
              </span>
            </label>
            <div className="flex flex-wrap gap-2 rounded-2xl border border-[#A9CDB8] bg-white/55 p-3">
              {SKILL_TAXONOMY.map((skill) => {
                const active = selectedSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? "bg-[#123B36] text-white border-[#123B36] shadow-sm"
                        : "bg-white/80 text-[#123B36] border-[#A9CDB8] hover:border-[#3E8E7E] hover:bg-white"
                    }`}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className={LABEL_CLASS}>Role *</label>
              <RoundedDropdown
                value={formData.role}
                options={ROLE_OPTIONS}
                onChange={(val) => setFormData({ ...formData, role: val })}
                placeholder="Select role"
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Transport *</label>
              <RoundedDropdown
                value={formData.transport}
                options={TRANSPORT_OPTIONS}
                onChange={(val) => setFormData({ ...formData, transport: val })}
                placeholder="Select transport"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className={LABEL_CLASS}>District *</label>
              <input
                name="district"
                placeholder="e.g. New Delhi"
                value={formData.district}
                onChange={handleChange}
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>State *</label>
              <RoundedDropdown
                value={formData.state}
                options={INDIAN_STATES}
                onChange={(val) => setFormData({ ...formData, state: val })}
                placeholder="Select state"
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Street Address *</label>
            <textarea
              name="address"
              rows={2}
              placeholder="House/flat, street, area, landmark..."
              value={formData.address}
              onChange={handleChange}
              className={`${INPUT_CLASS} resize-none`}
              required
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-[#3E615B] pt-1 cursor-pointer">
            <input
              type="checkbox"
              name="availability"
              checked={formData.availability}
              onChange={handleChange}
              className="accent-[#123B36] rounded"
            />
            Currently available for immediate dispatch
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#123B36] hover:bg-[#3E8E7E] disabled:opacity-50 text-white py-3 rounded-full font-semibold transition shadow-sm cursor-pointer"
          >
            {submitting ? "Registering..." : "Register Volunteer"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/volunteer-login")}
          className="w-full mt-5 text-[#123B36] hover:text-[#3E8E7E] text-sm font-medium hover:underline transition cursor-pointer"
        >
          Already have an account? Login
        </button>
      </div>
    </div>
  );
}
