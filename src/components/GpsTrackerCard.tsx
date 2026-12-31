import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ACTIVITY_META,
  computeElevationGainM,
  downsamplePoints,
  estimateKcal,
  formatDistance,
  formatDuration,
  formatPace,
  generateGpx,
  parseGoogleFitCsv,
  parseGpxPoints,
  totalRouteDistanceKm,
} from '../lib/fitnessTools';
import type { ActivityRecord, GpsPoint, ImportedFitRow } from '../lib/fitnessTools';
import { formatDate, generateId } from '../lib/tempoLogic';
import type { ActivityType, UnitSystem } from '../lib/tempoTypes';

interface GpsTrackerCardProps {
  picked: string;
  weightKg: number;
  units: UnitSystem;
  activities: ActivityRecord[];
  todaySteps: number;
  stepGoal: number;
  onUpdateSteps: (steps: number) => void;
  onSaveActivity: (act: ActivityRecord) => void;
  onDeleteActivity: (id: string) => void;
  onImportFitRows: (rows: ImportedFitRow[]) => void;
  onToast: (msg: string) => void;
}

const OUTDOOR_TYPES: ActivityType[] = ['walk', 'run', 'cycle', 'swim', 'hiit', 'yoga', 'sport', 'other'];

export const GpsTrackerCard: React.FC<GpsTrackerCardProps> = ({
  picked,
  weightKg,
  units,
  activities,
  todaySteps,
  stepGoal,
  onUpdateSteps,
  onSaveActivity,
  onDeleteActivity,
  onImportFitRows,
  onToast,
}) => {
  const [activityType, setActivityType] = useState<ActivityType>('walk');
  const [tracking, setTracking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [lastLoc, setLastLoc] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [routeTitle, setRouteTitle] = useState('');

  // Manual cardio form
  const [showManual, setShowManual] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<ActivityType>('walk');
  const [manualMins, setManualMins] = useState('30');
  const [manualDist, setManualDist] = useState('');

  // Steps editor
  const [stepDraft, setStepDraft] = useState(String(todaySteps || ''));

  const watchIdRef = useRef<number | null>(null);
  const gpxInputRef = useRef<HTMLInputElement | null>(null);
  const fitCsvInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<ActivityRecord | null>(null);

  useEffect(() => {
    setStepDraft(String(todaySteps || ''));
  }, [todaySteps, picked]);

  useEffect(() => {
    if (!tracking || paused) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [tracking, paused]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const stopWatcher = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  const startTracking = () => {
    if (!('geolocation' in navigator)) {
      setGpsError('GPS geolocation is unavailable in this browser. You can still log activities manually.');
      return;
    }
    setGpsError('');
    setPoints([]);
    setElapsedSec(0);
    setPaused(false);
    setTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const pt: GpsPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          alt: typeof pos.coords.altitude === 'number' ? pos.coords.altitude : undefined,
          t: pos.timestamp || Date.now(),
        };
        setLastLoc({ lat: pt.lat, lng: pt.lng, acc: Math.round(pos.coords.accuracy || 0) });
        setPoints((prev) => [...prev, pt]);
      },
      (err) => {
        setGpsError(
          err.code === 1
            ? 'Location permission denied. Allow location access in your browser/Android settings, or use manual logging.'
            : 'Waiting for GPS signal. Step near a window or outdoors.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  };

  const togglePause = () => {
    setPaused((p) => !p);
  };

  const finishTracking = () => {
    stopWatcher();
    const dist = totalRouteDistanceKm(points);
    const dur = Math.max(1, elapsedSec);
    const kcal = estimateKcal(activityType, dur, weightKg);
    const pace = dist > 0.02 ? dur / dist : undefined;
    const estSteps = ACTIVITY_META[activityType].stepsPerKm
      ? Math.round(dist * ACTIVITY_META[activityType].stepsPerKm)
      : 0;
    const record: ActivityRecord = {
      id: generateId('act'),
      dateKey: picked,
      type: activityType,
      title: routeTitle.trim() || `${ACTIVITY_META[activityType].label} route`,
      source: 'gps',
      durationSec: dur,
      distanceKm: Math.round(dist * 100) / 100,
      kcal,
      steps: estSteps,
      avgPaceSecPerKm: pace ? Math.round(pace) : 0,
      elevationGainM: computeElevationGainM(points),
      points: downsamplePoints(points, 180),
      createdAt: new Date().toISOString(),
    };
    onSaveActivity(record);
    if (estSteps > 0) onUpdateSteps(todaySteps + estSteps);
    setTracking(false);
    setPaused(false);
    setElapsedSec(0);
    setPoints([]);
    setRouteTitle('');
    setSelectedActivity(record);
    onToast(`${ACTIVITY_META[activityType].label} saved (${formatDistance(dist, units)})`);
  };

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(600, Number(manualMins) || 0));
    const rawDist = Number(manualDist) || 0;
    const distKm = units === 'imperial' ? rawDist / 0.621371 : rawDist;
    const dur = Math.round(mins * 60);
    const estSteps = ACTIVITY_META[manualType].stepsPerKm
      ? Math.round(distKm * ACTIVITY_META[manualType].stepsPerKm)
      : 0;
    const record: ActivityRecord = {
      id: generateId('act'),
      dateKey: picked,
      type: manualType,
      title: manualTitle.trim() || `${ACTIVITY_META[manualType].label} session`,
      source: 'manual',
      durationSec: dur,
      distanceKm: Math.round(distKm * 100) / 100,
      kcal: estimateKcal(manualType, dur, weightKg),
      steps: estSteps,
      avgPaceSecPerKm: distKm > 0.05 ? Math.round(dur / distKm) : 0,
      elevationGainM: 0,
      points: [],
      createdAt: new Date().toISOString(),
    };
    onSaveActivity(record);
    if (estSteps > 0) onUpdateSteps(todaySteps + estSteps);
    setManualTitle('');
    setManualDist('');
    setShowManual(false);
    onToast('Activity added to journal');
  };

  const handleGpxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGpxPoints(text);
      if (parsed.points.length < 2) {
        onToast('No GPS trackpoints found in that GPX file.');
        return;
      }
      const dist = totalRouteDistanceKm(parsed.points);
      const tStart = parsed.points[0].t;
      const tEnd = parsed.points[parsed.points.length - 1].t;
      const durSec = Math.max(60, Math.round((tEnd - tStart) / 1000));
      const record: ActivityRecord = {
        id: generateId('gpx'),
        dateKey: parsed.dateKey || picked,
        type: 'walk',
        title: parsed.title,
        source: 'gpx',
        durationSec: Math.min(86400, durSec),
        distanceKm: Math.round(dist * 100) / 100,
        kcal: estimateKcal('walk', durSec, weightKg),
        steps: Math.round(dist * ACTIVITY_META.walk.stepsPerKm),
        avgPaceSecPerKm: dist > 0.05 ? Math.round(durSec / dist) : 0,
        elevationGainM: computeElevationGainM(parsed.points),
        points: downsamplePoints(parsed.points, 180),
        createdAt: new Date().toISOString(),
      };
      onSaveActivity(record);
      setSelectedActivity(record);
      onToast(`Imported GPX route (${formatDistance(dist, units)})`);
    } catch {
      onToast('Could not read GPX file.');
    }
  };

  const handleFitCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseGoogleFitCsv(text);
      if (!rows.length) {
        onToast('No valid Google Fit daily rows found in CSV.');
        return;
      }
      onImportFitRows(rows);
      onToast(`Imported ${rows.length} day(s) from Google Fit CSV`);
    } catch {
      onToast('Could not read CSV file.');
    }
  };

  const handleExportGpx = (act: ActivityRecord) => {
    const blob = new Blob([generateGpx(act)], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${act.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'route'}.gpx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('GPX route downloaded');
  };

  const locateForMaps = (queryText: string) => {
    const url = lastLoc
      ? `https://www.google.com/maps/search/${encodeURIComponent(queryText)}/@${lastLoc.lat},${lastLoc.lng},14z`
      : `https://www.google.com/maps/search/${encodeURIComponent(queryText)}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const liveDist = totalRouteDistanceKm(points);
  const livePace = liveDist > 0.02 ? elapsedSec / liveDist : undefined;
  const liveKcal = estimateKcal(activityType, elapsedSec, weightKg);
  const displayedPoints = tracking ? points : selectedActivity?.points || [];
  const stepPct = Math.min(100, Math.round((todaySteps / Math.max(1000, stepGoal)) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(290px,1fr)] gap-4 items-start">
      {/* Live GPS Route Tracker */}
      <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Live GPS & route map
            </p>
            <h2 className="text-[22px] font-bold mt-1">Track outdoor workout</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Activity type"
              value={activityType}
              disabled={tracking}
              onChange={(e) => setActivityType(e.target.value as ActivityType)}
              className="min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13px] font-semibold"
            >
              {OUTDOOR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ACTIVITY_META[t].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Route Visualization Canvas */}
        <RouteCanvas
          points={displayedPoints}
          label={tracking ? `Recording ${ACTIVITY_META[activityType].label}` : selectedActivity?.title || 'Route preview'}
          lastLoc={lastLoc}
        />

        {gpsError && (
          <div className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--warn)]">
            {gpsError}
          </div>
        )}

        {/* Live Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-[var(--tint)] p-3">
            <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Time</p>
            <p className="text-[20px] font-bold tabular-nums mt-0.5">{formatDuration(elapsedSec)}</p>
          </div>
          <div className="rounded-xl bg-[var(--tint)] p-3">
            <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Distance</p>
            <p className="text-[20px] font-bold tabular-nums mt-0.5">{formatDistance(liveDist, units)}</p>
          </div>
          <div className="rounded-xl bg-[var(--tint)] p-3">
            <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Avg pace</p>
            <p className="text-[18px] font-bold tabular-nums mt-0.5">{formatPace(livePace, units)}</p>
          </div>
          <div className="rounded-xl bg-[var(--tint)] p-3">
            <p className="font-mono-num text-[10px] font-semibold text-[var(--sub)]">Est. kcal</p>
            <p className="text-[20px] font-bold tabular-nums mt-0.5">{liveKcal}</p>
          </div>
        </div>

        {tracking && (
          <input
            type="text"
            maxLength={80}
            value={routeTitle}
            onChange={(e) => setRouteTitle(e.target.value)}
            placeholder="Optional route name (e.g. Morning park loop)"
            className="w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px]"
          />
        )}

        {/* Controls */}
        <div className="flex flex-wrap gap-2">
          {!tracking ? (
            <button
              type="button"
              onClick={startTracking}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13.5px] font-semibold hover:opacity-95 transition"
            >
              <Navigation className="w-4 h-4" />
              Start GPS session
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={togglePause}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[13.5px] font-semibold hover:bg-[var(--tint)]"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={finishTracking}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13.5px] font-semibold"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Finish & save
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowManual((s) => !s)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[var(--line)] text-[13px] font-semibold hover:bg-[var(--tint)] transition"
          >
            <Plus className="w-4 h-4" />
            Log manual
          </button>
        </div>

        {/* Manual Activity Form */}
        {showManual && (
          <form onSubmit={handleManualSave} className="rounded-xl border border-[var(--line)] bg-[var(--tint)]/50 p-4 space-y-3">
            <p className="text-[13px] font-bold">Add completed activity</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                <span>Activity</span>
                <select
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value as ActivityType)}
                  className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
                >
                  {OUTDOOR_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {ACTIVITY_META[t].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                <span>Title</span>
                <input
                  type="text"
                  maxLength={80}
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Evening park jog"
                  className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                <span>Minutes</span>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={manualMins}
                  onChange={(e) => setManualMins(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                <span>Distance ({units === 'imperial' ? 'mi' : 'km'}) · optional</span>
                <input
                  type="number"
                  min={0}
                  max={300}
                  step={0.1}
                  value={manualDist}
                  onChange={(e) => setManualDist(e.target.value)}
                  placeholder="0.0"
                  className="min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 text-[13px] tabular-nums"
                />
              </label>
            </div>
            <button
              type="submit"
              className="min-h-[38px] px-4 rounded-lg bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
            >
              Save activity
            </button>
          </form>
        )}

        {/* Google Maps Nearby Launcher */}
        <div className="pt-3 border-t border-[var(--line)]">
          <p className="font-mono-num text-[10px] font-semibold tracking-[0.06em] text-[var(--sub)] mb-2">
            Explore nearby on Google Maps
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              ['running tracks near me', 'Running tracks'],
              ['parks for walking near me', 'Walking parks'],
              ['gyms near me', 'Gyms'],
              ['swimming pools near me', 'Pools'],
            ].map(([query, label]) => (
              <button
                key={query}
                type="button"
                onClick={() => locateForMaps(query)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12.5px] font-semibold hover:bg-[var(--tint)] transition"
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--blue)]" />
                {label}
                <ExternalLink className="w-3 h-3 text-[var(--sub)]" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right Column: Steps + Google Fit / Health Connect Sync + Recent Routes */}
      <div className="grid gap-4">
        {/* Daily Steps Card */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
                Daily steps · {formatDate(picked, { day: 'numeric', month: 'short' })}
              </p>
              <h3 className="text-[22px] font-bold tabular-nums mt-0.5">
                {todaySteps.toLocaleString()}{' '}
                <span className="text-[13px] font-medium text-[var(--sub)]">/ {stepGoal.toLocaleString()}</span>
              </h3>
            </div>
            <Footprints className="w-5 h-5 text-[var(--blue)] mt-1" />
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--tint)] overflow-hidden">
            <div className="h-full bg-[var(--blue)] transition-[width] duration-300" style={{ width: `${stepPct}%` }} />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={150000}
              value={stepDraft}
              onChange={(e) => setStepDraft(e.target.value)}
              aria-label="Daily step count"
              placeholder="Enter steps"
              className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-[13.5px] tabular-nums"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateSteps(Math.max(0, Math.min(150000, Math.round(Number(stepDraft) || 0))));
                onToast('Steps updated');
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
            >
              Save
            </button>
          </div>
          <div className="flex gap-1.5">
            {[500, 1000, 2500].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => onUpdateSteps(todaySteps + inc)}
                className="flex-1 min-h-[34px] rounded-lg border border-[var(--line)] text-[12px] font-semibold tabular-nums hover:bg-[var(--tint)]"
              >
                +{inc.toLocaleString()}
              </button>
            ))}
          </div>
        </section>

        {/* Google Fit & Health Connect Importer */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Sync & import
            </p>
            <h3 className="text-[19px] font-bold mt-0.5">Google Fit & Health Connect</h3>
          </div>
          <p className="text-[12.5px] text-[var(--sub)] leading-relaxed">
            Google closed new developer access to the legacy Fit web API in favor of Android{' '}
            <strong className="text-[var(--ink)]">Health Connect</strong>. You can bring your data straight in using any Google Fit Takeout CSV or GPX route file exported from Fit, Health Connect, Strava, or Garmin.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fitCsvInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[12.5px] font-semibold hover:bg-[var(--tint)]"
            >
              <Upload className="w-3.5 h-3.5" />
              Import Fit CSV
            </button>
            <button
              type="button"
              onClick={() => gpxInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[12.5px] font-semibold hover:bg-[var(--tint)]"
            >
              <Upload className="w-3.5 h-3.5" />
              Import GPX route
            </button>
          </div>
          <input ref={fitCsvInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFitCsvUpload} />
          <input ref={gpxInputRef} type="file" accept=".gpx,application/gpx+xml,text/xml" className="hidden" onChange={handleGpxUpload} />
        </section>

        {/* Activity History */}
        <section className="tempo-panel rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-[var(--shadow)] space-y-3">
          <div>
            <p className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[var(--sub)]">
              Saved sessions · {activities.length}
            </p>
            <h3 className="text-[19px] font-bold mt-0.5">Recent routes & cardio</h3>
          </div>
          {activities.length === 0 ? (
            <p className="text-[13px] text-[var(--sub)]">
              No outdoor or cardio activities yet. Record a GPS walk/run, log manually, or import a GPX file.
            </p>
          ) : (
            <div className="divide-y divide-[var(--line)] max-h-[300px] overflow-y-auto">
              {activities.slice(0, 15).map((act) => (
                <div
                  key={act.id}
                  onClick={() => setSelectedActivity(act)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedActivity(act)}
                  className={`py-2.5 flex items-center justify-between gap-2 cursor-pointer transition ${
                    selectedActivity?.id === act.id ? 'text-[var(--blue)]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold truncate">{act.title}</p>
                    <p className="text-[12px] text-[var(--sub)] tabular-nums">
                      {ACTIVITY_META[act.type].label} · {formatDate(act.dateKey, { day: 'numeric', month: 'short' })} ·{' '}
                      {formatDuration(act.durationSec)}
                      {act.distanceKm > 0 ? ` · ${formatDistance(act.distanceKm, units)}` : ''}
                      {act.kcal > 0 ? ` · ${act.kcal} kcal` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {act.points && act.points.length >= 2 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportGpx(act);
                        }}
                        aria-label={`Export ${act.title} as GPX`}
                        className="w-8 h-8 rounded-lg border border-[var(--line)] grid place-items-center hover:bg-[var(--tint)]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteActivity(act.id);
                      }}
                      aria-label={`Delete ${act.title}`}
                      className="w-8 h-8 rounded-lg border border-[var(--line)] grid place-items-center text-[var(--warn)] hover:bg-[var(--warn-bg)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const RouteCanvas: React.FC<{
  points: GpsPoint[];
  label: string;
  lastLoc: { lat: number; lng: number; acc: number } | null;
}> = ({ points, label, lastLoc }) => {
  if (points.length < 2) {
    return (
      <div className="relative h-[196px] rounded-2xl border border-[var(--line)] bg-[var(--tint)]/60 flex flex-col items-center justify-center p-4 text-center overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <MapPin className="relative w-7 h-7 text-[var(--blue)] mb-2" />
        <p className="relative text-[13.5px] font-semibold">{label}</p>
        <p className="relative text-[12px] text-[var(--sub)] mt-1 max-w-[300px]">
          {lastLoc
            ? `GPS locked (±${lastLoc.acc}m) · Move to start drawing your live route.`
            : 'Start GPS session outdoors to plot your live route, distance, pace and splits.'}
        </p>
      </div>
    );
  }

  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(0.0005, maxLat - minLat);
  const lngSpan = Math.max(0.0005, maxLng - minLng);

  const w = 480;
  const h = 210;
  const pad = 22;
  const toX = (lng: number) => pad + ((lng - minLng) / lngSpan) * (w - pad * 2);
  const toY = (lat: number) => h - pad - ((lat - minLat) / latSpan) * (h - pad * 2);

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.lng).toFixed(1)} ${toY(p.lat).toFixed(1)}`)
    .join(' ');
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div className="relative h-[200px] rounded-2xl border border-[var(--hero-line)] bg-[var(--hero-bg)] overflow-hidden">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" aria-label={label}>
        <defs>
          <pattern id="route-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="var(--hero-line)" strokeOpacity="0.55" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill="url(#route-grid)" />
        <path d={pathD} fill="none" stroke="var(--blue)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={toX(first.lng)} cy={toY(first.lat)} r="5.5" fill="var(--dot-schedule)" stroke="var(--card)" strokeWidth="2" />
        <circle cx={toX(last.lng)} cy={toY(last.lat)} r="6.5" fill="var(--blue)" stroke="var(--card)" strokeWidth="2.5" />
      </svg>
      <div className="absolute left-3 bottom-2.5 text-[11px] font-mono-num text-[var(--hero-ink)] bg-[var(--card)]/90 border border-[var(--line)] px-2 py-0.5 rounded-md">
        {points.length} GPS pts · {label}
      </div>
    </div>
  );
};
