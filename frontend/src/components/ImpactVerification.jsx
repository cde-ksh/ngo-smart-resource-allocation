import React, { useEffect, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";
import {
  CheckCircle,
  Shield,
  Camera,
  Loader2,
  MapPin,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import { uploadFieldReportImage } from "../api/api";

const ImpactVerification = ({
  onVerified,
  defaultLat = null,
  defaultLng = null,
  fallbackLocationLabel = "selected mission location",
}) => {
  const [uploading, setUploading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsVerified, setGpsVerified] = useState(false);
  const [gpsSource, setGpsSource] = useState("");
  const [proofLabel, setProofLabel] = useState(
    "Verified Field Photo: Relief Distribution"
  );
  const [proofImageUrl, setProofImageUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState(null);
  const [coords, setCoords] = useState({
    lat: defaultLat,
    lng: defaultLng,
  });
  const [error, setError] = useState("");
  const [gpsWarning, setGpsWarning] = useState("");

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

  const emitUpdate = (overrides = {}) => {
    if (!onVerified) return;
    const nextVerified =
      overrides.verified !== undefined
        ? overrides.verified
        : Boolean(gpsVerified || proofImageUrl);
    onVerified({
      verified: nextVerified,
      proof_label:
        overrides.proof_label !== undefined
          ? overrides.proof_label
          : proofLabel.trim(),
      proof_image_url:
        overrides.proof_image_url !== undefined
          ? overrides.proof_image_url
          : proofImageUrl,
      latitude:
        overrides.latitude !== undefined ? overrides.latitude : coords.lat,
      longitude:
        overrides.longitude !== undefined ? overrides.longitude : coords.lng,
    });
  };

  const handleLabelChange = (e) => {
    const val = e.target.value;
    setProofLabel(val);
    emitUpdate({ proof_label: val.trim() });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    try {
      const res = await uploadFieldReportImage(file);
      if (!mountedRef.current) return;
      const uploadedUrl = res?.proof_image_url || "";
      setProofImageUrl(uploadedUrl);
      const nextLabel = proofLabel.trim() || `Field Photo: ${file.name}`;
      setProofLabel(nextLabel);
      emitUpdate({
        verified: true,
        proof_label: nextLabel,
        proof_image_url: uploadedUrl,
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err.message || "Failed to upload proof photo.");
      setPreviewUrl(null);
      setProofImageUrl("");
    } finally {
      if (mountedRef.current) setUploading(false);
      e.target.value = "";
    }
  };

  const handleVerifyGps = () => {
    setError("");
    setGpsWarning("");
    setLocating(true);

    const applyFallbackCoords = (reason) => {
      if (!mountedRef.current) return;
      setLocating(false);
      if (defaultLat != null && defaultLng != null) {
        const lat = Number(Number(defaultLat).toFixed(4));
        const lng = Number(Number(defaultLng).toFixed(4));
        setCoords({ lat, lng });
        setGpsVerified(true);
        setGpsSource("mission");
        setGpsWarning(
          `${reason} Using coordinates from ${fallbackLocationLabel}.`
        );
        emitUpdate({
          verified: true,
          latitude: lat,
          longitude: lng,
        });
      } else {
        setError(
          `${reason} Please allow location access in your browser and try again.`
        );
      }
    };

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      applyFallbackCoords("Geolocation is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setCoords({ lat, lng });
        setGpsVerified(true);
        setGpsSource("device");
        setLocating(false);
        emitUpdate({
          verified: true,
          latitude: lat,
          longitude: lng,
        });
      },
      (geoErr) => {
        const reason =
          geoErr?.code === 1
            ? "Location permission was denied."
            : geoErr?.code === 3
            ? "Location request timed out."
            : "Could not read your GPS position.";
        applyFallbackCoords(reason);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setProofImageUrl("");
    setGpsVerified(false);
    setGpsSource("");
    setCoords({ lat: defaultLat, lng: defaultLng });
    setError("");
    setGpsWarning("");
    emitUpdate({
      verified: false,
      proof_image_url: "",
      latitude: defaultLat,
      longitude: defaultLng,
    });
  };

  const hasProof = Boolean(proofImageUrl || gpsVerified);

  return (
    <div className="bg-white/50 backdrop-blur-xs border border-[#A9CDB8]/80 p-5 rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-[#123B36] flex items-center">
          <Shield size={16} className="mr-2 text-[#3E8E7E]" /> Proof of Impact
        </h4>
        <div className="flex items-center gap-2">
          {hasProof && (
            <span className="text-[10px] bg-[#3E8E7E]/15 border border-[#A9CDB8] text-[#123B36] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
              {proofImageUrl && gpsVerified
                ? "Photo + GPS Verified"
                : proofImageUrl
                ? "Photo Attached"
                : "GPS Verified"}
            </span>
          )}
          {hasProof && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3E615B] hover:text-[#123B36] transition"
              title="Reset proof"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          )}
        </div>
      </div>

      <input
        type="text"
        value={proofLabel}
        onChange={handleLabelChange}
        placeholder="Delivery proof caption"
        className="w-full bg-white/80 border border-[#A9CDB8] rounded-xl py-2.5 px-3.5 text-xs text-[#123B36] placeholder:text-[#3E615B]/60 outline-none focus:border-[#3E8E7E] focus:ring-2 focus:ring-[#3E8E7E]/20 transition"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="w-full py-2.5 bg-white/85 hover:bg-white border border-[#A9CDB8] rounded-xl text-xs font-bold text-[#123B36] transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 size={15} className="animate-spin text-[#3E8E7E]" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <Camera size={15} className="text-[#3E8E7E]" />
              <span>{proofImageUrl ? "Replace Photo" : "Upload Photo"}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleVerifyGps}
          disabled={locating}
          className="w-full py-2.5 bg-[#123B36] hover:bg-[#3E8E7E] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {locating ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Locating...</span>
            </>
          ) : (
            <>
              <MapPin size={15} />
              <span>{gpsVerified ? "Re-verify GPS" : "Verify GPS Stamp"}</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-[11px] text-red-700 font-medium">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {gpsWarning && (
        <p className="text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2">
          {gpsWarning}
        </p>
      )}

      {(previewUrl || gpsVerified) && (
        <Motion.div
          initial={{ scale: 0.97, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-2.5 pt-1"
        >
          {previewUrl && (
            <div className="aspect-video bg-white/80 border border-[#A9CDB8] rounded-xl overflow-hidden relative">
              <img
                src={previewUrl}
                alt={proofLabel || "Proof photo"}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 left-2 bg-[#123B36] text-white p-1 rounded-full shadow">
                <CheckCircle size={14} />
              </div>
            </div>
          )}

          {gpsVerified && coords.lat != null && coords.lng != null && (
            <div className="flex items-center justify-between text-[11px] text-[#3E615B] font-mono bg-white/60 border border-[#A9CDB8]/70 rounded-lg px-3 py-1.5">
              <span className="flex items-center gap-1.5">
                <MapPin size={12} className="text-[#3E8E7E]" />
                Lat: {coords.lat} | Long: {coords.lng}
              </span>
              <span className="font-sans text-[10px] font-semibold uppercase tracking-wide text-[#123B36]">
                {gpsSource === "device" ? "Live GPS" : "Mission Pin"}
              </span>
            </div>
          )}
        </Motion.div>
      )}
    </div>
  );
};

export default ImpactVerification;
