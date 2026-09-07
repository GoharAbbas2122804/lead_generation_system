'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef } from 'react';
import type { GlobeMethods } from 'react-globe.gl';

const Globe = dynamic(() => import('react-globe.gl'), { ssr: false });

type Props = {
  lat: number;
  lng: number;
  label: string;
  radiusKm: number;
  locationMode: 'preset' | 'globe';
  onPick: (lat: number, lng: number) => void;
};

type Marker = { lat: number; lng: number; label: string };

export function TargetingGlobe({ lat, lng, label, radiusKm, locationMode, onPick }: Props) {
  const globeRef = useRef<GlobeMethods>(null);

  useEffect(() => {
    if (globeRef.current) {
      globeRef.current.pointOfView({ lat, lng, altitude: 2.0 }, 1200);
    }
  }, [lat, lng]);

  const markers = useMemo<Marker[]>(() => [{ lat, lng, label }], [lat, lng, label]);
  const rings = useMemo(() => [{ lat, lng, maxRadius: Math.min(16, Math.max(1.8, radiusKm / 5)) }], [lat, lng, radiusKm]);

  return <div className="target-globe-wrap" aria-label={`Targeting globe centered on ${label}, radius ${radiusKm} kilometers`}><div className="target-globe-grid" /><Globe
    ref={globeRef as unknown as React.MutableRefObject<GlobeMethods | undefined>}
    width={760}
    height={480}
    backgroundColor="rgba(0,0,0,0)"
    globeImageUrl="https://unpkg.com/three-globe/example/img/earth-night.jpg"
    bumpImageUrl="https://unpkg.com/three-globe/example/img/earth-topology.png"
    showAtmosphere
    atmosphereColor="#98c0ef"
    atmosphereAltitude={0.17}
    showGraticules
    pointColor={() => '#d8ecf8'}
    pointAltitude={0.16}
    pointRadius={0.34}
    pointLabel={(point) => `<div class="globe-tooltip"><strong>${(point as Marker).label}</strong><span>${(point as Marker).lat.toFixed(3)}°, ${(point as Marker).lng.toFixed(3)}°</span></div>`}
    pointsData={markers}
    ringsData={rings}
    ringColor={() => '#663af3'}
    ringMaxRadius={(ring) => (ring as { maxRadius: number }).maxRadius}
    ringPropagationSpeed={1.8}
    ringRepeatPeriod={1600}
    onGlobeClick={({ lat: clickedLat, lng: clickedLng }) => onPick(clickedLat, clickedLng)}
  /><div className="target-globe-hud"><span className="hud-kicker"><i />{locationMode === 'globe' ? 'Manual pin' : 'Selected market'}</span><strong>{label}</strong><span>{lat.toFixed(3)}° · {lng.toFixed(3)}°</span></div><div className="target-globe-radius"><span className="radius-orbit" /><b>{radiusKm} km</b><small>target radius</small></div><div className="target-globe-hint">Click anywhere on the globe to move the target pin</div></div>;
}
