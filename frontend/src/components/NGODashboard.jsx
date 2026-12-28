import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "../utils/leafletSetup";
import {
  ArrowDownNarrowWide,
  ArrowLeftRight,
  ArrowUpWideNarrow,
  LayoutDashboard,
  Map,
  MapPin,
  Search,
  Plus,
  LogOut,
  X,
  Camera,
  Users,
  Building2,
  CheckCircle2,
  Trash2,
  User,
} from "lucide-react";

import {
  getRequests,
  createRequest,
  uploadRequestImage,
  getMediaUrl,
  deleteRequest,
  matchVolunteers,
  assignVolunteer,
  markFulfilled,
  getFieldReports,
  getVolunteers,
  getResources,
  createResource,
  updateResource,
  getResourceRecommendations,
  allocateResource,
  deleteResource,
  getStoredNgo,
  subscribeToEvents,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import { fuzzyIncludes, fuzzyScore } from "../utils/fuzzySearch";
import NGOHeader from "./NGOHeader";

const MISSION_CATEGORIES = [
  "Disaster Relief",
  "Food Distribution",
  "Medical Camp",
  "Water & Sanitation",
  "Shelter Setup",
  "Search & Rescue",
  "Logistics",
  "Education",
];

const SKILL_TAXONOMY = [
  "Medical Aid",
  "First Aid",
  "Emergency Triage",
  "Search & Rescue",
  "Flood Rescue",
  "Food Distribution",
  "Water Purification",
  "Shelter Setup",
  "Logistics",
  "Transport",
  "Supply Chain",
  "Counseling",
];

const TRANSPORT_OPTIONS = [
  "Any / Public Transit Accessible",
  "Own 2-Wheeler (Bike)",
  "Own 4-Wheeler (Car)",
  "NGO Provides Transport",
  "Heavy Lifting / Van Required",
];

function LocationPickerMarker({ position, onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return position ? <Marker position={position} /> : null;
}

function RoundedDropdown({ value, options, onChange, placeholder = "" }) {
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
        className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm text-[#123B36] flex items-center justify-between gap-2 outline-none focus:border-[#123B36] cursor-pointer"
      >
        <span className={`truncate ${activeOption ? "text-[#123B36]" : "text-[#3E615B]/60"}`}>
          {activeOption?.label || placeholder}
        </span>
        <span className={`text-[10px] transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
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

const NGODashboard = () => {
  const navigate = useNavigate();
  const { showToast, confirmAction } = useToast();
  const storedNgo = getStoredNgo();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [missionStep, setMissionStep] = useState(1);
  const [missionImageFile, setMissionImageFile] = useState(null);
  const [missionImagePreview, setMissionImagePreview] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      showToast("Camera access denied or unavailable on this device", "error");
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `location-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        setMissionImageFile(file);
        setMissionImagePreview(URL.createObjectURL(blob));
        stopCamera();
      },
      "image/jpeg",
      0.85
    );
  };
  const [missions, setMissions] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [resources, setResources] = useState([]);
  const [resourceForm, setResourceForm] = useState({
    name: "",
    category: "",
    quantity: "",
    unit: "",
    storage_hub: "",
    low_stock_threshold: "",
    batch_code: "",
    expiry_date: "",
  });
  const [allocQty, setAllocQty] = useState({});
  const [dispatchModal, setDispatchModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  const [allocationResult, setAllocationResult] = useState(null);
  const [allocationConfirm, setAllocationConfirm] = useState(null);
  const [swappingIndex, setSwappingIndex] = useState(null);
  const [swapSearch, setSwapSearch] = useState("");
  const [swapSearchOpen, setSwapSearchOpen] = useState(false);
  const [swapSortBy, setSwapSortBy] = useState("");
  const [swapSortDir, setSwapSortDir] = useState("desc");
  const [swapSortOpen, setSwapSortOpen] = useState(false);
  const swapSearchRef = useRef(null);
  const swapSortRef = useRef(null);
  const [confirmingAllocation, setConfirmingAllocation] = useState(false);

  useEffect(() => {
    const close = (e) => {
      if (swapSearchRef.current && !swapSearchRef.current.contains(e.target)) {
        setSwapSearchOpen(false);
      }
      if (swapSortRef.current && !swapSortRef.current.contains(e.target)) {
        setSwapSortOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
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
  const [matchPreview, setMatchPreview] = useState(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    mission_category: "Disaster Relief",
    required_skills: "",
    volunteers_required: "",
    urgency: "",
    district: "",
    state: "",
    address: "",
    contact_name: "",
    contact_phone: "",
    is_immediate: true,
    start_datetime: "",
    estimated_duration: "",
    transport_requirement: "Any / Public Transit Accessible",
    equipment_needed: "",
    safety_notes: "",
    latitude: null,
    longitude: null,
  });

  const fetchDashboardPayload = async () => {
    const activeNgoId = getStoredNgo()?.id;
    const [reqData, reportData, volData, resData] = await Promise.allSettled([
      activeNgoId != null ? getRequests(activeNgoId) : Promise.resolve([]),
      getFieldReports(),
      getVolunteers(),
      getResources(),
    ]);
    const rawMissions =
      reqData.status === "fulfilled"
        ? Array.isArray(reqData.value?.data || reqData.value)
          ? reqData.value?.data || reqData.value
          : []
        : null;
    const ownMissions =
      rawMissions === null
        ? null
        : activeNgoId != null
        ? rawMissions.filter((m) => Number(m.ngo_id) === Number(activeNgoId))
        : [];

    return {
      missions: ownMissions,
      reports:
        reportData.status === "fulfilled"
          ? Array.isArray(reportData.value)
            ? reportData.value
            : []
          : null,
      volunteers:
        volData.status === "fulfilled"
          ? Array.isArray(volData.value?.data)
            ? volData.value.data
            : Array.isArray(volData.value)
            ? volData.value
            : []
          : null,
      resources:
        resData.status === "fulfilled" && Array.isArray(resData.value)
          ? resData.value
          : null,
    };
  };

  const loadDashboardData = useCallback(async () => {
    try {
      const {
        missions: nextMissions,
        volunteers: nextVolunteers,
        resources: nextResources,
      } = await fetchDashboardPayload();
      if (nextMissions !== null) setMissions(nextMissions);
      if (nextVolunteers !== null) setVolunteers(nextVolunteers);
      if (nextResources !== null) setResources(nextResources);
    } catch (error) {
      console.log("Fetch dashboard data failed:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const sync = () => {
      fetchDashboardPayload()
        .then(({ missions: nextMissions, volunteers: nextVolunteers, resources: nextResources }) => {
          if (!active) return;
          if (nextMissions !== null) setMissions(nextMissions);
          if (nextVolunteers !== null) setVolunteers(nextVolunteers);
          if (nextResources !== null) setResources(nextResources);
        })
        .catch((error) => {
          console.log("Fetch dashboard data failed:", error);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };

    sync();
    const intervalId = setInterval(sync, 5000);
    const unsubscribe = subscribeToEvents(sync);
    window.addEventListener("focus", sync);

    return () => {
      active = false;
      clearInterval(intervalId);
      unsubscribe();
      window.removeEventListener("focus", sync);
    };
  }, []);

  const handleCreateMission = async (e) => {
    e.preventDefault();
    if (!formData.urgency) {
      showToast("Please select an urgency level.", "error");
      return;
    }

    try {
      let imageUrl = null;
      if (missionImageFile) {
        const uploaded = await uploadRequestImage(missionImageFile);
        imageUrl = uploaded?.image_url || null;
      }

      await createRequest({
        ...formData,
        volunteers_required:
          formData.volunteers_required === "" || formData.volunteers_required === null
            ? null
            : Number(formData.volunteers_required),
        mission_category: formData.mission_category || null,
        district: formData.district || null,
        state: formData.state || null,
        address: formData.address.trim() || null,
        contact_name: formData.contact_name.trim() || null,
        contact_phone: formData.contact_phone.trim() || null,
        start_datetime: formData.is_immediate ? null : formData.start_datetime || null,
        estimated_duration: formData.estimated_duration.trim() || null,
        is_immediate: Boolean(formData.is_immediate),
        transport_requirement: formData.transport_requirement || null,
        equipment_needed: formData.equipment_needed.trim() || null,
        safety_notes: formData.safety_notes.trim() || null,
        latitude: formData.latitude,
        longitude: formData.longitude,
        image_url: imageUrl,
        ngo_id: storedNgo?.id || null,
      });

      await loadDashboardData();

      setFormData({
        title: "",
        description: "",
        mission_category: "Disaster Relief",
        required_skills: "",
        volunteers_required: "",
        urgency: "",
        district: "",
        state: "",
        address: "",
        contact_name: "",
        contact_phone: "",
        is_immediate: true,
        start_datetime: "",
        estimated_duration: "",
        transport_requirement: "Any / Public Transit Accessible",
        equipment_needed: "",
        safety_notes: "",
        latitude: null,
        longitude: null,
      });
      setMissionImageFile(null);
      setMissionImagePreview("");
      setMissionStep(1);
      setIsModalOpen(false);
      showToast("Mission created successfully", "success");
    } catch (error) {
      showToast(error.message || "Mission Creation Failed", "error");
    }
  };

  const handleAllocate = async (mission) => {
    try {
      const matches = await matchVolunteers(mission.id);
      const candidates = (Array.isArray(matches) ? matches : []).filter(
        (c) =>
          c?.volunteer?.availability &&
          c?.volunteer?.assigned_request_id == null &&
          !(Number(c?.volunteer?.active_tasks) > 0)
      );
      if (candidates.length === 0) {
        showToast(
          "No favourable nearby volunteers with matching skills found (within 50 km)",
          "info"
        );
        return;
      }

      const alreadyAssigned = volunteers.filter(
        (v) => Number(v.assigned_request_id) === Number(mission.id)
      ).length;
      const required = Number(mission.volunteers_required) || 1;
      const remainingNeeded = Math.max(0, required - alreadyAssigned);
      if (remainingNeeded === 0) {
        showToast("This mission is already fully staffed", "info");
        return;
      }

      const topCount = Math.min(remainingNeeded, candidates.length);
      setSwappingIndex(null);
      setAllocationConfirm({
        mission,
        selected: candidates.slice(0, topCount),
        allCandidates: candidates,
        required,
        alreadyAssigned,
      });
    } catch (error) {
      showToast(error.message || "Allocation Failed", "error");
    }
  };

  const handleConfirmAllocation = async () => {
    if (!allocationConfirm || allocationConfirm.selected.length === 0) return;
    setConfirmingAllocation(true);
    try {
      const allocated = [];
      for (const item of allocationConfirm.selected) {
        await assignVolunteer(allocationConfirm.mission.id, item.volunteer.id);
        allocated.push({
          id: item.volunteer.id,
          name: item.volunteer.name,
          location: [item.volunteer.district, item.volunteer.state]
            .filter(Boolean)
            .join(", "),
          score: item.score,
          distance_km: item.distance_km,
          matched_skills: item.matched_skills,
          reason: item.reason || "Selected by NGO",
        });
      }
      const title = allocationConfirm.mission.title;
      setAllocationConfirm(null);
      setSwappingIndex(null);
      setAllocationResult({
        requestTitle: title,
        message: `Allocated ${allocated.length} volunteer${allocated.length === 1 ? "" : "s"} successfully.`,
        volunteers: allocated,
      });
      showToast(`Allocated ${allocated.length} volunteer(s)`, "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Allocation Failed", "error");
    } finally {
      setConfirmingAllocation(false);
    }
  };

  const handleSwapVolunteer = (slotIndex, replacementCandidate) => {
    setAllocationConfirm((prev) => {
      if (!prev) return prev;
      const nextSelected = [...prev.selected];
      nextSelected[slotIndex] = replacementCandidate;
      return { ...prev, selected: nextSelected };
    });
    setSwappingIndex(null);
    setSwapSearch("");
  };

  const handleMatchPreview = async (mission) => {
    try {
      const matches = await matchVolunteers(mission.id);
      const matchedList = Array.isArray(matches) ? matches : [];
      const matchedIds = new Set(
        matchedList.map((item) => item?.volunteer?.id).filter(Boolean)
      );

      // Include only idle/available volunteers not already assigned
      const willingExtras = volunteers
        .filter(
          (v) =>
            v.availability &&
            v.assigned_request_id == null &&
            !(Number(v.active_tasks) > 0) &&
            !matchedIds.has(v.id)
        )
        .map((v) => ({
          volunteer: v,
          score: "Willing",
        }));

      setMatchPreview({
        requestId: mission.id,
        requestTitle: mission.title,
        urgency: mission.urgency,
        candidates: [...matchedList, ...willingExtras],
      });
    } catch (error) {
      showToast(error.message || "Matching Failed", "error");
    }
  };

  const handleManualAssign = async (requestId, volunteerId) => {
    try {
      await assignVolunteer(requestId, volunteerId);
      setMatchPreview(null);
      showToast("Volunteer assigned successfully", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Assignment Failed", "error");
    }
  };

  const handleFulfill = async (requestId) => {
    try {
      await markFulfilled(requestId);
      showToast("Mission marked as fulfilled", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Failed to mark fulfilled", "error");
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!resourceForm.category) {
      showToast("Please select a category.", "error");
      return;
    }
    if (!resourceForm.unit) {
      showToast("Please select a unit.", "error");
      return;
    }
    try {
      await createResource({
        ...resourceForm,
        quantity: Number(resourceForm.quantity),
        storage_hub: resourceForm.storage_hub.trim() || null,
        low_stock_threshold:
          resourceForm.low_stock_threshold === ""
            ? null
            : Number(resourceForm.low_stock_threshold),
        batch_code:
          (resourceForm.category === "food" || resourceForm.category === "medicines") &&
          resourceForm.batch_code.trim()
            ? resourceForm.batch_code.trim()
            : null,
        expiry_date:
          (resourceForm.category === "food" || resourceForm.category === "medicines") &&
          resourceForm.expiry_date
            ? resourceForm.expiry_date
            : null,
        ngo_id: storedNgo?.id || null,
      });
      setResourceForm({
        name: "",
        category: "",
        quantity: "",
        unit: "",
        storage_hub: "",
        low_stock_threshold: "",
        batch_code: "",
        expiry_date: "",
      });
      showToast("Supply added to inventory", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Failed to add supply", "error");
    }
  };

  const openDispatchModal = async (resource, mode) => {
    try {
      const data = await getResourceRecommendations(resource.id);
      const recs = Array.isArray(data?.recommendations)
        ? data.recommendations
        : [];
      setDispatchModal({
        mode,
        resource: data?.resource || resource,
        recommendations: recs,
      });
    } catch (error) {
      showToast(error.message || "Failed to score requests", "error");
    }
  };

  const handleConfirmDispatch = async (resourceId, requestId, qty) => {
    try {
      const res = await allocateResource(resourceId, requestId, Number(qty));
      showToast(res?.message || "Supply allocated", "success");
      await loadDashboardData();
      if (res?.resource && dispatchModal) {
        const refreshed = await getResourceRecommendations(resourceId);
        setDispatchModal((prev) =>
          prev
            ? {
                ...prev,
                resource: refreshed?.resource || res.resource,
                recommendations: Array.isArray(refreshed?.recommendations)
                  ? refreshed.recommendations
                  : prev.recommendations,
              }
            : null
        );
      }
    } catch (error) {
      showToast(error.message || "Supply allocation failed", "error");
    }
  };

  const handleDelete = async (requestId) => {
    const confirmed = await confirmAction(
      "This mission request will be permanently removed.",
      "Delete Mission Request"
    );
    if (!confirmed) return;
    try {
      await deleteRequest(requestId);
      showToast("Mission request deleted", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Delete failed", "error");
    }
  };

  const stats = useMemo(
    () => ({
      totalMissions: missions.length,
      emergencies: missions.filter(
        (r) =>
          (r.urgency === "critical" || r.urgency === "high") &&
          r.status !== "completed"
      ).length,
      activeMissions: missions.filter((r) => r.status !== "completed").length,
      willingVolunteers: volunteers.filter((v) => v.availability).length,
      idleVolunteers: volunteers.filter(
        (v) =>
          v.availability &&
          v.assigned_request_id == null &&
          (v.active_tasks || 0) === 0
      ).length,
    }),
    [missions, volunteers]
  );

  const filteredMissions = missions.filter((mission) => {
    const q = searchTerm.trim();
    if (!q) return true;
    return (
      fuzzyIncludes(mission.title, q) ||
      fuzzyIncludes(mission.required_skills, q) ||
      fuzzyIncludes(mission.status, q) ||
      fuzzyIncludes(mission.urgency, q) ||
      fuzzyIncludes(mission.district, q) ||
      fuzzyIncludes(mission.state, q) ||
      fuzzyIncludes(mission.mission_category, q)
    );
  });

  const missionSuggestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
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
      pushItem(m.mission_category, "Category");
      pushItem(m.district, "City");
      pushItem(m.state, "State");
      (m.required_skills || "")
        .split(",")
        .forEach((skill) => pushItem(skill, "Skill"));
    });

    items.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
    return items.slice(0, 8);
  }, [missions, searchTerm]);

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader onLaunchMission={() => setIsModalOpen(true)} />

      {/* MAIN CONTENT */}
      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm sm:text-base text-[#3E615B]">
              Manage community missions, allocate volunteers, and dispatch relief supplies.
            </p>
          </div>

          <div className="relative w-full sm:w-80" ref={searchRef}>
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 z-10 text-[#3E615B]"
            />
            <input
              type="text"
              placeholder="Search missions..."
              value={searchTerm}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setSearchOpen(false);
              }}
              className="w-full bg-white/85 backdrop-blur-xs border border-[#A9CDB8] rounded-full py-2.5 pl-11 pr-4 text-[#123B36] placeholder:text-[#3E615B]/70 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 shadow-[0_6px_18px_rgba(18,59,54,0.06)] transition"
            />
            {searchOpen && missionSuggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.16)] overflow-y-auto max-h-64 py-1">
                {missionSuggestions.map((s) => (
                  <li key={`${s.type}:${s.label}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm(s.label);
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
        </div>

        {/* CONTENT */}
        <div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-5 mb-6">
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E615B]">
                Total Missions
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.totalMissions}
              </p>
            </div>
            <div className="bg-red-50/45 backdrop-blur-xs border border-red-300/80 border-l-4 border-l-red-600 p-5 rounded-2xl shadow-[0_14px_32px_rgba(185,28,28,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(185,28,28,0.2)]">
              <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                High Priority
              </p>
              <p className="text-3xl font-fraunces font-bold text-red-600 mt-1">
                {stats.emergencies}
              </p>
            </div>
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E8E7E]">
                Active Missions
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.activeMissions}
              </p>
            </div>
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E615B]">
                Willing Volunteers
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.willingVolunteers}
              </p>
            </div>
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E8E7E]">
                Idle Volunteers
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.idleVolunteers}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="bg-white/85 border border-[#A9CDB8]/80 rounded-2xl p-6 text-[#3E615B]">
              Loading missions...
            </div>
          ) : filteredMissions.length === 0 ? (
            <div className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-2xl p-6 text-[#3E615B]">
              {searchTerm.trim() ? "No matching missions found." : "No active missions."}
            </div>
          ) : (
            <div className="overflow-x-auto bg-white/50 backdrop-blur-md border border-white/75 rounded-2xl p-4 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] custom-scrollbar">
              <table className="w-full min-w-[1060px] text-left border-collapse">
                <thead>
                  <tr className="text-[#3E615B] text-[11px] uppercase tracking-wider border-b border-[#A9CDB8]/60">
                    <th className="pb-3 pr-3 w-[24%]">Mission &amp; Details</th>
                    <th className="pb-3 px-3 w-[19%]">Location &amp; Contact</th>
                    <th className="pb-3 px-3 w-[14%]">Skills &amp; Team</th>
                    <th className="pb-3 px-3 w-[11%]">Schedule</th>
                    <th className="pb-3 px-3 text-center w-[7%]">Urgency</th>
                    <th className="pb-3 px-3 text-center w-[7%]">Status</th>
                    <th className="pb-3 pl-3 text-right w-[18%]">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMissions.map((m) => {
                    const skillList = (m.required_skills || "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                    <tr key={m.id} className="border-t border-[#A9CDB8]/50 hover:bg-white/40 transition align-top">
                      <td className="py-4 pr-3 max-w-[260px]">
                        <div className="flex items-start gap-3">
                          {m.image_url && (
                            <img
                              src={getMediaUrl(m.image_url)}
                              alt={m.title}
                              className="h-12 w-12 rounded-xl object-cover border border-white/80 shrink-0 shadow-sm"
                            />
                          )}
                          <div className="min-w-0 space-y-1">
                            <p className="font-bold text-[#123B36] leading-snug">{m.title}</p>
                            {m.mission_category && (
                              <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] text-[#123B36]">
                                {m.mission_category}
                              </span>
                            )}
                            {m.description && (
                              <p className="text-xs text-[#3E615B] line-clamp-2">
                                {m.description}
                              </p>
                            )}
                            {m.equipment_needed && (
                              <p className="text-[11px] text-[#3E615B]">
                                <span className="font-semibold text-[#123B36]">Gear:</span> {m.equipment_needed}
                              </p>
                            )}
                            {m.safety_notes && (
                              <p className="text-[11px] text-[#800020]">
                                <span className="font-semibold">Safety:</span> {m.safety_notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-3 text-[#3E615B] text-xs space-y-1 max-w-[220px]">
                        <div className="font-semibold text-[#123B36] leading-snug">
                          {[m.district, m.state].filter(Boolean).join(", ") || "Unspecified"}
                        </div>
                        {m.address && (
                          <div className="text-[11px] text-[#3E615B] leading-snug">{m.address}</div>
                        )}
                        {m.contact_name && (
                          <div className="text-[11px] text-[#123B36] font-medium pt-0.5">
                            {m.contact_name}
                          </div>
                        )}
                        {m.contact_phone && (
                          <div className="text-[11px] text-[#3E615B] whitespace-nowrap">
                            📞 {m.contact_phone}
                          </div>
                        )}
                        {m.transport_requirement && (
                          <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-white/70 border border-[#A9CDB8]/70 text-[#3E615B] mt-0.5">
                            {m.transport_requirement}
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-3 max-w-[180px]">
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          {skillList.length > 0 ? (
                            skillList.map((skill, i) => (
                              <span
                                key={i}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] text-[#123B36] whitespace-nowrap"
                              >
                                {skill}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[#3E615B]">—</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#3E615B] font-medium whitespace-nowrap">
                          Allocated:{" "}
                          <strong className="text-[#123B36]">
                            {
                              volunteers.filter(
                                (v) => v.assigned_request_id === m.id
                              ).length
                            }{" "}
                            / {m.volunteers_required || 1}
                          </strong>
                        </p>
                      </td>
                      <td className="py-4 px-3 text-xs text-[#3E615B] whitespace-nowrap">
                        {m.is_immediate || !m.start_datetime ? (
                          <span className="inline-flex items-center justify-center h-6 text-[10px] font-bold uppercase px-2.5 rounded-full bg-[#800020]/10 text-[#800020] leading-none">
                            Immediate
                          </span>
                        ) : (
                          <div className="font-medium text-[#123B36] h-6 flex items-center">
                            {m.start_datetime.replace("T", " ")}
                          </div>
                        )}
                        {m.estimated_duration && (
                          <div className="text-[11px] text-[#3E615B] mt-1">
                            Est: {m.estimated_duration}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center h-6 uppercase text-[10px] font-bold px-2.5 rounded-full whitespace-nowrap leading-none ${
                            m.urgency === "critical"
                              ? "bg-red-600 text-white"
                              : m.urgency === "high"
                              ? "bg-red-500 text-white"
                              : "bg-[#E4EEEA] text-[#3E615B]"
                          }`}
                        >
                          {m.urgency}
                        </span>
                      </td>
                      <td className="py-4 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center h-6 text-xs font-semibold px-2.5 rounded-full capitalize whitespace-nowrap leading-none ${
                            m.status === "completed"
                              ? "bg-[#E3EDE8] text-[#1B4332]"
                              : m.status === "assigned"
                              ? "bg-[#123B36]/10 text-[#123B36]"
                              : "bg-[#D96B43]/15 text-[#D96B43]"
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-4 pl-3 align-top">
                        <div className="flex items-center justify-end gap-2">
                          {m.status !== "completed" && m.status !== "cancelled" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAllocate(m)}
                                title="Auto-allocate best nearby volunteers with matching skills"
                                className="h-8 bg-[#123B36] hover:bg-[#1B4332] text-white px-3 rounded-lg text-xs font-semibold shadow-sm transition inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                Auto-Allocate
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMatchPreview(m)}
                                className="h-8 bg-[#3E8E7E]/15 hover:bg-[#3E8E7E] text-[#123B36] hover:text-white border border-[#3E8E7E]/60 px-3 rounded-lg text-xs font-semibold shadow-sm transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                              >
                                <Users size={12} />
                                Willing Volunteers
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFulfill(m.id)}
                                className="h-8 bg-[#E3EDE8] hover:bg-[#1B4332] hover:text-white text-[#1B4332] border border-[#A9CDB8]/70 px-3 rounded-lg text-xs font-semibold transition inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                <CheckCircle2 size={12} />
                                Fulfill
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id)}
                            title="Delete mission"
                            className="h-8 w-8 inline-flex items-center justify-center text-[#5C6360] hover:text-[#B84A39] hover:bg-red-50/70 rounded-lg transition cursor-pointer shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* RELIEF SUPPLY INVENTORY */}
          <div className="mt-12 bg-white/30 backdrop-blur-xs border border-white/75 rounded-2xl p-6 shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)]">
            <h3 className="text-xl font-bold text-[#1C1F1E] mb-4">
              Relief Supply Inventory
            </h3>

            <form
              onSubmit={handleAddResource}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6 items-end"
            >
              <div className="sm:col-span-6">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Supply Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Rice, First Aid Kit"
                  required
                  value={resourceForm.name}
                  onChange={(e) =>
                    setResourceForm({ ...resourceForm, name: e.target.value })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#123B36]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Category
                </label>
                <RoundedDropdown
                  value={resourceForm.category}
                  placeholder="Select category"
                  options={[
                    { value: "food", label: "Food" },
                    { value: "medicines", label: "Medicines" },
                    { value: "clothing", label: "Clothing" },
                    { value: "shelter", label: "Shelter" },
                    { value: "essentials", label: "Essentials" },
                  ]}
                  onChange={(category) => {
                    const unitByCategory = {
                      food: "kg",
                      medicines: "boxes",
                      clothing: "people",
                      shelter: "kits",
                      essentials: "units",
                    };
                    setResourceForm({
                      ...resourceForm,
                      category,
                      unit: unitByCategory[category] || "units",
                    });
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Quantity *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="e.g. 50"
                  value={resourceForm.quantity}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      quantity: e.target.value,
                    })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none placeholder:text-[#5C6360]/60 focus:border-[#123B36]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Unit
                </label>
                <RoundedDropdown
                  value={resourceForm.unit}
                  placeholder="Select unit"
                  options={[
                    { value: "kg", label: "kg" },
                    { value: "liters", label: "liters" },
                    { value: "packets", label: "packets" },
                    { value: "boxes", label: "boxes" },
                    { value: "sacks", label: "sacks" },
                    { value: "kits", label: "kits" },
                    { value: "people", label: "people" },
                    { value: "units", label: "units" },
                  ]}
                  onChange={(unit) => setResourceForm({ ...resourceForm, unit })}
                />
              </div>

              <div className={resourceForm.category === "food" || resourceForm.category === "medicines" ? "sm:col-span-3" : "sm:col-span-5"}>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Warehouse / Hub
                </label>
                <input
                  type="text"
                  placeholder="e.g. Delhi Central Hub"
                  value={resourceForm.storage_hub}
                  onChange={(e) =>
                    setResourceForm({ ...resourceForm, storage_hub: e.target.value })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none placeholder:text-[#5C6360]/60 focus:border-[#123B36]"
                />
              </div>

              <div className={resourceForm.category === "food" || resourceForm.category === "medicines" ? "sm:col-span-2" : "sm:col-span-5"}>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                  Low-Stock Alert
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="e.g. 10"
                  value={resourceForm.low_stock_threshold}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      low_stock_threshold: e.target.value,
                    })
                  }
                  className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none placeholder:text-[#5C6360]/60 focus:border-[#123B36]"
                />
              </div>

              {(resourceForm.category === "food" ||
                resourceForm.category === "medicines") && (
                <>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                      Batch #
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. B-2026-A1"
                      value={resourceForm.batch_code}
                      onChange={(e) =>
                        setResourceForm({ ...resourceForm, batch_code: e.target.value })
                      }
                      className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none placeholder:text-[#5C6360]/60 focus:border-[#123B36]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#3E615B] mb-1">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={resourceForm.expiry_date}
                      onChange={(e) =>
                        setResourceForm({ ...resourceForm, expiry_date: e.target.value })
                      }
                      className={`w-full appearance-auto bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#123B36] ${
                        resourceForm.expiry_date ? "text-[#1C1F1E]" : "text-[#5C6360]/60"
                      }`}
                    />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full bg-[#123B36] hover:bg-[#3E8E7E] text-white rounded-full px-4 py-2 text-sm font-semibold transition cursor-pointer"
                >
                  Add Supply
                </button>
              </div>
            </form>

            {resources.length === 0 ? (
              <p className="text-sm text-[#5C6360]">
                No supplies in inventory yet. Add food, medicines, clothing, or shelter kits above.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {resources.map((item) => {
                  const activeMissions = missions.filter(
                    (m) => m.status !== "completed" && m.status !== "cancelled"
                  );
                  return (
                    <div
                      key={item.id}
                      className="bg-white/40 backdrop-blur-xs border border-white/75 rounded-xl p-4 flex flex-col gap-3 shadow-[0_8px_24px_rgba(18,59,54,0.08)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.01] hover:bg-white/55 hover:shadow-[0_14px_28px_rgba(18,59,54,0.16)]"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-[#1C1F1E]">{item.name}</p>
                            {item.batch_code && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#A9CDB8] text-[#123B36]">
                                Batch {item.batch_code}
                              </span>
                            )}
                            {item.expiry_date && (() => {
                              const today = new Date().toISOString().slice(0, 10);
                              const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
                              if (item.expiry_date < today) {
                                return (
                                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                                    Expired ({item.expiry_date})
                                  </span>
                                );
                              }
                              if (item.expiry_date <= soon) {
                                return (
                                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500 text-white">
                                    Exp. Soon ({item.expiry_date})
                                  </span>
                                );
                              }
                              return (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] text-[#123B36]">
                                  Exp. {item.expiry_date}
                                </span>
                              );
                            })()}
                          </div>
                          <p className="text-xs text-[#5C6360] capitalize flex flex-wrap items-center gap-2 mt-1">
                            <span>
                              {item.category} •{" "}
                              <strong className="text-[#123B36]">
                                {item.quantity} {item.unit}
                              </strong>{" "}
                              available
                            </span>
                            {item.storage_hub && (
                              <span className="text-[11px] text-[#3E615B]">
                                • Hub: {item.storage_hub}
                              </span>
                            )}
                            {item.low_stock_threshold != null &&
                              item.quantity <= item.low_stock_threshold && (
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500 text-white">
                                  Low Stock
                                </span>
                              )}
                          </p>
                          <div className="flex items-center gap-1.5 mt-2">
                            <button
                              type="button"
                              onClick={async () => {
                                if (item.quantity <= 0) return;
                                await updateResource(item.id, { quantity: item.quantity - 1 });
                                await loadDashboardData();
                              }}
                              className="h-6 w-6 rounded-full border border-[#A9CDB8] bg-white hover:bg-[#E4EEEA] text-[#123B36] text-xs font-bold flex items-center justify-center cursor-pointer"
                              title="Decrease quantity"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateResource(item.id, { quantity: item.quantity + 1 });
                                await loadDashboardData();
                              }}
                              className="h-6 w-6 rounded-full border border-[#A9CDB8] bg-white hover:bg-[#E4EEEA] text-[#123B36] text-xs font-bold flex items-center justify-center cursor-pointer"
                              title="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteResource(item.id);
                            await loadDashboardData();
                          }}
                          className="text-[#5C6360] hover:text-[#B84A39] p-1"
                          title="Delete supply"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {activeMissions.length > 0 && item.quantity > 0 && (() => {
                        const isExpired =
                          item.expiry_date &&
                          item.expiry_date < new Date().toISOString().slice(0, 10);
                        return (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isExpired}
                              onClick={() => openDispatchModal(item, "manual")}
                              className="flex-1 bg-white border border-[#A9CDB8] hover:border-[#123B36] text-[#123B36] px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Dispatch
                            </button>
                            <button
                              type="button"
                              disabled={isExpired}
                              onClick={() => openDispatchModal(item, "quick")}
                              className="flex-1 bg-[#123B36] hover:bg-[#3E8E7E] text-white px-3 py-1.5 rounded-full text-xs font-semibold transition shadow-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Quick Dispatch
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* CREATE MISSION MODAL */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-[1200]">
            <Motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-[#FFFFFF] border border-[#A9CDB8] p-6 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl"
            >
              <div className="flex justify-between items-center mb-5">
                <div>
                  <h2 className="text-2xl font-fraunces text-[#123B36]">Create Mission</h2>
                  <p className="text-xs text-[#3E615B]">Provide clear details so volunteers and supplies can be matched accurately.</p>
                </div>
                <button
                  onClick={() => {
                    stopCamera();
                    setMissionStep(1);
                    setIsModalOpen(false);
                  }}
                  className="text-[#5C6360] hover:text-[#1C1F1E] cursor-pointer"
                >
                  <X />
                </button>
              </div>

              {/* 2-STEP TAB BAR */}
              <div className="grid grid-cols-2 gap-2 mb-5 bg-[#E4EEEA]/60 p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setMissionStep(1)}
                  className={`py-2 px-3 rounded-full text-xs font-semibold transition cursor-pointer ${
                    missionStep === 1
                      ? "bg-[#123B36] text-white shadow-sm"
                      : "text-[#3E615B] hover:text-[#123B36]"
                  }`}
                >
                  1. Core Details &amp; Schedule
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setMissionStep(2);
                  }}
                  className={`py-2 px-3 rounded-full text-xs font-semibold transition cursor-pointer ${
                    missionStep === 2
                      ? "bg-[#123B36] text-white shadow-sm"
                      : "text-[#3E615B] hover:text-[#123B36]"
                  }`}
                >
                  2. Location &amp; Logistics
                </button>
              </div>

              <form onSubmit={handleCreateMission} className="space-y-4">
                <div className={missionStep === 1 ? "space-y-4" : "hidden"}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Mission Title *
                    </label>
                    <input
                      placeholder="e.g. Yamuna Flood Medical Camp"
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Mission Category
                    </label>
                    <select
                      value={formData.mission_category}
                      onChange={(e) =>
                        setFormData({ ...formData, mission_category: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    >
                      {MISSION_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123B36] mb-1">
                    Description *
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Describe the situation and what needs to be done"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    required
                  />
                </div>

                {/* STANDARDIZED SKILL CHIPS */}
                <div>
                  <label className="block text-xs font-semibold text-[#123B36] mb-1.5">
                    Required Skills * <span className="font-normal text-[#3E615B]">(select one or more)</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {SKILL_TAXONOMY.map((skill) => {
                      const selected = formData.required_skills
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const isActive = selected.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => {
                            const next = isActive
                              ? selected.filter((s) => s !== skill)
                              : [...selected, skill];
                            setFormData({
                              ...formData,
                              required_skills: next.join(", "),
                            });
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            isActive
                              ? "bg-[#123B36] text-white border-[#123B36]"
                              : "bg-[#F8F7F4] text-[#3E615B] border-[#DCD8D0] hover:border-[#123B36]"
                          }`}
                        >
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* URGENCY & VOLUNTEERS NEEDED */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Urgency Level *
                    </label>
                    <RoundedDropdown
                      value={formData.urgency}
                      placeholder="Select urgency level"
                      options={[
                        { value: "low", label: "Low Urgency" },
                        { value: "medium", label: "Medium Urgency" },
                        { value: "high", label: "High Urgency" },
                        { value: "critical", label: "Critical Urgency" },
                      ]}
                      onChange={(val) =>
                        setFormData({ ...formData, urgency: val })
                      }
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Volunteers Needed{" "}
                      {formData.urgency === "low" || formData.urgency === "medium" ? "*" : ""}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required={
                        formData.urgency === "low" || formData.urgency === "medium"
                      }
                      placeholder="e.g. 5"
                      value={formData.volunteers_required}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          volunteers_required:
                            e.target.value === "" ? "" : Number(e.target.value),
                        })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                </div>

                {/* SCHEDULE */}
                <div className="bg-[#E4EEEA]/40 border border-[#A9CDB8]/60 rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#123B36]">
                      Mission Schedule
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#800020] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.is_immediate}
                        onChange={(e) =>
                          setFormData({ ...formData, is_immediate: e.target.checked })
                        }
                        className="accent-[#800020]"
                      />
                      Immediate / ASAP
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {!formData.is_immediate && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#3E615B] mb-1">
                          Start Date &amp; Time
                        </label>
                        <input
                          type="datetime-local"
                          value={formData.start_datetime}
                          onChange={(e) =>
                            setFormData({ ...formData, start_datetime: e.target.value })
                          }
                          className="w-full p-2 bg-white border border-[#DCD8D0] rounded-xl outline-none text-xs text-[#1C1F1E]"
                        />
                      </div>
                    )}
                    <div className={formData.is_immediate ? "sm:col-span-2" : ""}>
                      <label className="block text-[11px] font-semibold text-[#3E615B] mb-1">
                        Estimated Duration
                      </label>
                      <input
                        placeholder="e.g. 4 hours, Full day"
                        value={formData.estimated_duration}
                        onChange={(e) =>
                          setFormData({ ...formData, estimated_duration: e.target.value })
                        }
                        className="w-full p-2 bg-white border border-[#DCD8D0] rounded-xl outline-none text-xs text-[#1C1F1E]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setMissionStep(2)}
                    className="bg-[#123B36] hover:bg-[#3E8E7E] text-white px-6 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer"
                  >
                    Next: Location &amp; Logistics →
                  </button>
                </div>
                </div>

                <div className={missionStep === 2 ? "space-y-4" : "hidden"}>
                {/* LOCATION & INTERACTIVE MAP PIN */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      District
                    </label>
                    <input
                      placeholder="e.g. New Delhi"
                      value={formData.district}
                      onChange={(e) =>
                        setFormData({ ...formData, district: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      State
                    </label>
                    <input
                      placeholder="e.g. Delhi"
                      value={formData.state}
                      onChange={(e) =>
                        setFormData({ ...formData, state: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123B36] mb-1">
                    Detailed Location Address
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Landmark, street, area"
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#123B36]">
                      Pin Exact Location on Map
                    </label>
                    {formData.latitude != null && formData.longitude != null && (
                      <span className="text-[11px] font-medium text-[#3E8E7E]">
                        {formData.latitude.toFixed(4)}, {formData.longitude.toFixed(4)}
                      </span>
                    )}
                  </div>
                  <div className="h-40 rounded-xl overflow-hidden border border-[#A9CDB8]">
                    {missionStep === 2 && (
                    <MapContainer
                      center={[
                        formData.latitude ?? 28.6139,
                        formData.longitude ?? 77.209,
                      ]}
                      zoom={11}
                      className="h-full w-full"
                    >
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                      <LocationPickerMarker
                        position={
                          formData.latitude != null && formData.longitude != null
                            ? [formData.latitude, formData.longitude]
                            : null
                        }
                        onPick={(lat, lng) =>
                          setFormData({ ...formData, latitude: lat, longitude: lng })
                        }
                      />
                    </MapContainer>
                    )}
                  </div>
                </div>

                {/* CONTACT PERSON & PHONE */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      On-Site Contact Person
                    </label>
                    <input
                      placeholder="Name / role to ask for"
                      value={formData.contact_name}
                      onChange={(e) =>
                        setFormData({ ...formData, contact_name: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Contact Phone Number
                    </label>
                    <input
                      type="tel"
                      placeholder="Contact Phone Number"
                      value={formData.contact_phone}
                      onChange={(e) =>
                        setFormData({ ...formData, contact_phone: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                </div>

                {/* TRANSPORT & LOGISTICS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Transport Requirement
                    </label>
                    <select
                      value={formData.transport_requirement}
                      onChange={(e) =>
                        setFormData({ ...formData, transport_requirement: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    >
                      {TRANSPORT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123B36] mb-1">
                      Equipment to Bring
                    </label>
                    <input
                      placeholder="e.g. Flashlight, boots, ID proof"
                      value={formData.equipment_needed}
                      onChange={(e) =>
                        setFormData({ ...formData, equipment_needed: e.target.value })
                      }
                      className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#123B36] mb-1">
                    Safety &amp; Ground Notes
                  </label>
                  <input
                    placeholder="e.g. Waterlogged area, night shift, PPE provided"
                    value={formData.safety_notes}
                    onChange={(e) =>
                      setFormData({ ...formData, safety_notes: e.target.value })
                    }
                    className="w-full p-2.5 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-sm text-[#1C1F1E] focus:border-[#123B36]"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#3E615B]">
                    Location Photo (optional, shared with volunteers)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        stopCamera();
                        const file = e.target.files?.[0] || null;
                        setMissionImageFile(file);
                        setMissionImagePreview(file ? URL.createObjectURL(file) : "");
                      }}
                      className="flex-1 min-w-0 text-xs text-[#3E615B] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-[#E4EEEA] file:text-[#123B36] file:font-semibold hover:file:bg-[#A9CDB8]/50 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={cameraOpen ? stopCamera : startCamera}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#A9CDB8] bg-white hover:bg-[#E4EEEA] text-[#123B36] text-xs font-semibold transition cursor-pointer shrink-0"
                    >
                      <Camera size={14} />
                      {cameraOpen ? "Close Camera" : "Take Photo"}
                    </button>
                  </div>

                  {cameraOpen && (
                    <div className="space-y-2">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-44 object-cover rounded-xl border border-[#A9CDB8] bg-black"
                      />
                      <button
                        type="button"
                        onClick={capturePhoto}
                        className="w-full bg-[#123B36] hover:bg-[#3E8E7E] text-white py-2 rounded-full text-xs font-semibold transition cursor-pointer"
                      >
                        Capture Photo
                      </button>
                    </div>
                  )}

                  {missionImagePreview && !cameraOpen && (
                    <div className="relative">
                      <img
                        src={missionImagePreview}
                        alt="Location preview"
                        className="w-full h-36 object-cover rounded-xl border border-[#A9CDB8]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setMissionImageFile(null);
                          setMissionImagePreview("");
                        }}
                        className="absolute top-2 right-2 bg-white/90 hover:bg-red-600 hover:text-white text-[#123B36] rounded-full p-1 shadow-sm transition cursor-pointer"
                        title="Remove photo"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      setMissionStep(1);
                    }}
                    className="px-5 py-2.5 rounded-full border border-[#A9CDB8] text-[#123B36] hover:bg-[#E4EEEA] text-sm font-semibold transition cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-[#123B36] hover:bg-[#3E8E7E] text-white py-2.5 rounded-full text-sm font-semibold transition cursor-pointer"
                  >
                    Create Mission
                  </button>
                </div>
                </div>
              </form>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRM VOLUNTEER ALLOCATION MODAL */}
      <AnimatePresence>
        {allocationConfirm && (
          <div
            className="fixed inset-0 flex items-center justify-center bg-[#123B36]/40 backdrop-blur-xs p-4 z-[1250]"
            onClick={() => {
              if (!confirmingAllocation) {
                setAllocationConfirm(null);
                setSwappingIndex(null);
              }
            }}
          >
            <Motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#F4F8F6]/95 backdrop-blur-md border border-white/90 rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-[0_24px_64px_rgba(18,59,54,0.28)] overflow-hidden"
            >
              {/* Header */}
              <div className="px-6 py-5 border-b border-[#A9CDB8]/60 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-fraunces font-bold text-[#123B36]">
                    Confirm Volunteer Allocation
                  </h3>
                  <p className="text-xs text-[#3E615B] mt-1">
                    Recommended for{" "}
                    <span className="font-semibold text-[#123B36]">
                      &ldquo;{allocationConfirm.mission.title}&rdquo;
                    </span>{" "}
                    • {allocationConfirm.selected.length} favourable match
                    {allocationConfirm.selected.length === 1 ? "" : "es"} within
                    50 km ({allocationConfirm.alreadyAssigned}/
                    {allocationConfirm.required} already allocated)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAllocationConfirm(null);
                    setSwappingIndex(null);
                  }}
                  aria-label="Close confirmation"
                  className="p-2 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Volunteer Cards */}
              <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {allocationConfirm.selected.map((item, idx) => {
                  const v = item.volunteer;
                  const skills = (v.skills || "")
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const selectedIds = new Set(
                    allocationConfirm.selected.map((s) => s.volunteer.id)
                  );
                  const alternatives = allocationConfirm.allCandidates.filter(
                    (c) => !selectedIds.has(c.volunteer.id)
                  );

                  return (
                    <div
                      key={`${idx}-${v.id}`}
                      className="bg-white/80 border border-[#A9CDB8]/80 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-[0_6px_18px_rgba(18,59,54,0.06)]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-[#123B36] truncate">
                              {v.name}
                            </h4>
                            <p className="text-[11px] text-[#3E615B] flex items-center gap-1 mt-0.5 truncate">
                              <MapPin size={11} className="text-[#3E8E7E] shrink-0" />
                              <span className="truncate">
                                {[v.district, v.state].filter(Boolean).join(", ") ||
                                  "Location TBD"}
                              </span>
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36]">
                            Score {item.score}
                          </span>
                        </div>

                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {skills.slice(0, 3).map((skill, sIdx) => (
                              <span
                                key={sIdx}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#123B36]"
                              >
                                {skill}
                              </span>
                            ))}
                            {skills.length > 3 && (
                              <span className="text-[10px] px-1.5 py-0.5 text-[#3E615B]">
                                +{skills.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        <p className="text-[11px] text-[#123B36] bg-[#E4EEEA]/70 border border-[#A9CDB8]/50 rounded-xl px-2.5 py-1.5 leading-snug">
                          <span className="font-bold text-[#3E615B]">Why: </span>
                          {item.reason || "Strong availability and mission fit"}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#A9CDB8]/40 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/volunteer-profile/${v.id}`, {
                              state: { fromNgo: true },
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-[11px] font-semibold text-[#123B36] transition cursor-pointer"
                        >
                          <User size={12} />
                          View Profile
                        </button>
                        <button
                          type="button"
                          disabled={alternatives.length === 0}
                          onClick={() => {
                            setSwapSearch("");
                            setSwappingIndex(idx);
                          }}
                          title={
                            alternatives.length === 0
                              ? "No other available volunteers to swap in"
                              : "Swap with another volunteer"
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-[#123B36]/10 hover:bg-[#123B36]/20 disabled:opacity-40 disabled:cursor-not-allowed border border-[#A9CDB8] text-[11px] font-semibold text-[#123B36] transition cursor-pointer"
                        >
                          <ArrowLeftRight size={12} />
                          Change
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-[#A9CDB8]/60 bg-white/60 flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={confirmingAllocation}
                  onClick={() => {
                    setAllocationConfirm(null);
                    setSwappingIndex(null);
                  }}
                  className="px-5 py-2.5 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-sm font-semibold text-[#123B36] transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmingAllocation}
                  onClick={handleConfirmAllocation}
                  className="px-5 py-2.5 rounded-full bg-[#123B36] hover:bg-[#1B4332] text-sm font-semibold text-white transition cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  {confirmingAllocation
                    ? "Allocating..."
                    : `Confirm Allocation (${allocationConfirm.selected.length})`}
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* REPLACE VOLUNTEER POPUP MODAL */}
      <AnimatePresence>
        {allocationConfirm && swappingIndex !== null && (() => {
          const currentSlot = allocationConfirm.selected[swappingIndex];
          const selectedIds = new Set(
            allocationConfirm.selected.map((s) => s.volunteer.id)
          );
          const q = swapSearch.trim().toLowerCase();
          const pool = allocationConfirm.allCandidates.filter(
            (c) => !selectedIds.has(c.volunteer.id)
          );

          const available = pool.filter((c) => {
            if (!q) return true;
            const v = c.volunteer;
            const fields = [v.name, v.district, v.state, v.skills];
            return fields.some(
              (f) => f && (f.toLowerCase().includes(q) || fuzzyIncludes(f, q))
            );
          });

          available.sort((a, b) => {
            let cmp = 0;
            if (swapSortBy === "distance") {
              const da = a.distance_km != null ? Number(a.distance_km) : Infinity;
              const db = b.distance_km != null ? Number(b.distance_km) : Infinity;
              cmp = da - db;
            } else if (swapSortBy === "skills") {
              cmp = (Number(a.matched_skills) || 0) - (Number(b.matched_skills) || 0);
            } else if (swapSortBy === "name") {
              cmp = (a.volunteer.name || "").localeCompare(b.volunteer.name || "");
            } else {
              cmp = (Number(a.score) || 0) - (Number(b.score) || 0);
            }
            return swapSortDir === "desc" ? -cmp : cmp;
          });

          const swapSuggestions = (() => {
            if (!q) return [];
            const seen = new Set();
            const items = [];
            const pushItem = (label, type) => {
              const cleaned = (label || "").trim();
              if (!cleaned) return;
              const key = `${type}:${cleaned.toLowerCase()}`;
              if (seen.has(key)) return;
              const s = fuzzyScore(cleaned, q);
              if (s === null) return;
              seen.add(key);
              items.push({ label: cleaned, type, score: s });
            };
            pool.forEach((c) => {
              const v = c.volunteer;
              pushItem(v.name, "Name");
              pushItem(v.district, "City");
              pushItem(v.state, "State");
              (v.skills || "")
                .split(",")
                .forEach((sk) => pushItem(sk, "Skill"));
            });
            items.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
            return items.slice(0, 7);
          })();

          return (
            <div
              className="fixed inset-0 flex items-center justify-center bg-[#123B36]/50 backdrop-blur-xs p-4 z-[1300]"
              onClick={() => {
                setSwappingIndex(null);
                setSwapSearch("");
              }}
            >
              <Motion.div
                initial={{ scale: 0.96, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-[#F4F8F6]/98 backdrop-blur-md border border-white/90 rounded-3xl w-full max-w-2xl max-h-[82vh] flex flex-col shadow-[0_28px_72px_rgba(18,59,54,0.34)] overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#A9CDB8]/60 flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-fraunces font-bold text-[#123B36]">
                      Select Replacement Volunteer
                    </h3>
                    <p className="text-xs text-[#3E615B] mt-0.5">
                      Replacing{" "}
                      <span className="font-semibold text-[#123B36]">
                        {currentSlot?.volunteer?.name}
                      </span>{" "}
                      • {available.length} available
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSwappingIndex(null);
                      setSwapSearch("");
                    }}
                    aria-label="Close replacement picker"
                    className="p-2 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="px-6 pt-4 pb-2 flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]" ref={swapSearchRef}>
                    <Search
                      size={14}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#3E615B] z-10"
                    />
                    <input
                      type="text"
                      value={swapSearch}
                      onFocus={() => setSwapSearchOpen(true)}
                      onChange={(e) => {
                        setSwapSearch(e.target.value);
                        setSwapSearchOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setSwapSearchOpen(false);
                      }}
                      placeholder="Search by name, city, or skill..."
                      className="w-full pl-9 pr-4 py-2 rounded-full bg-white border border-[#A9CDB8] text-xs text-[#123B36] placeholder-[#3E615B]/70 focus:outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition"
                    />
                    {swapSearchOpen && swapSuggestions.length > 0 && (
                      <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.18)] overflow-y-auto max-h-56 py-1">
                        {swapSuggestions.map((s) => (
                          <li key={`${s.type}:${s.label}`}>
                            <button
                              type="button"
                              onClick={() => {
                                setSwapSearch(s.label);
                                setSwapSearchOpen(false);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs text-[#123B36] hover:bg-[#E4EEEA]/80 flex items-center justify-between gap-2 transition cursor-pointer"
                            >
                              <span className="truncate">{s.label}</span>
                              <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#3E615B]">
                                {s.type}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative" ref={swapSortRef}>
                      <button
                        type="button"
                        onClick={() => setSwapSortOpen((o) => !o)}
                        className="w-[152px] px-4 py-2 rounded-full bg-white border border-[#A9CDB8] text-xs font-medium text-[#123B36] flex items-center justify-between gap-2.5 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition cursor-pointer"
                      >
                        <span className="truncate">
                          {swapSortBy === "score"
                            ? "Score"
                            : swapSortBy === "distance"
                            ? "Distance"
                            : swapSortBy === "skills"
                            ? "Skill Match"
                            : swapSortBy === "name"
                            ? "Name"
                            : "Sort by"}
                        </span>
                        <span
                          className={`text-[9px] transition-transform shrink-0 ${
                            swapSortOpen ? "rotate-180" : ""
                          }`}
                        >
                          ▼
                        </span>
                      </button>

                      {swapSortOpen && (
                        <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md border border-[#A9CDB8] rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.18)] overflow-hidden py-1">
                          {[
                            { value: "score", label: "Score", defaultDir: "desc" },
                            { value: "distance", label: "Distance", defaultDir: "asc" },
                            { value: "skills", label: "Skill Match", defaultDir: "desc" },
                            { value: "name", label: "Name", defaultDir: "asc" },
                          ].map((opt) => {
                            const isSelected = swapSortBy === opt.value;
                            return (
                              <li key={opt.value}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setSwapSortDir((d) =>
                                        d === "asc" ? "desc" : "asc"
                                      );
                                    } else {
                                      setSwapSortBy(opt.value);
                                      setSwapSortDir(opt.defaultDir);
                                    }
                                  }}
                                  className={`w-full px-3.5 py-2 text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                                    isSelected
                                      ? "bg-[#E4EEEA] text-[#123B36] font-semibold"
                                      : "text-[#3E615B] hover:bg-[#E4EEEA]/60"
                                  }`}
                                >
                                  <span className="whitespace-nowrap">{opt.label}</span>
                                  {isSelected && (
                                    <span className="shrink-0 text-[#123B36]">
                                      {swapSortDir === "desc" ? (
                                        <ArrowUpWideNarrow size={14} />
                                      ) : (
                                        <ArrowDownNarrowWide size={14} />
                                      )}
                                    </span>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSwapSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                      title={
                        swapSortDir === "asc"
                          ? "Order: Top to Bottom (click to reverse)"
                          : "Order: Bottom to Top (click to reverse)"
                      }
                      className="p-2 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
                    >
                      {swapSortDir === "asc" ? (
                        <ArrowDownNarrowWide size={14} />
                      ) : (
                        <ArrowUpWideNarrow size={14} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-6 pt-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {available.length === 0 ? (
                    <p className="sm:col-span-2 text-xs text-[#3E615B] text-center py-6">
                      No other available volunteers match your search.
                    </p>
                  ) : (
                    available.map((alt) => {
                      const v = alt.volunteer;
                      const altSkills = (v.skills || "")
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      return (
                        <div
                          key={v.id}
                          className="bg-white border border-[#A9CDB8]/80 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 shadow-sm"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-sm font-bold text-[#123B36] truncate">
                                  {v.name}
                                </h4>
                                <p className="text-[11px] text-[#3E615B] flex items-center gap-1 truncate">
                                  <MapPin size={11} className="text-[#3E8E7E] shrink-0" />
                                  <span className="truncate">
                                    {[v.district, v.state]
                                      .filter(Boolean)
                                      .join(", ") || "TBD"}
                                  </span>
                                </p>
                              </div>
                              <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36]">
                                Score {alt.score}
                              </span>
                            </div>

                            {altSkills.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {altSkills.slice(0, 3).map((sk, idx2) => (
                                  <span
                                    key={idx2}
                                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8]/70 text-[#123B36]"
                                  >
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            )}

                            {alt.reason && (
                              <p className="text-[10px] text-[#3E615B] leading-snug">
                                <span className="font-bold text-[#123B36]">Why: </span>
                                {alt.reason}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-[#A9CDB8]/40">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/volunteer-profile/${v.id}`, {
                                  state: { fromNgo: true },
                                })
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-[11px] font-semibold text-[#123B36] transition cursor-pointer"
                            >
                              <User size={11} />
                              View Profile
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSwapVolunteer(swappingIndex, alt)
                              }
                              className="flex-1 px-2.5 py-1.5 rounded-full bg-[#123B36] hover:bg-[#3E8E7E] text-[11px] font-semibold text-white transition cursor-pointer"
                            >
                              Select
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ALLOCATION RESULT MODAL */}
      <AnimatePresence>
        {allocationResult && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-[1200]">
            <Motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl w-full max-w-lg space-y-4 shadow-xl"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-[#1B4332]">
                  Allocation: {allocationResult.requestTitle}
                </h3>
                <button onClick={() => setAllocationResult(null)} className="text-[#5C6360] hover:text-[#1C1F1E]">
                  <X size={18} />
                </button>
              </div>
              <p className="text-sm text-[#1C1F1E]">
                {allocationResult.message}
              </p>
              {allocationResult.volunteers.length === 0 ? (
                <p className="text-xs text-[#5C6360]">
                  No matching available volunteers found.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                  {allocationResult.volunteers.map((v) => (
                    <div
                      key={v.id}
                      className="bg-[#F8F7F4] border border-[#DCD8D0] p-3 rounded-xl text-xs space-y-1"
                    >
                      <div className="flex justify-between font-bold text-[#1C1F1E]">
                        <span>{v.name}</span>
                        <span className="text-[#1B4332]">Score: {v.score}</span>
                      </div>
                      <p className="text-[#5C6360]">
                        {v.location} • Distance: {v.distance_km} km • Skills:{" "}
                        {v.matched_skills}
                      </p>
                      <p className="text-[#1B4332] font-semibold">Reason: {v.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MATCH PREVIEW MODAL */}
      <AnimatePresence>
        {matchPreview && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-[1200]">
            <Motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl w-full max-w-lg space-y-4 shadow-xl"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-[#1C1F1E]">
                  Willing & Matched Volunteers: {matchPreview.requestTitle}
                </h3>
                <button onClick={() => setMatchPreview(null)} className="text-[#5C6360] hover:text-[#1C1F1E]">
                  <X size={18} />
                </button>
              </div>
              {matchPreview.candidates.length === 0 ? (
                <p className="text-xs text-[#5C6360]">
                  No matching volunteers found.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                  {matchPreview.candidates.map((item) => (
                    <div
                      key={item.volunteer.id}
                      className="bg-[#F8F7F4] border border-[#DCD8D0] p-3 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1C1F1E]">
                          {item.volunteer.name}
                        </p>
                        <p className="text-[#5C6360]">
                          Skills: {item.volunteer.skills} • Score: {item.score}
                        </p>
                      </div>
                      {item.volunteer.availability &&
                      !item.volunteer.assigned_request_id ? (
                        <button
                          onClick={() =>
                            handleManualAssign(
                              matchPreview.requestId,
                              item.volunteer.id
                            )
                          }
                          className="bg-[#1B4332] hover:bg-[#122E22] text-white px-3 py-1.5 rounded-lg font-semibold"
                        >
                          Assign
                        </button>
                      ) : (
                        <span className="text-[#5C6360]">Busy</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DISPATCH / QUICK DISPATCH MODAL */}
      <AnimatePresence>
        {dispatchModal && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#123B36]/35 backdrop-blur-xs p-4 z-[1200]">
            <Motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-[#A9CDB8] p-6 rounded-3xl w-full max-w-2xl shadow-xl space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-fraunces text-[#123B36]">
                    {dispatchModal.mode === "quick"
                      ? "Quick Dispatch Recommendations"
                      : "Dispatch Supply to Missions"}
                  </h3>
                  <p className="text-xs text-[#3E615B] mt-0.5">
                    <span className="font-semibold text-[#123B36]">
                      {dispatchModal.resource.name}
                    </span>{" "}
                    ({dispatchModal.resource.category}) •{" "}
                    <span className="font-semibold text-[#123B36]">
                      {dispatchModal.resource.quantity}{" "}
                      {dispatchModal.resource.unit}
                    </span>{" "}
                    available — sorted by requirement &amp; name match score
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDispatchModal(null)}
                  className="text-[#3E615B] hover:text-[#123B36] cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {dispatchModal.recommendations.length === 0 ? (
                <p className="text-sm text-[#3E615B] py-4">
                  No active missions available for dispatch.
                </p>
              ) : (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {(dispatchModal.mode === "quick"
                    ? dispatchModal.recommendations.slice(0, 3)
                    : dispatchModal.recommendations
                  ).map((rec, idx) => {
                    const qtyKey = `${dispatchModal.resource.id}-${rec.request_id}`;
                    const defaultQty = Math.min(
                      10,
                      dispatchModal.resource.quantity || 0
                    );
                    const qtyVal = allocQty[qtyKey] ?? defaultQty;
                    const isPriority =
                      rec.urgency === "critical" || rec.urgency === "high";
                    const canAllocate =
                      dispatchModal.resource.quantity > 0 && Number(qtyVal) > 0;

                    return (
                      <div
                        key={rec.request_id}
                        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isPriority
                            ? "bg-gradient-to-br from-red-50/80 to-white border-red-200 border-l-4 border-l-red-600"
                            : "bg-[#E4EEEA]/40 border-[#A9CDB8]/70"
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {dispatchModal.mode === "quick" && idx === 0 && (
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#123B36] text-white">
                                Most Needed
                              </span>
                            )}
                            <p className="font-bold text-sm text-[#123B36]">
                              {rec.title}
                            </p>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                isPriority
                                  ? "bg-red-600 text-white"
                                  : "bg-[#A9CDB8]/40 text-[#123B36]"
                              }`}
                            >
                              {rec.urgency}
                            </span>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#A9CDB8] text-[#123B36]">
                              Score {rec.score}
                            </span>
                          </div>
                          <p className="text-xs text-[#3E615B]">
                            Needs: {rec.required_skills}
                            {rec.district || rec.state
                              ? ` • ${[rec.district, rec.state]
                                  .filter(Boolean)
                                  .join(", ")}`
                              : ""}
                          </p>
                          <p className="text-[11px] font-medium text-[#123B36]/85">
                            {rec.reason}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={1}
                            max={dispatchModal.resource.quantity}
                            value={qtyVal}
                            onChange={(e) =>
                              setAllocQty({
                                ...allocQty,
                                [qtyKey]: e.target.value,
                              })
                            }
                            className="w-16 bg-white border border-[#A9CDB8] rounded-full px-2.5 py-1.5 text-xs text-center outline-none"
                          />
                          <button
                            type="button"
                            disabled={!canAllocate}
                            onClick={() =>
                              handleConfirmDispatch(
                                dispatchModal.resource.id,
                                rec.request_id,
                                qtyVal
                              )
                            }
                            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              isPriority
                                ? "bg-red-600 hover:bg-red-700 text-white"
                                : "bg-[#123B36] hover:bg-[#3E8E7E] text-white"
                            }`}
                          >
                            Allocate
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-[#E4EEEA]">
                <button
                  type="button"
                  onClick={() => setDispatchModal(null)}
                  className="px-4 py-2 rounded-full border border-[#A9CDB8] text-[#123B36] hover:bg-[#E4EEEA] text-xs font-semibold transition cursor-pointer"
                >
                  {dispatchModal.mode === "quick" ? "Cancel / Skip" : "Close"}
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NGODashboard;
