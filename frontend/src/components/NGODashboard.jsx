import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  Sparkles,
} from "lucide-react";

import {
  getRequests,
  createRequest,
  deleteRequest,
  allocateRequest,
  matchVolunteers,
  assignVolunteer,
  markFulfilled,
  getFieldReports,
  getVolunteers,
  getResources,
  createResource,
  allocateResource,
  deleteResource,
  getStoredNgo,
  setStoredNgo,
  subscribeToEvents,
} from "../api/api";
import { useToast } from "../utils/toastContext";

const NGODashboard = () => {
  const navigate = useNavigate();
  const { showToast, confirmAction } = useToast();
  const storedNgo = getStoredNgo();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [missions, setMissions] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [resources, setResources] = useState([]);
  const [fieldReports, setFieldReports] = useState([]);
  const [resourceForm, setResourceForm] = useState({
    name: "",
    category: "food",
    quantity: 50,
    unit: "kits",
  });
  const [allocQty, setAllocQty] = useState({});
  const [allocTarget, setAllocTarget] = useState({});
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
      await createRequest({
        ...formData,
        district: formData.district || null,
        state: formData.state || null,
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

      setIsModalOpen(false);
      showToast("Mission created successfully", "success");
    } catch (error) {
      showToast(error.message || "Mission Creation Failed", "error");
    }
  };

  const handleAllocate = async (mission) => {
    try {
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
        ngo_id: storedNgo?.id || null,
      });
      setResourceForm({ name: "", category: "food", quantity: 50, unit: "kits" });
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
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] overflow-x-hidden flex">
      {/* SIDEBAR */}
      <aside className="w-64 shrink-0 border-r border-[#DCD8D0] bg-[#EFECE6] hidden lg:flex flex-col p-6">
        <div
          onClick={() => navigate("/")}
          className="text-xl font-bold text-[#1C1F1E] mb-10 cursor-pointer"
        >
          IMPACT<span className="text-[#1B4332]">SYNC</span>
        </div>

        <nav className="flex-1 space-y-2">
          <div className="flex items-center space-x-3 text-white bg-[#1B4332] font-semibold p-3 rounded-xl">
            <LayoutDashboard size={20} />
            <span>Operations Hub</span>
          </div>

          <div
            onClick={() => navigate("/impact-map")}
            className="cursor-pointer p-3 flex items-center gap-3 text-[#5C6360] hover:bg-[#E5E1D8] hover:text-[#1C1F1E] rounded-xl transition"
          >
            <Map size={20} />
            <span>Live Need Map</span>
          </div>

          <div
            onClick={() => navigate("/volunteers")}
            className="cursor-pointer p-3 flex items-center gap-3 text-[#5C6360] hover:bg-[#E5E1D8] hover:text-[#1C1F1E] rounded-xl transition"
          >
            <Users size={20} />
            <span>Volunteer Network</span>
          </div>

          <div
            onClick={() => navigate(`/ngo-profile/${storedNgo?.id || 1}`)}
            className="cursor-pointer p-3 flex items-center gap-3 text-[#5C6360] hover:bg-[#E5E1D8] hover:text-[#1C1F1E] rounded-xl transition"
          >
            <Building2 size={20} />
            <span>NGO Profile</span>
          </div>
        </nav>

        <button
          onClick={() => {
            setStoredNgo(null);
            navigate("/");
          }}
          className="text-[#B84A39] p-3 flex items-center gap-2 hover:bg-[#E5E1D8] rounded-xl transition font-semibold"
        >
          <LogOut size={20} />
          <span>Exit</span>
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 bg-[#F8F7F4]">
        {/* HEADER */}
        <header className="border-b border-[#DCD8D0] bg-[#F8F7F4] px-6 py-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="relative w-full md:w-72">
            <Search size={16} className="absolute left-3 top-3 text-[#5C6360]" />

            <input
              type="text"
              placeholder="Search requests..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#FFFFFF] border border-[#DCD8D0] rounded-xl py-2 pl-10 pr-4 text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => navigate("/volunteers")}
              className="lg:hidden bg-[#FFFFFF] hover:bg-[#EFECE6] border border-[#DCD8D0] text-[#1C1F1E] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5"
            >
              <Users size={15} />
              Volunteers
            </button>
            <button
              onClick={() => navigate("/impact-map")}
              className="lg:hidden bg-[#FFFFFF] hover:bg-[#EFECE6] border border-[#DCD8D0] text-[#1C1F1E] px-3 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5"
            >
              <Map size={15} />
              Map
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-[#1B4332] hover:bg-[#122E22] text-white px-4 py-2 rounded-xl flex items-center gap-2 font-semibold transition shadow-sm"
            >
              <Plus size={16} />
              Launch Mission
            </button>
          </div>
        </header>

        {/* CONTENT */}
        <div className="p-6">
          <h1 className="text-3xl font-bold mb-6 text-[#1C1F1E]">Community Missions</h1>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm">
              <p className="text-xs text-[#5C6360]">Total Missions</p>
              <p className="text-2xl font-bold text-[#1C1F1E] mt-1">
                {stats.totalMissions}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm">
              <p className="text-xs text-[#5C6360]">High Priority</p>
              <p className="text-2xl font-bold text-[#D96B43] mt-1">
                {stats.emergencies}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm">
              <p className="text-xs text-[#5C6360]">Active Missions</p>
              <p className="text-2xl font-bold text-[#1B4332] mt-1">
                {stats.activeMissions}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm">
              <p className="text-xs text-[#5C6360]">Willing Volunteers</p>
              <p className="text-2xl font-bold text-[#1B4332] mt-1">
                {stats.willingVolunteers}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-6 text-[#5C6360]">
              Loading missions...
            </div>
          ) : filteredMissions.length === 0 ? (
            <div className="bg-[#EFECE6] border border-[#DCD8D0] rounded-2xl p-6 text-[#5C6360]">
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
                      <td className="py-4 font-semibold text-[#1C1F1E]">{m.title}</td>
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
                                <Sparkles size={12} />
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
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, category: e.target.value })
                }
                className="bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-3 py-2 text-sm outline-none"
              >
                <option value="food">Food</option>
                <option value="medicines">Medicines</option>
                <option value="clothing">Clothing</option>
                <option value="shelter">Shelter</option>
                <option value="essentials">Essentials</option>
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  required
                  value={resourceForm.quantity}
                  onChange={(e) =>
                    setResourceForm({
                      ...resourceForm,
                      quantity: e.target.value,
                    })
                  }
                  className="w-20 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-2 py-2 text-sm outline-none"
                />
                <input
                  type="text"
                  placeholder="unit"
                  required
                  value={resourceForm.unit}
                  onChange={(e) =>
                    setResourceForm({ ...resourceForm, unit: e.target.value })
                  }
                  className="w-20 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl px-2 py-2 text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-[#1B4332] hover:bg-[#122E22] text-white rounded-xl px-4 py-2 text-sm font-semibold transition"
              >
                Add Supply
              </button>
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
                          <p className="font-bold text-[#1C1F1E]">{item.name}</p>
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

                      {activeMissions.length > 0 && item.quantity > 0 && (
                        <div className="flex items-center gap-2">
                          <select
                            value={allocTarget[item.id] || activeMissions[0]?.id}
                            onChange={(e) =>
                              setAllocTarget({
                                ...allocTarget,
                                [item.id]: e.target.value,
                              })
                            }
                            className="flex-1 bg-[#FFFFFF] border border-[#DCD8D0] rounded-lg px-2 py-1.5 text-xs outline-none"
                          >
                            {activeMissions.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title} ({m.urgency})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={item.quantity}
                            value={allocQty[item.id] ?? 10}
                            onChange={(e) =>
                              setAllocQty({
                                ...allocQty,
                                [item.id]: e.target.value,
                              })
                            }
                            className="w-16 bg-[#FFFFFF] border border-[#DCD8D0] rounded-lg px-2 py-1.5 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleAllocateSupply(item.id)}
                            className="bg-[#1B4332] hover:bg-[#122E22] text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
                          >
                            Dispatch
                          </button>
                        </div>
                      )}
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
                <button onClick={() => setIsModalOpen(false)} className="text-[#5C6360] hover:text-[#1C1F1E]">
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
                    placeholder="Volunteers Required"
                    value={formData.volunteers_required}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        volunteers_required: Number(e.target.value),
                      })
                    }
                    className="w-full p-3 bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
                    required
                  />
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
    </div>
  );
};

export default NGODashboard;
