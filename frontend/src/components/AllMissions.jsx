import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Clock,
  Globe,
  MapPin,
  Phone,
  Search,
  Users,
} from "lucide-react";
import { getNgos, getRequests, getStoredNgo } from "../api/api";
import NGOHeader from "./NGOHeader";

const URGENCY_OPTIONS = [
  { value: "all", label: "Urgency: All" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

function RoundedDropdown({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef(null);
  const activeOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const toggleOpen = () => {
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const needed = Math.min(options.length * 38 + 12, 260);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUp(spaceBelow < needed && spaceAbove > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggleOpen}
        className="min-w-[148px] px-4 py-2 rounded-full bg-white/80 border border-[#A9CDB8] text-sm font-medium text-[#123B36] flex items-center justify-between gap-3 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition cursor-pointer"
      >
        <span className="truncate">{activeOption?.label}</span>
        <span
          className={`text-[10px] transition-transform ${open ? "rotate-180" : ""}`}
        >
          ▼
        </span>
      </button>
      {open && (
        <ul
          className={`absolute left-0 right-0 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-64 py-1 ${
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {options.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between transition cursor-pointer ${
                  opt.value === value
                    ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                    : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                }`}
              >
                <span>{opt.label}</span>
                {opt.value === value && <span className="text-xs">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/70 text-[#3E615B] border border-[#A9CDB8]",
};

function AllMissions() {
  const [missions, setMissions] = useState([]);
  const [ngoMap, setNgoMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [urgencyFilter, setUrgencyFilter] = useState("all");

  const activeNgoId = getStoredNgo()?.id;

  useEffect(() => {
    let active = true;
    Promise.allSettled([getRequests(), getNgos()])
      .then(([reqRes, ngoRes]) => {
        if (!active) return;

        const rawMissions =
          reqRes.status === "fulfilled" && Array.isArray(reqRes.value)
            ? reqRes.value
            : [];
        const activeOnly = rawMissions.filter(
          (m) => m.status !== "completed" && m.status !== "cancelled"
        );
        setMissions(activeOnly);

        const ngos =
          ngoRes.status === "fulfilled" && Array.isArray(ngoRes.value)
            ? ngoRes.value
            : [];
        const map = {};
        ngos.forEach((n) => {
          map[n.id] = n.organization_name;
        });
        setNgoMap(map);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return missions.filter((m) => {
      if (urgencyFilter !== "all" && (m.urgency || "").toLowerCase() !== urgencyFilter) {
        return false;
      }
      if (!q) return true;
      const ngoName = (ngoMap[m.ngo_id] || "").toLowerCase();
      return (
        (m.title || "").toLowerCase().includes(q) ||
        (m.description || "").toLowerCase().includes(q) ||
        (m.district || "").toLowerCase().includes(q) ||
        (m.state || "").toLowerCase().includes(q) ||
        (m.required_skills || "").toLowerCase().includes(q) ||
        ngoName.includes(q)
      );
    });
  }, [missions, ngoMap, search, urgencyFilter]);

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader />
      <main className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-fraunces text-[#123B36] flex items-center gap-2.5">
              <Globe size={26} className="text-[#3E8E7E]" />
              All Active <span className="text-[#800020]">Missions</span>
            </h1>
            <p className="text-sm text-[#3E615B] mt-1">
              Network-wide active missions across all registered NGOs for coordination.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3E615B]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search mission, NGO, or city..."
                className="pl-9 pr-4 py-2 rounded-full bg-white/80 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/70 focus:outline-none focus:border-[#3E8E7E] w-64"
              />
            </div>

            <RoundedDropdown
              value={urgencyFilter}
              options={URGENCY_OPTIONS}
              onChange={setUrgencyFilter}
            />

            <span className="text-xs font-semibold px-3 py-2 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]">
              {filtered.length} {filtered.length === 1 ? "Mission" : "Missions"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-6 text-sm text-[#3E615B]">
            Loading active missions across all NGOs...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-8 text-sm text-[#3E615B] text-center">
            No active missions match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((m) => {
              const urgency = (m.urgency || "medium").toLowerCase();
              const isOwn =
                activeNgoId != null && Number(m.ngo_id) === Number(activeNgoId);
              const skills = (m.required_skills || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              const ngoName =
                ngoMap[m.ngo_id] || (m.ngo_id ? `NGO #${m.ngo_id}` : "Partner NGO");

              return (
                <div
                  key={m.id}
                  className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-2xl p-5 space-y-3 shadow-[0_12px_28px_rgba(18,59,54,0.08),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:bg-white/55 hover:shadow-[0_18px_36px_rgba(18,59,54,0.16)] flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                        <Building2 size={11} className="text-[#3E8E7E]" />
                        {ngoName}
                        {isOwn ? " (Yours)" : ""}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full shrink-0 ${
                          URGENCY_BADGE[urgency] || URGENCY_BADGE.medium
                        }`}
                      >
                        {urgency}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#123B36] leading-snug">
                      {m.title}
                    </h3>

                    {m.description && (
                      <p className="text-xs text-[#3E615B] line-clamp-3 leading-relaxed">
                        {m.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/75 border border-[#A9CDB8]/80 text-[#123B36]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#A9CDB8]/50 space-y-1.5 text-xs text-[#3E615B]">
                    <p className="flex items-center gap-1.5">
                      <MapPin size={12} className="text-[#3E8E7E] shrink-0" />
                      <span className="truncate">
                        {[m.district, m.state].filter(Boolean).join(", ") || "Location TBD"}
                      </span>
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <Users size={12} className="text-[#3E8E7E]" />
                        Team needed: <strong className="text-[#123B36]">{m.volunteers_required || 1}</strong>
                      </span>
                      <span className="capitalize text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/75 border border-[#A9CDB8] text-[#123B36]">
                        {m.status || "pending"}
                      </span>
                    </div>

                    {(m.is_immediate || m.estimated_duration) && (
                      <p className="flex items-center gap-1.5 text-[11px]">
                        <Clock size={12} className="text-[#3E8E7E] shrink-0" />
                        <span>
                          {m.is_immediate ? "Immediate" : m.start_datetime}
                          {m.estimated_duration ? ` • ${m.estimated_duration}` : ""}
                        </span>
                      </p>
                    )}

                    {(m.contact_name || m.contact_phone) && (
                      <p className="flex items-center gap-1.5 text-[11px]">
                        <Phone size={12} className="text-[#3E8E7E] shrink-0" />
                        <span className="truncate">
                          {[m.contact_name, m.contact_phone].filter(Boolean).join(" • ")}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default AllMissions;
