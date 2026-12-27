import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Car, Mail, MapPin, Phone, Search, ShieldCheck, UserPlus, X } from "lucide-react";
import {
  assignVolunteer,
  getRequests,
  getStoredNgo,
  getVolunteerRecommendations,
  getVolunteers,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import { fuzzyScore } from "../utils/fuzzySearch";
import NGOHeader from "./NGOHeader";

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "available", label: "Available" },
  { value: "busy", label: "Busy" },
];

function StatusDropdown({ value, options, onChange }) {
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
      const needed = Math.min(options.length * 40 + 12, 240);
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
        className="min-w-[144px] px-4 py-2 rounded-full bg-white/85 border border-[#A9CDB8] text-sm font-medium text-[#123B36] flex items-center justify-between gap-2.5 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition cursor-pointer"
      >
        <span className="truncate">{activeOption?.label}</span>
        <span
          className={`text-[10px] transition-transform shrink-0 ${open ? "rotate-180" : ""}`}
        >
          ▼
        </span>
      </button>
      {open && (
        <ul
          className={`absolute left-0 right-0 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-60 py-1 ${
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
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-sm flex items-center justify-between gap-2 transition cursor-pointer ${
                    isSelected
                      ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                      : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                  }`}
                >
                  <span className="whitespace-nowrap">{opt.label}</span>
                  {isSelected && <span className="text-xs">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Volunteer() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [volunteers, setVolunteers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const close = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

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

    volunteers.forEach((v) => {
      pushItem(v.name, "Volunteer");
      pushItem(v.role, "Role");
      pushItem(v.district, "City");
      pushItem(v.state, "State");
      (v.skills || "")
        .split(",")
        .forEach((skill) => pushItem(skill, "Skill"));
    });

    items.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    return items.slice(0, 8);
  }, [volunteers, search]);
  const [assignTarget, setAssignTarget] = useState(null);
  const [rankedMissions, setRankedMissions] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [filterAvailability, setFilterAvailability] = useState("all");
  const [viewMode, setViewMode] = useState("grid");

  useEffect(() => {
    if (!assignTarget) return;
    let active = true;
    getVolunteerRecommendations(assignTarget.id)
      .then((res) => {
        if (!active) return;
        const activeNgoId = getStoredNgo()?.id;
        const allRecs = Array.isArray(res?.data) ? res.data : [];
        const recs =
          activeNgoId != null
            ? allRecs.filter((r) => Number(r.ngo_id) === Number(activeNgoId))
            : [];
        setRankedMissions(recs);
        if (recs.length > 0) {
          setSelectedRequestId(String(recs[0].id));
        } else {
          setSelectedRequestId("");
        }
      })
      .catch(() => {
        if (active) {
          setRankedMissions([]);
          setSelectedRequestId("");
        }
      });
    return () => {
      active = false;
    };
  }, [assignTarget]);

  const fetchVolunteerPayload = async () => {
    const activeNgoId = getStoredNgo()?.id;
    const [volData, reqData] = await Promise.all([
      getVolunteers(),
      activeNgoId != null ? getRequests(activeNgoId) : Promise.resolve([]),
    ]);
    const list = volData?.data || volData?.["Volunteer Data"] || volData || [];
    const openReqs = (Array.isArray(reqData) ? reqData : []).filter(
      (r) => r.status !== "completed" && r.status !== "cancelled"
    );
    return {
      volunteers: Array.isArray(list) ? list : [],
      openReqs,
    };
  };

  const fetchData = useCallback(async () => {
    try {
      const { volunteers: nextVols, openReqs } = await fetchVolunteerPayload();
      setVolunteers(nextVols);
      setRequests(openReqs);
      if (openReqs.length > 0) {
        setSelectedRequestId((prev) => prev || String(openReqs[0].id));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchVolunteerPayload()
      .then(({ volunteers: nextVols, openReqs }) => {
        if (!active) return;
        setVolunteers(nextVols);
        setRequests(openReqs);
        if (openReqs.length > 0) {
          setSelectedRequestId((prev) => prev || String(openReqs[0].id));
        }
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    let result = [...volunteers];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (v) =>
          (v.name || v.email || "").toLowerCase().includes(q) ||
          (v.skills || "").toLowerCase().includes(q) ||
          (v.district || "").toLowerCase().includes(q)
      );
    }

    if (filterAvailability !== "all") {
      result = result.filter((v) =>
        filterAvailability === "available"
          ? v.availability === true
          : v.availability === false
      );
    }

    return result;
  }, [search, volunteers, filterAvailability]);

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignTarget || !selectedRequestId) return;
    try {
      await assignVolunteer(Number(selectedRequestId), assignTarget.id);
      showToast(`Assigned ${assignTarget.name} successfully`, "success");
      setAssignTarget(null);
      setSelected(null);
      await fetchData();
    } catch (err) {
      showToast(err.message || "Assignment failed", "error");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] flex items-center justify-center">
        Loading volunteers...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader />
      <div className="relative z-10 max-w-7xl mx-auto p-6 sm:p-8">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <h2 className="text-3xl font-fraunces text-[#123B36]">
            Volunteer <span className="text-[#3E8E7E]">Network</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative" ref={searchRef}>
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3E615B]"
            />
            <input
              type="text"
              placeholder="Search volunteers, skills..."
              value={search}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearchOpen(false);
              }}
              className="w-64 bg-white/85 border border-[#A9CDB8] pl-9 pr-4 py-2 rounded-full text-sm outline-none text-[#123B36] placeholder:text-[#3E615B]/70 focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition"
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

          <StatusDropdown
            value={filterAvailability}
            options={STATUS_OPTIONS}
            onChange={setFilterAvailability}
          />

          <div className="inline-flex rounded-full border border-[#A9CDB8] bg-white/85 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`px-3 py-1.5 rounded-full transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-[#123B36] text-white"
                  : "text-[#3E615B] hover:text-[#123B36]"
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-3 py-1.5 rounded-full transition cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#123B36] text-white"
                  : "text-[#3E615B] hover:text-[#123B36]"
              }`}
            >
              Table
            </button>
          </div>

          <button
            onClick={() => navigate("/volunteer-register")}
            className="bg-[#123B36] hover:bg-[#3E8E7E] text-white px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            <UserPlus size={15} />
            Register Volunteer
          </button>
        </div>
      </div>

      {/* GRID / TABLE */}
      {filtered.length === 0 ? (
        <div className="bg-[#EFECE6] border border-[#DCD8D0] rounded-2xl p-6 text-[#5C6360]">
          No matching volunteers found.
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-x-auto bg-white/90 border border-[#A9CDB8]/80 rounded-2xl shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#E4EEEA]/70 text-[11px] uppercase tracking-wider text-[#3E615B]">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Transport</th>
                <th className="px-4 py-3">History</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EEEA]">
              {filtered.map((v) => {
                const activeCount = v.active_tasks || 0;
                const completedCount = v.completed_tasks || 0;
                const transportLabel =
                  v.transport === "bike"
                    ? "2-Wheeler"
                    : v.transport === "car"
                    ? "4-Wheeler"
                    : v.transport === "van"
                    ? "Van / Truck"
                    : "Public / Foot";
                return (
                  <tr
                    key={v.id}
                    onClick={() => setSelected(v)}
                    className="hover:bg-[#E4EEEA]/40 cursor-pointer transition"
                  >
                    <td className="px-4 py-3 font-semibold text-[#123B36]">
                      {v.name || v.email || "Unnamed"}
                      {v.phone && (
                        <div className="text-[11px] font-normal text-[#3E615B]">
                          {v.phone}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E615B]">
                      {v.skills || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E615B]">
                      {[v.district, v.state].filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-[#E4EEEA] text-[#123B36] font-medium">
                        {transportLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#3E615B]">
                      {completedCount} completed
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                          v.availability
                            ? "bg-[#E3EDE8] text-[#1B4332]"
                            : "bg-[#D96B43]/15 text-[#D96B43]"
                        }`}
                      >
                        {v.availability ? "Available" : "Busy"} · {activeCount} active
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssignTarget(v);
                        }}
                        disabled={!v.availability || Boolean(v.assigned_request_id)}
                        className="text-xs bg-[#123B36] hover:bg-[#3E8E7E] text-white font-semibold disabled:bg-[#EFECE6] disabled:text-[#5C6360] px-3 py-1 rounded-full transition cursor-pointer"
                      >
                        {v.assigned_request_id ? "Assigned" : "Assign"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((v) => {
            const skillTags = (v.skills || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            const activeCount = v.active_tasks || 0;
            const completedCount = v.completed_tasks || 0;
            const transportLabel =
              v.transport === "bike"
                ? "2-Wheeler"
                : v.transport === "car"
                ? "4-Wheeler"
                : v.transport === "van"
                ? "Van / Truck"
                : "Public / Foot";

            return (
              <div
                key={v.id}
                onClick={() => setSelected(v)}
                className="cursor-pointer bg-white/35 backdrop-blur-xs border border-white/75 rounded-2xl p-6 shadow-[0_12px_28px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/50 hover:shadow-[0_18px_36px_rgba(18,59,54,0.2)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-bold text-[#123B36]">
                      {v.name || v.email || "Unnamed"}
                    </h3>
                    <span className="shrink-0 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E4EEEA] text-[#123B36] border border-[#A9CDB8]/60">
                      {transportLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {skillTags.length > 0 ? (
                      skillTags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-0.5 rounded-full bg-[#E3EDE8] text-[#1B4332] font-medium"
                        >
                          {tag}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#5C6360]">No skills listed</span>
                    )}
                  </div>

                  {(v.district || v.state) && (
                    <p className="text-[#3E615B] text-xs mt-2.5">
                      {[v.district, v.state].filter(Boolean).join(", ")}
                    </p>
                  )}

                  <p className="text-[11px] font-medium text-[#3E8E7E] mt-1.5">
                    Verified · {completedCount}{" "}
                    {completedCount === 1 ? "mission" : "missions"} completed
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#E4EEEA] flex justify-between items-center gap-2">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                      v.availability
                        ? "bg-[#E3EDE8] text-[#1B4332]"
                        : "bg-[#D96B43]/15 text-[#D96B43]"
                    }`}
                  >
                    {v.availability ? "Available" : "Busy"} · {activeCount} active
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(v);
                      }}
                      className="text-xs border border-[#A9CDB8] bg-white hover:bg-[#E4EEEA] text-[#123B36] font-semibold px-3 py-1 rounded-full transition cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAssignTarget(v);
                      }}
                      disabled={!v.availability || Boolean(v.assigned_request_id)}
                      className="text-xs bg-[#123B36] hover:bg-[#3E8E7E] text-white font-semibold disabled:bg-[#EFECE6] disabled:text-[#5C6360] px-3 py-1 rounded-full transition cursor-pointer"
                    >
                      {v.assigned_request_id ? "Assigned" : "Assign"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      </div>

      {/* DETAIL PANEL */}
      {selected && (
        <div
          className="fixed inset-0 z-[1200] bg-[#123B36]/25 backdrop-blur-xs flex justify-end"
          onClick={() => setSelected(null)}
        >
          <aside
            className="h-full w-full max-w-sm bg-[#E4EEEA]/95 backdrop-blur-md border-l border-[#A9CDB8] p-6 shadow-2xl overflow-y-auto flex flex-col justify-between gap-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3E8E7E]">
                  Volunteer Details
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-full bg-white/75 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer"
                  aria-label="Close details"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="bg-white/60 backdrop-blur-xs border border-white/80 rounded-2xl p-5 flex items-center gap-4 shadow-sm">
                <div className="w-14 h-14 rounded-full bg-[#123B36] text-white font-bold text-lg flex items-center justify-center shrink-0 border-2 border-white shadow">
                  {(selected.name || "V")
                    .split(" ")
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join("")}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-fraunces font-bold text-[#123B36] truncate">
                    {selected.name || selected.email}
                  </h3>
                  <p className="text-xs font-medium text-[#3E615B] truncate">
                    {selected.role || "Volunteer"}
                  </p>
                  <span
                    className={`inline-block mt-1.5 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                      selected.availability && !selected.assigned_request_id
                        ? "bg-[#3E8E7E]/15 text-[#123B36] border-[#A9CDB8]"
                        : "bg-red-50 text-red-700 border-red-200"
                    }`}
                  >
                    {selected.availability && !selected.assigned_request_id
                      ? "Available"
                      : selected.assigned_request_id
                      ? `Assigned (#${selected.assigned_request_id})`
                      : "Busy"}
                  </span>
                </div>
              </div>

              <div className="bg-white/60 backdrop-blur-xs border border-white/80 rounded-2xl p-4 space-y-2.5 text-sm text-[#3E615B] shadow-sm">
                <p className="flex items-center gap-2.5">
                  <MapPin size={15} className="text-[#3E8E7E] shrink-0" />
                  <span>
                    {[selected.district, selected.state].filter(Boolean).join(", ") || "N/A"}
                  </span>
                </p>
                {selected.phone && (
                  <p className="flex items-center gap-2.5">
                    <Phone size={15} className="text-[#3E8E7E] shrink-0" />
                    <span>{selected.phone}</span>
                  </p>
                )}
                {selected.email && (
                  <p className="flex items-center gap-2.5">
                    <Mail size={15} className="text-[#3E8E7E] shrink-0" />
                    <span className="break-all">{selected.email}</span>
                  </p>
                )}
                {selected.transport && (
                  <p className="flex items-center gap-2.5">
                    <Car size={15} className="text-[#3E8E7E] shrink-0" />
                    <span>{selected.transport}</span>
                  </p>
                )}
                <p className="flex items-center gap-2.5">
                  <ShieldCheck size={15} className="text-[#3E8E7E] shrink-0" />
                  <span>
                    <strong className="text-[#123B36]">
                      {selected.completed_tasks ?? 0}
                    </strong>{" "}
                    completed •{" "}
                    <strong className="text-[#123B36]">
                      {selected.active_tasks ?? 0}
                    </strong>{" "}
                    active
                  </span>
                </p>
              </div>

              <div className="bg-white/60 backdrop-blur-xs border border-white/80 rounded-2xl p-4 space-y-2.5 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B]">
                  Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(selected.skills || "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((skill, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-white/85 border border-[#A9CDB8] px-3 py-1 text-xs font-semibold text-[#123B36]"
                      >
                        {skill}
                      </span>
                    ))}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#A9CDB8]/60">
              <button
                type="button"
                onClick={() => setAssignTarget(selected)}
                disabled={!selected.availability || Boolean(selected.assigned_request_id)}
                className="w-full bg-[#123B36] hover:bg-[#3E8E7E] text-white disabled:bg-white/60 disabled:text-[#3E615B]/60 disabled:border disabled:border-[#A9CDB8] py-2.5 rounded-full text-sm font-semibold transition cursor-pointer"
              >
                Assign to Mission
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate(`/volunteer-profile/${selected.id}`, {
                    state: { fromNgo: true },
                  })
                }
                className="w-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] py-2.5 rounded-full text-sm font-semibold transition cursor-pointer"
              >
                View Full Profile
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ASSIGN MODAL */}
      {assignTarget && (
        <div className="fixed inset-0 bg-[#1C1F1E]/30 backdrop-blur-xs flex items-center justify-center p-4 z-[1200]">
          <form
            onSubmit={handleAssignSubmit}
            className="bg-[#FFFFFF] border border-[#A9CDB8] rounded-3xl p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <div>
              <h3 className="text-lg font-bold text-[#123B36]">
                Assign {assignTarget.name} to Mission
              </h3>
              {rankedMissions.length > 0 && (
                <p className="text-xs text-[#3E8E7E] mt-0.5">
                  Sorted by skill, location, distance &amp; experience match
                </p>
              )}
            </div>
            {(rankedMissions.length > 0 ? rankedMissions : requests).length === 0 ? (
              <p className="text-sm text-[#5C6360]">
                No pending or active missions available.
              </p>
            ) : (
              <select
                value={selectedRequestId}
                onChange={(e) => setSelectedRequestId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-sm text-[#1C1F1E] focus:border-[#123B36] focus:ring-2 focus:ring-[#123B36]/15"
              >
                {(rankedMissions.length > 0 ? rankedMissions : requests).map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.id} — {r.title} ({r.urgency})
                    {typeof r.recommendation_score === "number"
                      ? ` • Score ${r.recommendation_score}`
                      : ""}
                    {typeof r.distance_km === "number"
                      ? ` • ${r.distance_km} km`
                      : ""}
                  </option>
                ))}
              </select>
            )}
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-4 py-2 bg-[#EFECE6] border border-[#DCD8D0] rounded-full text-sm font-medium text-[#1C1F1E] cursor-pointer"
              >
                Cancel
              </button>
              {(rankedMissions.length > 0 ? rankedMissions : requests).length > 0 && (
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#123B36] hover:bg-[#3E8E7E] text-white rounded-full text-sm font-semibold cursor-pointer"
                >
                  Confirm Assign
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default Volunteer;
