import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, UserPlus } from "lucide-react";
import {
  assignVolunteer,
  getRequests,
  getVolunteers,
} from "../api/api";
import { useToast } from "../utils/toastContext";

function Volunteer() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [volunteers, setVolunteers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [filterAvailability, setFilterAvailability] = useState("all");

  const fetchVolunteerPayload = async () => {
    const [volData, reqData] = await Promise.all([
      getVolunteers(),
      getRequests(),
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
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] p-8">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/ngo-dashboard")}
            className="text-[#1C1F1E] hover:text-[#1B4332] flex items-center text-sm font-medium transition"
          >
            <ArrowLeft size={16} className="mr-1.5" />
            Dashboard
          </button>
          <h2 className="text-3xl font-bold text-[#1C1F1E]">Volunteer Network</h2>
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Search volunteers, skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-[#FFFFFF] border border-[#DCD8D0] px-4 py-2 rounded-xl text-sm outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
          />

          <select
            value={filterAvailability}
            onChange={(e) => setFilterAvailability(e.target.value)}
            className="bg-[#FFFFFF] border border-[#DCD8D0] px-3 py-2 rounded-xl text-sm text-[#1C1F1E] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
          >
            <option value="all">All</option>
            <option value="available">Available</option>
            <option value="busy">Busy</option>
          </select>

          <button
            onClick={() => navigate("/volunteer-register")}
            className="bg-[#1B4332] hover:bg-[#122E22] text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition"
          >
            <UserPlus size={15} />
            Register Volunteer
          </button>
        </div>
      </div>

      {/* GRID */}
      {filtered.length === 0 ? (
        <div className="bg-[#EFECE6] border border-[#DCD8D0] rounded-2xl p-6 text-[#5C6360]">
          No matching volunteers found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((v) => {
            const skillTags = (v.skills || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

            return (
              <div
                key={v.id}
                onClick={() => setSelected(v)}
                className="cursor-pointer bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-6 hover:border-[#1B4332] transition shadow-sm"
              >
                <h3 className="text-lg font-bold text-[#1C1F1E]">
                  {v.name || v.email || "Unnamed"}
                </h3>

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
                  <p className="text-[#5C6360] text-xs mt-2">
                    {[v.district, v.state].filter(Boolean).join(", ")}
                  </p>
                )}

                <div className="mt-4 flex justify-between items-center">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${
                      v.availability
                        ? "bg-[#E3EDE8] text-[#1B4332]"
                        : "bg-[#D96B43]/15 text-[#D96B43]"
                    }`}
                  >
                    {v.availability ? "Available" : "Busy"}
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setAssignTarget(v);
                    }}
                    disabled={!v.availability || Boolean(v.assigned_request_id)}
                    className="text-xs bg-[#1B4332] hover:bg-[#122E22] text-white font-semibold disabled:bg-[#EFECE6] disabled:text-[#5C6360] px-3 py-1 rounded-lg transition"
                  >
                    {v.assigned_request_id ? "Assigned" : "Assign"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DETAIL PANEL */}
      {selected && (
        <div className="fixed right-0 top-0 h-full w-80 bg-[#FFFFFF] border-l border-[#DCD8D0] p-6 z-40 shadow-2xl">
          <button
            onClick={() => setSelected(null)}
            className="text-sm text-[#5C6360] hover:text-[#1C1F1E] mb-4 font-medium"
          >
            Close
          </button>

          <h3 className="text-xl font-bold mb-2 text-[#1C1F1E]">
            {selected.name || selected.email}
          </h3>

          <p className="text-[#5C6360] text-sm mb-2">
            Skills: {selected.skills}
          </p>

          <p className="text-[#5C6360] text-sm mb-2">
            Location:{" "}
            {[selected.district, selected.state].filter(Boolean).join(", ") ||
              "N/A"}
          </p>

          <p className="text-[#5C6360] text-sm mb-4">
            Availability: {selected.availability ? "Available" : "Busy"}
          </p>

          <div className="space-y-2">
            <button
              onClick={() => setAssignTarget(selected)}
              disabled={!selected.availability || Boolean(selected.assigned_request_id)}
              className="w-full bg-[#1B4332] hover:bg-[#122E22] text-white disabled:bg-[#EFECE6] disabled:text-[#5C6360] py-2 rounded-xl font-semibold transition"
            >
              Assign to mission
            </button>

            <button
              onClick={() => navigate(`/volunteer-profile/${selected.id}`)}
              className="w-full bg-[#EFECE6] hover:bg-[#E5E1D8] border border-[#DCD8D0] text-[#1C1F1E] py-2 rounded-xl text-sm font-medium transition"
            >
              View Full Profile
            </button>
          </div>
        </div>
      )}

      {/* ASSIGN MODAL */}
      {assignTarget && (
        <div className="fixed inset-0 bg-[#1C1F1E]/30 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleAssignSubmit}
            className="bg-[#FFFFFF] border border-[#DCD8D0] rounded-2xl p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#1C1F1E]">
              Assign {assignTarget.name} to Mission
            </h3>
            {requests.length === 0 ? (
              <p className="text-sm text-[#5C6360]">
                No pending or active missions available.
              </p>
            ) : (
              <select
                value={selectedRequestId}
                onChange={(e) => setSelectedRequestId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#DCD8D0] rounded-xl p-3 text-sm text-[#1C1F1E] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.id} — {r.title} ({r.urgency})
                  </option>
                ))}
              </select>
            )}
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-4 py-2 bg-[#EFECE6] border border-[#DCD8D0] rounded-xl text-sm font-medium text-[#1C1F1E]"
              >
                Cancel
              </button>
              {requests.length > 0 && (
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1B4332] hover:bg-[#122E22] text-white rounded-xl text-sm font-semibold"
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
