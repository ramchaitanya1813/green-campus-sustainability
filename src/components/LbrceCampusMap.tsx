import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  type MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, Loader2, MapPin, RotateCcw, Search } from 'lucide-react';
import { CAMPUS_LOCATION_SEARCH_QUERIES, CAMPUS_NAME } from '../constants';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

interface ResolvedPlace {
  id: string;
  name: string;
  address: string;
  location: LatLngPoint;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('OverQuotaMapError')
  );
}

function extractLatLng(
  loc: { lat: number | (() => number); lng: number | (() => number) } | null | undefined,
): LatLngPoint | null {
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : loc.lat;
  const lng = typeof loc.lng === 'function' ? loc.lng() : loc.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
}

interface PickerInnerProps {
  selectedLocation: string;
  pinnedPoint: LatLngPoint | null;
  onPinChange: (point: LatLngPoint | null) => void;
  searchTrigger: number;
}

const CampusPickerInner: React.FC<PickerInnerProps> = ({
  selectedLocation,
  pinnedPoint,
  onPinChange,
  searchTrigger,
}) => {
  const apiStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const map = useMap();

  const [campusCenter, setCampusCenter] = useState<ResolvedPlace | null>(null);
  const [zonePlaces, setZonePlaces] = useState<ResolvedPlace[]>([]);
  const [activePlace, setActivePlace] = useState<ResolvedPlace | null>(null);
  const [loadingCampus, setLoadingCampus] = useState(true);
  const [searchingZone, setSearchingZone] = useState(false);
  const [mapMessage, setMapMessage] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const [pinMarkerRef, pinMarker] = useAdvancedMarkerRef();
  const [pinInfoOpen, setPinInfoOpen] = useState(false);

  const campusLastKeyRef = useRef<string | null>(null);
  const campusInFlightRef = useRef<{ key: string; promise: Promise<ResolvedPlace | null> } | null>(null);
  const zoneLastKeyRef = useRef<string | null>(null);
  const zoneInFlightRef = useRef<{ key: string; promise: Promise<ResolvedPlace[]> } | null>(null);

  const onPinChangeRef = useRef(onPinChange);
  onPinChangeRef.current = onPinChange;

  // 1. Dynamically resolve the real LBRCE Mylavaram campus center via Places API (New).
  useEffect(() => {
    if (!placesLib) return;
    const key = 'LBRCE_CAMPUS_CENTER';
    if (campusLastKeyRef.current === key) return;

    let cancelled = false;
    setLoadingCampus(true);
    setMapMessage(null);

    const run = async (): Promise<ResolvedPlace | null> => {
      const { places } = await placesLib.Place.searchByText({
        textQuery: CAMPUS_LOCATION_SEARCH_QUERIES['LBRCE Campus (General)'],
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        maxResultCount: 1,
        language: 'en',
        region: 'IN',
      });
      const first = places?.[0];
      const pt = extractLatLng(first?.location);
      if (!first || !pt) return null;
      return {
        id: first.id || 'lbrce-main',
        name: first.displayName || CAMPUS_NAME,
        address: first.formattedAddress || 'Mylavaram, Andhra Pradesh',
        location: pt,
      };
    };

    const existing = campusInFlightRef.current;
    const promise = existing && existing.key === key ? existing.promise : run();
    campusInFlightRef.current = { key, promise };

    promise
      .then((place) => {
        if (cancelled) return;
        campusLastKeyRef.current = key;
        if (place) {
          setCampusCenter(place);
        } else {
          setMapMessage('Could not locate LBRCE Mylavaram automatically. Try searching or using GPS.');
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        campusLastKeyRef.current = key;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setMapMessage('Unable to load campus coordinates from Google Maps right now.');
      })
      .finally(() => {
        if (!cancelled) setLoadingCampus(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  // 2. When the student picks a campus place (Canteen, Garden, Library, branch block)
  //    or clicks "Locate on Map", query Places API (New) biased near the real campus center.
  const campusLat = campusCenter?.location.lat ?? null;
  const campusLng = campusCenter?.location.lng ?? null;

  useEffect(() => {
    if (!placesLib || campusLat === null || campusLng === null) return;
    if (selectedLocation === 'LBRCE Campus (General)' && searchTrigger === 0) {
      setZonePlaces([]);
      setActivePlace(null);
      if (map) {
        map.panTo({ lat: campusLat, lng: campusLng });
        map.setZoom(17);
      }
      return;
    }

    const queryText =
      CAMPUS_LOCATION_SEARCH_QUERIES[selectedLocation] ||
      `${selectedLocation}, Lakireddy Bali Reddy College of Engineering, Mylavaram`;
    const key = `${selectedLocation}::${searchTrigger}`;
    if (zoneLastKeyRef.current === key) return;

    let cancelled = false;
    setSearchingZone(true);
    setMapMessage(null);

    const run = async (): Promise<ResolvedPlace[]> => {
      const { places } = await placesLib.Place.searchByText({
        textQuery: queryText,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: {
          center: { lat: campusLat, lng: campusLng },
          radius: 800,
        },
        maxResultCount: 3,
        language: 'en',
        region: 'IN',
      });
      const results: ResolvedPlace[] = [];
      for (const p of places || []) {
        const pt = extractLatLng(p.location);
        if (!pt) continue;
        results.push({
          id: p.id || `${p.displayName}-${pt.lat}`,
          name: p.displayName || selectedLocation,
          address: p.formattedAddress || 'LBRCE Campus, Mylavaram',
          location: pt,
        });
      }
      return results;
    };

    const existing = zoneInFlightRef.current;
    const promise = existing && existing.key === key ? existing.promise : run();
    zoneInFlightRef.current = { key, promise };

    promise
      .then((results) => {
        if (cancelled) return;
        zoneLastKeyRef.current = key;
        setZonePlaces(results);
        if (results.length > 0) {
          const top = results[0];
          setActivePlace(top);
          if (map) {
            map.panTo(top.location);
            map.setZoom(18);
          }
        } else {
          setActivePlace(null);
          setMapMessage(`Showing LBRCE Mylavaram campus — click the map to pin the exact spot for ${selectedLocation}.`);
          if (map) {
            map.panTo({ lat: campusLat, lng: campusLng });
            map.setZoom(17);
          }
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        zoneLastKeyRef.current = key;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setMapMessage('Place search is temporarily unavailable. You can still click on the map to pin the spot.');
      })
      .finally(() => {
        if (!cancelled) setSearchingZone(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, map, campusLat, campusLng, selectedLocation, searchTrigger]);

  const handleMapClick = useCallback((ev: MapMouseEvent) => {
    const ll = ev.detail.latLng;
    if (!ll) return;
    const next = {
      lat: Number(ll.lat.toFixed(6)),
      lng: Number(ll.lng.toFixed(6)),
    };
    setActivePlace(null);
    setPinInfoOpen(true);
    setMapMessage(null);
    onPinChangeRef.current(next);
  }, []);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setMapMessage('Geolocation is not supported in this browser.');
      return;
    }
    setGpsLoading(true);
    setMapMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        onPinChangeRef.current(next);
        setActivePlace(null);
        setPinInfoOpen(true);
        if (map) {
          map.panTo(next);
          map.setZoom(18);
        }
        setGpsLoading(false);
      },
      () => {
        setMapMessage('Location permission denied. Click directly on the map to place a pin.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[220px] rounded-xl border border-[#E3EAE4] bg-[#F8FAF7] flex flex-col items-center justify-center p-5 text-center gap-2">
        <MapPin className="w-5 h-5 text-[#718078]" />
        <p className="text-xs font-medium text-[#17231C]">Google Maps could not load right now.</p>
        <p className="text-[11px] text-[#526059]">
          You can still submit your report using the LBRCE campus place dropdown and building details above.
        </p>
      </div>
    );
  }

  if (loadingCampus || !campusCenter) {
    return (
      <div className="h-[280px] rounded-xl border border-[#E3EAE4] bg-[#F8FAF7] flex flex-col items-center justify-center gap-2 text-xs text-[#526059]">
        <Loader2 className="w-5 h-5 animate-spin text-[#14532D]" />
        <span>Loading LBRCE Mylavaram campus map...</span>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[#526059] inline-flex items-center gap-1.5">
          {searchingZone ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#14532D]" />
              Locating <strong className="text-[#17231C]">{selectedLocation}</strong>...
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5 text-[#14532D]" />
              Click the map to drop an exact issue pin inside LBRCE Mylavaram
            </>
          )}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={gpsLoading}
            onClick={handleUseGps}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#14532D] bg-[#EEF4EF] border border-[#CBD7CE] rounded-lg hover:bg-[#E1ECE3] transition-colors cursor-pointer disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Crosshair className="w-3 h-3" />
            )}
            Use GPS
          </button>
          {pinnedPoint && (
            <button
              type="button"
              onClick={() => {
                onPinChange(null);
                setPinInfoOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#526059] bg-white border border-[#E3EAE4] rounded-lg hover:text-[#17231C] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Clear Pin
            </button>
          )}
        </div>
      </div>

      <div className="h-[340px] w-full rounded-xl overflow-hidden border border-[#CBD7CE] bg-[#EEF4EF]">
        <GoogleMap
          defaultCenter={campusCenter.location}
          defaultZoom={17}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={true}
          fullscreenControl={true}
          onClick={handleMapClick}
          style={{ width: '100%', height: '100%' }}
        >
          {/* Main LBRCE Campus marker */}
          <AdvancedMarker
            position={campusCenter.location}
            title={campusCenter.name}
            onClick={() => setActivePlace(campusCenter)}
          >
            <Pin background="#14532D" borderColor="#FFFFFF" glyphColor="#A3E635" />
          </AdvancedMarker>

          {/* Suggested zone markers returned dynamically by Places API (New) */}
          {zonePlaces.map((pl) => (
            <AdvancedMarker
              key={pl.id}
              position={pl.location}
              title={pl.name}
              onClick={() => setActivePlace(pl)}
            >
              <Pin background="#0D9488" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          ))}

          {/* Student's exact dropped issue pin */}
          {pinnedPoint && (
            <AdvancedMarker
              ref={pinMarkerRef}
              position={pinnedPoint}
              title="Reported issue location"
              onClick={() => setPinInfoOpen(true)}
            >
              <Pin background="#DC2626" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}

          {activePlace && (
            <InfoWindow
              position={activePlace.location}
              onCloseClick={() => setActivePlace(null)}
            >
              <div className="max-w-[220px] space-y-1.5 text-xs text-[#17231C] p-0.5">
                <div className="font-semibold leading-snug">{activePlace.name}</div>
                <div className="text-[11px] text-[#526059] leading-snug">{activePlace.address}</div>
                <button
                  type="button"
                  onClick={() => {
                    onPinChange({
                      lat: Number(activePlace.location.lat.toFixed(6)),
                      lng: Number(activePlace.location.lng.toFixed(6)),
                    });
                    setActivePlace(null);
                    setPinInfoOpen(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#14532D] rounded-md hover:bg-[#166534] cursor-pointer"
                >
                  <MapPin className="w-3 h-3" />
                  Pin this place
                </button>
              </div>
            </InfoWindow>
          )}

          {pinnedPoint && pinMarker && pinInfoOpen && (
            <InfoWindow anchor={pinMarker} onCloseClick={() => setPinInfoOpen(false)}>
              <div className="text-xs text-[#17231C] space-y-0.5 p-0.5">
                <div className="font-semibold text-[#B91C1C]">Issue Pin Set</div>
                <div className="text-[11px] font-mono text-[#526059] tabular-nums">
                  {pinnedPoint.lat.toFixed(5)}, {pinnedPoint.lng.toFixed(5)}
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      {mapMessage && (
        <p className="text-[11px] text-[#526059]">{mapMessage}</p>
      )}

      {pinnedPoint && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#EEF4EF] border border-[#CBD7CE] rounded-lg px-3 py-2 text-[#14532D]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
            Pinned coordinates:{' '}
            <span className="font-mono tabular-nums">
              {pinnedPoint.lat.toFixed(5)}, {pinnedPoint.lng.toFixed(5)}
            </span>
          </span>
          <span className="text-[11px] text-[#526059]">Saved with this report for workers & admins</span>
        </div>
      )}
    </div>
  );
};

interface PreviewInnerProps {
  point: LatLngPoint;
  label: string;
}

const CampusPreviewInner: React.FC<PreviewInnerProps> = ({ point, label }) => {
  const apiStatus = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="rounded-xl border border-[#E3EAE4] bg-[#F8FAF7] px-4 py-3 text-xs text-[#526059] flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#14532D]" />
          <span className="font-mono tabular-nums">
            {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
          </span>
        </span>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#14532D] hover:underline"
        >
          Open in Google Maps
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="h-52 w-full rounded-xl overflow-hidden border border-[#CBD7CE] bg-[#EEF4EF]">
        <GoogleMap
          defaultCenter={point}
          defaultZoom={18}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker
            ref={markerRef}
            position={point}
            title={label}
            onClick={() => setInfoOpen(true)}
          >
            <Pin background="#DC2626" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
          </AdvancedMarker>
          {marker && infoOpen && (
            <InfoWindow anchor={marker} onCloseClick={() => setInfoOpen(false)}>
              <div className="text-xs text-[#17231C] space-y-0.5 p-0.5">
                <div className="font-semibold">{label}</div>
                <div className="font-mono text-[11px] text-[#526059] tabular-nums">
                  {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
      <div className="flex items-center justify-between text-xs text-[#526059]">
        <span className="font-mono tabular-nums">
          {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
        </span>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[#14532D] hover:underline"
        >
          Open in Google Maps
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
};

interface PickerProps {
  mode: 'picker';
  selectedLocation: string;
  pinnedPoint: LatLngPoint | null;
  onPinChange: (point: LatLngPoint | null) => void;
  searchTrigger: number;
}

interface PreviewProps {
  mode: 'preview';
  point: LatLngPoint;
  label: string;
}

export const LbrceCampusMap: React.FC<PickerProps | PreviewProps> = (props) => {
  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-xl border border-[#E3EAE4] bg-[#F8FAF7] p-4 text-xs text-[#526059] flex items-center gap-2">
        <MapPin className="w-4 h-4 text-[#718078] shrink-0" />
        <span>Google Maps API key is not configured. Please enable Google Maps to view the interactive LBRCE map.</span>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
      {props.mode === 'picker' ? (
        <CampusPickerInner
          selectedLocation={props.selectedLocation}
          pinnedPoint={props.pinnedPoint}
          onPinChange={props.onPinChange}
          searchTrigger={props.searchTrigger}
        />
      ) : (
        <CampusPreviewInner point={props.point} label={props.label} />
      )}
    </APIProvider>
  );
};
