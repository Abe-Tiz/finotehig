import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, BookOpen, UserCircle2, AlertTriangle,
  ChevronRight, Eye, EyeOff, Star, MapPin, Loader2, CheckCircle2
} from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import {
  useMyVerificationStatus,
  useMyLawyerProfile,
  useUpdateLawyerProfile,
} from '../../../hooks/queries/useLawyerProfileQuery';
import { useLawyerRatings } from '../../../hooks/queries/useRatingsQuery'; 
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';
import { Textarea } from '../../../shared/components/ui/Textarea';
import { ProgressRing } from '../../../shared/components/ui/ProgressRing';
import toast from 'react-hot-toast';

// ✅ Map Imports
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet default icon bug
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// ✅ Map Component to auto-center when coordinates change
function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position && position.length === 2 && !isNaN(position[0]) && !isNaN(position[1])) {
      map.flyTo(position, 16, { animate: true, duration: 1.5 });
    }
  }, [position, map]);
  return null;
}

export default function LawyerProfileEditor() {
  const user = useAuthStore((s) => s.user);
  const status = useMyVerificationStatus();
  const profile = useMyLawyerProfile();
  const save = useUpdateLawyerProfile();
  
  const { data: ratingsData } = useLawyerRatings(user?.id);

  const ratingsList = useMemo(() => {
    if (!ratingsData) return [];
    if (Array.isArray(ratingsData)) return ratingsData;
    if (ratingsData.items) return ratingsData.items;
    if (ratingsData.data) return ratingsData.data;
    return [];
  }, [ratingsData]);

  const totalRatings = ratingsList.length;
  
  const avgRating = useMemo(() => {
    if (totalRatings === 0) return 0;
    const sum = ratingsList.reduce((acc, r) => acc + (r.overall_score || 0), 0);
    return sum / totalRatings;
  }, [ratingsList, totalRatings]);

  const [form, setForm] = useState({
    license_number: '',
    bio: '',
    specialties: '',
    languages: '',
    service_modes: [],
    practice_address: { city: '', region: '', subcity: '', woreda: '' },
    gps_location: null,
    service_radius_km: 15,
    hourly_rate_minor: 0,
    currency: 'ETB',
  });

  const [mapPosition, setMapPosition] = useState(null);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);

  useEffect(() => {
    if (profile.data) {
      setForm({
        license_number: profile.data.license_number || '',
        bio: profile.data.bio || '',
        specialties: (profile.data.specialties || []).join(', '),
        languages: (profile.data.languages || []).join(', '),
        service_modes: profile.data.service_modes || [],
        practice_address: profile.data.practice_address || { city: '', region: '' },
        gps_location: profile.data.gps_location || null,
        service_radius_km: profile.data.service_radius_km ?? 15,
        hourly_rate_minor: profile.data.hourly_rate_minor ?? 0,
        currency: profile.data.currency || 'ETB',
      });

      if (profile.data.gps_location?.coordinates) {
        const [lng, lat] = profile.data.gps_location.coordinates;
        setMapPosition([lat, lng]);
        setLatInput(lat.toFixed(6));
        setLngInput(lng.toFixed(6));
      }
    }
  }, [profile.data]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setAddr = (k, v) =>
    setForm((f) => ({ ...f, practice_address: { ...f.practice_address, [k]: v } }));

  // ✅ Handle manual typing of coordinates
  const handleCoordinateChange = (latStr, lngStr) => {
    setLatInput(latStr);
    setLngInput(lngStr);

    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);

    // Only move the map if both are valid numbers
    if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      setMapPosition([lat, lng]);
      set('gps_location', { type: 'Point', coordinates: [lng, lat] });
    }
  };

  // ✅ Get Current GPS Location via Browser (Wi-Fi/GPS)
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      return toast.error("Geolocation is not supported by your browser.");
    }

    if (!window.isSecureContext) {
      return toast.error("Location requires HTTPS or localhost.");
    }
    
    setIsLocating(true);
    const toastId = toast.loading("Fetching browser GPS...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        
        setMapPosition([lat, lng]);
        setLatInput(lat.toFixed(6));
        setLngInput(lng.toFixed(6));
        set('gps_location', { type: 'Point', coordinates: [lng, lat] });
        
        reverseGeocode(lat, lng, toastId);
      },
      (err) => {
        console.error("❌ GPS Error:", err);
        toast.error("Browser location failed. Please type your exact coordinates manually.", { id: toastId });
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const reverseGeocode = async (lat, lng, toastId) => {
    setIsGeocoding(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`);
      const data = await res.json();
      
      if (data && data.address) {
        const addr = data.address;
        setForm((prev) => ({
          ...prev,
          practice_address: {
            ...prev.practice_address,
            city: addr.city || addr.town || addr.village || addr.county || prev.practice_address.city,
            region: addr.state || addr.region || prev.practice_address.region,
            subcity: addr.suburb || addr.neighbourhood || addr.city_district || prev.practice_address.subcity,
          }
        }));
      }
      toast.success("Location set and address auto-filled!", { id: toastId });
    } catch (error) {
      console.error("Geocoding failed", error);
      toast.success("Location set! (Address auto-fill failed)", { id: toastId });
    } finally {
      setIsGeocoding(false);
      setIsLocating(false);
    }
  };

  const localPercent = useMemo(() => {
    const items = [
      { key: 'full_name',          ok: !!user?.full_name },
      { key: 'bio',                ok: !!form.bio.trim() },
      { key: 'specialties',        ok: form.specialties.trim().length > 0 },
      { key: 'languages',          ok: form.languages.trim().length > 0 },
      { key: 'service_modes',      ok: form.service_modes.length > 0 },
      { key: 'practice_address',   ok: !!form.practice_address.city },
      { key: 'gps_location',       ok: !!form.gps_location },
      { key: 'hourly_rate_minor',  ok: Number(form.hourly_rate_minor) > 0 },
      { key: 'license_number',     ok: !!form.license_number.trim() },
    ];
    const filled = items.filter((i) => i.ok).length;
    return Math.round((filled / items.length) * 100);
  }, [form, user]);

  const serverPercent = status.data?.profile_completeness ?? 0;
  const displayPercent = Math.max(localPercent, serverPercent);

  const onSubmit = (e) => {
    e.preventDefault();
    save.mutate({
      ...form,
      specialties: form.specialties.split(',').map((s) => s.trim()).filter(Boolean),
      languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
    });
  };

  const s = status.data || {};
  const visible = !!s.is_publicly_visible;

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Profile</h1>
          <p className="text-sm text-ink-500">
            Complete all three sections to publish your public profile.
          </p>
        </div>
        <VisibilityBadge visible={visible} />
      </header>

      {/* Stats & Rating Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card card-body flex items-center gap-5">
          <ProgressRing percent={displayPercent} size={84} stroke={8} label="Complete" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-navy-900">
              {displayPercent === 100 ? 'Profile complete' : 'Finish your profile'}
            </div>
            <p className="text-xs text-ink-500 mt-1">
              {displayPercent === 100
                ? 'All required fields are filled. Public visibility also depends on KYC and credentials.'
                : `${100 - displayPercent}% remaining — fill every field below to reach 100%.`}
            </p>
            <div className="mt-3 h-2 bg-ink-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  displayPercent === 100 ? 'bg-emerald-500'
                  : displayPercent >= 60 ? 'bg-brand-500'
                  : 'bg-amber-500'
                }`}
                style={{ width: `${displayPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Client Rating Card */}
        <div className="card card-body flex items-center justify-between">
          <div>
            <div className="text-sm font-medium text-navy-900">Client Rating</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-4xl font-bold text-navy-900">
                {avgRating > 0 ? avgRating.toFixed(1) : '—'}
              </span>
              <div className="flex text-amber-400">
                <Star size={20} className={avgRating > 0 ? "fill-amber-400" : ""} />
              </div>
            </div>
            <div className="text-xs text-ink-500 mt-1">
              Based on {totalRatings} {totalRatings === 1 ? 'review' : 'reviews'}
            </div>
          </div>
          <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center">
            <Star size={28} className="text-amber-500" />
          </div>
        </div>
      </div>

      {/* Missing-fields hint */}
      {s.profile_missing_fields?.length > 0 && (
        <div className="card card-body border border-amber-200 bg-amber-50 text-amber-900">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle size={16} /> Missing fields
          </div>
          <ul className="text-sm mt-2 list-disc list-inside grid grid-cols-2 gap-y-1">
            {s.profile_missing_fields.map((m) => (
              <li key={m.field}>{m.label}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Form */}
      <form id="profile-form" onSubmit={onSubmit} className="space-y-6">
        <section className="card">
          <header className="card-header font-semibold text-navy-900">Basic</header>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="License number">
              <Input value={form.license_number}
                onChange={(e) => set('license_number', e.target.value)} required />
            </Field>
            <Field label={`Hourly rate (${form.currency})`}>
              <Input type="number" min="0" step="0.01"
                value={form.hourly_rate_minor ? form.hourly_rate_minor / 100 : ''}
                onChange={(e) => set('hourly_rate_minor', Number(e.target.value) * 100)}
                placeholder="e.g. 1500"
                required />
            </Field>
            <Field label="Bio" full>
              <Textarea rows={4} value={form.bio}
                onChange={(e) => set('bio', e.target.value)}
                placeholder="Brief description of your practice." required />
            </Field>
            <Field label="Specialties (comma separated)">
              <Input value={form.specialties}
                onChange={(e) => set('specialties', e.target.value)}
                placeholder="Corporate & Commercial, Litigation" required />
            </Field>
            <Field label="Languages (comma separated)">
              <Input value={form.languages}
                onChange={(e) => set('languages', e.target.value)}
                placeholder="en, am" required />
            </Field>
            <Field label="Service modes" full>
              <div className="flex gap-3">
                {['in_person', 'remote', 'hybrid'].map((m) => (
                  <label key={m} className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.service_modes.includes(m)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...form.service_modes, m]
                          : form.service_modes.filter((x) => x !== m);
                        set('service_modes', next);
                      }}
                    />
                    <span className="capitalize">{m.replace('_', ' ')}</span>
                  </label>
                ))}
              </div>
            </Field>
          </div>
        </section>

        <section className="card">
          <header className="card-header font-semibold text-navy-900 flex justify-between items-center">
            <span>Location</span>
            {isGeocoding && <span className="text-xs text-brand-700 flex items-center gap-1"><Loader2 size={12} className="animate-spin"/> Auto-filling address...</span>}
          </header>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="City">
              <Input value={form.practice_address.city}
                onChange={(e) => setAddr('city', e.target.value)} required />
            </Field>
            <Field label="Region">
              <Input value={form.practice_address.region}
                onChange={(e) => setAddr('region', e.target.value)} />
            </Field>
            <Field label="Subcity">
              <Input value={form.practice_address.subcity || ''}
                onChange={(e) => setAddr('subcity', e.target.value)} />
            </Field>
            <Field label="Service radius (km)">
              <Input type="number" min="1"
                value={form.service_radius_km}
                onChange={(e) => set('service_radius_km', Number(e.target.value))} />
            </Field>
            
            <Field label="GPS Coordinates" full>
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <Button type="button" variant="secondary" onClick={handleLocateMe} disabled={isLocating || isGeocoding} className="w-full sm:w-auto h-11 shrink-0">
                    {isLocating ? <Loader2 size={16} className="mr-2 animate-spin" /> : <MapPin size={16} className="mr-2" />}
                    Get Current Location
                  </Button>
                  
                  {/* ✅ Custom Coordinate Inputs */}
                  <div className="flex-1 flex gap-2 w-full">
                    <Input 
                      value={latInput} 
                      onChange={(e) => handleCoordinateChange(e.target.value, lngInput)} 
                      placeholder="Latitude (e.g. 9.007923)" 
                      className="bg-white font-mono text-sm" 
                    />
                    <Input 
                      value={lngInput} 
                      onChange={(e) => handleCoordinateChange(latInput, e.target.value)} 
                      placeholder="Longitude (e.g. 38.767821)" 
                      className="bg-white font-mono text-sm" 
                    />
                  </div>
                </div>
                
                <div className="h-64 w-full rounded-xl overflow-hidden border border-slate-200 relative z-0">
                  <MapContainer 
                    center={mapPosition || [9.0192, 38.7525]} 
                    zoom={mapPosition ? 16 : 12} 
                    scrollWheelZoom={true} 
                    className="w-full h-full"
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <RecenterMap position={mapPosition} />
                    {mapPosition && <Marker position={mapPosition} />}
                  </MapContainer>
                </div>
              </div>
            </Field>
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save profile'}
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ─── Sub-components ─── */

function Field({ label, full, children }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function VisibilityBadge({ visible }) {
  return visible ? (
    <span className="inline-flex items-center gap-1 text-sm px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
      <Eye size={14} /> Public
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm px-3 py-1 rounded-full bg-amber-50 text-amber-700">
      <EyeOff size={14} /> Hidden
    </span>
  );
}

function StatusCard({ icon: Icon, title, state, extra, href, actionLabel }) {
  const meta = {
    approved: { tone: 'text-emerald-700 bg-emerald-50', label: 'Verified' },
    verified: { tone: 'text-emerald-700 bg-emerald-50', label: 'Verified' },
    pending:  { tone: 'text-amber-700 bg-amber-50',    label: 'Pending' },
    rejected: { tone: 'text-danger-700 bg-danger-50',  label: 'Rejected' },
    none:     { tone: 'text-ink-500 bg-ink-50',         label: 'Not started' },
  }[state || 'none'] || { tone: 'text-ink-500 bg-ink-50', label: state };

  return (
    <div className="card card-body">
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-md flex items-center justify-center ${meta.tone}`}>
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <div className="font-medium text-navy-900">{title}</div>
          <div className="text-xs text-ink-500">
            {meta.label}{extra ? ` · ${extra}` : ''}
          </div>
        </div>
      </div>
      {href && (
        <Link to={href} className="mt-3 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          {actionLabel || 'View'} <ChevronRight size={14} />
        </Link>
      )}
    </div>
  );
}