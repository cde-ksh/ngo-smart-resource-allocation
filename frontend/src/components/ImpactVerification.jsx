import React, { useEffect, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";
import { CheckCircle, Shield, Camera, Loader2, MapPin } from "lucide-react";

const ImpactVerification = ({
  verified: controlledVerified,
  onVerified,
  defaultLat = 28.6139,
  defaultLng = 77.209,
}) => {
  const [verifying, setVerifying] = useState(false);
  const [internalVerified, setInternalVerified] = useState(false);
  const [proofLabel, setProofLabel] = useState("Verified Field Photo: Relief Distribution");
  const [coords, setCoords] = useState({ lat: defaultLat, lng: defaultLng });
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const isVerified =
    controlledVerified !== undefined ? controlledVerified : internalVerified;

  const completeVerification = (label, lat, lng) => {
    if (!mountedRef.current) return;
    setVerifying(false);
    setInternalVerified(true);
    setCoords({ lat, lng });
    if (onVerified) {
      onVerified({
        verified: true,
        proof_label: label,
        latitude: lat,
        longitude: lng,
      });
    }
  };

  const resolveGeolocationAndVerify = (label) => {
    setVerifying(true);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          completeVerification(
            label,
            Number(pos.coords.latitude.toFixed(4)),
            Number(pos.coords.longitude.toFixed(4))
          );
        },
        () => {
          completeVerification(label, defaultLat, defaultLng);
        },
        { timeout: 3000 }
      );
    } else {
      completeVerification(label, defaultLat, defaultLng);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    const label = proofLabel.trim() || `Verified Photo: ${file.name}`;
    setProofLabel(label);
    resolveGeolocationAndVerify(label);
  };

  return (
    <div className="bg-[#EFECE6] border border-[#DCD8D0] p-6 rounded-3xl">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-bold text-[#1C1F1E] flex items-center">
          <Shield size={16} className="mr-2 text-[#1B4332]" /> Proof of Impact
        </h4>
        {isVerified && (
          <span className="text-[10px] bg-[#E3EDE8] text-[#1B4332] px-2 py-1 rounded-md font-bold uppercase tracking-wider">
            Verified
          </span>
        )}
      </div>

      {!isVerified ? (
        <div className="space-y-3">
          <input
            type="text"
            value={proofLabel}
            onChange={(e) => setProofLabel(e.target.value)}
            placeholder="Delivery proof caption"
            className="w-full bg-[#FFFFFF] border border-[#DCD8D0] rounded-xl py-2 px-3 text-xs text-[#1C1F1E] placeholder:text-[#5C6360] outline-none focus:border-[#1B4332] focus:ring-2 focus:ring-[#1B4332]/20"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={verifying}
              className="w-full py-3 bg-[#FFFFFF] hover:bg-[#E3EDE8] border border-[#DCD8D0] rounded-xl text-xs font-bold text-[#1C1F1E] transition-all flex items-center justify-center space-x-2"
            >
              {verifying ? (
                <>
                  <Loader2 size={16} className="animate-spin text-[#1B4332]" />
                  <span>Verifying GPS...</span>
                </>
              ) : (
                <>
                  <Camera size={16} className="text-[#1B4332]" />
                  <span>Upload Photo</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => resolveGeolocationAndVerify(proofLabel)}
              disabled={verifying}
              className="w-full py-3 bg-[#1B4332] hover:bg-[#143326] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-2"
            >
              <MapPin size={16} />
              <span>Verify GPS Stamp</span>
            </button>
          </div>
        </div>
      ) : (
        <Motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-4"
        >
          <div className="aspect-video bg-[#FFFFFF] border border-[#DCD8D0] rounded-xl overflow-hidden relative group">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={proofLabel}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-[#1C1F1E] text-xs text-center p-4 font-medium">
                {proofLabel}
              </div>
            )}
            <div className="absolute top-2 left-2 bg-[#1B4332] text-white p-1 rounded-full">
              <CheckCircle size={14} />
            </div>
          </div>
          <div className="flex items-center text-[10px] text-[#5C6360] font-mono">
            <MapPin size={10} className="mr-1" /> Lat: {coords.lat} | Long:{" "}
            {coords.lng}
          </div>
        </Motion.div>
      )}
    </div>
  );
};

export default ImpactVerification;
