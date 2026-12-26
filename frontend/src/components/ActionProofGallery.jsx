import { useEffect, useState } from "react";
import { Camera, MapPin } from "lucide-react";
import { getFieldReports, getMediaUrl } from "../api/api";
import NGOHeader from "./NGOHeader";

function ActionProofGallery() {
  const [fieldReports, setFieldReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getFieldReports()
      .then((data) => {
        if (!active) return;
        setFieldReports(Array.isArray(data) ? data : []);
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
    <div className="min-h-screen bg-[#E4EEEA] text-[#123B36]">
      <NGOHeader />
      <main className="relative z-10 max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-fraunces text-[#123B36] flex items-center gap-2.5">
              <Camera size={26} className="text-[#3E8E7E]" />
              Action Proof <span className="text-[#800020]">Gallery</span>
            </h1>
            <p className="text-sm text-[#3E615B] mt-1">
              Verified field reports and impact proofs submitted by volunteers.
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/85 border border-[#A9CDB8] text-[#123B36]">
            {fieldReports.length} {fieldReports.length === 1 ? "Report" : "Reports"}
          </span>
        </div>

        {loading ? (
          <div className="bg-white/80 border border-[#A9CDB8]/80 rounded-2xl p-6 text-sm text-[#3E615B]">
            Loading field reports...
          </div>
        ) : fieldReports.length === 0 ? (
          <div className="bg-white/80 border border-[#A9CDB8]/80 rounded-2xl p-8 text-sm text-[#3E615B] text-center">
            No field reports submitted yet. Reports submitted by volunteers will
            appear here with impact verification details.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {fieldReports.map((rep) => (
              <div
                key={rep.id}
                className="bg-white/35 backdrop-blur-xs border border-white/75 rounded-2xl p-5 space-y-2.5 shadow-[0_12px_28px_rgba(18,59,54,0.1),inset_0_1px_1px_rgba(255,255,255,0.85)] transition-all duration-200 hover:-translate-y-1 hover:scale-[1.02] hover:bg-white/50 hover:shadow-[0_18px_36px_rgba(18,59,54,0.2)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-[#123B36]">
                    {rep.request_title || `Report #${rep.id}`}
                  </span>
                  {rep.proof_verified && (
                    <span className="text-[10px] bg-[#E4EEEA] text-[#123B36] border border-[#A9CDB8] px-2.5 py-0.5 rounded-full font-bold uppercase">
                      Verified
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#800020] font-semibold">
                  Beneficiaries Helped: {rep.beneficiaries_helped}
                </p>
                {rep.proof_image_url && (
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#A9CDB8]/70 bg-white/60">
                    <img
                      src={getMediaUrl(rep.proof_image_url)}
                      alt={rep.proof_label || "Field proof photo"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                {rep.proof_label && (
                  <p className="text-xs font-medium text-[#123B36]">
                    {rep.proof_label}
                  </p>
                )}
                {rep.latitude != null && rep.longitude != null && (
                  <p className="text-[11px] font-mono text-[#3E615B] flex items-center gap-1">
                    <MapPin size={11} className="text-[#3E8E7E]" />
                    {Number(rep.latitude).toFixed(4)}, {Number(rep.longitude).toFixed(4)}
                  </p>
                )}
                {rep.notes && (
                  <p className="text-xs text-[#3E615B] leading-relaxed">
                    {rep.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default ActionProofGallery;
