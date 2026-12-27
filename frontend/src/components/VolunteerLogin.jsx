import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { loginVolunteer, setStoredVolunteer } from "../api/api";

const INPUT_CLASS =
  "w-full rounded-xl border border-[#A9CDB8] bg-white/80 px-3.5 py-2.5 text-sm text-[#123B36] placeholder:text-[#3E615B]/60 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition";

const LABEL_CLASS =
  "block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1";

const VolunteerLogin = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await loginVolunteer({ email: email.trim() });
      if (res?.data) {
        setStoredVolunteer(res.data);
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
      const res = await loginVolunteer({ email: "aarav.sharma@volunteer.org" });
      if (res?.data) {
        setStoredVolunteer(res.data);
      }
      navigate("/volunteer-dashboard");
    } catch (err) {
      setError(err.message || "Could not load demo volunteer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white/75 backdrop-blur-md border border-white/80 rounded-3xl p-8 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)]">
        {/* Back */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-[#3E615B] hover:text-[#123B36] mb-5 flex items-center text-sm font-medium cursor-pointer transition"
        >
          <ArrowLeft size={16} className="mr-1.5" />
          Back
        </button>

        {/* Title */}
        <h2 className="text-3xl font-fraunces font-bold mb-1.5 text-[#123B36]">
          Volunteer Login
        </h2>

        <p className="text-[#3E615B] text-sm mb-6">
          Enter directly as Admin or sign in with your volunteer email.
        </p>

        <button
          type="button"
          onClick={handleAdminBypass}
          disabled={submitting}
          className="w-full mb-6 bg-[#123B36] hover:bg-[#3E8E7E] disabled:opacity-50 text-white font-semibold py-3 rounded-full transition shadow-sm cursor-pointer"
        >
          Continue as Admin (No Login Required)
        </button>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Email Address *</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-white/85 hover:bg-white border border-[#A9CDB8] disabled:opacity-50 text-[#123B36] font-semibold py-3 rounded-full transition cursor-pointer"
          >
            {submitting ? "Please wait..." : "Login to Portal"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/volunteer-register")}
          className="w-full mt-5 text-[#123B36] hover:text-[#3E8E7E] text-sm font-medium hover:underline transition cursor-pointer"
        >
          Need to register as volunteer?
        </button>
      </div>
    </div>
  );
};

export default VolunteerLogin;
