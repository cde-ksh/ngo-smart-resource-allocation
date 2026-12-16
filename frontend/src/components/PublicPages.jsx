import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  ShieldCheck,
  MapPin,
  AlertTriangle,
  Users,
  Building2,
  CheckCircle2,
} from "lucide-react";
import PublicLayout from "./PublicLayout";
import { MapRecenter } from "../utils/leafletSetup";
import {
  getFieldReports,
  getNgos,
  getRequests,
  getStoredNgo,
  getVolunteers,
} from "../api/api";

export function AboutPage() {
  const pillars = [
    {
      step: "01",
      title: "Centralized Needs",
      desc: "NGOs and local responders log urgent requirements with exact district coordinates and required skills.",
    },
    {
      step: "02",
      title: "Smart Geo-Matching",
      desc: "Our allocation engine ranks nearby volunteers by distance, availability, and skill match.",
    },
    {
      step: "03",
      title: "Verified Impact",
      desc: "Field volunteers submit GPS-stamped proof of delivery so every mission is transparent.",
    },
  ];

  return (
    <PublicLayout>
      <section className="py-10 px-4 sm:px-8 w-full flex-1 space-y-6">
        <div className="w-full bg-transparent backdrop-blur-xs border border-white/75 rounded-3xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center shadow-[0_12px_28px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-[#800020]">
              About Us
            </span>
            <h1 className="text-3xl sm:text-4xl font-fraunces text-[#123B36] leading-tight">
              Faster Decisions During Emergencies
            </h1>
            <p className="text-[#3E615B] leading-relaxed">
              During floods, cyclones, and urban emergencies, fragmented
              information slows down relief. Madad centralizes community needs,
              volunteer skills, and geospatial proximity so resources reach
              affected families without delay.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_8px_20px_rgba(18,59,54,0.08),inset_0_1px_1px_rgba(255,255,255,0.75)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_16px_32px_rgba(18,59,54,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)]">
              <ShieldCheck className="text-[#123B36] mb-2" size={24} />
              <h3 className="font-bold text-sm text-[#123B36]">Verified NGOs</h3>
              <p className="text-xs text-[#3E615B] mt-1">
                Coordinated field operations with transparent tracking.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_8px_20px_rgba(18,59,54,0.08),inset_0_1px_1px_rgba(255,255,255,0.75)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_16px_32px_rgba(18,59,54,0.16),inset_0_1px_1px_rgba(255,255,255,0.9)]">
              <MapPin className="text-[#3E8E7E] mb-2" size={24} />
              <h3 className="font-bold text-sm text-[#123B36]">Geo-Matched Aid</h3>
              <p className="text-xs text-[#3E615B] mt-1">
                Smart matching by distance, urgency, and skill set.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pillars.map((item) => (
            <div
              key={item.step}
              className="p-6 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 space-y-2 shadow-[0_10px_24px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]"
            >
              <span className="text-xs font-extrabold tracking-widest text-[#3E8E7E]">
                STEP {item.step}
              </span>
              <h3 className="text-lg font-bold text-[#123B36]">{item.title}</h3>
              <p className="text-xs text-[#3E615B] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}

export function OurWorkPage() {
  const [stats, setStats] = useState({
    ngos: 0,
    volunteers: 0,
    openMissions: 0,
    reports: 0,
  });

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getNgos(),
      getVolunteers(),
      getRequests(),
      getFieldReports(),
    ]).then(([ngoRes, volRes, reqRes, repRes]) => {
      if (!active) return;
      const ngos = ngoRes.status === "fulfilled" && Array.isArray(ngoRes.value) ? ngoRes.value.length : 0;
      const volsRaw = volRes.status === "fulfilled" ? volRes.value?.data || volRes.value || [] : [];
      const volunteers = Array.isArray(volsRaw) ? volsRaw.length : 0;
      const reqs = reqRes.status === "fulfilled" && Array.isArray(reqRes.value) ? reqRes.value : [];
      const openMissions = reqs.filter((r) => r.status !== "completed" && r.status !== "cancelled").length;
      const reports = repRes.status === "fulfilled" && Array.isArray(repRes.value) ? repRes.value.length : 0;
      setStats({ ngos, volunteers, openMissions, reports });
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      <section className="py-12 px-4 sm:px-8 w-full flex-1 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#1B4332]">
            Our Work
          </span>
          <h1 className="text-3xl sm:text-4xl font-fraunces text-[#1C1F1E] mt-1">
            Live Network Snapshot
          </h1>
          <p className="text-sm text-[#5C6360] mt-2">
            Real-time coordination across partner NGOs, field volunteers, and verified impact reports.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-6 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
            <Building2 size={20} className="text-[#123B36] mb-2" />
            <p className="text-3xl font-extrabold text-[#123B36]">{stats.ngos}</p>
            <p className="text-xs font-semibold text-[#3E615B] mt-1">Partner NGOs</p>
          </div>
          <div className="p-6 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
            <Users size={20} className="text-[#123B36] mb-2" />
            <p className="text-3xl font-extrabold text-[#123B36]">{stats.volunteers}</p>
            <p className="text-xs font-semibold text-[#3E615B] mt-1">Active Volunteers</p>
          </div>
          <div className="p-6 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
            <AlertTriangle size={20} className="text-[#800020] mb-2" />
            <p className="text-3xl font-extrabold text-[#800020]">{stats.openMissions}</p>
            <p className="text-xs font-semibold text-[#3E615B] mt-1">Open Missions</p>
          </div>
          <div className="p-6 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
            <CheckCircle2 size={20} className="text-[#3E8E7E] mb-2" />
            <p className="text-3xl font-extrabold text-[#123B36]">{stats.reports}</p>
            <p className="text-xs font-semibold text-[#3E615B] mt-1">Verified Reports</p>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function NgosPage() {
  const navigate = useNavigate();
  const [ngos, setNgos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getNgos()
      .then((data) => {
        if (active && Array.isArray(data)) setNgos(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      <section className="py-12 px-4 sm:px-8 w-full flex-1 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#1B4332]">
              NGOs
            </span>
            <h1 className="text-3xl sm:text-4xl font-fraunces text-[#1C1F1E] mt-1">
              Registered Relief Organizations
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate(getStoredNgo() ? "/ngo-dashboard" : "/ngo-login")}
            className="px-5 py-2.5 rounded-full bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold transition cursor-pointer"
          >
            NGO Portal
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-[#5C6360]">Loading organizations...</p>
        ) : ngos.length === 0 ? (
          <p className="text-sm text-[#5C6360]">No NGOs registered yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ngos.map((ngo) => (
              <div
                key={ngo.id}
                className="p-5 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 flex items-start justify-between gap-4 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]"
              >
                <div>
                  <h3 className="font-bold text-[#1C1F1E]">
                    {ngo.organization_name}
                  </h3>
                  <p className="text-xs text-[#5C6360] mt-1">
                    {ngo.location || "India"}
                  </p>
                  {ngo.website && (
                    <p className="text-xs text-[#1B4332] mt-2">{ngo.website}</p>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E3EDE8] text-[#1B4332] shrink-0">
                  {ngo.status || "Verified"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}

export function DisastersPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getRequests()
      .then((data) => {
        if (active && Array.isArray(data)) {
          setRequests(
            data.filter((r) => r.status !== "completed" && r.status !== "cancelled")
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const geocoded = requests.filter(
    (r) => typeof r.latitude === "number" && typeof r.longitude === "number"
  );
  const mapCenter =
    geocoded.length > 0
      ? [geocoded[0].latitude, geocoded[0].longitude]
      : [28.6139, 77.209];

  return (
    <PublicLayout>
      {({ openCampaignModal }) => (
        <section className="py-12 px-4 sm:px-8 w-full flex-1 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#D96B43]">
                Disasters
              </span>
              <h1 className="text-3xl sm:text-4xl font-fraunces text-[#1C1F1E] mt-1">
                Active Relief Requirements
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/impact-map")}
                className="px-5 py-2.5 rounded-full border border-[#A9CDB8] bg-[#FFFFFF] hover:bg-[#E4EEEA] text-[#123B36] text-sm font-semibold transition cursor-pointer"
              >
                Full-Screen Map
              </button>
              <button
                type="button"
                onClick={openCampaignModal}
                className="px-5 py-2.5 rounded-full bg-[#1B4332] hover:bg-[#143326] text-white text-sm font-semibold transition cursor-pointer"
              >
                Respond to a Mission
              </button>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden border border-white/75 shadow-[0_12px_28px_rgba(18,59,54,0.12)]">
            <MapContainer
              center={mapCenter}
              zoom={5}
              style={{ height: "450px", width: "100%" }}
            >
              <MapRecenter center={mapCenter} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {geocoded.length > 0 ? (
                geocoded.map((req) => (
                  <Marker key={req.id} position={[req.latitude, req.longitude]}>
                    <Popup>
                      <strong>{req.title}</strong>
                      <br />
                      {req.district || req.state || "India"} ({req.urgency})
                    </Popup>
                  </Marker>
                ))
              ) : (
                <Marker position={[28.6139, 77.209]}>
                  <Popup>Active Relief Hub</Popup>
                </Marker>
              )}
            </MapContainer>
          </div>

          {loading ? (
            <p className="text-sm text-[#5C6360]">Loading active missions...</p>
          ) : requests.length === 0 ? (
            <p className="text-sm text-[#5C6360]">No active disaster requests right now.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="p-5 rounded-2xl bg-transparent backdrop-blur-xs border border-white/75 space-y-2.5 shadow-[0_10px_24px_rgba(18,59,54,0.12),inset_0_1px_1px_rgba(255,255,255,0.8)] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[0_18px_36px_rgba(18,59,54,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#FDF2F0] text-[#B84A39]">
                      <AlertTriangle size={12} />
                      {req.urgency}
                    </span>
                    <span className="text-xs text-[#5C6360]">
                      {req.district || req.state || "India"}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-[#1C1F1E]">{req.title}</h3>
                  <p className="text-xs text-[#5C6360] leading-relaxed">
                    {req.description}
                  </p>
                  {req.required_skills && (
                    <p className="text-[11px] font-semibold text-[#1B4332]">
                      Skills: {req.required_skills}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </PublicLayout>
  );
}
