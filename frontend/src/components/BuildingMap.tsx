import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { BuildingResponse, EmergencyIncidentResponse } from "../types/domain";

interface BuildingMapProps {
  buildings: BuildingResponse[];
  incidents?: EmergencyIncidentResponse[];
  selectedId?: number | null;
  onSelect?: (buildingId: number) => void;
  className?: string;
}

function markerIcon(active: boolean, selected: boolean): L.DivIcon {
  const color = active ? "#dc2626" : selected ? "#0f766e" : "#123f8f";
  const ring = active ? '<span class="salama-access-marker-pulse"></span>' : "";
  return L.divIcon({
    className: "salama-access-marker",
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    popupAnchor: [0, -34],
    html: `<span class="salama-access-marker-wrap" style="--marker-color:${color}">${ring}<svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M17 41C17 41 32 26.5 32 16C32 7.7 25.3 1 17 1C8.7 1 2 7.7 2 16C2 26.5 17 41 17 41Z" fill="${color}" stroke="white" stroke-width="2.5"/><circle cx="17" cy="16" r="5.5" fill="white"/></svg></span>`,
  });
}

export function BuildingMap({ buildings, incidents = [], selectedId = null, onSelect, className }: BuildingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const fittedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
    }).setView([39.5, -98.35], 4);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      fittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) {
      return;
    }
    layer.clearLayers();

    const activeBuildingIds = new Set(incidents.filter((incident) => incident.status === "ACTIVE").map((incident) => incident.buildingId));
    const located = buildings.filter(
      (building) => building.latitude !== null && building.longitude !== null,
    );

    for (const building of located) {
      const active = activeBuildingIds.has(building.id);
      const marker = L.marker([building.latitude as number, building.longitude as number], {
        icon: markerIcon(active, building.id === selectedId),
        title: building.name,
        alt: `${building.name}${active ? " — active emergency" : ""}`,
        keyboard: true,
      });

      const popup = document.createElement("div");
      popup.className = "min-w-48 p-1";
      const title = document.createElement("p");
      title.className = "text-sm font-bold text-slate-900";
      title.textContent = building.name;
      const address = document.createElement("p");
      address.className = "mt-1 text-xs text-slate-600";
      address.textContent = [building.addressLine, building.city].filter(Boolean).join(", ");
      popup.append(title, address);
      if (active) {
        const alert = document.createElement("p");
        alert.className = "mt-2 inline-flex rounded-full bg-red-50 px-2 py-1 text-xs font-bold text-red-700";
        alert.textContent = "Active emergency";
        popup.append(alert);
      }
      marker.bindPopup(popup);
      if (onSelect) {
        marker.on("click", () => onSelect(building.id));
      }
      marker.addTo(layer);
    }

    if (!fittedRef.current && located.length > 0) {
      const bounds = L.latLngBounds(located.map((building) => [building.latitude as number, building.longitude as number]));
      map.fitBounds(bounds.pad(0.25), { maxZoom: 14 });
      fittedRef.current = true;
    } else if (!fittedRef.current && located.length === 0) {
      map.setView([39.5, -98.35], 4);
    }
  }, [buildings, incidents, onSelect, selectedId]);

  return (
    <div
      ref={containerRef}
      className={className ?? "h-[420px] w-full"}
      role="application"
      aria-label="Map of registered Salama Access buildings. Use the building list for a keyboard-accessible alternative."
    />
  );
}
