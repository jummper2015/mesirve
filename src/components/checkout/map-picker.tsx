"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

export type LatLng = { lat: number; lng: number };

const pinIcon = L.divIcon({
  className: "mesirve-pin",
  html: '<span style="display:block;width:24px;height:24px;border-radius:9999px;background:#E04E22;border:4px solid #fff;box-shadow:0 6px 18px rgba(20,17,15,.38)"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function ClickHandler({ onPick }: { onPick: (point: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onPick({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

function FlyTo({
  target,
  zoom = 15,
}: {
  target: (LatLng & { nonce: number }) | null;
  zoom?: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), zoom), {
      duration: 0.7,
    });
  }, [map, target, zoom]);

  return null;
}

export function MapPicker({
  value,
  center,
  onChange,
  labels,
}: {
  value: LatLng | null;
  center: LatLng;
  onChange: (value: LatLng) => void;
  labels: {
    search: string;
    adjust: string;
    searching: string;
    noResults: string;
  };
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    { label: string; lat: number; lng: number }[]
  >([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<(LatLng & { nonce: number }) | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 3) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `/api/geocode?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        const data = (await response.json()) as {
          results?: { label: string; lat: number; lng: number }[];
        };
        setResults(data.results ?? []);
        setOpen(true);
      } catch {
        /* búsqueda cancelada o sin red */
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < 3) {
      setResults([]);
      setOpen(false);
      setSearching(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative border-b border-line p-2.5">
        <div className="flex items-center gap-2 rounded-xl bg-cream px-3">
          <Search className="size-4 shrink-0 text-muted" strokeWidth={2} />
          <input
            type="text"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder={labels.search}
            className="h-10 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-muted/80"
            aria-label={labels.search}
          />
          {searching ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setResults([]);
                setOpen(false);
              }}
              aria-label="×"
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        {open && query.trim().length >= 3 ? (
          <div className="absolute inset-x-2.5 top-[58px] z-10 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_18px_40px_-24px_rgba(20,17,15,0.45)]">
            {results.length === 0 ? (
              <p className="px-3 py-3 text-[12px] text-muted">
                {labels.noResults}
              </p>
            ) : (
              <ul className="max-h-56 overflow-y-auto">
                {results.map((result) => (
                  <li key={`${result.lat}-${result.lng}-${result.label}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ lat: result.lat, lng: result.lng });
                        setFocus({ ...result, nonce: Date.now() });
                        setOpen(false);
                        setQuery(result.label.split(",")[0] ?? result.label);
                      }}
                      className="block w-full px-3 py-2.5 text-left text-[12px] leading-snug text-ink transition-colors hover:bg-cream"
                    >
                      {result.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>

      <div className="relative z-0 isolate h-[300px] w-full">
        <MapContainer
          key={`${center.lat.toFixed(3)}-${center.lng.toFixed(3)}`}
          center={[center.lat, center.lng]}
          zoom={13}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onPick={onChange} />
          <FlyTo target={focus} />
          {value ? (
            <Marker
              position={[value.lat, value.lng]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const point = event.target.getLatLng();
                  onChange({ lat: point.lat, lng: point.lng });
                },
              }}
            />
          ) : null}
        </MapContainer>
      </div>

      <p className="border-t border-line px-3 py-2.5 text-[11px] leading-relaxed text-muted">
        {labels.adjust}
      </p>
    </div>
  );
}
