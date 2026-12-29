import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Palette,
  Settings,
  Type,
  User,
} from "lucide-react";
import {
  getStoredVolunteer,
  revokeToken,
  setStoredVolunteer,
  updateVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import volunteerBg from "../assets/volunteer-bg.jpg";

const APPEARANCE_KEY = "madad_appearance";
const FONT_SIZE_KEY = "madad_font_size";
const FONT_STYLE_KEY = "madad_font_style";

function applyPreferences(appearance, fontSize, fontStyle) {
  const root = document.documentElement;
  const sizeMap = { small: "14px", medium: "16px", large: "18px" };
  root.style.fontSize = sizeMap[fontSize] || "16px";

  const fontMap = {
    default: "",
    sans: "ui-sans-serif, system-ui, -apple-system, sans-serif",
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  };
  document.body.style.fontFamily = fontMap[fontStyle] || "";

  if (appearance === "dark") {
    root.style.filter = "invert(0.92) hue-rotate(180deg)";
  } else if (appearance === "system") {
    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.style.filter = prefersDark ? "invert(0.92) hue-rotate(180deg)" : "";
  } else {
    root.style.filter = "";
  }
}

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appearance, setAppearance] = useState(
    () => localStorage.getItem(APPEARANCE_KEY) || "light"
  );
  const [fontSize, setFontSize] = useState(
    () => localStorage.getItem(FONT_SIZE_KEY) || "medium"
  );
  const [fontStyle, setFontStyle] = useState(
    () => localStorage.getItem(FONT_STYLE_KEY) || "default"
  );

  const menuRef = useRef(null);

  useEffect(() => {
    applyPreferences(appearance, fontSize, fontStyle);
    localStorage.setItem(APPEARANCE_KEY, appearance);
    localStorage.setItem(FONT_SIZE_KEY, fontSize);
    localStorage.setItem(FONT_STYLE_KEY, fontStyle);
  }, [appearance, fontSize, fontStyle]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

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
  const isFieldReport = location.pathname === "/field-report";
  const isImpactMap = location.pathname === "/impact-map";
  const isAllMissions = location.pathname === "/volunteer-missions";
  const isNgos = location.pathname === "/volunteer-ngos";
  const isRequests = location.pathname === "/volunteer-requests";

  const navLinkClass = (active) =>
    `px-2.5 py-0.5 transition cursor-pointer ${
      active
        ? "text-[#123B36] underline underline-offset-4 decoration-2 decoration-[#123B36]"
        : "hover:text-[#800020] hover:underline hover:underline-offset-4 hover:decoration-2 hover:decoration-[#800020]"
    }`;

  const initials = (activeProfile.name || "VL")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-cover bg-center opacity-25 pointer-events-none z-0"
        style={{ backgroundImage: `url(${volunteerBg})` }}
      />
      <header className="sticky top-0 z-[1100] bg-[#E4EEEA]/90 backdrop-blur-sm border-b border-[#A9CDB8]">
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

        <div className="flex items-center justify-end gap-2.5">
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

          {/* PROFILE DROPDOWN */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition shadow-sm cursor-pointer"
              aria-label="Profile menu"
            >
              <span className="h-7 w-7 rounded-full bg-[#123B36] text-white text-[11px] font-bold flex items-center justify-center">
                {initials}
              </span>
              <ChevronDown
                size={14}
                className={`transition-transform ${menuOpen ? "rotate-180" : ""}`}
              />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_18px_40px_rgba(18,59,54,0.18)] overflow-hidden z-[1300] text-sm text-[#123B36]">
                <div className="px-4 py-3 border-b border-[#E4EEEA]">
                  <p className="font-bold truncate">
                    {activeProfile.name || "Volunteer"}
                  </p>
                  <p className="text-xs text-[#3E615B] truncate">
                    {activeProfile.email || "volunteer@madad.org"}
                  </p>
                </div>

                <div className="py-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (noProfileYet || !volunteerId) {
                        navigate("/volunteer-register");
                      } else {
                        navigate(`/volunteer-profile/${volunteerId}`);
                      }
                    }}
                    className="w-full px-4 py-2 flex items-center gap-2.5 hover:bg-[#E4EEEA]/70 transition text-left cursor-pointer"
                  >
                    <User size={15} className="text-[#3E8E7E]" />
                    <span>
                      {noProfileYet || !volunteerId ? "Register Profile" : "Profile"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen((prev) => !prev)}
                    className="w-full px-4 py-2 flex items-center justify-between hover:bg-[#E4EEEA]/70 transition text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings size={15} className="text-[#3E8E7E]" />
                      <span>Settings</span>
                    </span>
                    <ChevronRight
                      size={14}
                      className={`text-[#3E615B] transition-transform ${
                        settingsOpen ? "rotate-90" : ""
                      }`}
                    />
                  </button>

                  {settingsOpen && (
                    <div className="px-4 py-2.5 bg-[#E4EEEA]/40 border-y border-[#E4EEEA] space-y-3 text-xs">
                      <div>
                        <p className="flex items-center gap-1.5 font-semibold text-[#3E615B] mb-1.5">
                          <Palette size={12} /> Appearance
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {["light", "dark", "system"].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setAppearance(opt)}
                              className={`py-1 rounded-full capitalize font-semibold border transition cursor-pointer ${
                                appearance === opt
                                  ? "bg-[#123B36] text-white border-[#123B36]"
                                  : "bg-white text-[#3E615B] border-[#A9CDB8]"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="flex items-center gap-1.5 font-semibold text-[#3E615B] mb-1.5">
                          <Type size={12} /> Font Size
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {["small", "medium", "large"].map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setFontSize(opt)}
                              className={`py-1 rounded-full capitalize font-semibold border transition cursor-pointer ${
                                fontSize === opt
                                  ? "bg-[#123B36] text-white border-[#123B36]"
                                  : "bg-white text-[#3E615B] border-[#A9CDB8]"
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="font-semibold text-[#3E615B] mb-1.5">
                          Font Style
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {[
                            { key: "default", label: "Classic" },
                            { key: "sans", label: "Sans" },
                            { key: "mono", label: "Mono" },
                          ].map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setFontStyle(opt.key)}
                              className={`py-1 rounded-full font-semibold border transition cursor-pointer ${
                                fontStyle === opt.key
                                  ? "bg-[#123B36] text-white border-[#123B36]"
                                  : "bg-white text-[#3E615B] border-[#A9CDB8]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E4EEEA] py-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await revokeToken("volunteer");
                      setStoredVolunteer(null);
                      navigate("/");
                    }}
                    className="w-full px-4 py-2 flex items-center gap-2.5 text-[#800020] hover:bg-red-50 font-semibold transition text-left cursor-pointer"
                  >
                    <LogOut size={15} />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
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
          <button
            type="button"
            onClick={() => navigate("/volunteer-missions")}
            className={navLinkClass(isAllMissions)}
          >
            All Missions
          </button>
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
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/volunteer-ngos")}
            className={navLinkClass(isNgos)}
          >
            NGOs
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/volunteer-requests")}
            className={navLinkClass(isRequests)}
          >
            Requests
          </button>
        </nav>
      </div>
    </header>
    </>
  );
}

export default VolunteerHeader;
