import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Mail, Lock, Building2, ArrowLeft } from "lucide-react";
import { loginNgo, registerNgo, setStoredNgo } from "../api/api";

const NGOCredentials = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [isLogin, setIsLogin] = useState(
    location.state?.mode !== "register" && location.state?.mode !== "signup"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    organization_name: "",
    email: "",
    password: "",
    location: "",
    website: "",
    phone: "",
    registration_number: "",
    focus_area: "",
    address: "",
    description: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const ngo = isLogin
        ? await loginNgo({
            email: formData.email,
            password: formData.password,
          })
        : await registerNgo({
            organization_name: formData.organization_name.trim(),
            email: formData.email.trim(),
            password: formData.password,
            location: formData.location.trim(),
            website: formData.website.trim(),
            phone: formData.phone.trim(),
            registration_number: formData.registration_number.trim(),
            focus_area: formData.focus_area.trim(),
            address: formData.address.trim(),
            description: formData.description.trim(),
          });

      setStoredNgo(ngo);
      navigate(`/ngo-profile/${ngo.id}`);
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
      const ngo = await loginNgo({
        email: "admin@impactsync.org",
        password: "admin123",
      });
      setStoredNgo(ngo);
      navigate("/ngo-dashboard");
    } catch {
      setStoredNgo({
        id: 1,
        organization_name: "Madad Global Relief",
        email: "admin@impactsync.org",
        location: "New Delhi, India",
        status: "Admin Access",
      });
      navigate("/ngo-dashboard");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-8 shadow-sm">
        {/* BACK BUTTON */}
        <button
          onClick={() => navigate("/")}
          className="text-[#5C6360] hover:text-[#1C1F1E] mb-6 flex items-center text-sm font-medium"
        >
          <ArrowLeft size={16} className="mr-2" />
          Back
        </button>

        {/* TITLE */}
        <h2 className="text-3xl font-bold text-[#1C1F1E] mb-2">
          {isLogin ? "NGO Login" : "NGO Register"}
        </h2>

        <p className="text-[#5C6360] mb-6 text-sm">
          Enter directly as Admin or sign in with an NGO account.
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

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <div className="relative">
                <Building2 size={16} className="absolute left-3.5 top-3.5 text-[#5C6360]" />
                <input
                  type="text"
                  placeholder="Organization Name"
                  value={formData.organization_name}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      organization_name: e.target.value,
                    })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl py-3 pl-10 pr-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  required
                />
              </div>

              <input
                type="text"
                placeholder="City / Location * (e.g. New Delhi, India)"
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="text"
                placeholder="Website * (e.g. https://example.org)"
                value={formData.website}
                onChange={(e) =>
                  setFormData({ ...formData, website: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="tel"
                placeholder="Contact Phone * (e.g. +91 9876543210)"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="text"
                placeholder="Registration Number * (e.g. NGO/DL/2020/12345)"
                value={formData.registration_number}
                onChange={(e) =>
                  setFormData({ ...formData, registration_number: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <input
                type="text"
                placeholder="Focus Areas * (e.g. Disaster Relief, Medical Aid)"
                value={formData.focus_area}
                onChange={(e) =>
                  setFormData({ ...formData, focus_area: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                required
              />

              <textarea
                rows={2}
                placeholder="Detailed Office / HQ Address *"
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20 resize-none"
                required
              />

              <textarea
                rows={2}
                placeholder="About the Organization *"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20 resize-none"
                required
              />
            </>
          )}

          {/* EMAIL */}
          <div className="relative">
            <Mail size={16} className="absolute left-3.5 top-3.5 text-[#5C6360]" />
            <input
              type="email"
              placeholder="Official Email"
              value={formData.email}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  email: e.target.value,
                })
              }
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl py-3 pl-10 pr-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              required
            />
          </div>

          {/* PASSWORD */}
          <div className="relative">
            <Lock size={16} className="absolute left-3.5 top-3.5 text-[#5C6360]" />
            <input
              type="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  password: e.target.value,
                })
              }
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl py-3 pl-10 pr-3 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              required
            />
          </div>

          {/* SUBMIT */}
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

        {/* TOGGLE */}
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsLogin(!isLogin);
          }}
          className="w-full mt-6 text-[#1B4332] text-sm font-medium hover:underline"
        >
          {isLogin
            ? "Need to register your NGO?"
            : "Already have an account? Login"}
        </button>
      </div>
    </div>
  );
};

export default NGOCredentials;
