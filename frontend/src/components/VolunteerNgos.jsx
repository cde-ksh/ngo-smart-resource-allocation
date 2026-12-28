import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownNarrowWide,
  ArrowRight,
  ArrowUpWideNarrow,
  Building2,
  Clock,
  ExternalLink,
  FileBadge2,
  Globe,
  LayoutGrid,
  List,
  MapPin,
  Phone,
  Search,
  Users,
  X,
} from "lucide-react";
import { getNgos, getRequests, getStoredVolunteer } from "../api/api";
import { fuzzyScore } from "../utils/fuzzySearch";
import VolunteerHeader from "./VolunteerHeader";

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/70 text-[#3E615B] border border-[#A9CDB8]",
};

const SORT_OPTIONS = [
  { value: "active", label: "Active Missions" },
  { value: "total", label: "Total Missions" },
  { value: "name", label: "Name" },
  { value: "distance", label: "Distance" },
];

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

function getInitials(name) {
  return (name || "NG")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function splitFocusAreas(raw) {
  return (raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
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

function VolunteerNgos() {
  const [ngos, setNgos] = useState([]);
  const [missions, setMissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [selectedNgo, setSelectedNgo] = useState(null);
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem("madad_volunteer_ngos_view");
      return saved === "list" ? "list" : "grid";
    } catch {
      return "grid";
    }
  });

  const handleViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem("madad_volunteer_ngos_view", mode);
    } catch {
      // ignore storage errors
    }
  };

  const storedVol = getStoredVolunteer();
  const volCoords = useMemo(() => {
    if (storedVol?.latitude != null && storedVol?.longitude != null) {
      return {
        lat: Number(storedVol.latitude),
        lng: Number(storedVol.longitude),
      };
    }
    return lookupCityCoords(
      [storedVol?.district, storedVol?.state].filter(Boolean).join(", ")
    );
  }, [storedVol?.district, storedVol?.latitude, storedVol?.longitude, storedVol?.state]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([getNgos(), getRequests()])
      .then(([ngoRes, reqRes]) => {
        if (!active) return;
        setNgos(
          ngoRes.status === "fulfilled" && Array.isArray(ngoRes.value)
            ? ngoRes.value
            : []
        );
        setMissions(
          reqRes.status === "fulfilled" && Array.isArray(reqRes.value)
            ? reqRes.value
            : []
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!selectedNgo) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedNgo(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedNgo]);

  const enrichedNgos = useMemo(() => {
    const byNgo = {};
    missions.forEach((m) => {
      if (m.ngo_id == null) return;
      if (!byNgo[m.ngo_id]) byNgo[m.ngo_id] = [];
      byNgo[m.ngo_id].push(m);
    });

    return ngos.map((ngo) => {
      const allMissions = byNgo[ngo.id] || [];
      const activeMissions = allMissions.filter(
        (m) => m.status !== "completed" && m.status !== "cancelled"
      );
      const ngoCoords = lookupCityCoords(ngo.location || ngo.address);
      const distanceKm =
        volCoords && ngoCoords
          ? haversineKm(volCoords.lat, volCoords.lng, ngoCoords.lat, ngoCoords.lng)
          : null;
      return {
        ...ngo,
        _allMissions: allMissions,
        _activeMissions: activeMissions,
        _focusAreas: splitFocusAreas(ngo.focus_area),
        _distanceKm: distanceKm,
      };
    });
  }, [ngos, missions, volCoords]);

  const filterOptions = useMemo(() => {
    const base = [
      { value: "all", label: "Filter: All" },
      { value: "active_only", label: "Active Missions" },
      { value: "critical_only", label: "Has Critical" },
      { value: "none_active", label: "No Active" },
    ];
    const focusSet = new Set();
    enrichedNgos.forEach((ngo) => {
      ngo._focusAreas.forEach((area) => focusSet.add(area));
    });
    const focusOpts = [...focusSet]
      .sort((a, b) => a.localeCompare(b))
      .map((area) => ({ value: `focus:${area.toLowerCase()}`, label: area }));
    return [...base, ...focusOpts];
  }, [enrichedNgos]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedNgos.filter((ngo) => {
      if (statusFilter === "active_only" && ngo._activeMissions.length === 0) {
        return false;
      }
      if (
        statusFilter === "critical_only" &&
        !ngo._activeMissions.some((m) => (m.urgency || "").toLowerCase() === "critical")
      ) {
        return false;
      }
      if (statusFilter === "none_active" && ngo._activeMissions.length > 0) {
        return false;
      }
      if (statusFilter.startsWith("focus:")) {
        const target = statusFilter.slice(6);
        if (!ngo._focusAreas.some((a) => a.toLowerCase() === target)) {
          return false;
        }
      }
      if (!q) return true;
      const haystacks = [
        ngo.organization_name,
        ngo.location,
        ngo.focus_area,
        ngo.address,
      ];
      return haystacks.some(
        (val) => val && (val.toLowerCase().includes(q) || fuzzyScore(val, q) !== null)
      );
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "total") {
        cmp = a._allMissions.length - b._allMissions.length;
      } else if (sortBy === "name") {
        cmp = (a.organization_name || "").localeCompare(b.organization_name || "");
      } else if (sortBy === "distance") {
        const da = a._distanceKm != null ? a._distanceKm : Infinity;
        const db = b._distanceKm != null ? b._distanceKm : Infinity;
        cmp = da - db;
      } else {
        // default: active missions count
        cmp = a._activeMissions.length - b._activeMissions.length;
        if (cmp === 0) cmp = a._allMissions.length - b._allMissions.length;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    return list;
  }, [enrichedNgos, search, statusFilter, sortBy, sortDir]);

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
    enrichedNgos.forEach((ngo) => {
      pushItem(ngo.organization_name, "NGO");
      pushItem(ngo.location, "Location");
      ngo._focusAreas.forEach((area) => pushItem(area, "Focus"));
    });
    items.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    return items.slice(0, 7);
  }, [enrichedNgos, search]);

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <VolunteerHeader />

      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-fraunces text-[#123B36] flex items-center gap-2.5">
              <Building2 size={26} className="text-[#3E8E7E]" />
              Partner <span className="text-[#800020]">NGOs</span>
            </h1>
            <p className="text-sm text-[#3E615B] mt-1">
              Organizations providing and launching relief missions across the network. Click a card for full details.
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
                placeholder="Search NGO, city, or focus area..."
                className="pl-9 pr-4 py-2 rounded-full bg-white/80 border border-[#A9CDB8] text-sm text-[#123B36] placeholder-[#3E615B]/70 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition w-72"
              />
              {searchOpen && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-60 py-1">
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
              value={statusFilter}
              options={filterOptions}
              onChange={setStatusFilter}
              minWidth="156px"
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
                minWidth="180px"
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
              {filtered.length} {filtered.length === 1 ? "NGO" : "NGOs"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-6 text-sm text-[#3E615B]">
            Loading partner NGOs...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-8 text-sm text-[#3E615B] text-center">
            No NGOs match your current filter.
          </div>
        ) : viewMode === "list" ? (
          <div className="flex flex-col gap-3">
            {filtered.map((ngo) => (
              <button
                key={ngo.id}
                type="button"
                onClick={() => setSelectedNgo(ngo)}
                className="group w-full text-left bg-white/40 backdrop-blur-xs border border-white/75 rounded-2xl px-5 py-4 shadow-[0_8px_22px_rgba(18,59,54,0.07),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:bg-white/65 hover:shadow-[0_14px_30px_rgba(18,59,54,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start lg:items-center gap-3.5 min-w-0 flex-1">
                  {ngo.logo_url ? (
                    <img
                      src={ngo.logo_url}
                      alt={ngo.organization_name}
                      className="w-12 h-12 rounded-2xl object-cover border border-[#A9CDB8] bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-[#123B36] text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {getInitials(ngo.organization_name)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#123B36] leading-snug truncate">
                        {ngo.organization_name}
                      </h3>
                      <span className="text-xs text-[#3E615B] flex items-center gap-1">
                        <MapPin size={12} className="text-[#3E8E7E] shrink-0" />
                        <span>{ngo.location || "Location TBD"}</span>
                      </span>
                      {ngo._distanceKm != null && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3E8E7E]/10 text-[#123B36] border border-[#A9CDB8]/70">
                          {ngo._distanceKm < 1
                            ? `${Math.round(ngo._distanceKm * 1000)} m`
                            : `${ngo._distanceKm.toFixed(1)} km`}
                        </span>
                      )}
                    </div>

                    {ngo._focusAreas.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {ngo._focusAreas.slice(0, 4).map((area, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white/80 border border-[#A9CDB8]/80 text-[#123B36]"
                          >
                            {area}
                          </span>
                        ))}
                        {ngo._focusAreas.length > 4 && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#3E615B]">
                            +{ngo._focusAreas.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-4 text-xs lg:min-w-[230px] lg:border-l lg:border-[#A9CDB8]/50 lg:pl-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#A9CDB8]/50">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold px-2.5 py-1 rounded-full bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36]">
                      {ngo._activeMissions.length} Active
                    </span>
                    <span className="text-[#3E615B]">
                      {ngo._allMissions.length} Total
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-semibold text-[#123B36] group-hover:text-[#800020] transition shrink-0">
                    Details
                    <ArrowRight
                      size={13}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((ngo) => (
              <button
                key={ngo.id}
                type="button"
                onClick={() => setSelectedNgo(ngo)}
                className="group text-left bg-white/40 backdrop-blur-xs border border-white/75 rounded-2xl p-5 space-y-4 shadow-[0_12px_28px_rgba(18,59,54,0.08),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:bg-white/65 hover:shadow-[0_18px_36px_rgba(18,59,54,0.16)] flex flex-col justify-between cursor-pointer"
              >
                <div className="space-y-3 w-full">
                  <div className="flex items-start gap-3.5">
                    {ngo.logo_url ? (
                      <img
                        src={ngo.logo_url}
                        alt={ngo.organization_name}
                        className="w-12 h-12 rounded-2xl object-cover border border-[#A9CDB8] bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-[#123B36] text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {getInitials(ngo.organization_name)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#123B36] leading-snug truncate">
                        {ngo.organization_name}
                      </h3>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-[#3E615B] flex items-center gap-1 min-w-0 truncate">
                          <MapPin size={12} className="text-[#3E8E7E] shrink-0" />
                          <span className="truncate">{ngo.location || "Location TBD"}</span>
                        </p>
                        {ngo._distanceKm != null && (
                          <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3E8E7E]/10 text-[#123B36] border border-[#A9CDB8]/70">
                            {ngo._distanceKm < 1
                              ? `${Math.round(ngo._distanceKm * 1000)} m`
                              : `${ngo._distanceKm.toFixed(1)} km`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {ngo._focusAreas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ngo._focusAreas.slice(0, 3).map((area, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-white/80 border border-[#A9CDB8]/80 text-[#123B36]"
                        >
                          {area}
                        </span>
                      ))}
                      {ngo._focusAreas.length > 3 && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#3E615B]">
                          +{ngo._focusAreas.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#A9CDB8]/50 w-full flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold px-2.5 py-1 rounded-full bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36]">
                      {ngo._activeMissions.length} Active
                    </span>
                    <span className="text-[#3E615B]">
                      {ngo._allMissions.length} Total
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-semibold text-[#123B36] group-hover:text-[#800020] transition">
                    Details
                    <ArrowRight
                      size={13}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* DETAILED NGO MODAL */}
      {selectedNgo && (
        <div
          className="fixed inset-0 z-[1200] bg-[#123B36]/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedNgo(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#F4F8F6]/95 backdrop-blur-md border border-white/90 rounded-3xl shadow-[0_24px_64px_rgba(18,59,54,0.28)] p-6 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                {selectedNgo.logo_url ? (
                  <img
                    src={selectedNgo.logo_url}
                    alt={selectedNgo.organization_name}
                    className="w-16 h-16 rounded-2xl object-cover border border-[#A9CDB8] bg-white shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-[#123B36] text-white font-bold text-lg flex items-center justify-center shrink-0">
                    {getInitials(selectedNgo.organization_name)}
                  </div>
                )}

                <div className="min-w-0">
                  <h2 className="text-2xl font-fraunces text-[#123B36] leading-tight">
                    {selectedNgo.organization_name}
                  </h2>
                  <p className="text-sm text-[#3E615B] flex items-center gap-1.5 mt-1">
                    <MapPin size={14} className="text-[#3E8E7E] shrink-0" />
                    <span>{selectedNgo.location || "Location TBD"}</span>
                  </p>
                  {selectedNgo.registration_number && (
                    <p className="text-xs text-[#3E615B] flex items-center gap-1.5 mt-1">
                      <FileBadge2 size={13} className="text-[#3E8E7E] shrink-0" />
                      <span>Reg. No: {selectedNgo.registration_number}</span>
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedNgo(null)}
                aria-label="Close details"
                className="p-2 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {/* About */}
            {selectedNgo.description && (
              <div className="bg-white/65 border border-[#A9CDB8]/70 rounded-2xl p-4 space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3E615B]">
                  About the Organization
                </h3>
                <p className="text-sm text-[#123B36] leading-relaxed">
                  {selectedNgo.description}
                </p>
              </div>
            )}

            {/* Focus Areas */}
            {selectedNgo._focusAreas.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3E615B]">
                  Focus Areas
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedNgo._focusAreas.map((area, idx) => (
                    <span
                      key={idx}
                      className="text-xs font-semibold px-3 py-1 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Contact & Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {selectedNgo.phone && (
                <div className="bg-white/65 border border-[#A9CDB8]/70 rounded-2xl px-4 py-3 flex items-center gap-2.5">
                  <Phone size={15} className="text-[#3E8E7E] shrink-0" />
                  <span className="truncate text-[#123B36]">{selectedNgo.phone}</span>
                </div>
              )}

              {selectedNgo.website && (
                <a
                  href={
                    /^https?:\/\//i.test(selectedNgo.website)
                      ? selectedNgo.website
                      : `https://${selectedNgo.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white/65 hover:bg-white border border-[#A9CDB8]/70 rounded-2xl px-4 py-3 flex items-center justify-between gap-2 text-[#123B36] transition"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Globe size={15} className="text-[#3E8E7E] shrink-0" />
                    <span className="truncate">{selectedNgo.website}</span>
                  </span>
                  <ExternalLink size={13} className="text-[#3E615B] shrink-0" />
                </a>
              )}

              {selectedNgo.address && (
                <div className="sm:col-span-2 bg-white/65 border border-[#A9CDB8]/70 rounded-2xl px-4 py-3 flex items-start gap-2.5">
                  <MapPin size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                      Office / HQ Address
                    </p>
                    <p className="text-sm text-[#123B36] mt-0.5">{selectedNgo.address}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Active Missions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3E615B]">
                  Active Missions ({selectedNgo._activeMissions.length})
                </h3>
                <span className="text-xs text-[#3E615B]">
                  {selectedNgo._allMissions.length} total launched
                </span>
              </div>

              {selectedNgo._activeMissions.length === 0 ? (
                <p className="text-xs text-[#3E615B] bg-white/55 border border-[#A9CDB8]/60 rounded-2xl p-4">
                  No active missions right now.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedNgo._activeMissions.map((m) => {
                    const urgency = (m.urgency || "medium").toLowerCase();
                    return (
                      <div
                        key={m.id}
                        className="bg-white/75 border border-[#A9CDB8]/80 rounded-2xl p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#123B36]">
                            {m.title}
                          </h4>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                              URGENCY_BADGE[urgency] || URGENCY_BADGE.medium
                            }`}
                          >
                            {urgency}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#3E615B]">
                          <span className="flex items-center gap-1">
                            <MapPin size={12} className="text-[#3E8E7E]" />
                            {[m.district, m.state].filter(Boolean).join(", ") || "TBD"}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users size={12} className="text-[#3E8E7E]" />
                            Team needed:{" "}
                            <strong className="text-[#123B36]">
                              {m.volunteers_required || 1}
                            </strong>
                          </span>
                          {(m.is_immediate || m.estimated_duration) && (
                            <span className="flex items-center gap-1">
                              <Clock size={12} className="text-[#3E8E7E]" />
                              {m.is_immediate ? "Immediate" : m.start_datetime}
                              {m.estimated_duration ? ` • ${m.estimated_duration}` : ""}
                            </span>
                          )}
                          <span className="capitalize text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                            {m.status || "pending"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default VolunteerNgos;
