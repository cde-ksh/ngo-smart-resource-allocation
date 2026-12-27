import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  Globe,
  Pencil,
  Award,
  Circle,
  Zap,
  Mail,
  Phone,
  MapPin,
  Car,
  Save,
  ChevronDown,
} from "lucide-react";
import {
  getStoredNgo,
  getStoredVolunteer,
  getVolunteerById,
  setStoredVolunteer,
  updateVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import NGOHeader from "./NGOHeader";
import VolunteerHeader from "./VolunteerHeader";

const GLASS_CARD =
  "bg-white/35 backdrop-blur-xs border border-white/75 rounded-3xl shadow-sm transition-all duration-200 hover:-translate-y-1 hover:bg-white/55 hover:shadow-lg";

const INPUT_CLASS =
  "w-full rounded-xl border border-[#A9CDB8] bg-white/70 px-3.5 py-2.5 text-sm text-[#123B36] placeholder-[#3E615B]/60 focus:border-[#3E8E7E] focus:outline-none focus:ring-2 focus:ring-[#3E8E7E]/20 transition";

const SELECT_CLASS = `${INPUT_CLASS} appearance-none pr-9 cursor-pointer`;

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
];

const TRANSPORT_OPTIONS = [
  "Public Transit",
  "Own 2-Wheeler (Bike)",
  "Own 4-Wheeler (Car)",
  "Van / Utility Vehicle",
  "On Foot / Local Area",
];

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
];

