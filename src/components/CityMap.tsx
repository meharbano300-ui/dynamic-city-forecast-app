import { useEffect, useState } from "react";

export function CityMap({
  lat,
  lon,
  label,
}: {
  lat: number;
  lon: number;
  label: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [Comp, setComp] = useState<null | {
    MapContainer: any;
    TileLayer: any;
    Marker: any;
    Popup: any;
    Circle: any;
    useMap: any;
    L: any;
  }>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const rl = await import("react-leaflet");
      const L = (await import("leaflet")).default;

      // Fix default marker icons (Leaflet needs explicit URLs in bundlers)
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });
      if (!alive) return;
      setComp({ ...rl, L });
      setMounted(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!mounted || !Comp) {
    return (
      <div className="h-full w-full rounded-2xl bg-muted/30 grid place-items-center text-xs text-muted-foreground">
        Loading map…
      </div>
    );
  }

  const { MapContainer, TileLayer, Marker, Popup, Circle } = Comp;
  return (
    <MapContainer
      key={`${lat},${lon}`}
      center={[lat, lon]}
      zoom={10}
      scrollWheelZoom={false}
      className="h-full w-full rounded-2xl"
      style={{ minHeight: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Circle
        center={[lat, lon]}
        radius={6000}
        pathOptions={{ color: "#22d3ee", fillColor: "#22d3ee", fillOpacity: 0.18, weight: 2 }}
      />
      <Marker position={[lat, lon]}>
        <Popup>{label}</Popup>
      </Marker>
    </MapContainer>
  );
}

export default CityMap;
