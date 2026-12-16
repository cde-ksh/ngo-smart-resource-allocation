import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { MapRecenter } from "../utils/leafletSetup";
import {
  assignVolunteer,
  getRequests,
  getStoredVolunteer,
  getVolunteerById,
  getVolunteers,
  searchRequests,
  setStoredVolunteer,
  updateVolunteer,
} from "../api/api";
import { useToast } from "../utils/toastContext";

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

  const [ngos, setNgos] = useState([]);
  const [search, setSearch] = useState("");
  const [noProfileYet, setNoProfileYet] = useState(false);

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

  const refreshRequests = useCallback(async (queryText) => {
    try {
      const data = queryText.trim()
        ? await searchRequests(queryText)
        : await getRequests();
      setNgos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("Requests fetch error:", err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const delay = setTimeout(async () => {
      try {
        const data = search.trim()
          ? await searchRequests(search)
          : await getRequests();
        if (active) {
          setNgos(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.log("Requests fetch error:", err);
      }
    }, search.trim() ? 350 : 0);

    return () => {
      active = false;
      clearTimeout(delay);
    };
  }, [search]);

  const stats = useMemo(
    () => ({
      ngos: ngos.length,
      emergencies: ngos.filter(
        (r) =>
          (r.urgency === "critical" || r.urgency === "high") &&
          r.status !== "completed"
      ).length,
      requirements: ngos.filter((r) => r.status !== "completed").length,
    }),
    [ngos]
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

  const handleProfileUpdate = async () => {
    if (noProfileYet) {
      navigate("/volunteer-register");
      return;
    }
    try {
      const res = await updateVolunteer(volunteerId, {
        skills: profile.skills,
        role: profile.role,
        district: profile.district,
        state: profile.state,
        transport: profile.transport,
        availability: profile.availability,
      });
      if (res?.data) {
        setProfile(res.data);
        setStoredVolunteer(res.data);
      }
      showToast("Profile updated successfully", "success");
    } catch (error) {
      showToast(error.message || "Update failed", "error");
    }
  };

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
        refreshRequests(search),
      ]);
    } catch (error) {
      showToast(error.message || "Assignment failed", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1F1E] p-6 space-y-8">
      {/* HEADER */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1C1F1E]">Volunteer Dashboard</h1>
          <p className="text-[#5C6360] mt-1">
            Welcome back, {profile.name || "Volunteer"}
          </p>
        </div>

        {/* QUICK ACTION BUTTONS */}
        <div className="flex flex-wrap gap-3">
          {noProfileYet ? (
            <button
              onClick={() => navigate("/volunteer-register")}
              className="bg-[#1B4332] hover:bg-[#122E22] text-white px-5 py-2 rounded-xl font-semibold transition"
            >
              Register Profile
            </button>
          ) : (
            <button
              onClick={() => navigate(`/volunteer-profile/${volunteerId}`)}
              className="bg-[#1B4332] hover:bg-[#122E22] text-white px-5 py-2 rounded-xl font-semibold transition"
            >
              My Profile
            </button>
          )}

          <button
            onClick={() => navigate("/field-report")}
            className="bg-[#FFFFFF] hover:bg-[#EFECE6] border border-[#DCD8D0] text-[#1C1F1E] px-5 py-2 rounded-xl font-semibold transition"
          >
            Field Report
          </button>

          <button
            onClick={() => navigate("/impact-map")}
            className="bg-[#FFFFFF] hover:bg-[#EFECE6] border border-[#DCD8D0] text-[#1C1F1E] px-5 py-2 rounded-xl font-semibold transition"
          >
            Impact Map
          </button>

          <button
            onClick={handleToggleAvailability}
            className={`border px-5 py-2 rounded-xl font-semibold transition ${
              profile.availability
                ? "bg-[#E3EDE8] border-[#DCD8D0] text-[#1B4332]"
                : "bg-[#D96B43]/15 border-[#D96B43]/30 text-[#D96B43]"
            }`}
          >
            {profile.availability ? "Status: Available" : "Status: Busy"}
          </button>

          <button
            onClick={() => {
              setStoredVolunteer(null);
              navigate("/");
            }}
            className="bg-[#FFFFFF] hover:bg-[#EFECE6] border border-[#DCD8D0] px-4 py-2 rounded-xl text-sm text-[#B84A39] font-semibold transition"
          >
            Exit
          </button>
        </div>
      </div>

      {/* TOP STATS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl shadow-sm">
          <p className="text-sm text-[#5C6360]">Total Missions</p>
          <h2 className="text-2xl font-bold text-[#1C1F1E]">{stats.ngos}</h2>
        </div>

        <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl shadow-sm">
          <p className="text-sm text-[#5C6360]">High / Critical Cases</p>
          <h2 className="text-2xl font-bold text-[#D96B43]">{stats.emergencies}</h2>
        </div>

        <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-6 rounded-2xl shadow-sm">
          <p className="text-sm text-[#5C6360]">Open Requirements</p>
          <h2 className="text-2xl font-bold text-[#1B4332]">{stats.requirements}</h2>
        </div>
      </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT SIDE */}
        <div className="space-y-6">
          {/* MAP */}
          <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl shadow-sm">
            <p className="mb-2 font-bold text-[#1C1F1E]">Your Location & Missions</p>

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
              {ngos
                .filter(
                  (r) =>
                    typeof r.latitude === "number" &&
                    typeof r.longitude === "number"
                )
                .map((r) => (
                  <Marker key={r.id} position={[r.latitude, r.longitude]}>
                    <Popup>
                      {r.title} ({r.urgency})
                    </Popup>
                  </Marker>
                ))}
            </MapContainer>
          </div>

          {/* PROFILE UPDATE */}
          <div className="bg-[#FFFFFF] border border-[#DCD8D0] p-4 rounded-2xl space-y-3 shadow-sm">
            <p className="font-bold text-[#1C1F1E]">Your Profile</p>

            <input
              value={profile.skills || ""}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] p-2.5 rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              placeholder="Skills"
              onChange={(e) =>
                setProfile({ ...profile, skills: e.target.value })
              }
            />

            <input
              value={profile.role || ""}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] p-2.5 rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              placeholder="Role"
              onChange={(e) =>
                setProfile({ ...profile, role: e.target.value })
              }
            />

            <input
              value={profile.district || ""}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] p-2.5 rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              placeholder="District"
              onChange={(e) =>
                setProfile({ ...profile, district: e.target.value })
              }
            />

            <select
              value={profile.transport || "bike"}
              className="w-full bg-[#F8F7F4] border border-[#DCD8D0] p-2.5 rounded-xl outline-none text-[#1C1F1E] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
              onChange={(e) =>
                setProfile({ ...profile, transport: e.target.value })
              }
            >
              <option value="bike">Bike</option>
              <option value="car">Car</option>
              <option value="van">Van / Truck</option>
              <option value="none">Public / Foot</option>
            </select>

            <button
              onClick={handleProfileUpdate}
              className="bg-[#1B4332] hover:bg-[#122E22] text-white w-full py-2.5 rounded-xl font-semibold transition"
            >
              Update Profile
            </button>
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="lg:col-span-2 space-y-6">
          <input
            className="w-full bg-[#FFFFFF] border border-[#DCD8D0] p-3 rounded-xl outline-none text-[#1C1F1E] placeholder:text-[#5C6360] focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
            placeholder="Search NGOs or emergencies..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ngos.length === 0 ? (
              <div className="md:col-span-2 bg-[#EFECE6] border border-[#DCD8D0] rounded-2xl p-6 text-[#5C6360]">
                No matching NGOs or requests found.
              </div>
            ) : (
              ngos.map((ngo) => {
                const isJoined = profile.assigned_request_id === ngo.id;
                const isClosed =
                  ngo.status === "completed" || ngo.status === "cancelled";

                return (
                  <div
                    key={ngo.id}
                    className="bg-[#FFFFFF] border border-[#DCD8D0] p-5 rounded-2xl flex flex-col justify-between shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-lg text-[#1C1F1E]">
                          {ngo.title || ngo.name}
                        </p>
                        <span
                          className={`text-[10px] uppercase font-bold px-2.5 py-0.5 rounded ${
                            ngo.urgency === "critical" || ngo.urgency === "high"
                              ? "bg-[#D96B43]/15 text-[#D96B43]"
                              : "bg-[#EFECE6] text-[#5C6360]"
                          }`}
                        >
                          {ngo.urgency}
                        </span>
                      </div>

                      <p className="text-sm text-[#5C6360] mt-2">
                        Need: {ngo.required_skills}
                      </p>

                      {(ngo.district || ngo.state) && (
                        <p className="text-xs text-[#5C6360] mt-1">
                          Location:{" "}
                          {[ngo.district, ngo.state].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleAssign(ngo.id)}
                      disabled={isJoined || isClosed}
                      className={`mt-4 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                        isJoined
                          ? "bg-[#E3EDE8] text-[#1B4332] cursor-default"
                          : isClosed
                          ? "bg-[#EFECE6] text-[#5C6360] cursor-not-allowed"
                          : "bg-[#1B4332] hover:bg-[#122E22] text-white"
                      }`}
                    >
                      {isJoined
                        ? "Joined"
                        : isClosed
                        ? `Status: ${ngo.status}`
                        : "Join Mission"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default VolunteerDashboard;