const parseSkills = (value) =>
  (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const withCurrentOption = (options, current) =>
  current && !options.includes(current) ? [current, ...options] : options;

const VolunteerProfile = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const { showToast } = useToast();

  const storedNgo = getStoredNgo();
  const storedVol = getStoredVolunteer();
  const isNgoViewer =
    Boolean(location.state?.fromNgo) ||
    (Boolean(storedNgo) && Number(storedVol?.id) !== Number(id));
  const canEdit =
    !isNgoViewer && Number(storedVol?.id) === Number(id);

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "",
    district: "",
    state: "",
    transport: "",
    address: "",
    skills: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const syncForm = (data) => {
    setForm({
      name: data?.name || "",
      email: data?.email || "",
      phone: data?.phone || "",
      role: data?.role || "",
      district: data?.district || "",
      state: data?.state || "",
      transport: data?.transport || "",
      address: data?.address || "",
      skills: data?.skills || "",
    });
  };

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const res = await getVolunteerById(id);
        if (active) {
          const data = res?.data || res || null;
          setProfile(data);
          if (data) syncForm(data);
        }
      } catch (err) {
        console.log("Profile fetch failed:", err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!profile?.id) return;
    if (parseSkills(form.skills).length === 0) {
      showToast("Please select at least one skill.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim(),
        role: form.role.trim() || null,
        district: form.district.trim(),
        state: form.state.trim(),
        transport: form.transport.trim() || null,
        address: form.address.trim(),
        skills: form.skills.trim(),
      };

      const res = await updateVolunteer(profile.id, payload);
      const updated = res?.data || res || { ...profile, ...payload };
      setProfile(updated);
      syncForm(updated);

      const cached = getStoredVolunteer();
      if (cached && Number(cached.id) === Number(updated.id)) {
        setStoredVolunteer({ ...cached, ...updated });
      }

      showToast("Volunteer profile updated successfully", "success");
    } catch (error) {
      showToast(error.message || "Failed to update volunteer profile", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex items-center justify-center text-sm font-medium">
        Loading volunteer profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex flex-col gap-4 items-center justify-center">
        <p className="text-sm font-medium">Volunteer not found.</p>
        <button
          onClick={() => navigate("/volunteer-dashboard")}
          className="bg-[#123B36] hover:bg-[#3E8E7E] text-white px-5 py-2.5 rounded-full text-sm font-semibold transition"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const initials = (profile.name || "V")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const skillList = parseSkills(profile.skills);
  const selectedSkills = parseSkills(form.skills);
  const availableSkillChips = [
    ...SKILL_TAXONOMY,
    ...selectedSkills.filter(
      (s) => !SKILL_TAXONOMY.some((t) => t.toLowerCase() === s.toLowerCase())
    ),
  ];

  const toggleSkill = (skill) => {
    const exists = selectedSkills.some(
      (s) => s.toLowerCase() === skill.toLowerCase()
    );
    const next = exists
      ? selectedSkills.filter((s) => s.toLowerCase() !== skill.toLowerCase())
      : [...selectedSkills, skill];
    setForm({ ...form, skills: next.join(", ") });
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      {isNgoViewer ? <NGOHeader /> : <VolunteerHeader profile={profile} />}
      <div className="relative z-10 max-w-5xl mx-auto p-6 md:p-10 space-y-6">
        {isNgoViewer && (
          <button
            type="button"
            onClick={() => navigate("/volunteers")}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123B36] hover:text-[#3E8E7E] transition cursor-pointer"
          >
            <ArrowLeft size={16} />
            Back to Volunteer Network
          </button>
        )}
        <div className="grid lg:grid-cols-12 gap-8">
          {/* LEFT */}
          <div className="lg:col-span-4 space-y-6">
            <div className={`${GLASS_CARD} p-8 text-center`}>
              <div className="w-24 h-24 rounded-full border-2 border-white bg-[#123B36] text-white flex items-center justify-center mx-auto mb-5 text-2xl font-bold shadow-md">
                {initials || "V"}
              </div>

              <h2 className="text-xl font-fraunces font-bold text-[#123B36]">
                {profile.name}
              </h2>

              <span className="inline-block mt-2 rounded-full bg-[#3E8E7E]/15 border border-[#A9CDB8] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#123B36]">
                {profile.role || "Volunteer"}
              </span>

              <div className="mt-7 space-y-3 text-sm text-left text-[#123B36]">
                <p className="flex items-start gap-2.5">
                  <Mail size={15} className="mt-0.5 shrink-0 text-[#3E8E7E]" />
                  <span className="break-all text-[#3E615B]">
                    {profile.email || "N/A"}
                  </span>
                </p>

                <p className="flex items-start gap-2.5">
                  <Phone size={15} className="mt-0.5 shrink-0 text-[#3E8E7E]" />
                  <span className="text-[#3E615B]">{profile.phone || "N/A"}</span>
                </p>

                <p className="flex items-start gap-2.5">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-[#3E8E7E]" />
                  <span className="text-[#3E615B]">
                    {[profile.district, profile.state].filter(Boolean).join(", ") || "N/A"}
                  </span>
                </p>

                <p className="flex items-start gap-2.5">
                  <Car size={15} className="mt-0.5 shrink-0 text-[#3E8E7E]" />
                  <span className="text-[#3E615B]">
                    {profile.transport || "Not specified"}
                  </span>
                </p>

                <p className="text-xs text-[#3E615B]/90 pt-2 border-t border-[#A9CDB8]/60">
                  <strong className="text-[#123B36]">Address:</strong>{" "}
                  {profile.address || "N/A"}
                </p>
              </div>
            </div>

            <div className={`${GLASS_CARD} p-6`}>
              <h3 className="text-sm font-bold text-[#123B36] mb-3.5 flex items-center">
                <Globe size={16} className="mr-2 text-[#3E8E7E]" />
                Skills
              </h3>

              {skillList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {skillList.map((skill, idx) => (
                    <span
                      key={idx}
                      className="rounded-full bg-white/60 border border-[#A9CDB8] px-3 py-1 text-xs font-semibold text-[#123B36]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-[#3E615B]">No skills added yet.</p>
              )}
            </div>
          </div>

          {/* RIGHT */}
          <div className="lg:col-span-8 space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: "Availability",
                  val: profile.availability ? "Available" : "Busy",
                  icon: <Zap size={15} />,
                },
                {
                  label: "Active Tasks",
                  val: String(profile.active_tasks ?? 0),
                  icon: <ShieldCheck size={15} />,
                },
                {
                  label: "Completed",
                  val: String(profile.completed_tasks ?? 0),
                  icon: <Award size={15} />,
                },
                {
                  label: "Assignment",
                  val: profile.assigned_request_id
                    ? `#${profile.assigned_request_id}`
                    : "None",
                  icon: <Circle size={15} />,
                },
              ].map((item, index) => (
                <div
                  key={index}
                  className="bg-white/35 backdrop-blur-xs border border-white/75 p-4 rounded-2xl shadow-sm transition-all duration-200 hover:-translate-y-1 hover:bg-white/55 hover:shadow-md"
                >
                  <div className="text-[#3E8E7E] mb-2">{item.icon}</div>

                  <p className="text-lg font-bold text-[#123B36]">{item.val}</p>

                  <p className="text-xs text-[#3E615B]">{item.label}</p>
                </div>
              ))}
            </div>

            {/* EDIT PROFILE FORM (own volunteer only) OR READ-ONLY OVERVIEW (NGO view) */}
            {canEdit ? (
            <form onSubmit={handleSave} className={`${GLASS_CARD} p-7 md:p-8 space-y-5`}>
              <div className="flex items-center justify-between gap-4 border-b border-[#A9CDB8]/60 pb-4">
                <div>
                  <h3 className="text-lg font-fraunces font-bold text-[#123B36] flex items-center gap-2">
                    <Pencil size={18} className="text-[#3E8E7E]" />
                    Edit Profile
                  </h3>
                  <p className="text-xs text-[#3E615B] mt-0.5">
                    Keep your contact info, location, and skills updated for accurate mission matching.
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="Your full name"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="you@example.com"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="+91 9876543210"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Role
                  </label>
                  <div className="relative">
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className={SELECT_CLASS}
                    >
                      <option value="">Select a role</option>
                      {withCurrentOption(ROLE_OPTIONS, form.role).map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#3E615B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    District
                  </label>
                  <input
                    type="text"
                    required
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    className={INPUT_CLASS}
                    placeholder="e.g. New Delhi"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    State
                  </label>
                  <div className="relative">
                    <select
                      required
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className={SELECT_CLASS}
                    >
                      <option value="">Select a state</option>
                      {withCurrentOption(INDIAN_STATES, form.state).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#3E615B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                    Transport
                  </label>
                  <div className="relative">
                    <select
                      value={form.transport}
                      onChange={(e) => setForm({ ...form, transport: e.target.value })}
                      className={SELECT_CLASS}
                    >
                      <option value="">Select transport</option>
                      {withCurrentOption(TRANSPORT_OPTIONS, form.transport).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={16}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#3E615B]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-2">
                  Skills <span className="font-normal normal-case text-[#3E615B]/80">(select one or more)</span>
                </label>
                <div className="flex flex-wrap gap-2 rounded-2xl border border-[#A9CDB8] bg-white/50 p-3">
                  {availableSkillChips.map((skill) => {
                    const active = selectedSkills.some(
                      (s) => s.toLowerCase() === skill.toLowerCase()
                    );
                    return (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => toggleSkill(skill)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
                          active
                            ? "bg-[#123B36] text-white border-[#123B36] shadow-sm"
                            : "bg-white/70 text-[#123B36] border-[#A9CDB8] hover:border-[#3E8E7E] hover:bg-white"
                        }`}
                      >
                        {skill}
                      </button>
                    );
                  })}
                </div>
                {selectedSkills.length === 0 && (
                  <p className="text-[11px] text-[#3E615B] mt-1">
                    Please select at least one skill for mission matching.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1.5">
                  Address
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className={`${INPUT_CLASS} resize-none`}
                  placeholder="Street, area, landmark..."
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-[#123B36] hover:bg-[#3E8E7E] disabled:opacity-60 text-white px-6 py-2.5 text-sm font-semibold shadow-sm transition"
                >
                  <Save size={15} />
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
            ) : (
            <div className={`${GLASS_CARD} p-7 md:p-8 space-y-5`}>
              <div className="border-b border-[#A9CDB8]/60 pb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-fraunces font-bold text-[#123B36] flex items-center gap-2">
                    <ShieldCheck size={18} className="text-[#3E8E7E]" />
                    Volunteer Overview
                  </h3>
                  <p className="text-xs text-[#3E615B] mt-0.5">
                    Read-only profile details. Only the volunteer can edit their personal information.
                  </p>
                </div>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                  Read Only
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Full Name
                  </p>
                  <p className="font-semibold text-[#123B36]">{profile.name || "N/A"}</p>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Role
                  </p>
                  <p className="font-semibold text-[#123B36]">{profile.role || "Volunteer"}</p>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Email
                  </p>
                  <p className="font-semibold text-[#123B36] break-all">{profile.email || "N/A"}</p>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Phone
                  </p>
                  <p className="font-semibold text-[#123B36]">{profile.phone || "N/A"}</p>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Location
                  </p>
                  <p className="font-semibold text-[#123B36]">
                    {[profile.district, profile.state].filter(Boolean).join(", ") || "N/A"}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Transport
                  </p>
                  <p className="font-semibold text-[#123B36]">
                    {profile.transport || "Not specified"}
                  </p>
                </div>
                <div className="sm:col-span-2 rounded-2xl bg-white/55 border border-white/80 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Address
                  </p>
                  <p className="font-semibold text-[#123B36]">{profile.address || "N/A"}</p>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VolunteerProfile;
