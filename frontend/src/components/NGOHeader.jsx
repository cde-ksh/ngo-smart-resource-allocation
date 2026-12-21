import { useLocation, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { getStoredNgo, setStoredNgo } from "../api/api";

function NGOHeader({ onLaunchMission }) {
  const navigate = useNavigate();
  const location = useLocation();
  const storedNgo = getStoredNgo();

  const isDashboard = location.pathname === "/ngo-dashboard";
  const isMap = location.pathname === "/impact-map";
  const isVolunteers = location.pathname === "/volunteers";
  const isActionProof = location.pathname === "/action-proof";
  const isProfile = location.pathname.startsWith("/ngo-profile");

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
          <span>NGO Hub</span>
        </div>

        <button
          type="button"
          onClick={() => navigate("/")}
          className="col-span-2 sm:col-span-1 text-left sm:text-center text-3xl font-fraunces text-[#123B36] hover:opacity-90 transition cursor-pointer"
        >
          Madad
        </button>

        <div className="flex items-center justify-end gap-2">
          {onLaunchMission && (
            <button
              type="button"
              onClick={onLaunchMission}
              className="px-3.5 py-1.5 rounded-full bg-[#123B36] hover:bg-[#3E8E7E] text-white text-xs sm:text-sm font-semibold transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus size={15} />
              Launch Mission
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setStoredNgo(null);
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
            onClick={() => navigate("/ngo-dashboard")}
            className={navLinkClass(isDashboard)}
          >
            Dashboard
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/impact-map")}
            className={navLinkClass(isMap)}
          >
            Live Need Map
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/volunteers")}
            className={navLinkClass(isVolunteers)}
          >
            Volunteer Network
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate("/action-proof")}
            className={navLinkClass(isActionProof)}
          >
            Action Proof
          </button>
          <span className="text-[#A9CDB8] select-none px-0.5">|</span>
          <button
            type="button"
            onClick={() => navigate(`/ngo-profile/${storedNgo?.id || 1}`)}
            className={navLinkClass(isProfile)}
          >
            NGO Profile
          </button>
        </nav>
      </div>
    </header>
  );
}

export default NGOHeader;
