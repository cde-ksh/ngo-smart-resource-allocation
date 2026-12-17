import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { createVolunteer, setStoredVolunteer } from "../api/api";

export default function VolunteerForm() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    skills: "",
    role: "",
    availability: true,
    state: "",
    district: "",
    transport: "bike",
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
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

    if (formData.skills.trim().length < 2) {
      setError("Please enter at least one valid skill.");
      return;
    }

    if (
      formData.district.trim().length < 2 ||
      !/^[a-zA-Z\s.'-]+$/.test(formData.district.trim()) ||
      formData.state.trim().length < 2 ||
      !/^[a-zA-Z\s.'-]+$/.test(formData.state.trim())
    ) {
      setError("Please enter a valid district and state (at least 2 letters).");
      return;
    }

    if (formData.address.trim().length < 5) {
      setError("Please enter a valid address (at least 5 characters).");
      return;
    }

    setSubmitting(true);

    try {
      const res = await createVolunteer(formData);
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
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 shadow-sm">
        <button
          onClick={() => navigate(-1)}
          className="text-[#5C6360] hover:text-[#1C1F1E] mb-6 flex items-center text-sm font-medium"
        >
          <ArrowLeft size={16} className="mr-2" />
          Back
        </button>

        <h2 className="text-3xl font-bold mb-2 text-[#1C1F1E]">Volunteer Registration</h2>
        <p className="text-[#5C6360] text-sm mb-6">
          Join the field response network to receive mission allocations.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-[#D96B43]/40 bg-[#D96B43]/10 px-4 py-3 text-xs text-[#D96B43] font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              name="name"
              placeholder="Full Name *"
              value={formData.name}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              required
            />
            <input
              name="phone"
              placeholder="Phone Number *"
              value={formData.phone}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              required
            />
          </div>

          <input
            type="email"
            name="email"
            placeholder="Email Address"
            value={formData.email}
            onChange={handleChange}
            className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
          />

          <input
            name="skills"
            placeholder="Skills * (e.g. medical, first aid, logistics)"
            value={formData.skills}
            onChange={handleChange}
            className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            required
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              name="role"
              placeholder="Role (e.g. Medic, Driver)"
              value={formData.role}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            />
            <select
              name="transport"
              value={formData.transport}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            >
              <option value="bike">Bike</option>
              <option value="car">Car</option>
              <option value="van">Van / Truck</option>
              <option value="none">Public / Foot</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              name="district"
              placeholder="District (e.g. Delhi)"
              value={formData.district}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            />
            <input
              name="state"
              placeholder="State (e.g. Delhi)"
              value={formData.state}
              onChange={handleChange}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>

          <input
            name="address"
            placeholder="Street Address"
            value={formData.address}
            onChange={handleChange}
            className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
          />

          <label className="flex items-center gap-2 text-sm text-[#5C6360] pt-1">
            <input
              type="checkbox"
              name="availability"
              checked={formData.availability}
              onChange={handleChange}
            />
            Currently available for immediate dispatch
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#1B4332] hover:bg-[#122E22] disabled:opacity-50 text-white py-3 rounded-xl font-semibold transition"
          >
            {submitting ? "Registering..." : "Register Volunteer"}
          </button>
        </form>
      </div>
    </div>
  );
}
