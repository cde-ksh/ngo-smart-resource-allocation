import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { Building2, Users, Mail, Phone, X } from "lucide-react";
import { getStoredNgo, getStoredVolunteer } from "../api/api";
import landingBg from "../assets/landing-bg.jpg";

const NAV_ITEMS = [
  { label: "Home", path: "/" },
  { label: "About us", path: "/about" },
  { label: "Our work", path: "/our-work" },
  { label: "NGOs", path: "/ngos" },
  { label: "Disasters", path: "/disasters" },
  { label: "Contact", path: "#contact" },
];

export function RoleModal({ mode, onClose }) {
  const navigate = useNavigate();

  if (!mode) return null;

  const handleRoleAction = (role) => {
    onClose();
    if (role === "ngo") {
      navigate(getStoredNgo() ? "/ngo-dashboard" : "/ngo-login");
      return;
    }
    if (mode === "signup" || mode === "campaign") {
      navigate("/volunteer-register");
    } else if (getStoredVolunteer()) {
      navigate("/volunteer-dashboard");
    } else {
      navigate("/volunteer-login");
    }
  };

  return (
    <AnimatePresence>
      <Motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-[#1C1F1E]/40 backdrop-blur-xs flex items-center justify-center p-4"
      >
        <Motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="w-full max-w-md bg-[#FFFFFF] border border-[#DCD8D0] rounded-3xl p-6 shadow-xl space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-[#1C1F1E]">
              {mode === "login"
                ? "Sign in to Madad"
                : mode === "signup"
                ? "Create an Account"
                : "Join the Campaign"}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="text-[#5C6360] hover:text-[#1C1F1E] transition cursor-pointer"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          </div>

          <p className="text-sm text-[#5C6360]">
            Choose how you would like to continue:
          </p>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleRoleAction("volunteer")}
              className="w-full p-4 rounded-2xl border border-[#DCD8D0] hover:border-[#1B4332] bg-[#F8F7F4] hover:bg-[#E3EDE8]/50 flex items-center gap-4 text-left transition cursor-pointer"
            >
              <div className="p-3 rounded-xl bg-[#E3EDE8] text-[#1B4332]">
                <Users size={22} />
              </div>
              <div>
                <div className="font-bold text-sm text-[#1C1F1E]">Volunteer</div>
                <div className="text-xs text-[#5C6360]">
                  {mode === "login"
                    ? "Sign in to view missions & field reports"
                    : "Register your skills and join relief missions"}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleRoleAction("ngo")}
              className="w-full p-4 rounded-2xl border border-[#DCD8D0] hover:border-[#1B4332] bg-[#F8F7F4] hover:bg-[#E3EDE8]/50 flex items-center gap-4 text-left transition cursor-pointer"
            >
              <div className="p-3 rounded-xl bg-[#E3EDE8] text-[#1B4332]">
                <Building2 size={22} />
              </div>
              <div>
                <div className="font-bold text-sm text-[#1C1F1E]">
                  NGO / Social Group
                </div>
                <div className="text-xs text-[#5C6360]">
                  Post disaster requests and allocate volunteers
                </div>
              </div>
            </button>
          </div>
        </Motion.div>
      </Motion.div>
    </AnimatePresence>
  );
}

const PublicLayout = ({ children, onOpenCampaign }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [authModal, setAuthModal] = useState(null);

  const handleNavClick = (item) => {
    if (item.path === "#contact") {
      const el = document.getElementById("contact");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    navigate(item.path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] flex flex-col">
      {/* TOP BAR */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#E4EEEA]/95 backdrop-blur-sm border-b border-[#A9CDB8]">
        <div className="w-full px-4 sm:px-8 py-3.5 grid grid-cols-3 items-center">
          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#3E8E7E]">
            <span className="w-2 h-2 rounded-full bg-[#123B36]" />
            <span>Relief Network</span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="col-span-2 sm:col-span-1 text-left sm:text-center text-3xl font-fraunces text-[#123B36] hover:opacity-90 transition cursor-pointer"
          >
            Madad
          </button>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setAuthModal("login")}
              className="px-4 py-1.5 rounded-full border border-[#A9CDB8] bg-[#FFFFFF] hover:bg-[#A9CDB8]/30 text-xs sm:text-sm font-semibold text-[#123B36] transition cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setAuthModal("signup")}
              className="px-4 py-1.5 rounded-full bg-[#123B36] hover:bg-[#3E8E7E] text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
            >
              Signup
            </button>
          </div>
        </div>

        {/* COMPACT, TRANSPARENT GLASS SECONDARY NAV WITH SHADOW */}
        <div className="pb-2.5 px-4 flex justify-center">
          <nav className="w-fit px-4 sm:px-5 py-1.5 rounded-full bg-transparent backdrop-blur-xs border border-white/75 flex flex-wrap items-center justify-center gap-y-1 text-xs sm:text-sm font-semibold text-[#123B36] shadow-[0_14px_32px_rgba(18,59,54,0.22),inset_0_1px_1px_rgba(255,255,255,0.85)]">
            {NAV_ITEMS.map((item, idx) => {
              const isActive = location.pathname === item.path;
              return (
                <React.Fragment key={item.label}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`px-2.5 py-0.5 transition cursor-pointer ${
                      isActive
                        ? "text-[#123B36] underline underline-offset-4 decoration-2 decoration-[#123B36]"
                        : "hover:text-[#800020] hover:underline hover:underline-offset-4 hover:decoration-2 hover:decoration-[#800020]"
                    }`}
                  >
                    {item.label}
                  </button>
                  {idx < NAV_ITEMS.length - 1 && (
                    <span className="text-[#A9CDB8] select-none px-0.5">|</span>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
        </div>
      </header>

      {/* PAGE CONTENT */}
      <main className="relative overflow-hidden flex-1 min-h-[calc(100vh-112px-96px)] flex flex-col pt-[112px] bg-[#E4EEEA]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-25 pointer-events-none z-0"
          style={{ backgroundImage: `url(${landingBg})` }}
        />
        <div className="relative z-10 flex-1 flex flex-col">
          {typeof children === "function"
            ? children({ openCampaignModal: () => setAuthModal("campaign") })
            : children}
        </div>
      </main>

      {/* GREEN FOOTER */}
      <footer
        id="contact"
        className="relative z-10 h-24 px-4 sm:px-8 border-t border-[#3E8E7E]/40 bg-[#123B36] text-[#E4EEEA] flex items-center shrink-0"
      >
        <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h3 className="text-2xl font-fraunces text-white">Madad</h3>
            <p className="text-xs text-[#A9CDB8] mt-1">
              NGO Smart Resource Allocation & Emergency Coordination
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-[#E4EEEA]">
            <span className="inline-flex items-center gap-2">
              <Mail size={15} className="text-[#A9CDB8]" />
              support@madad-relief.org
            </span>
            <span className="inline-flex items-center gap-2">
              <Phone size={15} className="text-[#A9CDB8]" />
              +91-1800-112-233
            </span>
          </div>
        </div>
      </footer>

      <RoleModal
        mode={authModal}
        onClose={() => {
          setAuthModal(null);
          if (onOpenCampaign) onOpenCampaign(false);
        }}
      />
    </div>
  );
};

export default PublicLayout;
