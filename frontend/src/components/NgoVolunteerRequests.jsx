import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  Mic,
  Package,
  Rocket,
  User,
  Users,
  XCircle,
} from "lucide-react";
import {
  getMediaUrl,
  getVolunteerRequests,
  reviewVolunteerRequest,
  subscribeToEvents,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import NGOHeader from "./NGOHeader";

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/80 text-[#3E615B] border border-[#A9CDB8]",
};

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-800 border border-amber-200",
  approved: "bg-[#E3EDE8] text-[#123B36] border border-[#A9CDB8]",
  rejected: "bg-red-50 text-red-700 border border-red-200",
};

function NgoVolunteerRequests() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [notesById, setNotesById] = useState({});
  const [actingId, setActingId] = useState(null);

  const load = async () => {
    try {
      const data = await getVolunteerRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message || "Failed to load volunteer requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    getVolunteerRequests()
      .then((data) => {
        if (active) setRequests(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active)
          showToast(err.message || "Failed to load volunteer requests", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const unsub = subscribeToEvents(() => {
      if (active) load();
    });
    return () => {
      active = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    return requests.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (typeFilter !== "all" && r.request_type !== typeFilter) return false;
      return true;
    });
  }, [requests, statusFilter, typeFilter]);

  const handleReview = async (req, status, promoteToMission = false) => {
    setActingId(req.id);
    try {
      const updated = await reviewVolunteerRequest(req.id, {
        status,
        review_note: (notesById[req.id] || "").trim() || null,
        promote_to_mission: promoteToMission,
      });
      setRequests((prev) =>
        prev.map((item) => (item.id === req.id ? updated : item))
      );
      showToast(
        promoteToMission
          ? "Approved & launched as a live mission on your dashboard!"
          : status === "approved"
          ? "Volunteer request approved"
          : "Volunteer request rejected",
        status === "approved" ? "success" : "info"
      );
    } catch (err) {
      showToast(err.message || "Failed to update request", "error");
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader />

      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-fraunces text-[#123B36] flex items-center gap-2.5">
              <ClipboardList size={26} className="text-[#3E8E7E]" />
              Volunteer <span className="text-[#800020]">Requests</span>
            </h1>
            <p className="text-sm text-[#3E615B] mt-1">
              Ground reports, mission proposals, and urgent supply requests submitted by field volunteers (shared across all NGOs).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-full bg-white/80 border border-[#A9CDB8]">
              {["all", "pending", "approved", "rejected"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                    statusFilter === st
                      ? "bg-[#123B36] text-white"
                      : "text-[#3E615B] hover:text-[#123B36]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="inline-flex p-0.5 rounded-full bg-white/80 border border-[#A9CDB8]">
              {[
                { value: "all", label: "All Types" },
                { value: "mission", label: "Missions" },
                { value: "requirement", label: "Requirements" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTypeFilter(opt.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    typeFilter === opt.value
                      ? "bg-[#3E8E7E] text-white"
                      : "text-[#3E615B] hover:text-[#123B36]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span className="text-xs font-semibold px-3 py-2 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]">
              {filtered.length} {filtered.length === 1 ? "Request" : "Requests"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-6 text-sm text-[#3E615B]">
            Loading volunteer requests...
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white/60 border border-[#A9CDB8]/80 rounded-2xl p-10 text-sm text-[#3E615B] text-center">
            No volunteer requests match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="bg-white/55 backdrop-blur-md border border-white/85 rounded-3xl p-6 space-y-4 shadow-[0_12px_30px_rgba(18,59,54,0.09)] flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                        {r.request_type === "requirement" ? (
                          <Package size={11} />
                        ) : (
                          <Users size={11} />
                        )}
                        {r.request_type}
                      </span>
                      {r.urgency ? (
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            URGENCY_BADGE[r.urgency] || URGENCY_BADGE.medium
                          }`}
                        >
                          {r.urgency}
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/70 border border-[#A9CDB8]/60 text-[#3E615B]">
                          Urgency not specified
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 capitalize text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                        STATUS_BADGE[r.status] || STATUS_BADGE.pending
                      }`}
                    >
                      {r.status === "approved" ? (
                        <CheckCircle2 size={11} />
                      ) : r.status === "rejected" ? (
                        <XCircle size={11} />
                      ) : (
                        <Clock size={11} />
                      )}
                      {r.status}
                    </span>
                  </div>

                  {/* Title & Submitter */}
                  <div>
                    <h3 className="text-lg font-bold text-[#123B36] leading-snug">
                      {r.title}
                    </h3>
                    <p className="text-xs text-[#3E615B] flex items-center gap-1.5 mt-1">
                      <User size={12} className="text-[#3E8E7E]" />
                      Submitted by{" "}
                      <strong className="text-[#123B36]">
                        {r.volunteer_name || `Volunteer #${r.volunteer_id}`}
                      </strong>
                    </p>
                  </div>

                  {/* Location */}
                  {(r.address || r.district || r.state || r.latitude != null) && (
                    <div className="text-xs text-[#3E615B] flex items-start gap-1.5">
                      <MapPin size={13} className="text-[#3E8E7E] shrink-0 mt-0.5" />
                      <span>
                        {[r.address, r.district, r.state].filter(Boolean).join(", ") ||
                          "Coordinates attached"}
                        {r.latitude != null && r.longitude != null && (
                          <span className="ml-1.5 text-[10px] text-[#3E8E7E] font-semibold">
                            ({Number(r.latitude).toFixed(4)},{" "}
                            {Number(r.longitude).toFixed(4)})
                          </span>
                        )}
                      </span>
                    </div>
                  )}

                  {/* Details */}
                  {r.items_needed && (
                    <div className="bg-[#E4EEEA]/70 border border-[#A9CDB8]/70 rounded-xl px-3.5 py-2 text-xs text-[#123B36]">
                      <span className="font-bold">Items Needed: </span>
                      {r.items_needed}
                    </div>
                  )}

                  {(r.volunteers_needed || r.required_skills) && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#3E615B]">
                      {r.volunteers_needed && (
                        <span className="font-semibold px-2.5 py-0.5 rounded-full bg-white/80 border border-[#A9CDB8] text-[#123B36]">
                          Est. Team: {r.volunteers_needed}
                        </span>
                      )}
                      {r.required_skills &&
                        r.required_skills
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((skill, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 border border-[#A9CDB8]/80 text-[#123B36]"
                            >
                              {skill}
                            </span>
                          ))}
                    </div>
                  )}

                  {r.description && (
                    <p className="text-xs text-[#3E615B] leading-relaxed">
                      {r.description}
                    </p>
                  )}

                  {/* Uploaded Photos & Videos */}
                  {Array.isArray(r.media_urls) && r.media_urls.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {r.media_urls.map((m, idx) =>
                        m.type === "video" ? (
                          <video
                            key={idx}
                            src={getMediaUrl(m.url)}
                            controls
                            className="w-full h-36 rounded-xl bg-black object-cover border border-[#A9CDB8]"
                          />
                        ) : (
                          <a
                            key={idx}
                            href={getMediaUrl(m.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block rounded-xl overflow-hidden border border-[#A9CDB8]"
                          >
                            <img
                              src={getMediaUrl(m.url)}
                              alt={m.name || "Location photo"}
                              className="w-full h-36 object-cover hover:scale-105 transition"
                            />
                          </a>
                        )
                      )}
                    </div>
                  )}

                  {/* Voice Audio + Transcript */}
                  {(r.voice_audio_url || r.voice_transcript) && (
                    <div className="bg-[#E4EEEA]/65 border border-[#A9CDB8]/70 rounded-2xl p-3 space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B] flex items-center gap-1">
                        <Mic size={11} className="text-[#3E8E7E]" />
                        Voice Input
                      </span>
                      {r.voice_audio_url && (
                        <audio
                          src={getMediaUrl(r.voice_audio_url)}
                          controls
                          className="w-full h-9"
                        />
                      )}
                      {r.voice_transcript && (
                        <p className="text-xs text-[#123B36] leading-relaxed">
                          <span className="font-bold">Transcript: </span>
                          {r.voice_transcript}
                        </p>
                      )}
                    </div>
                  )}

                  {r.review_note && (
                    <p className="text-xs text-[#123B36] bg-white/80 border border-[#A9CDB8] rounded-xl px-3 py-2">
                      <span className="font-bold text-[#3E8E7E]">Review Note: </span>
                      {r.review_note}
                    </p>
                  )}
                </div>

                {/* Review Actions for Pending Requests */}
                {r.status === "pending" && (
                  <div className="pt-3 border-t border-[#A9CDB8]/60 space-y-2.5">
                    <input
                      type="text"
                      value={notesById[r.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                      placeholder="Optional response note for volunteer..."
                      className="w-full px-3.5 py-2 rounded-xl bg-white/90 border border-[#A9CDB8] text-xs text-[#123B36] placeholder-[#3E615B]/60 focus:outline-none focus:border-[#3E8E7E]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={actingId === r.id}
                        onClick={() => handleReview(r, "approved", true)}
                        className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#123B36] hover:bg-[#1B4332] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        <Rocket size={13} />
                        Approve &amp; Launch
                      </button>
                      <button
                        type="button"
                        disabled={actingId === r.id}
                        onClick={() => handleReview(r, "approved", false)}
                        className="px-3.5 py-2 rounded-full bg-[#3E8E7E]/15 hover:bg-[#3E8E7E] text-[#123B36] hover:text-white border border-[#3E8E7E]/60 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={actingId === r.id}
                        onClick={() => handleReview(r, "rejected", false)}
                        className="px-3.5 py-2 rounded-full bg-white hover:bg-red-50 border border-red-200 text-[#800020] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default NgoVolunteerRequests;
