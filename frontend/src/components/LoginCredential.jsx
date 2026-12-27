import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { loginNgo, registerNgo, setStoredNgo } from "../api/api";

const INPUT_CLASS =
  "w-full rounded-xl border border-[#A9CDB8] bg-white/80 px-3.5 py-2.5 text-sm text-[#123B36] placeholder:text-[#3E615B]/60 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition";

const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1";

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
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex items-center justify-center p-6">
      <div
        className={`w-full ${
          isLogin ? "max-w-md" : "max-w-xl"
        } bg-white/75 backdrop-blur-md border border-white/80 rounded-3xl p-8 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)]`}
      >
        {/* BACK BUTTON */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-[#3E615B] hover:text-[#123B36] mb-5 flex items-center text-sm font-medium cursor-pointer transition"
        >
          <ArrowLeft size={16} className="mr-1.5" />
          Back
        </button>

        {/* TITLE */}
        <h2 className="text-3xl font-fraunces font-bold mb-1.5 text-[#123B36]">
          {isLogin ? "NGO Login" : "NGO Registration"}
        </h2>

        <p className="text-[#3E615B] mb-6 text-sm">
          {isLogin
            ? "Enter directly as Admin or sign in with your NGO account."
            : "Register your relief organization to coordinate missions and volunteers."}
        </p>

        {isLogin && (
          <button
            type="button"
            onClick={handleAdminBypass}
            disabled={submitting}
            className="w-full mb-6 bg-[#123B36] hover:bg-[#3E8E7E] disabled:opacity-50 text-white font-semibold py-3 rounded-full transition shadow-sm cursor-pointer"
          >
            Continue as Admin (No Login Required)
          </button>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Organization Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Sahayata Relief Foundation"
                    value={formData.organization_name}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        organization_name: e.target.value,
                      })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Contact Phone *</label>
                  <input
                    type="tel"
                    placeholder="e.g. +91 9876543210"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>City / Location *</label>
                  <input
                    type="text"
                    placeholder="e.g. New Delhi, India"
                    value={formData.location}
                    onChange={(e) =>
                      setFormData({ ...formData, location: e.target.value })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Registration Number *</label>
                  <input
                    type="text"
                    placeholder="e.g. NGO/DL/2020/12345"
                    value={formData.registration_number}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        registration_number: e.target.value,
                      })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className={LABEL_CLASS}>Website *</label>
                  <input
                    type="text"
                    placeholder="https://example.org"
                    value={formData.website}
                    onChange={(e) =>
                      setFormData({ ...formData, website: e.target.value })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Focus Areas *</label>
                  <input
                    type="text"
                    placeholder="e.g. Disaster Relief, Medical Aid"
                    value={formData.focus_area}
                    onChange={(e) =>
                      setFormData({ ...formData, focus_area: e.target.value })
                    }
                    className={INPUT_CLASS}
                    required
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Detailed Office / HQ Address *
                </label>
                <textarea
                  rows={2}
                  placeholder="Building, street, landmark, city, PIN code..."
                  value={formData.address}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                  className={`${INPUT_CLASS} resize-none`}
                  required
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>About the Organization *</label>
                <textarea
                  rows={2}
                  placeholder="Brief description of your NGO's mission and relief capacity..."
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className={`${INPUT_CLASS} resize-none`}
                  required
                />
              </div>
            </>
          )}

          {/* EMAIL & PASSWORD */}
          <div
            className={
              isLogin
                ? "space-y-4"
                : "grid grid-cols-1 md:grid-cols-2 gap-3.5"
            }
          >
            <div>
              <label className={LABEL_CLASS}>Official Email *</label>
              <input
                type="email"
                placeholder="admin@organization.org"
                value={formData.email}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    email: e.target.value,
                  })
                }
                className={INPUT_CLASS}
                required
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Password *</label>
              <input
                type="password"
                placeholder="Enter password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    password: e.target.value,
                  })
                }
                className={INPUT_CLASS}
                required
              />
            </div>
          </div>

          {/* SUBMIT */}
          <button
            type="submit"
            disabled={submitting}
            className={`w-full ${
              isLogin
                ? "bg-white/85 hover:bg-white border border-[#A9CDB8] text-[#123B36]"
                : "bg-[#123B36] hover:bg-[#3E8E7E] text-white shadow-sm"
            } disabled:opacity-50 font-semibold py-3 rounded-full transition cursor-pointer`}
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
          className="w-full mt-5 text-[#123B36] hover:text-[#3E8E7E] text-sm font-medium hover:underline transition cursor-pointer"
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
