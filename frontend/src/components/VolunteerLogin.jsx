import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  createVolunteer,
  getVolunteers,
  loginVolunteer,
  setStoredVolunteer,
} from "../api/api";

const VolunteerLogin = () => {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    skills: "",
    district: "",
    state: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (isLogin) {
        const res = await loginVolunteer({ email: formData.email });
        if (res?.data) {
          setStoredVolunteer(res.data);
        }
      } else {
        const res = await createVolunteer({
          name: formData.name,
          phone: formData.phone,
          email: formData.email,
          skills: formData.skills,
          district: formData.district || null,
          state: formData.state || null,
          availability: true,
        });
        if (res?.data) {
          setStoredVolunteer(res.data);
        }
      }
      navigate("/volunteer-dashboard");
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminBypass = async () => {
    setError("");
    setSubmitting(true);
    try {
      const res = await getVolunteers();
      const firstVol = res?.data?.[0];
      if (firstVol) {
        if (firstVol.email) {
          await loginVolunteer({ email: firstVol.email });
        }
        setStoredVolunteer(firstVol);
      }
      navigate("/volunteer-dashboard");
    } catch (err) {
      setError(err.message || "Could not load demo volunteer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 shadow-sm">
        {/* Back Button */}
        <button
          onClick={() => navigate("/")}
          className="text-[#5C6360] hover:text-[#1C1F1E] mb-6 flex items-center text-sm font-medium"
        >
          <ArrowLeft size={16} className="mr-2" />
          Back
        </button>

        {/* Heading */}
        <h2 className="text-3xl font-bold text-[#1C1F1E] mb-2">
          {isLogin ? "Volunteer Login" : "Volunteer Register"}
        </h2>

        <p className="text-[#5C6360] mb-6 text-sm">
          Enter directly as Admin or sign in with a volunteer email.
        </p>

        <button
          type="button"
          onClick={handleAdminBypass}
          className="w-full mb-6 bg-[#1B4332] hover:bg-[#122E22] text-white font-semibold py-3 rounded-xl transition-all"
        >
          Continue as Admin (No Login Required)
        </button>

        {error && (
          <div className="mb-4 rounded-xl border border-[#D96B43]/40 bg-[#D96B43]/10 px-4 py-3 text-xs text-[#D96B43] font-medium">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <input
                type="text"
                placeholder="Full Name"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="text"
                placeholder="Phone Number"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="text"
                placeholder="Skills (e.g. medical, rescue)"
                value={formData.skills}
                onChange={(e) =>
                  setFormData({ ...formData, skills: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="District"
                  value={formData.district}
                  onChange={(e) =>
                    setFormData({ ...formData, district: e.target.value })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                />
                <input
                  type="text"
                  placeholder="State"
                  value={formData.state}
                  onChange={(e) =>
                    setFormData({ ...formData, state: e.target.value })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                />
              </div>
            </>
          )}

          <input
            type="email"
            placeholder="Email Address"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            required
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#EFECE6] hover:bg-[#E5E1D8] border border-[#DCD8D0] disabled:opacity-50 text-[#1C1F1E] font-semibold py-3 rounded-xl transition-all"
          >
            {submitting
              ? "Please wait..."
              : isLogin
              ? "Login to Portal"
              : "Create Account"}
          </button>
        </form>

        {/* Toggle */}
        <div className="mt-6 flex flex-col gap-2 text-center">
          <button
            type="button"
            onClick={() => {
              setError("");
              setIsLogin(!isLogin);
            }}
            className="text-[#1B4332] text-sm font-medium hover:underline"
          >
            {isLogin
              ? "Need to register as volunteer?"
              : "Already have an account? Login"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/volunteer-register")}
            className="text-[#5C6360] text-xs hover:text-[#1C1F1E]"
          >
            Open full registration form
          </button>
        </div>
      </div>
    </div>
  );
};

export default VolunteerLogin;
