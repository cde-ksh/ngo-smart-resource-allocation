import { useEffect } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

export function MapRecenter({ center }) {
  const map = useMap();
  useEffect(() => {
    if (Array.isArray(center) && center.length === 2 && center[0] != null && center[1] != null) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [map, center]);
  return null;
}
