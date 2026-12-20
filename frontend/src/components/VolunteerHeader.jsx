import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getStoredVolunteer,
  setStoredVolunteer,
  updateVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";

function VolunteerHeader({
  profile: externalProfile,
  onToggleAvailability: externalToggle,
  noProfileYet = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [localVolunteer, setLocalVolunteer] = useState(() =>
    getStoredVolunteer()
  );

  const activeProfile = externalProfile || localVolunteer || {};
  const volunteerId = activeProfile.id || localVolunteer?.id;

  const handleToggle = async () => {
    if (externalToggle) {
      await externalToggle();
      return;
    }
    if (!volunteerId) {
      navigate("/volunteer-register");
      return;
    }
    try {
      const nextAvailability = !activeProfile.availability;
      const res = await updateVolunteer(volunteerId, {
        availability: nextAvailability,
      });
      if (res?.data) {
        setLocalVolunteer(res.data);
        setStoredVolunteer(res.data);
      }
      showToast(
        nextAvailability
          ? "You are now marked Available"
          : "You are now marked Busy",
        "info"
      );
    } catch (error) {
      showToast(error.message || "Availability update failed", "error");
    }
  };

  const isDashboard = location.pathname === "/volunteer-dashboard";
  const isProfile = location.pathname.startsWith("/volunteer-profile");
  const isFieldReport = location.pathname === "/field-report";
  const isImpactMap = location.pathname === "/impact-map";

  const navLinkClass = (active) =>
    `px-2.5 py-0.5 transition cursor-pointer ${
      active
        ? "text-[#123B36] underline underline-offset-4 decoration-2 decoration-[#123B36]"
        : "hover:text-[#800020] hover:underline hover:underline-offset-4 hover:decoration-2 hover:decoration-[#800020]"
    }`;

  return (
    <header className="sticky top-0 z-[1100] bg-[#E4EEEA]/95 backdrop-blur-sm border-b border-[#A9CDB8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 grid grid-cols-3 items-center">
        <div className="hidden sm:flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#3E8E7E]">
          <span className="w-2 h-2 rounded-full bg-[#123B36]" />
          <span>Volunteer Hub</span>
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
            onClick={handleToggle}
            className={`px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-semibold transition inline-flex items-center gap-1.5 cursor-pointer ${
              activeProfile.availability
                ? "bg-white/90 border-[#A9CDB8] text-[#123B36] hover:bg-[#A9CDB8]/30"
                : "bg-[#800020]/10 border-[#800020]/35 text-[#800020] hover:bg-[#800020]/20"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                activeProfile.availability ? "bg-emerald-500" : "bg-[#800020]"
              }`}
            />
            {activeProfile.availability ? "Available" : "Busy"}
          </button>

          <button
            type="button"
            onClick={() => {
              setStoredVolunteer(null);
              navigate("/");
            }}
            className="px-3.5 py-1.5 rounded-full border border-[#800020]/30 bg-white/80 hover:bg-[#800020] text-[#800020] hover:text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            Exit
          </button>
        </div>
      </div>

      {/* FLOATING GLASS PILL NAV */}
      <div className="pb-3 px-4 flex justify-center">
        <nav className="w-fit px-4 sm:px-5 py-1.5 rounded-full bg-white/40 backdrop-blur-xs border border-white/75 flex flex-wrap items-center justify-center gap-y-1 text-xs sm:text-sm font-semibold text-[#123B36] shadow-[0_14px_32px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.85)]">
          <button
            type="button"
            onClick={() => navigate("/volunteer-dashboard")}
            className={navLinkClass(isDashboard)}
          >
            Dashboard
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          {noProfileYet || !volunteerId ? (
            <button
              type="button"
              onClick={() => navigate("/volunteer-register")}
              className={navLinkClass(false)}
            >
              Register Profile
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(`/volunteer-profile/${volunteerId}`)}
              className={navLinkClass(isProfile)}
            >
              My Profile
            </button>
          )}
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/field-report")}
            className={navLinkClass(isFieldReport)}
          >
            Field Report
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/impact-map")}
            className={navLinkClass(isImpactMap)}
          >
            Impact Map
          </button>
        </nav>
      </div>
    </header>
  );
}

export default VolunteerHeader;
