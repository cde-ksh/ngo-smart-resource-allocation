import React, { useEffect, useState } from "react";
import { motion as Motion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import {
  Camera,
  FileText,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import {
  getFieldReports,
  getMediaUrl,
  getNgoById,
  getRequests,
  getStoredNgo,
  setStoredNgo,
  updateNgo,
  uploadNgoImage,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import NGOHeader from "./NGOHeader";

const NGOProfile = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { showToast } = useToast();

  const [orgData, setOrgData] = useState(null);
  const [form, setForm] = useState({
    organization_name: "",
    email: "",
    location: "",
    website: "",
    phone: "",
    registration_number: "",
    focus_area: "",
    address: "",
    description: "",
    logo_url: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState({ requests: 0, reports: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const activeNgoId = getStoredNgo()?.id || (id ? Number(id) : null);
        const [ngoRes, reqRes, repRes] = await Promise.allSettled([
          getNgoById(id || 1),
          activeNgoId != null ? getRequests(activeNgoId) : Promise.resolve([]),
          getFieldReports(),
        ]);

        if (!active) return;

        const ngo =
          ngoRes.status === "fulfilled" && ngoRes.value
            ? ngoRes.value
            : getStoredNgo();

        const numericId = ngo?.id || Number(id) || 1;
        const nextOrg = {
          rawId: numericId,
          id: `NGO-${numericId}`,
          organization_name: ngo?.organization_name || "Madad Global Relief",
          email: ngo?.email || "admin@madad.org",
          location: ngo?.location || "New Delhi, India",
          website: ngo?.website || "",
          phone: ngo?.phone || "",
          registration_number: ngo?.registration_number || "",
          focus_area: ngo?.focus_area || "",
          address: ngo?.address || "",
          description: ngo?.description || "",
          logo_url: ngo?.logo_url || "",
          status: ngo?.status || "Verified Provider",
        };
        setOrgData(nextOrg);
        setForm({
          organization_name: nextOrg.organization_name,
          email: nextOrg.email,
          location: nextOrg.location,
          website: nextOrg.website,
          phone: nextOrg.phone,
          registration_number: nextOrg.registration_number,
          focus_area: nextOrg.focus_area,
          address: nextOrg.address,
          description: nextOrg.description,
          logo_url: nextOrg.logo_url,
        });

        setSummary({
          requests:
            reqRes.status === "fulfilled" && Array.isArray(reqRes.value)
              ? reqRes.value.length
              : 0,
          reports:
            repRes.status === "fulfilled" && Array.isArray(repRes.value)
              ? repRes.value.length
              : 0,
        });
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!orgData?.rawId) return;
    const requiredFields = [
      ["organization_name", "Organization Name"],
      ["email", "Email Address"],
      ["location", "Location"],
      ["website", "Website"],
      ["phone", "Contact Phone"],
      ["registration_number", "Registration Number"],
      ["focus_area", "Focus Areas"],
      ["address", "Detailed Office / HQ Address"],
      ["description", "About the Organization"],
    ];
    const missing = requiredFields.find(([key]) => !(form[key] || "").trim());
    if (missing) {
      showToast(`${missing[1]} is required.`, "error");
      return;
    }
    setSaving(true);
    try {
      let nextLogoUrl = form.logo_url || null;
      if (imageFile) {
        const uploaded = await uploadNgoImage(imageFile);
        nextLogoUrl = uploaded?.logo_url || nextLogoUrl;
      }

      const updated = await updateNgo(orgData.rawId, {
        organization_name: form.organization_name.trim(),
        email: form.email.trim(),
        location: form.location.trim() || null,
        website: form.website.trim() || null,
        phone: form.phone.trim() || null,
        registration_number: form.registration_number.trim() || null,
        focus_area: form.focus_area.trim() || null,
        address: form.address.trim() || null,
        description: form.description.trim() || null,
        logo_url: nextLogoUrl,
      });

      const cached = getStoredNgo();
      if (cached && cached.id === updated.id) {
        setStoredNgo({ ...cached, ...updated });
      }

      setOrgData({
        rawId: updated.id,
        id: `NGO-${updated.id}`,
        organization_name: updated.organization_name,
        email: updated.email,
        location: updated.location || "New Delhi, India",
        website: updated.website || "",
        phone: updated.phone || "",
        registration_number: updated.registration_number || "",
        focus_area: updated.focus_area || "",
        address: updated.address || "",
        description: updated.description || "",
        logo_url: updated.logo_url || "",
        status: updated.status || "Verified Provider",
      });
      setForm({
        organization_name: updated.organization_name,
        email: updated.email,
        location: updated.location || "",
        website: updated.website || "",
        phone: updated.phone || "",
        registration_number: updated.registration_number || "",
        focus_area: updated.focus_area || "",
        address: updated.address || "",
        description: updated.description || "",
        logo_url: updated.logo_url || "",
      });
      setImageFile(null);
      setImagePreview("");
      showToast("NGO profile updated successfully", "success");
    } catch (error) {
      showToast(error.message || "Failed to update NGO profile", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex items-center justify-center text-lg">
        Loading NGO Profile...
      </div>
    );
  }

  const initials = (orgData?.organization_name || "GR")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const avatarSrc = imagePreview || (orgData?.logo_url ? getMediaUrl(orgData.logo_url) : "");

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] overflow-x-hidden relative">
      <NGOHeader />

      {/* MAIN CONTENT */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEFT PROFILE CARD */}
          <Motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1"
          >
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-3xl p-8 sticky top-32 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:bg-white/45">
              <div className="flex flex-col items-center text-center">
                <label className="relative cursor-pointer group mb-6">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={orgData.organization_name}
                      className="w-24 h-24 rounded-3xl object-cover border border-white/80 shadow-sm"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-[#E3EDE8] text-[#123B36] rounded-3xl flex items-center justify-center border border-[#A9CDB8]">
                      <span className="text-3xl font-bold">{initials}</span>
                    </div>
                  )}
                  <span className="absolute -bottom-2 -right-2 bg-[#123B36] group-hover:bg-[#3E8E7E] text-white p-2 rounded-full shadow-md transition">
                    <Camera size={14} />
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setImageFile(file);
                      setImagePreview(file ? URL.createObjectURL(file) : "");
                    }}
                  />
                </label>

                <h2 className="text-2xl font-fraunces font-bold text-[#123B36]">
                  {orgData.organization_name}
                </h2>

                <div className="mt-3 flex items-center text-[#123B36] text-xs font-bold uppercase bg-[#E3EDE8] px-3 py-1 rounded-full">
                  <ShieldCheck size={14} className="mr-1" />
                  {orgData.status}
                </div>
              </div>

              <div className="mt-8 space-y-4 text-sm text-[#3E615B]">
                <div className="flex items-center">
                  <FileText size={16} className="mr-3 text-[#123B36] shrink-0" />
                  <span>ID: {orgData.id}</span>
                </div>
                <div className="flex items-center">
                  <MapPin size={16} className="mr-3 text-[#123B36] shrink-0" />
                  <span>{orgData.location}</span>
                </div>
                {orgData.website && (
                  <div className="flex items-center">
                    <Globe size={16} className="mr-3 text-[#123B36] shrink-0" />
                    <span className="truncate">{orgData.website}</span>
                  </div>
                )}
                <div className="flex items-center">
                  <Mail size={16} className="mr-3 text-[#123B36] shrink-0" />
                  <span className="truncate">{orgData.email}</span>
                </div>
                {orgData.phone && (
                  <div className="flex items-center">
                    <Phone size={16} className="mr-3 text-[#123B36] shrink-0" />
                    <span>{orgData.phone}</span>
                  </div>
                )}
                {orgData.registration_number && (
                  <div className="flex items-center">
                    <FileText size={16} className="mr-3 text-[#123B36] shrink-0" />
                    <span className="truncate">Reg: {orgData.registration_number}</span>
                  </div>
                )}
                {orgData.focus_area && (
                  <p className="text-xs font-semibold text-[#123B36] bg-[#E3EDE8]/80 border border-[#A9CDB8]/70 rounded-xl px-3 py-2">
                    {orgData.focus_area}
                  </p>
                )}
                {orgData.address && (
                  <p className="text-xs text-[#3E615B] pt-2 border-t border-[#A9CDB8]/60 leading-relaxed">
                    <strong className="text-[#123B36]">Address:</strong> {orgData.address}
                  </p>
                )}
                {orgData.description && (
                  <p className="text-xs text-[#3E615B] leading-relaxed">
                    {orgData.description}
                  </p>
                )}
              </div>
            </div>
          </Motion.div>

          {/* RIGHT SECTION: EDIT PROFILE + SUMMARY */}
          <Motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-2 space-y-6"
          >
            <form
              onSubmit={handleSave}
              className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-3xl p-7 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] space-y-4"
            >
              <h3 className="text-2xl font-fraunces text-[#123B36]">
                Edit Organization Profile
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Organization Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.organization_name}
                    onChange={(e) =>
                      setForm({ ...form, organization_name: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) =>
                      setForm({ ...form, location: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Website *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="https://example.org"
                    value={form.website}
                    onChange={(e) =>
                      setForm({ ...form, website: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 9876543210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NGO/DL/2020/12345"
                    value={form.registration_number}
                    onChange={(e) =>
                      setForm({ ...form, registration_number: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Focus Areas *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Disaster Relief, Medical Aid, Food & Water"
                    value={form.focus_area}
                    onChange={(e) =>
                      setForm({ ...form, focus_area: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    Detailed Office / HQ Address *
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Building, street, landmark, city, PIN code..."
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36] resize-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                    About the Organization *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Brief description of your NGO's mission, relief capacity, and operations..."
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#123B36] outline-none focus:border-[#123B36] resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#123B36] hover:bg-[#3E8E7E] text-white px-6 py-2.5 rounded-full text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div
                onClick={() => navigate("/ngo-dashboard")}
                className="bg-white/35 backdrop-blur-xs border border-white/75 p-6 rounded-2xl cursor-pointer shadow-[0_12px_28px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/50 hover:shadow-[0_18px_36px_rgba(18,59,54,0.2)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-lg text-[#123B36]">
                    Active Missions
                  </h4>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E3EDE8] text-[#123B36]">
                    {summary.requests} total
                  </span>
                </div>
                <p className="text-[#3E615B] text-sm">
                  Review community requests, run smart volunteer allocation, and
                  track mission fulfillment.
                </p>
              </div>

              <div
                onClick={() => navigate("/action-proof")}
                className="bg-white/35 backdrop-blur-xs border border-white/75 p-6 rounded-2xl cursor-pointer shadow-[0_12px_28px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/50 hover:shadow-[0_18px_36px_rgba(18,59,54,0.2)]"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-lg text-[#123B36]">
                    Action Proof Reports
                  </h4>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E3EDE8] text-[#123B36]">
                    {summary.reports} reports
                  </span>
                </div>
                <p className="text-[#3E615B] text-sm">
                  Inspect verified field reports and impact proofs submitted by
                  volunteers.
                </p>
              </div>
            </div>
          </Motion.div>
        </div>
      </main>
    </div>
  );
};

export default NGOProfile;
