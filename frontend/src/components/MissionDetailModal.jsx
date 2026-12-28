import { useEffect } from "react";
import {
  Building2,
  Car,
  Clock,
  MapPin,
  Phone,
  ShieldAlert,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { getMediaUrl } from "../api/api";

const URGENCY_BADGE = {
  critical: "bg-red-600 text-white",
  high: "bg-red-500 text-white",
  medium: "bg-[#3E8E7E]/15 text-[#123B36] border border-[#A9CDB8]",
  low: "bg-white/80 text-[#3E615B] border border-[#A9CDB8]",
};

function MissionDetailModal({
  mission,
  ngoName = "",
  onClose,
  primaryAction = null,
}) {
  useEffect(() => {
    if (!mission) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mission, onClose]);

  if (!mission) return null;

  const urgency = (mission.urgency || "medium").toLowerCase();
  const isPriority = urgency === "critical" || urgency === "high";
  const skills = (mission.required_skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const distanceKm =
    typeof mission.distance_km === "number"
      ? mission.distance_km
      : typeof mission._distanceKm === "number"
      ? mission._distanceKm
      : null;

  return (
    <div
      className="fixed inset-0 z-[1250] bg-[#123B36]/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#F4F8F6]/98 backdrop-blur-md border border-white/90 rounded-3xl shadow-[0_24px_64px_rgba(18,59,54,0.3)] p-6 sm:p-7 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {mission.image_url && (
              <img
                src={getMediaUrl(mission.image_url)}
                alt={mission.title}
                className="w-16 h-16 rounded-2xl object-cover border border-[#A9CDB8] bg-white shrink-0"
              />
            )}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {ngoName && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#E4EEEA] border border-[#A9CDB8] text-[#123B36]">
                    <Building2 size={11} className="text-[#3E8E7E]" />
                    {ngoName}
                  </span>
                )}
                <span
                  className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    URGENCY_BADGE[urgency] || URGENCY_BADGE.medium
                  }`}
                >
                  {urgency}
                </span>
                <span className="capitalize text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]">
                  {mission.status || "pending"}
                </span>
                {mission.recommendation_score != null && (
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      isPriority
                        ? "bg-red-100 text-red-700"
                        : "bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36]"
                    }`}
                  >
                    Score {mission.recommendation_score}
                  </span>
                )}
              </div>

              <h2 className="text-2xl font-fraunces text-[#123B36] leading-tight">
                {mission.title}
              </h2>

              {mission.mission_category && (
                <p className="text-xs font-semibold text-[#3E615B]">
                  {mission.mission_category}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close mission details"
            className="p-2 rounded-full bg-white/80 hover:bg-white border border-[#A9CDB8] text-[#123B36] transition cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Description */}
        {mission.description && (
          <div className="bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-4 space-y-1">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B]">
              Mission Overview
            </h3>
            <p className="text-sm text-[#123B36] leading-relaxed">
              {mission.description}
            </p>
          </div>
        )}

        {/* Recommendation Reason (if available) */}
        {mission.reason && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-semibold border ${
              isPriority
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-[#E4EEEA] border-[#A9CDB8] text-[#123B36]"
            }`}
          >
            Why recommended: {mission.reason}
          </div>
        )}

        {/* Skills */}
        {skills.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#3E615B]">
              Required Skills
            </h3>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill, idx) => (
                <span
                  key={idx}
                  className="text-xs font-semibold px-3 py-1 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Key Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
            <MapPin size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                Location
              </p>
              <p className="font-semibold text-[#123B36] mt-0.5">
                {[mission.district, mission.state].filter(Boolean).join(", ") ||
                  "Location TBD"}
              </p>
              {mission.address && (
                <p className="text-xs text-[#3E615B] mt-0.5">{mission.address}</p>
              )}
              {distanceKm != null && (
                <span className="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#3E8E7E]/10 border border-[#A9CDB8]/70 text-[#123B36]">
                  {distanceKm < 1
                    ? `${Math.round(distanceKm * 1000)} m away`
                    : `${distanceKm.toFixed(1)} km away`}
                </span>
              )}
            </div>
          </div>

          <div className="bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
            <Clock size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                Schedule &amp; Duration
              </p>
              <p className="font-semibold text-[#123B36] mt-0.5">
                {mission.is_immediate
                  ? "Immediate Deployment"
                  : mission.start_datetime || "TBD"}
              </p>
              {mission.estimated_duration && (
                <p className="text-xs text-[#3E615B] mt-0.5">
                  Estimated: {mission.estimated_duration}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
            <Users size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                Team Required
              </p>
              <p className="font-semibold text-[#123B36] mt-0.5">
                {mission.volunteers_required || 1}{" "}
                {(mission.volunteers_required || 1) === 1
                  ? "volunteer"
                  : "volunteers"}
              </p>
            </div>
          </div>

          {mission.transport_requirement && (
            <div className="bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
              <Car size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                  Transport
                </p>
                <p className="font-semibold text-[#123B36] mt-0.5">
                  {mission.transport_requirement}
                </p>
              </div>
            </div>
          )}

          {(mission.contact_name || mission.contact_phone) && (
            <div className="sm:col-span-2 bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
              <Phone size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                  On-Site Coordinator
                </p>
                <p className="font-semibold text-[#123B36] mt-0.5">
                  {mission.contact_name || "Coordinator"}
                  {mission.contact_phone && (
                    <a
                      href={`tel:${mission.contact_phone.replace(/\s+/g, "")}`}
                      className="ml-2 text-[#3E8E7E] hover:underline font-medium"
                    >
                      {mission.contact_phone}
                    </a>
                  )}
                </p>
              </div>
            </div>
          )}

          {mission.equipment_needed && (
            <div className="sm:col-span-2 bg-white/70 border border-[#A9CDB8]/70 rounded-2xl p-3.5 flex items-start gap-2.5">
              <Wrench size={15} className="text-[#3E8E7E] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#3E615B]">
                  Equipment / Gear Needed
                </p>
                <p className="text-xs text-[#123B36] mt-0.5">
                  {mission.equipment_needed}
                </p>
              </div>
            </div>
          )}

          {mission.safety_notes && (
            <div className="sm:col-span-2 bg-red-50/80 border border-red-200 rounded-2xl p-3.5 flex items-start gap-2.5">
              <ShieldAlert size={15} className="text-[#800020] shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#800020]">
                  Safety Notes
                </p>
                <p className="text-xs text-[#800020] mt-0.5 leading-relaxed">
                  {mission.safety_notes}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-full bg-white hover:bg-[#E4EEEA] border border-[#A9CDB8] text-sm font-semibold text-[#123B36] transition cursor-pointer"
          >
            Close
          </button>
          {primaryAction}
        </div>
      </div>
    </div>
  );
}

export default MissionDetailModal;
