"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer } from "react-leaflet";

const pinIcon = L.divIcon({
  className: "mesirve-pin",
  html: '<span style="display:block;width:24px;height:24px;border-radius:9999px;background:#E04E22;border:4px solid #fff;box-shadow:0 6px 18px rgba(20,17,15,.38)"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

export function OrderMap({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="relative z-0 isolate h-[260px] overflow-hidden rounded-2xl border border-line">
      <MapContainer
        center={[lat, lng]}
        zoom={15}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} icon={pinIcon} />
      </MapContainer>
    </div>
  );
}
