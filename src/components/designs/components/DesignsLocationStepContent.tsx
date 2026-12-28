"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { GoogleMap } from "@react-google-maps/api";
import Icon from "@/components/ui/Icons";
import { useGoogleMaps } from "@/components/providers/GoogleMapsProvider";
import {
  DESIGNS_LOCATION_STEP,
  type DesignsMapLocation,
} from "@/utils/constant";
import { useAppSelector } from "@/lib/store/hooks";
import { locationStepError } from "@/lib/designs/locationStep";
import { prefetchRoofDesign } from "@/lib/roof-design/client";
import { noteVisitorPostcode } from "@/lib/tracking/postcode";

const MAP_CONTAINER: React.CSSProperties = {
  width: "100%",
  height: "100%",
  borderRadius: "25px",
};

type Suggestion = {
  placeId: string;
  description: string;
};

/**
 * Figma 3:4160 — address entry card + satellite roof map.
 * - AutocompleteService fetches predictions as the user types.
 * - Selecting a suggestion moves the map center to that address.
 * - The pin stays visually fixed at the center of the map.
 * - Moving the map updates the address to match the centered pin position.
 */
export type DesignsLocationStepHandle = {
  getValues: () => {
    address: string;
    location: DesignsMapLocation | null;
    parcelBounds: { sw: DesignsMapLocation; ne: DesignsMapLocation } | null;
  };
  /** Shows the inline message and returns false when the step can't be left yet. */
  validate: () => boolean;
};

export const DesignsLocationStepContent = forwardRef<
  DesignsLocationStepHandle,
  object
