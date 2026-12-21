import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Map,
  Search,
  Plus,
  LogOut,
  X,
  Camera,
  Users,
  Building2,
  CheckCircle2,
  Trash2,
} from "lucide-react";

import {
  getRequests,
  createRequest,
  uploadRequestImage,
  getMediaUrl,
  deleteRequest,
  allocateRequest,
  matchVolunteers,
  assignVolunteer,
  markFulfilled,
  getFieldReports,
  getVolunteers,
  getResources,
  createResource,
  getResourceRecommendations,
  allocateResource,
  deleteResource,
  getStoredNgo,
  setStoredNgo,
  subscribeToEvents,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import NGOHeader from "./NGOHeader";

const NGODashboard = () => {
  const navigate = useNavigate();
  const { showToast, confirmAction } = useToast();
  const storedNgo = getStoredNgo();

  const [isModalOpen, setIsModalOpen] = useState(false);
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
  const [fieldReports, setFieldReports] = useState([]);
  const [resourceForm, setResourceForm] = useState({
    name: "",
    category: "food",
    quantity: 50,
    unit: "quantity",
    batch_code: "",
    expiry_date: "",
  });
  const [allocQty, setAllocQty] = useState({});
  const [allocTarget, setAllocTarget] = useState({});
  const [dispatchModal, setDispatchModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [allocationResult, setAllocationResult] = useState(null);
  const [matchPreview, setMatchPreview] = useState(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    required_skills: "",
    volunteers_required: 1,
    urgency: "high",
    district: "",
    state: "",
  });

  const fetchDashboardPayload = async () => {
    const [reqData, reportData, volData, resData] = await Promise.allSettled([
      getRequests(),
      getFieldReports(),
      getVolunteers(),
      getResources(),
    ]);
    return {
      missions:
        reqData.status === "fulfilled"
          ? Array.isArray(reqData.value?.data || reqData.value)
            ? reqData.value?.data || reqData.value
            : []
          : null,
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
        reports,
        volunteers: nextVolunteers,
        resources: nextResources,
      } = await fetchDashboardPayload();
      if (nextMissions !== null) setMissions(nextMissions);
      if (reports !== null) setFieldReports(reports);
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
        .then(({ missions: nextMissions, reports, volunteers: nextVolunteers, resources: nextResources }) => {
          if (!active) return;
          if (nextMissions !== null) setMissions(nextMissions);
          if (reports !== null) setFieldReports(reports);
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
        district: formData.district || null,
        state: formData.state || null,
        image_url: imageUrl,
        ngo_id: storedNgo?.id || null,
      });

      await loadDashboardData();

      setFormData({
        title: "",
        description: "",
        required_skills: "",
        volunteers_required: 1,
        urgency: "high",
        district: "",
        state: "",
      });
      setMissionImageFile(null);
      setMissionImagePreview("");

      setIsModalOpen(false);
      showToast("Mission created successfully", "success");
    } catch (error) {
      showToast(error.message || "Mission Creation Failed", "error");
    }
  };

  const handleAllocate = async (mission) => {
    try {
      const matches = await matchVolunteers(mission.id);
      const candidates = Array.isArray(matches) ? matches : [];
      if (candidates.length === 0) {
        showToast("No suitable volunteers found for this mission", "info");
        return;
      }

      const topCount = Math.min(
        Number(mission.volunteers_required) || 1,
        candidates.length
      );
      const previewNames = candidates
        .slice(0, topCount)
        .map((c) => `${c.volunteer.name} (Score ${c.score})`)
        .join(", ");

      const approved = await confirmAction(
        `Recommended for "${mission.title}": ${previewNames}. Do you approve allocating these volunteers?`,
        "Confirm Volunteer Allocation"
      );
      if (!approved) return;

      const result = await allocateRequest(mission.id);
      setAllocationResult({
        requestTitle: mission.title,
        message: result.message,
        volunteers: result.allocated_volunteers || [],
      });
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Allocation Failed", "error");
    }
  };

  const handleMatchPreview = async (mission) => {
    try {
      const matches = await matchVolunteers(mission.id);
      const matchedList = Array.isArray(matches) ? matches : [];
      const matchedIds = new Set(
        matchedList.map((item) => item?.volunteer?.id).filter(Boolean)
      );

      // Include all willing/available volunteers even if not top-scored by auto-match
      const willingExtras = volunteers
        .filter((v) => v.availability && !matchedIds.has(v.id))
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
    try {
      await createResource({
        ...resourceForm,
        quantity: Number(resourceForm.quantity),
        batch_code: resourceForm.batch_code.trim() || null,
        expiry_date: resourceForm.expiry_date || null,
        ngo_id: storedNgo?.id || null,
      });
      setResourceForm({
        name: "",
        category: "food",
        quantity: 50,
        unit: "quantity",
        batch_code: "",
        expiry_date: "",
      });
      showToast("Supply added to inventory", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Failed to add supply", "error");
    }
  };

  const handleAllocateSupply = async (resourceId) => {
    const activeMissions = missions.filter(
      (m) => m.status !== "completed" && m.status !== "cancelled"
    );
    const requestId = Number(allocTarget[resourceId] || activeMissions[0]?.id);
    const qty = Number(allocQty[resourceId] || 10);
    if (!requestId) {
      showToast("No active mission selected", "error");
      return;
    }
    try {
      const res = await allocateResource(resourceId, requestId, qty);
      showToast(res?.message || "Supply allocated", "success");
      await loadDashboardData();
    } catch (error) {
      showToast(error.message || "Supply allocation failed", "error");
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
    }),
    [missions, volunteers]
  );

  const filteredMissions = missions.filter((mission) => {
    const q = searchTerm.toLowerCase();
    return (
      mission.title?.toLowerCase().includes(q) ||
      mission.required_skills?.toLowerCase().includes(q) ||
      mission.status?.toLowerCase().includes(q) ||
      mission.urgency?.toLowerCase().includes(q) ||
      mission.district?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader onLaunchMission={() => setIsModalOpen(true)} />

      {/* MAIN CONTENT */}
      <main className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-sm sm:text-base text-[#3E615B]">
              Manage community missions, allocate volunteers, and dispatch relief supplies.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3E615B]"
            />
            <input
              type="text"
              placeholder="Search missions..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white/85 backdrop-blur-xs border border-[#A9CDB8] rounded-full py-2.5 pl-11 pr-4 text-[#123B36] placeholder:text-[#3E615B]/70 outline-none focus:border-[#123B36] focus:ring-2 focus:ring-[#123B36]/15 shadow-[0_6px_18px_rgba(18,59,54,0.06)]"
            />
          </div>
        </div>

        {/* CONTENT */}
        <div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-6">
            <div className="bg-white/80 backdrop-blur-xs border border-[#A9CDB8]/80 p-5 rounded-2xl shadow-[0_8px_24px_rgba(18,59,54,0.08)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E615B]">
                Total Missions
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.totalMissions}
              </p>
            </div>
            <div className="bg-gradient-to-br from-red-50/95 to-white/90 backdrop-blur-xs border border-red-300 border-l-4 border-l-red-600 p-5 rounded-2xl shadow-[0_8px_24px_rgba(185,28,28,0.12)]">
              <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                High Priority
              </p>
              <p className="text-3xl font-fraunces font-bold text-red-600 mt-1">
                {stats.emergencies}
              </p>
            </div>
            <div className="bg-white/80 backdrop-blur-xs border border-[#A9CDB8]/80 p-5 rounded-2xl shadow-[0_8px_24px_rgba(18,59,54,0.08)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E8E7E]">
                Active Missions
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.activeMissions}
              </p>
            </div>
            <div className="bg-white/80 backdrop-blur-xs border border-[#A9CDB8]/80 p-5 rounded-2xl shadow-[0_8px_24px_rgba(18,59,54,0.08)]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E615B]">
                Willing Volunteers
              </p>
              <p className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.willingVolunteers}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="bg-white/85 border border-[#A9CDB8]/80 rounded-2xl p-6 text-[#3E615B]">
              Loading missions...
            </div>
          ) : filteredMissions.length === 0 ? (
            <div className="bg-white/85 border border-[#A9CDB8]/80 rounded-2xl p-6 text-[#3E615B]">
              No matching missions found.
            </div>
          ) : (
            <div className="overflow-x-auto bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-4 shadow-sm custom-scrollbar">
              <table className="w-full min-w-[800px] text-left">
                <thead>
                  <tr className="text-[#5C6360] text-sm">
                    <th className="pb-3">Title</th>
                    <th className="pb-3">Location</th>
                    <th className="pb-3">Required Skills</th>
                    <th className="pb-3">Urgency</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredMissions.map((m) => (
                    <tr key={m.id} className="border-t border-[#DCD8D0] hover:bg-[#F8F7F4] transition">
                      <td className="py-4 font-semibold text-[#1C1F1E]">
                        <div className="flex items-center gap-3">
                          {m.image_url && (
                            <img
                              src={getMediaUrl(m.image_url)}
                              alt={m.title}
                              className="h-10 w-10 rounded-lg object-cover border border-[#DCD8D0] shrink-0"
                            />
                          )}
                          <span>{m.title}</span>
                        </div>
                      </td>
                      <td className="text-[#5C6360] text-sm">
                        {[m.district, m.state].filter(Boolean).join(", ") || "Unspecified"}
                      </td>
                      <td className="text-sm text-[#1C1F1E]">{m.required_skills}</td>
                      <td>
                        <span
                          className={`uppercase text-xs font-bold px-2.5 py-0.5 rounded ${
                            m.urgency === "critical" || m.urgency === "high"
                              ? "bg-[#D96B43]/15 text-[#D96B43]"
                              : "bg-[#EFECE6] text-[#5C6360]"
                          }`}
                        >
                          {m.urgency}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded capitalize ${
                            m.status === "completed"
                              ? "bg-[#E3EDE8] text-[#1B4332]"
                              : m.status === "assigned"
                              ? "bg-[#1B4332]/10 text-[#1B4332]"
                              : "bg-[#D96B43]/15 text-[#D96B43]"
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          {m.status !== "completed" && m.status !== "cancelled" && (
                            <>
                              <button
                                onClick={() => handleAllocate(m)}
                                title={
                                  m.urgency === "high" || m.urgency === "critical"
                                    ? "Optional auto-allocation (or assign willing volunteers directly)"
                                    : "Auto-allocate best volunteers"
                                }
                                className="bg-[#1B4332] hover:bg-[#122E22] text-white px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                              >
                                {m.urgency === "high" || m.urgency === "critical"
                                  ? "Auto-Allocate"
                                  : "Allocate"}
                              </button>
                              <button
                                onClick={() => handleMatchPreview(m)}
                                className="bg-[#EFECE6] hover:bg-[#E5E1D8] border border-[#DCD8D0] text-[#1C1F1E] px-3 py-1 rounded-lg text-xs font-medium transition"
                              >
                                Willing Volunteers
                              </button>
                              <button
                                onClick={() => handleFulfill(m.id)}
                                className="bg-[#E3EDE8] hover:bg-[#1B4332] hover:text-white text-[#1B4332] px-3 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                              >
                                <CheckCircle2 size={12} />
                                Fulfill
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleDelete(m.id)}
                            title="Delete mission"
                            className="text-[#5C6360] hover:text-[#B84A39] p-1 rounded transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* RELIEF SUPPLY INVENTORY */}
          <div className="mt-12 bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-6 shadow-sm">
            <h3 className="text-xl font-bold text-[#1C1F1E] mb-4">
              Relief Supply Inventory
            </h3>

            <form
              onSubmit={handleAddResource}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 mb-6"
            >
              <input
                type="text"
                placeholder="Supply name (e.g. Rice, First Aid)"
                required
                value={resourceForm.name}
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, name: e.target.value })
                }
                className="sm:col-span-2 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
              />
              <select
                value={resourceForm.category}
                onChange={(e) => {
                  const category = e.target.value;
                  const unitByCategory = {
                    food: "quantity",
                    medicines: "kits",
                    clothing: "people",
                    shelter: "people",
                    essentials: "units",
                  };
                  setResourceForm({
                    ...resourceForm,
                    category,
                    unit: unitByCategory[category] || "units",
                  });
                }}
                className="bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
              >
                <option value="food">Food</option>
                <option value="medicines">Medicines</option>
                <option value="clothing">Clothing</option>
                <option value="shelter">Shelter</option>
                <option value="essentials">Essentials</option>
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  required
                  placeholder={
                    resourceForm.category === "food"
                      ? "Qty"
                      : resourceForm.category === "medicines"
                      ? "Kits"
                      : resourceForm.category === "clothing" ||
                        resourceForm.category === "shelter"
                      ? "People"
                      : "Units"
                  }
                  value={resourceForm.quantity}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      quantity: e.target.value,
                    })
                  }
                  className="w-24 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
                />
                <span className="text-xs font-semibold text-[#3E615B] whitespace-nowrap">
                  {resourceForm.category === "food"
                    ? "Quantity"
                    : resourceForm.category === "medicines"
                    ? "Kits"
                    : resourceForm.category === "clothing" ||
                      resourceForm.category === "shelter"
                    ? "People"
                    : "Units"}
                </span>
              </div>
              <button
                type="submit"
                className="bg-[#1B4332] hover:bg-[#122E22] text-white rounded-xl px-4 py-2 text-sm font-semibold transition"
              >
                Add Supply
              </button>
              <input
                type="text"
                placeholder="Batch # (optional)"
                value={resourceForm.batch_code}
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, batch_code: e.target.value })
                }
                className="sm:col-span-2 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
              />
              <div className="sm:col-span-3 flex items-center gap-2">
                <label className="text-xs font-semibold text-[#3E615B] whitespace-nowrap">
                  Expiry (optional):
                </label>
                <input
                  type="date"
                  value={resourceForm.expiry_date}
                  onChange={(e) =>
                    setResourceForm({ ...resourceForm, expiry_date: e.target.value })
                  }
                  className="bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
                />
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
                      className="bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-4 flex flex-col gap-3"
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
                          <p className="text-xs text-[#5C6360] capitalize">
                            {item.category} • {item.quantity} {item.unit} available
                          </p>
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

          {/* ACTION PROOF GALLERY */}
          <div className="mt-12">
            <h3 className="text-xl font-bold text-[#1C1F1E] mb-6 flex items-center gap-2">
              <Camera size={20} className="text-[#1B4332]" />
              Action Proof Gallery
            </h3>

            {fieldReports.length === 0 ? (
              <div className="bg-[#EFECE6] border border-[#DCD8D0] rounded-2xl p-6 text-sm text-[#5C6360]">
                No field reports submitted yet. Reports submitted by volunteers
                will appear here with impact verification details.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {fieldReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-5 space-y-2 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#1C1F1E]">
                        {rep.request_title || `Report #${rep.id}`}
                      </span>
                      {rep.proof_verified && (
                        <span className="text-[10px] bg-[#E3EDE8] text-[#1B4332] px-2 py-0.5 rounded font-bold uppercase">
                          Verified
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#D96B43] font-semibold">
                      Beneficiaries Helped: {rep.beneficiaries_helped}
                    </p>
                    {rep.proof_label && (
                      <p className="text-xs text-[#1C1F1E]">{rep.proof_label}</p>
                    )}
                    {rep.notes && (
                      <p className="text-xs text-[#5C6360]">{rep.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* CREATE MISSION MODAL */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-50">
            <Motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl w-full max-w-md shadow-xl"
            >
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-[#1C1F1E]">Create Mission</h2>
                <button
                  onClick={() => {
                    stopCamera();
                    setIsModalOpen(false);
                  }}
                  className="text-[#5C6360] hover:text-[#1C1F1E]"
                >
                  <X />
                </button>
              </div>

              <form onSubmit={handleCreateMission} className="space-y-3">
                <input
                  placeholder="Mission Title"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  required
                />

                <textarea
                  placeholder="Description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  required
                />

                <input
                  placeholder="Required Skills (e.g. medical, rescue)"
                  value={formData.required_skills}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      required_skills: e.target.value,
                    })
                  }
                  className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  required
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    placeholder="District (e.g. Delhi)"
                    value={formData.district}
                    onChange={(e) =>
                      setFormData({ ...formData, district: e.target.value })
                    }
                    className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  />
                  <input
                    placeholder="State (e.g. Delhi)"
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={formData.urgency}
                    onChange={(e) =>
                      setFormData({ ...formData, urgency: e.target.value })
                    }
                    className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                  >
                    <option value="low">Low Urgency</option>
                    <option value="medium">Medium Urgency</option>
                    <option value="high">High Urgency</option>
                    <option value="critical">Critical Urgency</option>
                  </select>

                  <input
                    type="number"
                    min={1}
                    required={
                      formData.urgency === "low" || formData.urgency === "medium"
                    }
                    placeholder={
                      formData.urgency === "critical" || formData.urgency === "high"
                        ? "People Required (optional)"
                        : "People Required *"
                    }
                    value={formData.volunteers_required}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        volunteers_required:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                    className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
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

                <button className="w-full bg-[#1B4332] hover:bg-[#122E22] text-white py-3 rounded-xl font-semibold transition">
                  Create Mission
                </button>
              </form>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ALLOCATION RESULT MODAL */}
      <AnimatePresence>
        {allocationResult && (
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-50">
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
          <div className="fixed inset-0 flex items-center justify-center bg-[#1C1F1E]/30 backdrop-blur-xs p-4 z-50">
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
          <div className="fixed inset-0 flex items-center justify-center bg-[#123B36]/35 backdrop-blur-xs p-4 z-50">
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
