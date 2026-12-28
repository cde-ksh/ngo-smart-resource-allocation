import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownNarrowWide,
  ArrowUpWideNarrow,
  Building2,
  Clock,
  Globe,
  LayoutGrid,
  List,
  MapPin,
  Phone,
  Search,
  Users,
} from "lucide-react";
import {
  assignVolunteer,
  getNgos,
  getRequests,
  getStoredNgo,
  getStoredVolunteer,
  getVolunteerById,
  setStoredVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import { fuzzyScore } from "../utils/fuzzySearch";
import NGOHeader from "./NGOHeader";
import VolunteerHeader from "./VolunteerHeader";
import MissionDetailModal from "./MissionDetailModal";

const URGENCY_OPTIONS = [
  { value: "all", label: "Urgency: All" },
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const SORT_OPTIONS = [
  { value: "urgency", label: "Urgency" },
  { value: "members", label: "Members Required" },
  { value: "hours", label: "Hours" },
  { value: "status", label: "Status" },
  { value: "distance", label: "Distance" },
];

const URGENCY_RANK = { critical: 1, high: 2, medium: 3, low: 4 };
const STATUS_RANK = { pending: 1, assigned: 2, in_progress: 3, completed: 4, cancelled: 5 };

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/70 text-[#3E615B] border border-[#A9CDB8]",
};

const CITY_COORDS = {
  "new delhi": [28.6139, 77.209],
  delhi: [28.6139, 77.209],
  "east delhi": [28.6279, 77.2947],
  "old delhi": [28.6562, 77.2305],
  noida: [28.5355, 77.391],
  gurugram: [28.4595, 77.0266],
  gurgaon: [28.4595, 77.0266],
  faridabad: [28.4089, 77.3178],
  ghaziabad: [28.6692, 77.4538],
  mumbai: [19.076, 72.8777],
  pune: [18.5204, 73.8567],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  hyderabad: [17.385, 78.4867],
  ahmedabad: [23.0225, 72.5714],
  jaipur: [26.9124, 75.7873],
  lucknow: [26.8467, 80.9462],
  patna: [25.5941, 85.1376],
  bhopal: [23.2599, 77.4126],
  chandigarh: [30.7333, 76.7794],
  kochi: [9.9312, 76.2673],
  guwahati: [26.1445, 91.7362],
  india: [20.5937, 78.9629],
};

function haversineKm(lat1, lon1, lat2, lon2) {
  if ([lat1, lon1, lat2, lon2].some((v) => v == null || Number.isNaN(Number(v)))) {
    return null;
  }
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function lookupCityCoords(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  for (const [key, coords] of Object.entries(CITY_COORDS)) {
    if (lower.includes(key)) return { lat: coords[0], lng: coords[1] };
  }
  return null;
}

function parseDurationHours(raw) {
  if (!raw) return Infinity;
  const text = String(raw).toLowerCase().trim();
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return Infinity;
  const value = parseFloat(match[1]);
  if (text.includes("day")) return value * 24;
  if (text.includes("min")) return value / 60;
  return value;
}

function RoundedDropdown({
  value,
  options,
  onChange,
  minWidth = "148px",
  placeholder = "",
  sortDir = null,
  onSortSelect = null,
}) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const ref = useRef(null);
  const activeOption =
    options.find((o) => o.value === value) || (placeholder ? null : options[0]);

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
      const needed = Math.min(options.length * 40 + 12, 280);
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
        style={{ minWidth }}
        className="px-4 py-2 rounded-full bg-white/80 border border-[#A9CDB8] text-sm font-medium text-[#123B36] flex items-center justify-between gap-2.5 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition cursor-pointer"
      >
        <span className="truncate">{activeOption?.label || placeholder}</span>
        <span
          className={`text-[10px] transition-transform shrink-0 ${open ? "rotate-180" : ""}`}
        >
          ▼
        </span>
      </button>
      {open && (
        <ul
          className={`absolute left-0 right-0 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-72 py-1 ${
            openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value}>
                <button
                  type="button"
                  onClick={() => {
                    if (onSortSelect) {
                      onSortSelect(
                        opt.value,
                        isSelected && sortDir === "asc" ? "desc" : "asc"
                      );
                    } else {
                      onChange(opt.value);
                      setOpen(false);
                    }
                  }}
                  title={
                    onSortSelect && isSelected
                      ? sortDir === "desc"
                        ? "Sorted bottom to top (click to flip)"
                        : "Sorted top to bottom (click to flip)"
                      : undefined
                  }
                  className={`w-full px-3.5 py-2.5 text-sm flex items-center justify-between gap-2 transition cursor-pointer ${
                    isSelected
                      ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                      : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                  }`}
                >
                  <span className="whitespace-nowrap">{opt.label}</span>
                  {onSortSelect
                    ? isSelected && (
                        <span className="shrink-0 text-[#123B36]">
                          {sortDir === "desc" ? (
                            <ArrowUpWideNarrow size={15} />
                          ) : (
                            <ArrowDownNarrowWide size={15} />
                          )}
                        </span>
                      )
                    : isSelected && <span className="text-xs">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AllMissions({ viewerRole = "ngo" }) {
  const { showToast } = useToast();
  const isVolunteer = viewerRole === "volunteer";
  const [missions, setMissions] = useState([]);
  const [ngoMap, setNgoMap] = useState({});
  const [ngoCoords, setNgoCoords] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const [urgencyFilter, setUrgencyFilter] = useState("all");
  const [sortBy, setSortBy] = useState("");
  const [sortDir, setSortDir] = useState("asc");
  const [selectedMission, setSelectedMission] = useState(null);
  const [joiningId, setJoiningId] = useState(null);
  const [joinedRequestId, setJoinedRequestId] = useState(() => {
    const v = getStoredVolunteer();
    return v?.assigned_request_id ?? null;
  });
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem("madad_all_missions_view");
      return saved === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });

  const handleViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem("madad_all_missions_view", mode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const storedNgo = getStoredNgo();
  const storedVol = getStoredVolunteer();
  const activeNgoId = !isVolunteer ? storedNgo?.id : null;

  const handleJoin = async (mission) => {
    const vol = getStoredVolunteer();
    if (!vol?.id) {
      showToast("Please log in as a volunteer first", "error");
      return;
    }
    setJoiningId(mission.id);
    try {
      await assignVolunteer(mission.id, vol.id);
      setJoinedRequestId(mission.id);
      setMissions((prev) =>
        prev.map((item) =>
          item.id === mission.id ? { ...item, status: "assigned" } : item
        )
      );
      setSelectedMission((prev) =>
        prev && prev.id === mission.id ? { ...prev, status: "assigned" } : prev
      );
      try {
        const res = await getVolunteerById(vol.id);
        if (res?.data) setStoredVolunteer(res.data);
      } catch {
        // non-fatal
      }
      showToast(`Joined "${mission.title}" successfully`, "success");
    } catch (err) {
      showToast(err.message || "Failed to join mission", "error");
    } finally {
      setJoiningId(null);
    }
  };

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

        if (isVolunteer) {
          if (storedVol?.latitude != null && storedVol?.longitude != null) {
            setNgoCoords({
              lat: Number(storedVol.latitude),
              lng: Number(storedVol.longitude),
            });
          } else {
            const volLoc = lookupCityCoords(
              [storedVol?.district, storedVol?.state].filter(Boolean).join(", ")
            );
            if (volLoc) setNgoCoords(volLoc);
          }
          return;
        }

        const currentNgo = ngos.find((n) => Number(n.id) === Number(activeNgoId));
        const locStr = currentNgo?.location || storedNgo?.location || "";
        const localCoords = lookupCityCoords(locStr);
        if (localCoords) {
          setNgoCoords(localCoords);
        } else if (locStr) {
          const cacheKey = `madad_ngo_geo_${locStr.toLowerCase().trim()}`;
          try {
            const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
            if (cached?.lat != null && cached?.lng != null) {
              setNgoCoords(cached);
              return;
            }
          } catch {
            // ignore cache parse errors
          }
          fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
              locStr
            )}`
          )
            .then((r) => r.json())
            .then((rows) => {
              if (!active || !Array.isArray(rows) || !rows[0]) return;
              const next = {
                lat: parseFloat(rows[0].lat),
                lng: parseFloat(rows[0].lon),
              };
              setNgoCoords(next);
              try {
                localStorage.setItem(cacheKey, JSON.stringify(next));
              } catch {
                // ignore storage errors
              }
            })
            .catch(() => {});
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeNgoId, isVolunteer, storedNgo?.location, storedVol?.district, storedVol?.latitude, storedVol?.longitude, storedVol?.state]);

  const enriched = useMemo(() => {
    return missions.map((m) => {
      let mLat = m.latitude;
      let mLng = m.longitude;
      if (mLat == null || mLng == null) {
        const fallback = lookupCityCoords([m.district, m.state].filter(Boolean).join(", "));
        if (fallback) {
          mLat = fallback.lat;
          mLng = fallback.lng;
        }
      }
      const dist =
        ngoCoords != null ? haversineKm(ngoCoords.lat, ngoCoords.lng, mLat, mLng) : null;
      return {
        ...m,
        _distanceKm: dist,
        _hours: parseDurationHours(m.estimated_duration),
      };
    });
  }, [missions, ngoCoords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter((m) => {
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

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "members") {
        cmp = (Number(a.volunteers_required) || 1) - (Number(b.volunteers_required) || 1);
      } else if (sortBy === "hours") {
        cmp = a._hours - b._hours;
      } else if (sortBy === "status") {
        const ra = STATUS_RANK[(a.status || "pending").toLowerCase()] || 99;
        const rb = STATUS_RANK[(b.status || "pending").toLowerCase()] || 99;
        cmp = ra - rb;
      } else if (sortBy === "distance") {
        const da = a._distanceKm != null ? a._distanceKm : Infinity;
        const db = b._distanceKm != null ? b._distanceKm : Infinity;
        cmp = da - db;
      } else {
        // default: urgency
        const ua = URGENCY_RANK[(a.urgency || "medium").toLowerCase()] || 99;
        const ub = URGENCY_RANK[(b.urgency || "medium").toLowerCase()] || 99;
        cmp = ua - ub;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    return list;
  }, [enriched, ngoMap, search, urgencyFilter, sortBy, sortDir]);

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set();
    const items = [];
    const pushItem = (label, type) => {
      const cleaned = (label || "").trim();
      if (!cleaned) return;
      const key = `${type}:${cleaned.toLowerCase()}`;
      if (seen.has(key)) return;
      const score = fuzzyScore(cleaned, q);
      if (score === null) return;
      seen.add(key);
      items.push({ label: cleaned, type, score });
    };

    missions.forEach((m) => {
      pushItem(m.title, "Mission");
      pushItem(ngoMap[m.ngo_id], "NGO");
      pushItem(m.district, "City");
      pushItem(m.state, "State");
      (m.required_skills || "")
        .split(",")
        .forEach((skill) => pushItem(skill, "Skill"));
    });
    Object.values(ngoMap).forEach((name) => pushItem(name, "NGO"));

    items.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    return items.slice(0, 8);
  }, [missions, ngoMap, search]);

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      {isVolunteer ? <VolunteerHeader /> : <NGOHeader />}
      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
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
            <div className="relative" ref={searchRef}>
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3E615B]"
              />
              <input
                type="text"
                value={search}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchOpen(false);
                }}
                placeholder="Search mission, NGO, or city..."
                className="pl-9 pr-4 py-2 rounded-full bg-white/80 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/70 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition w-72"
              />
              {searchOpen && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-64 py-1">
                  {suggestions.map((s) => (
                    <li key={`${s.type}:${s.label}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setSearch(s.label);
                          setSearchOpen(false);
                        }}
                        className="w-full px-3.5 py-2 text-left text-sm text-[#123B36] hover:bg-[#E4EEEA]/80 flex items-center justify-between gap-3 transition cursor-pointer"
                      >
                        <span className="truncate">{s.label}</span>
                        <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#3E615B]">
                          {s.type}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <RoundedDropdown
              value={urgencyFilter}
              options={URGENCY_OPTIONS}
              onChange={setUrgencyFilter}
            />

            <div className="flex items-center gap-1.5">
              <RoundedDropdown
                value={sortBy}
                options={SORT_OPTIONS}
                onChange={setSortBy}
                placeholder="Sort by"
                sortDir={sortDir}
                onSortSelect={(val, dir) => {
                  setSortBy(val);
                  setSortDir(dir);
                }}
                minWidth="190px"
              />
              <button
                type="button"
                onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                title={
                  sortDir === "asc"
                    ? "Order: Top to Bottom (click to reverse)"
                    : "Order: Bottom to Top (click to reverse)"
                }
                className="p-2 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
              >
                {sortDir === "asc" ? (
                  <ArrowDownNarrowWide size={16} />
                ) : (
                  <ArrowUpWideNarrow size={16} />
                )}
              </button>
            </div>

            <div
              className="inline-flex items-center p-0.5 rounded-full bg-white/80 border border-[#A9CDB8] shrink-0"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => handleViewMode("grid")}
                title="Grid view"
                aria-pressed={viewMode === "grid"}
                className={`p-1.5 rounded-full transition cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[#123B36] text-white shadow-sm"
                    : "text-[#3E615B] hover:text-[#123B36]"
                }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleViewMode("list")}
                title="List view"
                aria-pressed={viewMode === "list"}
                className={`p-1.5 rounded-full transition cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[#123B36] text-white shadow-sm"
                    : "text-[#3E615B] hover:text-[#123B36]"
                }`}
              >
                <List size={15} />
              </button>
            </div>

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
        ) : viewMode === "list" ? (
          <div className="flex flex-col gap-3">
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
                  onClick={() => setSelectedMission(m)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedMission(m);
                    }
                  }}
                  className="bg-white/40 backdrop-blur-xs border border-white/75 rounded-2xl px-5 py-4 shadow-[0_8px_22px_rgba(18,59,54,0.07),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:bg-white/60 hover:shadow-[0_14px_30px_rgba(18,59,54,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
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
                      <span className="capitalize text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/75 border border-[#A9CDB8] text-[#123B36]">
                        {m.status || "pending"}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#123B36] leading-snug">
                        {m.title}
                      </h3>
                      {m.description && (
                        <p className="text-xs text-[#3E615B] line-clamp-1 mt-0.5">
                          {m.description}
                        </p>
                      )}
                    </div>

                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {skills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/75 border border-[#A9CDB8]/80 text-[#123B36]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap lg:flex-col lg:items-end justify-between gap-x-5 gap-y-1.5 text-xs text-[#3E615B] lg:min-w-[240px] lg:border-l lg:border-[#A9CDB8]/50 lg:pl-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#A9CDB8]/50">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-[#3E8E7E] shrink-0" />
                        <span>
                          {[m.district, m.state].filter(Boolean).join(", ") || "Location TBD"}
                        </span>
                      </span>
                      {m._distanceKm != null && (
                        <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3E8E7E]/10 text-[#123B36] border border-[#A9CDB8]/70">
                          {m._distanceKm < 1
                            ? `${Math.round(m._distanceKm * 1000)} m`
                            : `${m._distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>

                    <span className="flex items-center gap-1.5">
                      <Users size={12} className="text-[#3E8E7E]" />
                      Team needed:{" "}
                      <strong className="text-[#123B36]">
                        {m.volunteers_required || 1}
                      </strong>
                    </span>

                    {(m.is_immediate || m.estimated_duration) && (
                      <span className="flex items-center gap-1.5 text-[11px]">
                        <Clock size={12} className="text-[#3E8E7E] shrink-0" />
                        <span>
                          {m.is_immediate ? "Immediate" : m.start_datetime}
                          {m.estimated_duration ? ` • ${m.estimated_duration}` : ""}
                        </span>
                      </span>
                    )}

                    {(m.contact_name || m.contact_phone) && (
                      <span className="flex items-center gap-1.5 text-[11px]">
                        <Phone size={12} className="text-[#3E8E7E] shrink-0" />
                        <span>
                          {[m.contact_name, m.contact_phone].filter(Boolean).join(" • ")}
                        </span>
                      </span>
                    )}

                    {isVolunteer && (
                      <button
                        type="button"
                        disabled={joinedRequestId === m.id || joiningId === m.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleJoin(m);
                        }}
                        className={`mt-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                          joinedRequestId === m.id
                            ? "bg-[#E4EEEA] border border-[#A9CDB8] text-[#3E615B] cursor-not-allowed"
                            : urgency === "critical" || urgency === "high"
                            ? "bg-red-600 hover:bg-red-700 text-white shadow-sm"
                            : "bg-[#123B36] hover:bg-[#1B4332] text-white shadow-sm"
                        }`}
                      >
                        {joinedRequestId === m.id
                          ? "Joined"
                          : joiningId === m.id
                          ? "Joining..."
                          : "Join Mission"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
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
                  onClick={() => setSelectedMission(m)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedMission(m);
                    }
                  }}
                  className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-2xl p-5 space-y-3 shadow-[0_12px_28px_rgba(18,59,54,0.08),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:bg-white/55 hover:shadow-[0_18px_36px_rgba(18,59,54,0.16)] flex flex-col justify-between cursor-pointer"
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
                    <div className="flex items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 min-w-0">
                        <MapPin size={12} className="text-[#3E8E7E] shrink-0" />
                        <span className="truncate">
                          {[m.district, m.state].filter(Boolean).join(", ") || "Location TBD"}
                        </span>
                      </p>
                      {m._distanceKm != null && (
                        <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3E8E7E]/10 text-[#123B36] border border-[#A9CDB8]/70">
                          {m._distanceKm < 1
                            ? `${Math.round(m._distanceKm * 1000)} m`
                            : `${m._distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <Users size={12} className="text-[#3E8E7E]" />
                        Team needed:{" "}
                        <strong className="text-[#123B36]">
                          {m.volunteers_required || 1}
                        </strong>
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

                    {isVolunteer && (
                      <button
                        type="button"
                        disabled={joinedRequestId === m.id || joiningId === m.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleJoin(m);
                        }}
                        className={`mt-2 w-full py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                          joinedRequestId === m.id
                            ? "bg-[#E4EEEA] border border-[#A9CDB8] text-[#3E615B] cursor-not-allowed"
                            : urgency === "critical" || urgency === "high"
                            ? "bg-red-600 hover:bg-red-700 text-white shadow-sm"
                            : "bg-[#123B36] hover:bg-[#1B4332] text-white shadow-sm"
                        }`}
                      >
                        {joinedRequestId === m.id
                          ? "Joined"
                          : joiningId === m.id
                          ? "Joining..."
                          : "Join Mission"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <MissionDetailModal
        mission={selectedMission}
        ngoName={
          selectedMission
            ? ngoMap[selectedMission.ngo_id] ||
              (selectedMission.ngo_id ? `NGO #${selectedMission.ngo_id}` : "Partner NGO")
            : ""
        }
        onClose={() => setSelectedMission(null)}
        primaryAction={
          isVolunteer && selectedMission ? (
            <button
              type="button"
              disabled={
                joinedRequestId === selectedMission.id ||
                joiningId === selectedMission.id
              }
              onClick={() => handleJoin(selectedMission)}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
                joinedRequestId === selectedMission.id
                  ? "bg-[#E4EEEA] border border-[#A9CDB8] text-[#3E615B] cursor-not-allowed"
                  : selectedMission.urgency === "critical" ||
                    selectedMission.urgency === "high"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-[#123B36] hover:bg-[#1B4332] text-white"
              }`}
            >
              {joinedRequestId === selectedMission.id
                ? "Joined"
                : joiningId === selectedMission.id
                ? "Joining..."
                : "Join Mission"}
            </button>
          ) : null
        }
      />
    </div>
  );
}

export default AllMissions;
