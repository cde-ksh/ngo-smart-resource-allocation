import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import "leaflet/dist/leaflet.css";
import { MapRecenter } from "../utils/leafletSetup";
import {
  assignVolunteer,
  getMediaUrl,
  getRequests,
  getStoredVolunteer,
  getVolunteerById,
  getVolunteerRecommendations,
  getVolunteers,
  setStoredVolunteer,
  subscribeToEvents,
  updateVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";
import VolunteerHeader from "./VolunteerHeader";
import MissionDetailModal from "./MissionDetailModal";

const redPinIcon = L.divIcon({
  className: "custom-red-pin",
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="28" height="40">
    <path d="M12 0C5.373 0 0 5.373 0 12c0 9 12 24 12 24s12-15 12-24c0-6.627-5.373-12-12-12z" fill="#ef4444" stroke="#991b1b" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="4.5" fill="#ffffff"/>
  </svg>`,
  iconSize: [28, 40],
  iconAnchor: [14, 40],
  popupAnchor: [0, -36],
});

function VolunteerDashboard() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [volunteerId, setVolunteerId] = useState(
    () => getStoredVolunteer()?.id || 1
  );

  const [profile, setProfile] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    skills: "",
    role: "",
    availability: true,
    state: "",
    district: "",
    transport: "bike",
    latitude: null,
    longitude: null,
    assigned_request_id: null,
  });

  const [allMissions, setAllMissions] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [noProfileYet, setNoProfileYet] = useState(false);
  const [selectedMission, setSelectedMission] = useState(null);

  const loadedIdRef = useRef(null);

  const refreshProfile = useCallback(async (idToFetch) => {
    try {
      const res = await getVolunteerById(idToFetch);
      if (res?.data) {
        loadedIdRef.current = res.data.id;
        setProfile(res.data);
        setStoredVolunteer(res.data);
        setNoProfileYet(false);
        return;
      }
    } catch {
      try {
        const listRes = await getVolunteers();
        const list = listRes?.data || [];
        if (list.length > 0) {
          loadedIdRef.current = list[0].id;
          setVolunteerId(list[0].id);
          setProfile(list[0]);
          setStoredVolunteer(list[0]);
          setNoProfileYet(false);
          return;
        }
        setNoProfileYet(true);
      } catch (err) {
        console.log("Volunteer fetch error:", err);
      }
    }
  }, []);

  useEffect(() => {
    if (loadedIdRef.current === volunteerId) return;
    refreshProfile(volunteerId);
  }, [volunteerId, refreshProfile]);

  const refreshRecommendations = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await getVolunteerRecommendations(id);
      setRecommendations(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.log("Recommendations fetch error:", err);
    }
  }, []);

  useEffect(() => {
    if (noProfileYet || !volunteerId) return;
    let active = true;
    getVolunteerRecommendations(volunteerId)
      .then((res) => {
        if (active) setRecommendations(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err) => {
        console.log("Recommendations fetch error:", err);
      });
    const intervalId = setInterval(() => {
      refreshRecommendations(volunteerId);
    }, 5000);
    const onFocus = () => refreshRecommendations(volunteerId);
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
    };
  }, [volunteerId, noProfileYet, refreshRecommendations]);

  const refreshRequests = useCallback(async () => {
    try {
      const allData = await getRequests();
      setAllMissions(Array.isArray(allData) ? allData : []);
    } catch (err) {
      console.log("Requests fetch error:", err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncRequests = async () => {
      try {
        const allData = await getRequests();
        if (!active) return;
        setAllMissions(Array.isArray(allData) ? allData : []);
      } catch (err) {
        console.log("Requests fetch error:", err);
      }
    };

    syncRequests();
    const intervalId = setInterval(syncRequests, 5000);
    const unsubscribe = subscribeToEvents(() => {
      syncRequests();
      if (!noProfileYet && volunteerId) {
        refreshRecommendations(volunteerId);
      }
    });
    window.addEventListener("focus", syncRequests);

    return () => {
      active = false;
      clearInterval(intervalId);
      unsubscribe();
      window.removeEventListener("focus", syncRequests);
    };
  }, [noProfileYet, volunteerId, refreshRecommendations]);

  const stats = useMemo(
    () => ({
      ngos: allMissions.length,
      emergencies: allMissions.filter(
        (r) =>
          (r.urgency === "critical" || r.urgency === "high") &&
          r.status !== "completed"
      ).length,
      requirements: allMissions.filter((r) => r.status !== "completed").length,
    }),
    [allMissions]
  );

  const location = useMemo(
    () => ({
      lat:
        typeof profile.latitude === "number" ? profile.latitude : 28.6139,
      lng:
        typeof profile.longitude === "number" ? profile.longitude : 77.209,
    }),
    [profile.latitude, profile.longitude]
  );

  const handleToggleAvailability = async () => {
    if (noProfileYet) {
      navigate("/volunteer-register");
      return;
    }
    try {
      const nextAvailability = !profile.availability;
      const res = await updateVolunteer(volunteerId, {
        availability: nextAvailability,
      });
      if (res?.data) {
        setProfile(res.data);
        setStoredVolunteer(res.data);
      }
      showToast(
        nextAvailability ? "You are now marked Available" : "You are now marked Busy",
        "info"
      );
    } catch (error) {
      showToast(error.message || "Availability update failed", "error");
    }
  };

  const handleAssign = async (requestId) => {
    if (noProfileYet) {
      showToast("Please register a volunteer profile first.", "info");
      navigate("/volunteer-register");
      return;
    }
    try {
      await assignVolunteer(requestId, volunteerId);
      showToast("Mission joined successfully", "success");
      await Promise.all([
        refreshProfile(volunteerId),
        refreshRequests(),
        refreshRecommendations(volunteerId),
      ]);
    } catch (error) {
      showToast(error.message || "Assignment failed", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36] relative">
      <VolunteerHeader
        profile={profile}
        onToggleAvailability={handleToggleAvailability}
        noProfileYet={noProfileYet}
      />

      <div className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        {/* WELCOME BANNER */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-sm sm:text-base text-[#3E615B]">
              Welcome back, {profile.name || "Volunteer"} — live disaster requests and requirements.
            </p>
          </div>
        </div>

        {/* TOP STATS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)] flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E615B]">
                Total Missions
              </p>
              <h2 className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.ngos}
              </h2>
            </div>
            <div className="h-11 w-11 rounded-full bg-white/50 border border-white/80 flex items-center justify-center text-[#123B36]">
              <Activity size={20} />
            </div>
          </div>

          <div className="bg-red-50/45 backdrop-blur-xs border border-red-300/80 border-l-4 border-l-red-600 p-5 rounded-2xl shadow-[0_14px_32px_rgba(185,28,28,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(185,28,28,0.2)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                High Priority
              </p>
              <h2 className="text-3xl font-fraunces font-bold text-red-600 mt-1">
                {stats.emergencies}
              </h2>
            </div>
            <div className="h-11 w-11 rounded-full bg-red-100/70 border border-red-200 flex items-center justify-center text-red-600">
              <AlertTriangle size={20} />
            </div>
          </div>

          <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-5 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/45 hover:shadow-[0_18px_38px_rgba(18,59,54,0.2)] flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3E8E7E]">
                Active Missions
              </p>
              <h2 className="text-3xl font-fraunces font-bold text-[#123B36] mt-1">
                {stats.requirements}
              </h2>
            </div>
            <div className="h-11 w-11 rounded-full bg-white/50 border border-white/80 flex items-center justify-center text-[#3E8E7E]">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT SIDE */}
        <div className="space-y-6">
          {/* MAP */}
          <div className="bg-white/35 backdrop-blur-xs border border-white/75 p-4 rounded-2xl shadow-[0_14px_32px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.85)]">
            <p className="mb-2 font-fraunces text-lg text-[#123B36]">Your Location & Missions</p>

            <MapContainer
              center={[location.lat, location.lng]}
              zoom={10}
              className="h-48 rounded-xl"
            >
              <MapRecenter center={[location.lat, location.lng]} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[location.lat, location.lng]}>
                <Popup>{profile.name || "Your Location"}</Popup>
              </Marker>
              {recommendations
                .filter(
                  (r) =>
                    typeof r.latitude === "number" &&
                    typeof r.longitude === "number"
                )
                .map((r) => {
                  const isPriority =
                    r.urgency === "critical" || r.urgency === "high";
                  return (
                    <Marker
                      key={r.id}
                      position={[r.latitude, r.longitude]}
                      {...(isPriority ? { icon: redPinIcon } : {})}
                    >
                      <Popup>
                        <span className={isPriority ? "font-semibold text-red-700" : ""}>
                          {r.title} ({r.urgency})
                        </span>
                      </Popup>
                    </Marker>
                  );
                })}
            </MapContainer>
          </div>

        </div>

        {/* RIGHT SIDE */}
        <div className="lg:col-span-2 space-y-6">
          {!noProfileYet && recommendations.length > 0 && (
            <div className="bg-white/25 backdrop-blur-xs border border-white/75 rounded-2xl p-5 space-y-4 shadow-[0_14px_32px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.8)]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-fraunces text-[#123B36] flex items-center gap-2">
                    Recommended Disaster Locations
                  </h2>
                  <p className="text-xs text-[#3E615B]">
                    Ranked by your skills, location, distance, and experience
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#123B36] text-white">
                  Top {Math.min(recommendations.length, 4)} Matches
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recommendations.slice(0, 4).map((rec) => {
                  const isJoined = profile.assigned_request_id === rec.id;
                  const isCritical = rec.urgency === "critical";
                  const isHigh = rec.urgency === "high";
                  const isPriority = isCritical || isHigh;
                  return (
                    <div
                      key={`rec-${rec.id}`}
                      onClick={() => setSelectedMission(rec)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedMission(rec);
                        }
                      }}
                      className={`p-4 rounded-xl flex flex-col justify-between backdrop-blur-xs transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] border cursor-pointer ${
                        isCritical
                          ? "bg-red-50/50 border-red-300/90 border-l-4 border-l-red-600 shadow-[0_12px_28px_rgba(185,28,28,0.14)] hover:shadow-[0_18px_36px_rgba(185,28,28,0.22)]"
                          : isHigh
                          ? "bg-red-50/40 border-red-200/90 border-l-4 border-l-red-500 shadow-[0_12px_28px_rgba(185,28,28,0.1)] hover:shadow-[0_18px_36px_rgba(185,28,28,0.18)]"
                          : "bg-white/35 border-white/75 shadow-[0_12px_28px_rgba(18,59,54,0.1)] hover:bg-white/50 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18)]"
                      }`}
                    >
                      <div>
                        {rec.image_url && (
                          <img
                            src={getMediaUrl(rec.image_url)}
                            alt={rec.title}
                            className="w-full h-32 object-cover rounded-lg mb-3 border border-[#DCD8D0]"
                          />
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-[#1C1F1E] leading-snug">
                            {rec.title}
                          </p>
                          <span
                            className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
                              isPriority
                                ? "bg-red-100 text-red-700"
                                : "bg-[#1B4332]/10 text-[#1B4332]"
                            }`}
                          >
                            Score {rec.recommendation_score}
                          </span>
                        </div>

                        {isPriority && (
                          <div className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-red-600 text-white shadow-sm">
                            {isCritical && (
                              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                            )}
                            {rec.urgency} priority
                          </div>
                        )}

                        <p className="text-xs text-[#5C6360] mt-2">
                          <span className="font-semibold text-[#1C1F1E]">Need:</span>{" "}
                          {rec.required_skills}
                        </p>
                        {(rec.district || rec.state) && (
                          <p className="text-xs text-[#5C6360] mt-1 flex items-center gap-1">
                            <MapPin
                              size={12}
                              className={isPriority ? "text-red-500" : "text-[#1B4332]"}
                            />
                            {[rec.district, rec.state].filter(Boolean).join(", ")}
                            {typeof rec.distance_km === "number"
                              ? ` (${rec.distance_km} km)`
                              : ""}
                          </p>
                        )}
                        {rec.address && (
                          <p className="text-xs text-[#3E615B] mt-0.5">
                            <span className="font-semibold text-[#123B36]">Address:</span> {rec.address}
                          </p>
                        )}
                        {rec.contact_phone && (
                          <p className="text-xs text-[#123B36] font-medium mt-0.5">
                            📞 {rec.contact_phone}
                          </p>
                        )}
                        <p
                          className={`text-xs mt-2 font-medium ${
                            isPriority ? "text-red-700" : "text-[#1B4332]"
                          }`}
                        >
                          {rec.reason}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isJoined}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAssign(rec.id);
                        }}
                        className={`mt-3 w-full py-2 rounded-lg text-sm font-semibold transition shadow-sm ${
                          isJoined
                            ? "bg-[#EFECE6] text-[#5C6360] cursor-not-allowed"
                            : isPriority
                            ? "bg-red-600 hover:bg-red-700 text-white"
                            : "bg-[#1B4332] text-white hover:bg-[#143326]"
                        }`}
                      >
                        {isJoined ? "Joined" : "Go to Location"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      <MissionDetailModal
        mission={selectedMission}
        onClose={() => setSelectedMission(null)}
        primaryAction={
          selectedMission && (
            <button
              type="button"
              disabled={profile.assigned_request_id === selectedMission.id}
              onClick={async () => {
                await handleAssign(selectedMission.id);
                setSelectedMission(null);
              }}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
                profile.assigned_request_id === selectedMission.id
                  ? "bg-[#EFECE6] text-[#5C6360] cursor-not-allowed"
                  : selectedMission.urgency === "critical" ||
                    selectedMission.urgency === "high"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-[#123B36] hover:bg-[#1B4332] text-white"
              }`}
            >
              {profile.assigned_request_id === selectedMission.id
                ? "Joined"
                : "Go to Location"}
            </button>
          )
        }
      />
    </div>
  );
}

export default VolunteerDashboard;
