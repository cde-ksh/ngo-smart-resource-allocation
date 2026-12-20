import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import { motion as Motion } from "framer-motion";
import { Crosshair, AlertTriangle, ShieldCheck, ArrowLeft, Users } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { getRequests, getStoredNgo, getStoredVolunteer, getVolunteers } from "../api/api";
import VolunteerHeader from "./VolunteerHeader";
import NGOHeader from "./NGOHeader";
import { MapRecenter } from "../utils/leafletSetup";

const ImpactMap = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [volunteers, setVolunteers] = useState([]);

  useEffect(() => {
    let active = true;
    const loadMapData = async () => {
      try {
        const [reqRes, volRes] = await Promise.allSettled([
          getRequests(),
          getVolunteers(),
        ]);
        if (!active) return;
        if (reqRes.status === "fulfilled" && Array.isArray(reqRes.value)) {
          setRequests(reqRes.value);
        }
        if (volRes.status === "fulfilled") {
          const list = volRes.value?.data || volRes.value || [];
          if (Array.isArray(list)) setVolunteers(list);
        }
      } catch (err) {
        console.error("Map load failed:", err);
      }
    };
    loadMapData();
    return () => {
      active = false;
    };
  }, []);

  const geocodedRequests = requests.filter(
    (r) => typeof r.latitude === "number" && typeof r.longitude === "number"
  );
  const geocodedVolunteers = volunteers.filter(
    (v) => typeof v.latitude === "number" && typeof v.longitude === "number"
  );

  const highRiskCount = requests.filter(
    (r) => (r.urgency === "critical" || r.urgency === "high") && r.status !== "completed"
  ).length;
  const completedCount = requests.filter((r) => r.status === "completed").length;

  const fallbackPoints = [
    {
      id: "demo-1",
      pos: [28.638, 77.189],
      title: "Central Delhi Relief Zone",
      type: "critical",
      risk: 0.9,
    },
    {
      id: "demo-2",
      pos: [28.643, 77.179],
      title: "Verified Distribution Hub",
      type: "success",
      risk: 0.2,
    },
  ];

  const mapCenter =
    geocodedRequests.length > 0
      ? [geocodedRequests[0].latitude, geocodedRequests[0].longitude]
      : geocodedVolunteers.length > 0
      ? [geocodedVolunteers[0].latitude, geocodedVolunteers[0].longitude]
      : [28.6139, 77.209];

  const showNgoNav = Boolean(getStoredNgo());
  const showVolunteerNav = Boolean(getStoredVolunteer() && !showNgoNav);

  return (
    <div className="h-screen w-full flex flex-col bg-[#E4EEEA] overflow-hidden">
      {showNgoNav && <NGOHeader />}
      {showVolunteerNav && <VolunteerHeader />}
      <div className="relative flex-1 w-full overflow-hidden">
      {/* MAP CONTROLS */}
      <div className="absolute top-6 left-6 z-[1000] w-72 pointer-events-none">
        <Motion.div
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="bg-[#FFFFFF]/95 backdrop-blur-xl border border-[#DCD8D0] p-6 rounded-[2rem] shadow-lg pointer-events-auto"
        >
          <button
            onClick={() => navigate(-1)}
            className="text-[#5C6360] hover:text-[#1C1F1E] text-xs flex items-center gap-1.5 mb-4 font-medium"
          >
            <ArrowLeft size={14} />
            Back
          </button>

          <h2 className="text-[#1C1F1E] font-black text-lg mb-6 flex items-center tracking-tighter">
            <Crosshair size={18} className="mr-2 text-[#D96B43] animate-pulse" />
            TACTICAL HEATMAP
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#1C1F1E] uppercase">
              <span className="flex items-center">
                <AlertTriangle size={12} className="mr-2 text-[#D96B43]" /> HIGH
                RISK ZONES
              </span>
              <span className="text-[#D96B43]">
                {String(highRiskCount).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] font-bold text-[#1C1F1E] uppercase">
              <span className="flex items-center">
                <ShieldCheck size={12} className="mr-2 text-[#1B4332]" />
                FULFILLED MISSIONS
              </span>
              <span className="text-[#1B4332]">
                {String(completedCount).padStart(2, "0")}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] font-bold text-[#1C1F1E] uppercase">
              <span className="flex items-center">
                <Users size={12} className="mr-2 text-[#2B6CB0]" /> MAPPED
                VOLUNTEERS
              </span>
              <span className="text-[#2B6CB0]">
                {String(geocodedVolunteers.length).padStart(2, "0")}
              </span>
            </div>
          </div>
        </Motion.div>
      </div>

      <MapContainer
        center={mapCenter}
        zoom={11}
        zoomControl={false}
        style={{ height: "100vh", width: "100%" }}
      >
        <MapRecenter center={mapCenter} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {geocodedRequests.map((req) => {
          const isHigh = req.urgency === "critical" || req.urgency === "high";
          const color = isHigh && req.status !== "completed" ? "#D96B43" : "#1B4332";
          return (
            <React.Fragment key={`req-${req.id}`}>
              <Circle
                center={[req.latitude, req.longitude]}
                radius={1800}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: isHigh && req.status !== "completed" ? 0.16 : 0.12,
                  weight: 1,
                }}
              />
              <Circle
                center={[req.latitude, req.longitude]}
                radius={450}
                pathOptions={{
                  color: "#FFFFFF",
                  fillColor: color,
                  fillOpacity: 0.9,
                  weight: 2,
                }}
              />
              <Marker position={[req.latitude, req.longitude]}>
                <Popup>
                  <div className="text-[#1C1F1E] text-xs space-y-1">
                    <p className="font-bold">{req.title}</p>
                    <p>Urgency: {req.urgency}</p>
                    <p>Status: {req.status}</p>
                    <p>Skills: {req.required_skills}</p>
                  </div>
                </Popup>
              </Marker>
            </React.Fragment>
          );
        })}

        {geocodedVolunteers.map((vol) => (
          <React.Fragment key={`vol-${vol.id}`}>
            <Circle
              center={[vol.latitude, vol.longitude]}
              radius={500}
              pathOptions={{
                color: "#FFFFFF",
                fillColor: "#1B4332",
                fillOpacity: 0.85,
                weight: 2,
              }}
            />
            <Marker position={[vol.latitude, vol.longitude]}>
              <Popup>
                <div className="text-[#1C1F1E] text-xs space-y-1">
                  <p className="font-bold">Volunteer: {vol.name}</p>
                  <p>Skills: {vol.skills}</p>
                  <p>Status: {vol.availability ? "Available" : "Busy"}</p>
                </div>
              </Popup>
            </Marker>
          </React.Fragment>
        ))}

        {geocodedRequests.length === 0 &&
          geocodedVolunteers.length === 0 &&
          fallbackPoints.map((p) => {
            const color = p.type === "critical" ? "#D96B43" : "#1B4332";
            return (
              <React.Fragment key={p.id}>
                <Circle
                  center={p.pos}
                  radius={1800}
                  pathOptions={{
                    color,
                    fillColor: color,
                    fillOpacity: p.risk * 0.2,
                    weight: 1,
                  }}
                />
                <Circle
                  center={p.pos}
                  radius={400}
                  pathOptions={{
                    color: "#FFFFFF",
                    fillColor: color,
                    fillOpacity: 0.9,
                    weight: 2,
                  }}
                >
                  <Popup>{p.title}</Popup>
                </Circle>
              </React.Fragment>
            );
          })}
      </MapContainer>
      </div>
    </div>
  );
};

export default ImpactMap;