>(function DesignsLocationStepContent(_, ref) {
  // Seed from the store so editing an existing design opens on its saved site
  // address and pin rather than an empty search box.
  const storedCustomer = useAppSelector((s) => s.designProposal.customer);
  const [selectedAddress, setSelectedAddress] = useState(
    storedCustomer.address ?? "",
  );
  const [selectedLocation, setSelectedLocation] =
    useState<DesignsMapLocation | null>(() =>
      storedCustomer.mapLat != null && storedCustomer.mapLng != null
        ? { lat: storedCustomer.mapLat, lng: storedCustomer.mapLng }
        : null,
    );
  const [selectedParcelBounds, setSelectedParcelBounds] = useState<{
    sw: DesignsMapLocation;
    ne: DesignsMapLocation;
  } | null>(() =>
    storedCustomer.mapParcelBoundsSw && storedCustomer.mapParcelBoundsNe
      ? {
          sw: storedCustomer.mapParcelBoundsSw,
          ne: storedCustomer.mapParcelBoundsNe,
        }
      : null,
  );

  // A saved design's address + pin counts as chosen; typing clears it until
  // a suggestion is picked or the pin's reverse geocode lands.
  const [addressConfirmed, setAddressConfirmed] = useState(
    () =>
      Boolean(storedCustomer.address?.trim()) &&
      storedCustomer.mapLat != null &&
      storedCustomer.mapLng != null,
  );
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (!addressConfirmed) return;
    noteVisitorPostcode(selectedAddress);
  }, [addressConfirmed, selectedAddress]);

  // Start the Roof Designer as soon as the pin settles, so the roof step
  // finds the design ready (and every input cached on the server).
  useEffect(() => {
    if (!selectedLocation) return;
    // Once the pin has stayed put for 2 s; moving it calls off the last one.
    const id = window.setTimeout(() => prefetchRoofDesign(selectedLocation), 2000);
    return () => window.clearTimeout(id);
  }, [selectedLocation]);

  useImperativeHandle(ref, () => ({
    getValues: () => ({
      address: selectedAddress,
      location: selectedLocation,
      parcelBounds: selectedParcelBounds,
    }),
    validate: () => {
      const error = locationStepError({
        address: selectedAddress,
        location: selectedLocation,
        addressConfirmed,
      });
      setLocationError(error);
      return error === null;
    },
  }));

  const { isLoaded } = useGoogleMaps();

  const mapRef = useRef<google.maps.Map | null>(null);
  const pendingMove = useRef<{ lat: number; lng: number; zoom: number } | null>(
    null,
  );
  const mapDivRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isProgrammaticMoveRef = useRef(false);

  const [center] = useState(DESIGNS_LOCATION_STEP.defaultCenter);
  const [mapZoom, setMapZoom] = useState(14);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  /* ── reverse geocode a LatLng → update address input ─────── */

  const reverseGeocode = useCallback(
    (latLng: google.maps.LatLng) => {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ location: latLng }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results?.[0]) {
          setSelectedAddress(results[0].formatted_address);
          setAddressConfirmed(true);
          setLocationError(null);
        }
      });
    },
    [setSelectedAddress],
  );

  /* ── pan map so center pin stays in sync ──────────────────── */

  const moveTo = useCallback(
    (
      loc: { lat: number; lng: number },
      z: number,
      shouldReverseGeocode = false,
    ) => {
      setSelectedLocation(loc);
      // Reset here — only the ROOFTOP-geocode success path (selectSuggestion)
      // knows a reliable per-premise box and re-sets it right after calling
      // moveTo; every other caller (map drag, geolocation, restored pin) has
      // no such box, and a stale one from the previous address would clip
      // the next address's footprint against the wrong parcel.
      setSelectedParcelBounds(null);
      setMapZoom(z);
      if (mapRef.current) {
        isProgrammaticMoveRef.current = true;
        mapRef.current.panTo(loc);
        mapRef.current.setZoom(z);
        if (shouldReverseGeocode) {
          reverseGeocode(new google.maps.LatLng(loc.lat, loc.lng));
        }
      } else {
        pendingMove.current = { ...loc, zoom: z };
      }
    },
    [setSelectedLocation, reverseGeocode],
  );

  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    if (pendingMove.current) {
      const { lat, lng, zoom } = pendingMove.current;
      setMapZoom(zoom);
      isProgrammaticMoveRef.current = true;
      map.panTo({ lat, lng });
      map.setZoom(zoom);
      pendingMove.current = null;
    }
  }, []);

  const onZoomChanged = useCallback(() => {
    const zoom = mapRef.current?.getZoom();
    if (typeof zoom === "number") {
      setMapZoom(zoom);
    }
  }, []);

  const onMapIdle = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const mapCenter = map.getCenter();
    if (!mapCenter) return;

    const loc = { lat: mapCenter.lat(), lng: mapCenter.lng() };

    if (isProgrammaticMoveRef.current) {
      isProgrammaticMoveRef.current = false;
      return;
    }

    if (
      selectedLocation &&
      Math.abs(selectedLocation.lat - loc.lat) < 0.000001 &&
      Math.abs(selectedLocation.lng - loc.lng) < 0.000001
    ) {
      return;
    }

    setSelectedLocation(loc);
    reverseGeocode(mapCenter);
  }, [setSelectedLocation, reverseGeocode, selectedLocation]);

  /* ── geolocation on mount ─────────────────────────────────── */

  useEffect(() => {
    if (selectedLocation || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        moveTo(
          { lat: coords.latitude, lng: coords.longitude },
          DESIGNS_LOCATION_STEP.defaultZoom,
          true,
        ),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [moveTo, selectedLocation]);

  useEffect(() => {
    if (!selectedLocation) return;
    const map = mapRef.current;
    const currentCenter = map?.getCenter();

    if (
      currentCenter &&
      Math.abs(currentCenter.lat() - selectedLocation.lat) < 0.000001 &&
      Math.abs(currentCenter.lng() - selectedLocation.lng) < 0.000001
    ) {
      return;
    }

    const zoom = map?.getZoom() ?? DESIGNS_LOCATION_STEP.defaultZoom;
    if (map) {
      isProgrammaticMoveRef.current = true;
      map.panTo(selectedLocation);
      map.setZoom(zoom);
    } else {
      pendingMove.current = { ...selectedLocation, zoom };
    }
  }, [selectedLocation]);

  /* ── close dropdown on outside click ─────────────────────── */

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  /* ── autocomplete predictions ─────────────────────────────── */

  const fetchSuggestions = useCallback(
    (value: string) => {
      if (!isLoaded || !value.trim() || !google?.maps?.places) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      const service = new google.maps.places.AutocompleteService();
      service.getPlacePredictions(
        {
          input: value,
          componentRestrictions: { country: "au" },
          types: ["address"],
        },
        (predictions, status) => {
          if (
            status === google.maps.places.PlacesServiceStatus.OK &&
            predictions
          ) {
            setSuggestions(
              predictions.map((p) => ({
                placeId: p.place_id,
                description: p.description,
              })),
            );
            setIsOpen(true);
            setActiveIndex(-1);
          } else {
            setSuggestions([]);
            setIsOpen(false);
          }
        },
      );
    },
    [isLoaded],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setSelectedAddress(value);
      setAddressConfirmed(false);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => fetchSuggestions(value), 300);
    },
    [fetchSuggestions, setSelectedAddress],
  );

  /* ── place selection → move map ───────────────────────────── */

  const selectSuggestion = useCallback(
    (suggestion: Suggestion) => {
      setSelectedAddress(suggestion.description);
      setSuggestions([]);
      setIsOpen(false);

      if (!isLoaded || !google?.maps?.places || !mapDivRef.current) return;

      const service = new google.maps.places.PlacesService(mapDivRef.current);
      const fallbackToPlacesDetails = () => {
        service.getDetails(
          { placeId: suggestion.placeId, fields: ["geometry", "formatted_address"] },
          (place, status) => {
            if (
              status === google.maps.places.PlacesServiceStatus.OK &&
              place?.geometry?.location
            ) {
              noteVisitorPostcode(place.formatted_address || suggestion.description);
              moveTo(
                {
                  lat: place.geometry.location.lat(),
                  lng: place.geometry.location.lng(),
                },
                DESIGNS_LOCATION_STEP.defaultZoom,
              );
              setAddressConfirmed(true);
              setLocationError(null);
            }
          },
        );
      };

      // Places' point for a given placeId can be a business/suite marker
      // rather than the building itself — the likely cause of roof-detection
      // occasionally matching the wrong neighbouring building. Google's
      // Geocoder tags its own results with how precise they are; a ROOFTOP
      // result is a genuine building-level geocode, so prefer it over the
      // Places point when one's available, falling back unchanged otherwise.
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ placeId: suggestion.placeId }, (results, status) => {
        const rooftop = results?.find(
          (r) => r.geometry?.location_type === "ROOFTOP",
        );
        if (status === google.maps.GeocoderStatus.OK && rooftop) {
          moveTo(
            {
              lat: rooftop.geometry.location.lat(),
              lng: rooftop.geometry.location.lng(),
            },
            DESIGNS_LOCATION_STEP.defaultZoom,
          );
          setAddressConfirmed(true);
          setLocationError(null);
          noteVisitorPostcode(rooftop.formatted_address || suggestion.description);
          // A tight per-premise box, when Google returns one — narrower than
          // the building, roughly the parcel. Attached/terrace buildings
          // share one continuous roofline from above, so the building-
          // footprint dataset returns a single polygon for the whole row;
          // this lets the solar-panel step clip that polygon down to just
          // this address's slice instead of selecting the neighbours too.
          if (rooftop.geometry.bounds) {
            setSelectedParcelBounds({
              sw: {
                lat: rooftop.geometry.bounds.getSouthWest().lat(),
                lng: rooftop.geometry.bounds.getSouthWest().lng(),
              },
              ne: {
                lat: rooftop.geometry.bounds.getNorthEast().lat(),
                lng: rooftop.geometry.bounds.getNorthEast().lng(),
              },
            });
          }
          return;
        }
        fallbackToPlacesDetails();
      });
    },
    [isLoaded, moveTo, setSelectedAddress],
  );

  /* ── keyboard navigation ────────────────────────── */

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!isOpen) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (activeIndex >= 0 && suggestions[activeIndex]) {
          selectSuggestion(suggestions[activeIndex]);
        }
      } else if (e.key === "Escape") {
        setIsOpen(false);
      }
    },
    [isOpen, activeIndex, suggestions, selectSuggestion],
  );

  /* ── render ───────────────────────────────────────────────── */

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-[1600px] flex-1 flex-col px-4 py-3 sm:px-8 lg:px-12">
      <div className="relative flex min-h-0 flex-1 flex-col gap-3">
        {/* ── Search, over the map on a computer ── */}
        <div className="dz-panel dz-rise z-20 w-full p-5 lg:absolute lg:left-5 lg:top-5 lg:w-[460px] lg:p-6">
            <div className="flex flex-col gap-2.5">
              <h2 className="dz-title text-[clamp(22px,2vw,28px)]">Find your roof</h2>
              <span className="dz-note font-source-sans text-[16px] leading-[1.4]">
                Start typing, then pick your address from the list. We design on the roof you see here.
              </span>

              {/* Input + dropdown wrapper */}
              <div ref={wrapperRef} className="relative">
                <div className="flex h-[56px] items-center gap-[10px] rounded-[14px] border-2 border-design-next bg-white px-4">
                  <Icon
                    name="LocationPin"
                    className="size-[24px] shrink-0 text-[#878787]"
                  />
                  {isLoaded ? (
                    <input
                      value={selectedAddress}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      onFocus={() => {
                        if (suggestions.length > 0) setIsOpen(true);
                      }}
                      placeholder={DESIGNS_LOCATION_STEP.inputPlaceholder}
                      aria-invalid={locationError ? true : undefined}
                      aria-describedby={locationError ? "designs-location-error" : undefined}
                      autoComplete="off"
                      data-clarity-mask="true"
                      className="h-full flex-1 border-0 bg-transparent font-source-sans text-[17px] font-medium text-[#191919] outline-none placeholder:text-[#6b6b6b]"
                      aria-label={DESIGNS_LOCATION_STEP.inputLabel}
                    />
                  ) : (
                    <span className="font-source-sans text-[16px] font-medium text-[#5f5f5f]">
                      Loading...
                    </span>
                  )}
                </div>

                {/* Suggestions dropdown */}
                {isOpen && suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-[12px] border border-[#e5e5e5] bg-white shadow-[0px_8px_24px_rgba(0,0,0,0.12)]">
                    {suggestions.map((s, idx) => (
                      <li
                        key={s.placeId}
                        onMouseDown={() => selectSuggestion(s)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`flex cursor-pointer items-center gap-3 min-h-11 px-4 py-3 font-source-sans text-[16px] font-medium leading-snug text-[#191919] transition-colors ${
                          idx === activeIndex ? "bg-gray-3" : "hover:bg-gray-2"
                        } ${idx !== 0 ? "border-t border-gray-4" : ""}`}
                      >
                        <Icon
                          name="LocationPin"
                          className="size-[16px] shrink-0 text-[#878787]"
                        />
                        {s.description}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {locationError ? (
                <p
                  id="designs-location-error"
                  role="alert"
                  className="rounded-[10px] bg-[#FFF1F0] px-3 py-2 font-source-sans text-[15px] font-medium leading-snug text-[#9B1C12]"
                >
                  {locationError}
                </p>
              ) : null}
            </div>
        </div>

        {/* Hidden div required by PlacesService */}
        <div ref={mapDivRef} className="hidden" />

        {/* ── Right panel: map ── */}
        <div className="min-h-[300px] w-full min-w-0 flex-1 overflow-hidden rounded-[24px] border border-[#8ecdff]/40 shadow-[0_18px_50px_rgba(0,4,18,0.5)]">
          <div className="relative h-full w-full">
            {isLoaded ? (
              <GoogleMap
                mapContainerStyle={MAP_CONTAINER}
                center={selectedLocation ?? center}
                zoom={mapZoom}
                onLoad={onMapLoad}
                onIdle={onMapIdle}
                onZoomChanged={onZoomChanged}
                options={{
                  disableDefaultUI: true,
                  zoomControl: true,
                  // Mid-right: the bottom corner sits under the AI assistant button.
                  zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER },
                  mapTypeId: DESIGNS_LOCATION_STEP.mapType,
                }}
              />
            ) : (
              <div className="flex h-full min-h-[280px] items-center justify-center rounded-[25px] bg-[linear-gradient(135deg,rgba(48,54,71,0.98)_0%,rgba(33,36,47,0.98)_100%)]">
                <p className="px-8 text-center font-source-sans text-[20px] font-medium text-white/60">
                  Loading map...
                </p>
              </div>
            )}

            {isLoaded ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex translate-y-[-18px] flex-col items-center">
                  <Icon
                    name="LocationPin"
                    className="size-[44px] text-[#FF3B30] drop-shadow-[0px_6px_14px_rgba(0,0,0,0.28)]"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});
