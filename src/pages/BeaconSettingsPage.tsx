import React, { useState, useEffect, useRef } from "react";
import {
  MapPin,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Copy,
  Check,
  Compass,
  Zap,
  Save,
} from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext";
import { db } from "../config/firebase";
import { GooglePresenceMap } from "../components/common/GooglePresenceMap";
import { LocationSearchPinpoint } from "../components/common/LocationSearchPinpoint";
import { updateBeaconAndGeo } from "../services/dataService";
import { reverseGeocode } from "../services/geocodingService";
import styles from "./BeaconSettingsPage.module.css";

export const BeaconSettingsPage: React.FC = () => {
  const { user, church, updateChurch } = useAuth();

  // Synchronous initial state from church context
  const isInitiallyCalibrated = Boolean(
    church?.isCalibrated ||
    church?.geoFallback?.isCalibrated ||
    (church?.geoFallback?.isConfigured &&
      (church?.beaconConfig?.targetBssid ||
        church?.beaconConfig?.verificationMode === "GEOFENCE_ONLY")) ||
    (Number(church?.geoFallback?.latitude ?? 0) !== 0 &&
      Number(church?.geoFallback?.longitude ?? 0) !== 0)
  );

  const initialMode: "HYBRID" | "GEOFENCE_ONLY" =
    church?.beaconConfig?.verificationMode === "HYBRID" ? "HYBRID" : "GEOFENCE_ONLY";

  const [ssidHint, setSsidHint] = useState<string>(() => (isInitiallyCalibrated ? church?.beaconConfig?.ssidHint || "" : ""));
  const [targetBssid, setTargetBssid] = useState<string>(() => (isInitiallyCalibrated ? church?.beaconConfig?.targetBssid || "" : ""));
  const [latitude, setLatitude] = useState<number>(() => (isInitiallyCalibrated ? Number(church?.geoFallback?.latitude ?? 4.975) : 4.975));
  const [longitude, setLongitude] = useState<number>(() => (isInitiallyCalibrated ? Number(church?.geoFallback?.longitude ?? 8.3417) : 8.3417));
  const [radiusMeters, setRadiusMeters] = useState<number>(() => (isInitiallyCalibrated ? Number(church?.geoFallback?.radiusMeters ?? 20) : 20));
  const [verificationMode, setVerificationMode] = useState<"HYBRID" | "GEOFENCE_ONLY">(initialMode);
  const [pinnedLocationName, setPinnedLocationName] = useState<string>(() => (isInitiallyCalibrated ? church?.branchName || church?.churchName || "" : ""));
  const [isCalibratedLive, setIsCalibratedLive] = useState<boolean>(() => isInitiallyCalibrated);
  const [isDataMounted, setIsDataMounted] = useState<boolean>(false);
  const [isSavingGeo, setIsSavingGeo] = useState<boolean>(false);
  const [isLocatingGeo, setIsLocatingGeo] = useState<boolean>(false);
  const hasPendingEditRef = useRef<boolean>(false);

  // Copy helpers
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const handleCopyEmail = (email: string) => {
    if (!email) return;
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);
    toast.success("Admin email copied to clipboard!");
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success("Organization code copied to clipboard!");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyCoords = () => {
    if (!latitude || !longitude) return;
    navigator.clipboard.writeText(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
    setCopiedCoords(true);
    toast.success("Coordinates copied to clipboard!");
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  // Synchronous mount
  useEffect(() => {
    if (church) {
      const isExplicit = Boolean(
        church.isCalibrated ||
        church.geoFallback?.isCalibrated ||
        (church.geoFallback?.isConfigured &&
          (church.beaconConfig?.targetBssid ||
            church.beaconConfig?.verificationMode === "GEOFENCE_ONLY")) ||
        (Number(church.geoFallback?.latitude ?? 0) !== 0 &&
          Number(church.geoFallback?.longitude ?? 0) !== 0)
      );

      if (isExplicit) setIsCalibratedLive(true);
      if (church.beaconConfig?.ssidHint) setSsidHint(church.beaconConfig.ssidHint);
      if (church.beaconConfig?.targetBssid) setTargetBssid(church.beaconConfig.targetBssid);
      if (church.beaconConfig?.verificationMode) setVerificationMode(church.beaconConfig.verificationMode);
      if (church.geoFallback?.latitude) setLatitude(Number(church.geoFallback.latitude));
      if (church.geoFallback?.longitude) setLongitude(Number(church.geoFallback.longitude));
      if (church.geoFallback?.radiusMeters) setRadiusMeters(Number(church.geoFallback.radiusMeters));

      setIsDataMounted(true);
    }
  }, [church]);

  // Real-time Firestore church listener: updates web portal immediately when mobile commits
  useEffect(() => {
    if (!db || !church?.id) return;

    const churchRef = doc(db, "churches", church.id);
    const unsubscribe = onSnapshot(churchRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();

        const freshBssid = data?.beaconConfig?.targetBssid || "";
        const freshSsid = data?.beaconConfig?.ssidHint || "";
        const freshMode = data?.beaconConfig?.verificationMode || (freshBssid ? "HYBRID" : "GEOFENCE_ONLY");
        const freshLat = Number(data?.geoFallback?.latitude ?? 0);
        const freshLng = Number(data?.geoFallback?.longitude ?? 0);
        const freshRadius = Number(data?.geoFallback?.radiusMeters ?? 20);

        const isExplicit = Boolean(
          data?.isCalibrated ||
          data?.geoFallback?.isCalibrated ||
          (data?.geoFallback?.isConfigured &&
            (freshBssid || freshMode === "GEOFENCE_ONLY")) ||
          (freshLat !== 0 && freshLng !== 0)
        );

        if (isExplicit && !hasPendingEditRef.current) {
          setIsCalibratedLive(true);
          setVerificationMode(freshMode);
          if (freshBssid) setTargetBssid(freshBssid);
          if (freshSsid) setSsidHint(freshSsid);
          if (freshLat && freshLng) {
            setLatitude(freshLat);
            setLongitude(freshLng);
            setRadiusMeters(freshRadius);

            reverseGeocode(freshLat, freshLng)
              .then((geo) => {
                if (geo?.displayName) setPinnedLocationName(geo.displayName);
              })
              .catch(() => {});
          }
        }
      }
    }, (err) => {
      console.warn("Church snapshot error:", err);
    });

    return () => unsubscribe();
  }, [church?.id]);

  const isGeofenceOnly = verificationMode === "GEOFENCE_ONLY" || (!targetBssid && isCalibratedLive);

  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported in this browser.");
      return;
    }
    setIsLocatingGeo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        hasPendingEditRef.current = true;
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        setPinnedLocationName("Current Browser GPS");
        setIsLocatingGeo(false);
        toast.info("Pinned your current GPS coordinates. Click Save Geofence Anchor to apply.");
      },
      (err) => {
        setIsLocatingGeo(false);
        toast.error(err.message || "Unable to fetch browser location.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveGeofenceOnly = async () => {
    if (!church?.id) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) {
      toast.error("Please select a valid location or coordinates first.");
      return;
    }
    setIsSavingGeo(true);
    try {
      const safeRadius = Math.max(10, Math.min(1000, Number(radiusMeters) || 20));
      const nextBeacon = {
        ssidHint: "",
        targetBssid: "",
        verificationMode: "GEOFENCE_ONLY" as const,
      };
      const nextGeo = {
        latitude: Number(latitude),
        longitude: Number(longitude),
        radiusMeters: safeRadius,
        isCalibrated: true,
        isConfigured: true,
      };
      await updateBeaconAndGeo(church.id, nextBeacon, nextGeo);
      await updateChurch({
        beaconConfig: nextBeacon,
        geoFallback: nextGeo,
        isCalibrated: true,
      });
      hasPendingEditRef.current = false;
      setVerificationMode("GEOFENCE_ONLY");
      setTargetBssid("");
      setSsidHint("");
      setIsCalibratedLive(true);
      toast.success("Satellite Geofence saved! Synced to Admin & Mobile.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save geofence anchor.");
    } finally {
      setIsSavingGeo(false);
    }
  };

  if (!isDataMounted) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.loadingContainer}>
          <div className={styles.loadingCard}>
            <RefreshCw size={32} className={styles.spinner} color="#2563EB" />
            <h3 style={{ margin: "16px 0 6px 0", fontSize: "1.1rem", color: "#1E293B", fontWeight: 700 }}>
              Checking Presence Anchors...
            </h3>
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748B" }}>
              Retrieving premises configuration and calibration parameters
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      {/* Top hero command bar */}
      <div className={styles.heroCommandBar}>
        <div className={styles.heroCommandLeft}>
          <div className={styles.heroTagRow}>
            <span className={styles.heroMicroTag}>WORKFORCE PRESENCE</span>
            <div
              className={styles.statusPillBadge}
              style={{
                backgroundColor: isCalibratedLive ? "#ECFDF5" : "#FFFBEB",
                borderColor: isCalibratedLive ? "#A7F3D0" : "#FDE68A",
              }}
            >
              <div
                className={styles.pulseDot}
                style={{ backgroundColor: isCalibratedLive ? "#10B981" : "#F59E0B" }}
              />
              <span
                style={{
                  color: isCalibratedLive ? "#047857" : "#B45309",
                  fontWeight: 700,
                  fontSize: "0.75rem",
                  letterSpacing: "0.04em",
                }}
              >
                {isCalibratedLive ? "LIVE SYNCHRONIZED" : "PENDING MOBILE CALIBRATION"}
              </span>
            </div>
          </div>

          <h1 className={styles.heroTitle}>Premises Presence Anchors</h1>
          <p className={styles.heroSubtitle}>
            Physical verification boundary for workforce clock-ins. Anchors are calibrated on-site via smartphone sensors and auto-sync in real time.
          </p>
        </div>

        <div className={styles.heroCommandRight}>
          <div className={styles.activeModePill}>
            <Compass size={15} className={styles.activeModeIcon} />
            <span className={styles.activeModeText}>
              {isGeofenceOnly
                ? `Satellite GPS Geofence (${radiusMeters}m)`
                : `Hybrid (${ssidHint || "Router"} + GPS)`}
            </span>
          </div>
        </div>
      </div>

      {/* Workstation: radar console and calibration */}
      <div className={styles.workstationLayout}>
        {/* Left column: presence radar */}
        <div className={styles.radarConsoleCard}>
          <div className={styles.radarConsoleHeader}>
            <div className={styles.radarTitleGroup}>
              <div className={styles.radarLiveBadge}>
                <div className={styles.radarPulseDot} />
                <span>RADAR TELEMETRY</span>
              </div>
              <h3 className={styles.radarConsoleTitle}>Live Calibrated Premises Map</h3>
            </div>
            <div className={styles.radarMetaPills}>
              <button
                type="button"
                className={styles.radarCoordChip}
                onClick={handleCopyCoords}
                title="Click to copy coordinates"
              >
                <MapPin size={12} color="#2563EB" />
                <span>{latitude.toFixed(6)}, {longitude.toFixed(6)}</span>
                {copiedCoords ? <Check size={11} color="#10B981" /> : <Copy size={11} />}
              </button>
              <span className={styles.radarRadiusChip}>
                Ø {radiusMeters * 2}m Perimeter
              </span>
            </div>
          </div>

          <div className={styles.radarMapFrame}>
            <GooglePresenceMap
              latitude={latitude}
              longitude={longitude}
              radiusMeters={radiusMeters}
              locationLabel={pinnedLocationName || church?.branchName || church?.churchName || "Premises Centerpoint"}
              height={430}
            />
          </div>

          <div className={styles.radarConsoleFooter}>
            <div className={styles.radarFooterItem}>
              <ShieldCheck size={15} color="#059669" />
              <span>Workers must be physically within the highlighted circle to log attendance.</span>
            </div>
            <div className={styles.radarCoverageBadge}>
              {pinnedLocationName || `Active Geofence: ${radiusMeters}m`}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WEB GEOFENCE EDITOR + MOBILE CALIBRATION GUIDE */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className={styles.mobileCalibrationCard}>
            <div className={styles.calibCardHeader}>
              <div className={styles.calibIconCircle}>
                <Compass size={22} color="#2563EB" />
              </div>
              <div>
                <h3 className={styles.calibCardTitle}>Edit Satellite Geofence (Web)</h3>
                <p className={styles.calibCardSub}>
                  Set or move your geofence-only boundary right from the web—syncs to mobile in real time.
                </p>
              </div>
            </div>

            <LocationSearchPinpoint
              currentLat={latitude}
              currentLng={longitude}
              locationLabel={pinnedLocationName}
              isLocating={isLocatingGeo}
              onUseCurrentLocation={handleUseBrowserLocation}
              onCoordinatesChange={(lat, lng, label) => {
                hasPendingEditRef.current = true;
                setLatitude(lat);
                setLongitude(lng);
                if (label) setPinnedLocationName(label);
              }}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
              <div>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748B", display: "block", marginBottom: 4 }}>
                  LATITUDE
                </span>
                <input
                  type="number"
                  step="0.0001"
                  value={latitude}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val)) {
                      hasPendingEditRef.current = true;
                      setLatitude(val);
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid #CBD5E1",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#0F172A",
                  }}
                />
              </div>
              <div>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#64748B", display: "block", marginBottom: 4 }}>
                  LONGITUDE
                </span>
                <input
                  type="number"
                  step="0.0001"
                  value={longitude}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (!Number.isNaN(val)) {
                      hasPendingEditRef.current = true;
                      setLongitude(val);
                    }
                  }}
                  style={{
                    width: "100%",
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid #CBD5E1",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    color: "#0F172A",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => {
                  hasPendingEditRef.current = true;
                  setLatitude(Number((latitude + 0.002).toFixed(6)));
                  setPinnedLocationName("Shifted +200m (Outside Zone)");
                  toast.info("Shifted location +200m. Click Save Geofence Anchor to apply.");
                }}
                style={{
                  flex: 1,
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid #F59E0B",
                  background: "#FFFBEB",
                  color: "#B45309",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Shift +200m (Test Outside)
              </button>
              <button
                type="button"
                onClick={() => {
                  hasPendingEditRef.current = true;
                  setLatitude(4.975);
                  setLongitude(8.3417);
                  setPinnedLocationName("Calabar Default");
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid #CBD5E1",
                  background: "#F8FAFC",
                  color: "#334155",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Default (Calabar)
              </button>
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#475569", letterSpacing: "0.04em" }}>
                  PERIMETER RADIUS
                </span>
                <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#2563EB" }}>
                  {radiusMeters}m
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[10, 20, 50, 100, 200].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      hasPendingEditRef.current = true;
                      setRadiusMeters(r);
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: radiusMeters === r ? "1.5px solid #2563EB" : "1px solid #CBD5E1",
                      background: radiusMeters === r ? "#EFF6FF" : "#FFFFFF",
                      color: radiusMeters === r ? "#1D4ED8" : "#334155",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {r}m
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveGeofenceOnly}
              disabled={isSavingGeo}
              style={{
                marginTop: 16,
                width: "100%",
                height: 44,
                borderRadius: 10,
                border: "none",
                background: isSavingGeo ? "#94A3B8" : "#142748",
                color: "#FFFFFF",
                fontWeight: 700,
                fontSize: "0.88rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                cursor: isSavingGeo ? "not-allowed" : "pointer",
              }}
            >
              <Save size={16} />
              <span>{isSavingGeo ? "Saving Geofence..." : "Save Geofence Anchor"}</span>
            </button>
          </div>

          <div className={styles.mobileCalibrationCard}>
          <div className={styles.calibCardHeader}>
            <div className={styles.calibIconCircle}>
              <Smartphone size={22} color="#2563EB" />
            </div>
            <div>
              <h3 className={styles.calibCardTitle}>On-Site Mobile Calibration</h3>
              <p className={styles.calibCardSub}>
                Wi-Fi airwaves &amp; GNSS satellite telemetry require physical smartphone hardware.
              </p>
            </div>
          </div>

          {/* Stepper Timeline */}
          <div className={styles.stepperContainer}>
            {/* Step 1 */}
            <div className={styles.stepperItem}>
              <div className={styles.stepperMarker}>
                <div className={styles.stepperNumber}>1</div>
                <div className={styles.stepperLine} />
              </div>
              <div className={styles.stepperBody}>
                <h4 className={styles.stepHeading}>Open Presenti Mobile App</h4>
                <p className={styles.stepDesc}>
                  Launch the app on your Android phone with <strong>Location (GPS)</strong> turned ON.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className={styles.stepperItem}>
              <div className={styles.stepperMarker}>
                <div className={styles.stepperNumber}>2</div>
                <div className={styles.stepperLine} />
              </div>
              <div className={styles.stepperBody}>
                <h4 className={styles.stepHeading}>Sign In with Admin Account</h4>
                <p className={styles.stepDesc}>
                  Log into the phone using your administrator credentials:
                </p>

                {/* Sleek Developer Credentials Token Card */}
                <div className={styles.tokenCard}>
                  <div className={styles.tokenRow}>
                    <div className={styles.tokenCol}>
                      <span className={styles.tokenKey}>ADMIN EMAIL</span>
                      <span className={styles.tokenVal}>
                        {user?.email || church?.adminEmail || "admin@presenti.app"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.tokenCopyBtn}
                      onClick={() => handleCopyEmail(user?.email || church?.adminEmail || "")}
                      title="Copy Email"
                    >
                      {copiedEmail ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                    </button>
                  </div>

                  <div className={styles.tokenDivider} />

                  <div className={styles.tokenRow}>
                    <div className={styles.tokenCol}>
                      <span className={styles.tokenKey}>ORGANIZATION CODE</span>
                      <span className={styles.tokenValMono}>
                        {church?.churchCode || "KW-RTX-482"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={styles.tokenCopyBtn}
                      onClick={() => handleCopyCode(church?.churchCode || "")}
                      title="Copy Code"
                    >
                      {copiedCode ? <Check size={13} color="#10B981" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className={styles.stepperItem}>
              <div className={styles.stepperMarker}>
                <div className={styles.stepperNumber}>3</div>
                <div className={styles.stepperLine} />
              </div>
              <div className={styles.stepperBody}>
                <h4 className={styles.stepHeading}>Tap "Presence Anchors" Tab</h4>
                <p className={styles.stepDesc}>
                  Switch to the Anchors tab in the Mobile Command Center to calibrate on-site.
                </p>
              </div>
            </div>

            {/* Step 4 */}
            <div className={styles.stepperItem}>
              <div className={styles.stepperMarker}>
                <div className={styles.stepperNumber}>4</div>
              </div>
              <div className={styles.stepperBody}>
                <h4 className={styles.stepHeading}>Pinpoint GPS &amp; Save</h4>
                <p className={styles.stepDesc}>
                  Select your mode (Geofence or Router), tap <strong>"Pinpoint Current GPS"</strong>, choose your radius, and tap <strong>"Save Calibrated Anchors"</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Glowing Auto-Sync Box */}
          <div className={styles.cloudSyncBanner}>
            <div className={styles.syncGlowDot} />
            <div style={{ flex: 1 }}>
              <div className={styles.syncBannerTitle}>Instant Cloud Auto-Sync</div>
              <div className={styles.syncBannerText}>
                Any updates committed on your phone sync here in real time via Cloud Firestore. If you move offices or change routers, simply recalibrate on your phone!
              </div>
            </div>
            <Zap size={18} color="#2563EB" style={{ flexShrink: 0 }} />
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
