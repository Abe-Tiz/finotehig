import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, MapPin, X, Loader2, Filter, Map as MapIcon, List, Navigation, Star } from 'lucide-react';
import toast from 'react-hot-toast';

// ✅ Map Imports
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import { SeoHead } from '../../components/SeoHead';
import { PublicSearchFilters } from './PublicSearchFilters';
import { LawyerPublicCard } from './components/LawyerPublicCard';
import * as sApi from '../../../api/endpoints/search';
import { unwrap } from '../../../api/types';
import { Skeleton } from '../../../shared/components/ui/Skeleton';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Button } from '../../../shared/components/ui/Button';
import { useDebounce } from '../../../hooks/useDebounce';
import { track } from '../../../lib/analytics';

/* ==================================================================
 * 1. INLINE SVG ICONS
 * ================================================================== */
const customerIcon = L.divIcon({
  className: 'bg-transparent',
  html: `
    <div class="relative flex items-center justify-center w-8 h-8">
      <div class="absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-75"></div>
      <div class="relative w-4 h-4 bg-blue-600 rounded-full border-2 border-white shadow-lg"></div>
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const lawyerIcon = L.divIcon({
  className: 'bg-transparent',
  html: `
    <div class="w-8 h-8 drop-shadow-md relative">
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2C8.13 2 5 5.13 5 9C5 14.25 12 22 12 22C12 22 19 14.25 19 9C19 5.13 15.87 2 12 2Z" fill="#FF6800" stroke="#ffffff" stroke-width="2"/>
        <circle cx="12" cy="9" r="3" fill="#ffffff"/>
      </svg>
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

/* ==================================================================
 * HELPERS
 * ================================================================== */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; 
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  return (R * c).toFixed(1); 
}

function getCoordinates(l) {
  let lat = l.latitude || l.lat;
  let lng = l.longitude || l.lng;
  if ((!lat || !lng) && l.approximate_location?.coordinates?.length === 2) {
    lng = l.approximate_location.coordinates[0]; lat = l.approximate_location.coordinates[1];
  }
  if ((!lat || !lng) && l.location?.coordinates?.length === 2) {
    lng = l.location.coordinates[0]; lat = l.location.coordinates[1];
  }
  return (lat && lng) ? { lat: Number(lat), lng: Number(lng) } : null;
}

function MapBounds({ markers }) {
  const map = useMap();
  useEffect(() => {
    if (markers.length > 0) {
      const bounds = L.latLngBounds(markers);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [markers, map]);
  return null;
}

/* ==================================================================
 * MAIN COMPONENT
 * ================================================================== */
export default function FindLawyerPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const initial = useMemo(() => ({
    q: params.get('q') || '',
    specialty: params.get('specialty') || '',
    city: params.get('city') || '',
    language: params.get('language') || '',
    mode: params.get('mode') || '',
    min_rating: params.get('min_rating') || '',
    available: params.get('available') || '',
  }), [params]);

  const [filters, setFilters] = useState(initial);
  const [isNearMeActive, setIsNearMeActive] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [userLocation, setUserLocation] = useState([9.0192, 38.7525]); // Addis Ababa center

  const debouncedQ = useDebounce(filters.q, 350);
  const debouncedCity = useDebounce(filters.city, 400);

  useEffect(() => { track('view_find_lawyer'); }, []);

  const queryParams = useMemo(() => {
    const p = {};
    Object.entries({ ...filters, q: debouncedQ, city: debouncedCity }).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) p[k] = v;
    });
    return p;
  }, [filters, debouncedQ, debouncedCity]);

  // ✅ Fetch ALL lawyers based on text filters (no geospatial limit)
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['lawyer-search', queryParams],
    queryFn: async () => unwrap(await sApi.searchLawyers(queryParams)),
  });

  const rawResults = Array.isArray(data) ? data : data?.items || [];

  // ✅ Calculate distance for EVERY lawyer if Near Me is active
  const results = useMemo(() => {
    let list = [...rawResults];
    
    if (isNearMeActive && userLocation) {
      list = list.map(l => {
        const coords = getCoordinates(l);
        if (!coords) return { ...l, distance_km: null };
        const dist = calculateDistance(userLocation[0], userLocation[1], coords.lat, coords.lng);
        return { ...l, distance_km: dist };
      });
      
      // Sort by closest distance
      list.sort((a, b) => {
        if (!a.distance_km) return 1;
        if (!b.distance_km) return -1;
        return Number(a.distance_km) - Number(b.distance_km);
      });
    }
    return list;
  }, [rawResults, isNearMeActive, userLocation]);

  const mapMarkers = useMemo(() => {
    const markers = [];
    results.forEach(l => {
      const coords = getCoordinates(l);
      if (coords) {
        const duplicates = markers.filter(m => m.lat === coords.lat && m.lng === coords.lng);
        if (duplicates.length > 0) {
          const angle = duplicates.length * (Math.PI / 4);
          const radius = 0.0002; 
          coords.lat += Math.sin(angle) * radius;
          coords.lng += Math.cos(angle) * radius;
        }
        markers.push({ ...l, lat: coords.lat, lng: coords.lng });
      }
    });
    return markers;
  }, [results]);

  const allMapPoints = useMemo(() => {
    const points = mapMarkers.map(l => [l.lat, l.lng]);
    if (isNearMeActive) points.push(userLocation);
    return points;
  }, [mapMarkers, isNearMeActive, userLocation]);

  const onNearMe = () => {
    if (!navigator.geolocation) {
      return toast.error(t('findLawyer.location_not_supported'));
    }

    if (!window.isSecureContext) {
      return toast.error(t('findLawyer.location_requires_secure_context'));
    }

    const toastId = toast.loading(t('findLawyer.locating'));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setIsNearMeActive(true);
        setShowMap(true); 
        toast.success(t('findLawyer.location_ready'), { id: toastId });
      },
      (err) => {
        let msg = t('findLawyer.location_denied');
        if (err.code === 1) msg = t('findLawyer.location_permission_denied');
        if (err.code === 2) msg = t('findLawyer.location_unavailable');
        if (err.code === 3) msg = t('findLawyer.location_timeout');
        toast.error(msg, { id: toastId });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const clearNearMe = () => {
    setIsNearMeActive(false);
  };

  const clearAllFilters = () => {
    setFilters({ q: '', specialty: '', city: '', language: '', mode: '', min_rating: '', available: '' });
    clearNearMe();
  };

  const hasActiveFilters = Object.values(filters).some(val => val !== '') || isNearMeActive;

  return (
    <>
      <SeoHead title={t('findLawyer.title')} description={t('findLawyer.privacy_note')} />
      
      {/* Header */}
      <section className="bg-navy-900 pt-16 pb-24 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-400 via-navy-900 to-navy-900"></div>
        <div className="relative max-w-4xl mx-auto text-center z-10">
          <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight mb-4">
            {t('findLawyer.title')}
          </h1>
          <p className="text-lg text-navy-200 max-w-2xl mx-auto">
            {t('findLawyer.privacy_note')}
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 relative z-20 pb-20">
        
        {/* Search Bar */}
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-2 mb-6 flex flex-col lg:flex-row gap-2 max-w-5xl mx-auto">
          <div className="relative flex-1">
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="w-full h-12 pl-12 pr-4 bg-transparent border-0 outline-none text-slate-900 placeholder:text-slate-400 font-medium rounded-xl focus:ring-2 focus:ring-brand-500/20"
              aria-label={t('findLawyer.search_placeholder')}
              placeholder={t('findLawyer.search_placeholder')}
              value={filters.q}
              onChange={(e) => {
                setFilters({ ...filters, q: e.target.value });
                if (isNearMeActive) clearNearMe();
              }}
            />
          </div>
          
          <div className="h-10 w-px bg-slate-200 hidden lg:block my-auto" />

          <Button 
            onClick={onNearMe}
            className={`h-12 px-6 rounded-xl font-bold flex items-center gap-2 transition-all ${
              isNearMeActive ? 'bg-brand-50 text-brand-700 border border-brand-200' : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <MapPin size={18} />
            {isNearMeActive ? t('findLawyer.near_me_active') : t('findLawyer.near_me')}
          </Button>

          <Button 
            variant="ghost"
            type="button"
            aria-pressed={showMap}
            onClick={() => setShowMap(!showMap)}
            className={`h-12 px-4 rounded-xl border ${showMap ? 'bg-brand-50 border-brand-200 text-brand-700' : 'bg-white border-slate-200 text-slate-600'}`}
          >
            {showMap ? <List size={18} className="mr-2" /> : <MapIcon size={18} className="mr-2" />}
            {showMap ? t('findLawyer.list_view') : t('findLawyer.map_view')}
          </Button>
        </div>

        <div className="grid gap-8 lg:grid-cols-[280px_1fr] mt-8">
          
          {/* Sidebar */}
          <aside className="space-y-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Filter size={18} className="text-slate-400" /> {t('findLawyer.filters')}
              </h2>
              {hasActiveFilters && (
                <button type="button" onClick={clearAllFilters} className="text-xs font-bold text-brand-700 hover:underline">{t('findLawyer.clear_all')}</button>
              )}
            </div>
            <PublicSearchFilters filters={filters} onChange={(f) => { setFilters(f); if (isNearMeActive) clearNearMe(); }} />
          </aside>

          {/* Results */}
          <div>
            {!isLoading && results.length > 0 && (
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {t('findLawyer.showing_count', { count: results.length })}
                  {isNearMeActive && ` (${t('findLawyer.sorted_by_distance')})`}
                </p>
                {isNearMeActive && (
                   <button type="button" onClick={clearNearMe} className="text-xs font-bold text-rose-600 hover:underline">{t('findLawyer.clear_location')}</button>
                )}
              </div>
            )}

            {/* MAP VIEW */}
            {showMap && (
              <div className="mb-8 rounded-3xl overflow-hidden border border-slate-200 shadow-sm h-[500px] relative z-0">
                
                {/* Floating Map Legend */}
                <div className="absolute top-4 right-4 z-[400] bg-white/90 backdrop-blur-md p-3 rounded-xl shadow-lg border border-slate-200 text-xs font-bold text-slate-700 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-white shadow-sm" /> {t('findLawyer.your_location')}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-white shadow-sm" /> {t('findLawyer.lawyer_office')}
                  </div>
                </div>

                <MapContainer center={userLocation} zoom={12} scrollWheelZoom={true} className="w-full h-full">
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  
                  <MapBounds markers={allMapPoints} />

                  {/* Pulsing Customer Marker */}
                  {isNearMeActive && (
                    <Marker position={userLocation} icon={customerIcon} zIndexOffset={1000}>
                      <Tooltip permanent direction="top" offset={[0, -15]} opacity={1} className="bg-navy-900 text-white font-bold text-xs rounded-lg px-2 py-1 shadow-lg border-0">
                        {t('findLawyer.you_are_here')}
                      </Tooltip>
                    </Marker>
                  )}
                  
                  {mapMarkers.map((l) => {
                    const distance = l.distance_km 
                      ? Number(l.distance_km).toFixed(1) 
                      : (isNearMeActive ? calculateDistance(userLocation[0], userLocation[1], l.lat, l.lng) : null);
                    
                    return (
                      <React.Fragment key={l.id || l._id}>
                        {isNearMeActive && (
                          <Polyline 
                            positions={[userLocation, [l.lat, l.lng]]} 
                            color="#FF6800" weight={2} dashArray="5, 10" 
                          />
                        )}
                        
                        <Marker position={[l.lat, l.lng]} icon={lawyerIcon}>
                          
                          <Tooltip direction="top" offset={[0, -30]} opacity={1} className="custom-map-tooltip" interactive={true}>
                            <div className="p-1 min-w-[180px]">
                              <div className="flex items-center gap-2 mb-1">
                                <div className="w-8 h-8 rounded-full bg-navy-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                                  {(l.full_name || 'L').charAt(0)}
                                </div>
                                <div>
                                  <div className="font-bold text-slate-900 text-sm leading-tight">{l.full_name}</div>
                                  <div className="text-[10px] text-slate-500">{l.specialty || t('publicLawyer.legal_professional')}</div>
                                </div>
                              </div>
                              
                              {l.rating_avg && (
                                <div className="flex items-center gap-1 text-xs text-amber-500 font-bold mt-2 bg-amber-50 px-2 py-1 rounded-md w-fit">
                                  <Star size={12} fill="currentColor" /> {Number(l.rating_avg).toFixed(1)}
                                  <span className="text-slate-400 text-[10px] font-normal">({l.rating_count || 0})</span>
                                </div>
                              )}

                              {distance && (
                                <div className="text-xs font-bold text-orange-500 mt-2 flex items-center gap-1">
                                  <Navigation size={12} /> {t('findLawyer.distance_away', { distance })}
                                </div>
                              )}

                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/lawyers/${l.id || l._id}`);
                                }}
                                className="text-brand-700 text-xs font-bold mt-3 block hover:underline text-left w-full"
                              >
                                {t('findLawyer.view_profile')} →
                              </button>
                            </div>
                          </Tooltip>

                          <Popup>
                            <div className="font-bold text-slate-900 text-sm">{l.full_name}</div>
                            <Link to={`/lawyers/${l.id || l._id}`} className="text-brand-700 text-xs font-bold mt-2 inline-block hover:underline">
                              {t('findLawyer.view_profile')}
                            </Link>
                          </Popup>
                        </Marker>
                      </React.Fragment>
                    );
                  })}
                </MapContainer>
              </div>
            )}

            {/* LIST VIEW */}
            {!showMap && (
              <>
                {isLoading ? (
                  <div className="grid gap-6 md:grid-cols-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>
                ) : isError ? (
                  <EmptyState title={t('findLawyer.error_title')} description={error?.message} action={<Button onClick={() => window.location.reload()}>{t('findLawyer.retry')}</Button>} />
                ) : results.length === 0 ? (
                  <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 p-12 text-center">
                    <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4"><Search size={32} className="text-slate-300" /></div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2">{t('findLawyer.no_results_title')}</h3>
                    <p className="text-slate-500 mb-6">{t('findLawyer.no_results_hint')}</p>
                    <Button onClick={clearAllFilters} className="bg-brand-500 text-white">{t('findLawyer.clear')}</Button>
                  </div>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2">
                    {results.map((l) => <LawyerPublicCard key={l.id || l._id} lawyer={l} />)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
