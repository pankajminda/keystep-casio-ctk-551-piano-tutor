import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Piano,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wrench,
  X,
} from 'lucide-react';
import { useMidi } from '../hooks/useMidi';
import { MidiNoteOnEvent } from '../types/music';
import { midiToNoteName } from '../utils/musicTheory';

interface AndroidRolandMidiModalProps {
  open: boolean;
  onClose: () => void;
  onConnected?: () => void;
}

type GuideTab = 'setup' | 'troubleshoot' | 'diagnostics';
type AndroidBrandId = 'oneplus' | 'samsung' | 'pixel' | 'xiaomi' | 'vivo';
type SymptomId = 'no-usb-led' | 'usb-led-no-detect' | 'detected-no-notes' | 'permission-denied';

interface BrandOtgGuide {
  id: AndroidBrandId;
  label: string;
  otgPath: string;
  usbNote: string;
  quirk: string;
}

const ANDROID_BRAND_GUIDES: BrandOtgGuide[] = [
  {
    id: 'oneplus',
    label: 'OnePlus / Oppo / Realme',
    otgPath: 'Settings → System / Additional Settings → OTG Connection → ON',
    usbNote: 'Tap Allow if a "Use USB device with Chrome?" prompt pops up.',
    quirk: 'Auto-disables OTG after 10 minutes of inactivity. Re-enable it each session before plugging in.',
  },
  {
    id: 'samsung',
    label: 'Samsung Galaxy',
    otgPath: 'USB OTG Host is active automatically (no manual switch needed)',
    usbNote: 'In the USB notification bar, keep "USB controlled by: This device".',
    quirk: 'Avoid Samsung Internet browser—Web MIDI requires Google Chrome for Android.',
  },
  {
    id: 'pixel',
    label: 'Google Pixel / Motorola',
    otgPath: 'USB OTG Host is built in and enabled by default',
    usbNote: 'Use the included Quick Switch USB-A to USB-C adapter or any data-rated OTG dongle.',
    quirk: 'If the cable shows under USB Preferences, ensure "This device" is selected (not "Connected device").',
  },
  {
    id: 'xiaomi',
    label: 'Xiaomi / Redmi / Poco',
    otgPath: 'Settings → Additional Settings → OTG (enable if present)',
    usbNote: 'If not detected, open Developer Options → Default USB Configuration → MIDI.',
    quirk: 'MIUI/HyperOS sometimes restricts background USB power—disable Battery Saver for Chrome.',
  },
  {
    id: 'vivo',
    label: 'Vivo / iQOO',
    otgPath: 'Settings → Bluetooth & Devices → OTG → Toggle ON',
    usbNote: 'Plug in the Roland cable within 5 minutes of toggling OTG ON.',
    quirk: 'Vivo shuts off OTG power after 5 minutes if no USB device is attached.',
  },
];

interface SymptomCard {
  id: SymptomId;
  title: string;
  ledVisual: string;
  cause: string;
  fixes: string[];
}

const SYMPTOM_CARDS: SymptomCard[] = [
  {
    id: 'no-usb-led',
    title: 'USB light on Roland box is OFF',
    ledVisual: 'USB: Off · IN: Off · OUT: Off',
    cause: 'Your Android phone is not supplying USB Host (OTG) power to the Roland cable.',
    fixes: [
      'Turn ON "OTG Connection" in Android Settings (required on OnePlus, Oppo, Realme, Vivo).',
      'Swap the USB-C adapter — many cheap charging dongles lack the OTG data pins.',
      'Unplug the cable completely, wait 3 seconds, and seat the USB-C plug firmly (thick phone cases can block full insertion).',
    ],
  },
  {
    id: 'usb-led-no-detect',
    title: 'USB light is ON, but app sees no MIDI cable',
    ledVisual: 'USB: Lit · App: No device found',
    cause: 'Almost always caused by the Roland UM-ONE switch being on COMP instead of TAB, or an unsupported browser.',
    fixes: [
      'Unplug the USB end from Android, flip the physical side switch on the Roland box from COMP to TAB, then plug it back in.',
      'Open the app directly in Google Chrome (not Samsung Internet, Firefox, or an in-app WhatsApp/Gmail browser).',
      'Tap "Rescan & Connect" below after switching to TAB so Chrome enumerates the class-compliant port.',
    ],
  },
  {
    id: 'detected-no-notes',
    title: 'Cable detected ("UM-ONE"), but key presses do nothing',
    ledVisual: 'USB: Lit · IN: Never blinks on keypress',
    cause: 'The 5-pin DIN plugs are swapped at the keyboard, or the keyboard is in a non-MIDI mode.',
    fixes: [
      'On Roland UM-ONE mk2, plug the end labeled "CONNECT TO MIDI OUT" into your keyboard’s MIDI OUT jack.',
      'Press any key on your keyboard and watch the IN LED on the Roland box — it must blink on every note.',
      'On Casio CTK-551, slide MODE to NORMAL so left-hand keys transmit raw notes instead of accompaniment chords.',
    ],
  },
  {
    id: 'permission-denied',
    title: 'Browser says "MIDI Permission Denied" or "Unsupported"',
    ledVisual: 'Web MIDI blocked by browser or iframe',
    cause: 'Chrome blocked MIDI site access, or the page is opened inside an embedded webview without Web MIDI permissions.',
    fixes: [
      'In Chrome, tap the tune/lock icon to the left of the URL bar → Permissions → MIDI devices → Allow, then reload.',
      'Open the standalone app link directly in Chrome for Android rather than inside another app.',
      'Ensure your Android OS is Android 6.0+ and Chrome is updated from the Play Store.',
    ],
  },
];

export const AndroidRolandMidiModal: React.FC<AndroidRolandMidiModalProps> = ({
  open,
  onClose,
  onConnected,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('setup');
  const [selectedBrand, setSelectedBrand] = useState<AndroidBrandId>('oneplus');
  const [selectedSymptom, setSelectedSymptom] = useState<SymptomId>('usb-led-no-detect');
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [permissionState, setPermissionState] = useState<string>('checking');
  const [liveTestNote, setLiveTestNote] = useState<{
    midi: number;
    velocity: number;
    channel: number;
    timestamp: number;
  } | null>(null);
  const [noteCount, setNoteCount] = useState(0);

  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;

  const handleMidiNoteOn = useCallback((ev: MidiNoteOnEvent) => {
    setLiveTestNote({
      midi: ev.midi,
      velocity: ev.velocity,
      channel: ev.channel,
      timestamp: Date.now(),
    });
    setNoteCount((c) => c + 1);
  }, []);

  const midiSubscriber = useMemo(
    () => ({ onNoteOn: handleMidiNoteOn }),
    [handleMidiNoteOn]
  );
  const { midiState, connectMidi } = useMidi(midiSubscriber);

  const envInfo = useMemo(() => {
    if (typeof navigator === 'undefined') {
      return {
        isAndroid: false,
        isChrome: false,
        isSamsungBrowser: false,
        isInAppWebView: false,
        isSecureContext: true,
        isInIframe: false,
        browserLabel: 'Unknown Browser',
      };
    }
    const ua = navigator.userAgent;
    const isAndroid = /Android/i.test(ua);
    const isSamsungBrowser = /SamsungBrowser/i.test(ua);
    const isFirefox = /Firefox/i.test(ua);
    const isEdge = /EdgA|Edg\//i.test(ua);
    const isInAppWebView = /; wv\)|FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(ua);
    const isChrome = /Chrome\//i.test(ua) && !isSamsungBrowser && !isEdge && !isInAppWebView;
    const isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : true;
    let isInIframe = false;
    try {
      isInIframe = typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      isInIframe = true;
    }

    const browserLabel = isSamsungBrowser
      ? 'Samsung Internet'
      : isInAppWebView
        ? 'In-App WebView'
        : isFirefox
          ? 'Firefox'
          : isEdge
            ? 'Microsoft Edge'
            : isChrome
              ? 'Google Chrome'
              : 'Other Browser';

    return {
      isAndroid,
      isChrome,
      isSamsungBrowser,
      isInAppWebView,
      isSecureContext,
      isInIframe,
      browserLabel,
    };
  }, []);

  // Query real Web MIDI permission state whenever modal opens or midi status changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const checkPermission = async () => {
      if (!midiState.supported) {
        setPermissionState('unsupported');
        return;
      }
      try {
        if (navigator.permissions?.query) {
          const res = await navigator.permissions.query({
            name: 'midi' as PermissionName,
          });
          if (!cancelled) setPermissionState(res.state);
        } else if (!cancelled) {
          setPermissionState(midiState.status === 'denied' ? 'denied' : 'available');
        }
      } catch {
        if (!cancelled) {
          setPermissionState(midiState.status === 'denied' ? 'denied' : 'available');
        }
      }
    };
    void checkPermission();
    return () => {
      cancelled = true;
    };
  }, [open, midiState.supported, midiState.status]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleRescan = async () => {
    setIsScanning(true);
    try {
      const ok = await connectMidi();
      if (ok) {
        onConnectedRef.current?.();
      }
    } finally {
      window.setTimeout(() => setIsScanning(false), 350);
    }
  };

  const toggleStep = (stepNum: number) => {
    setCheckedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  if (!open) return null;

  const activeBrand =
    ANDROID_BRAND_GUIDES.find((b) => b.id === selectedBrand) ?? ANDROID_BRAND_GUIDES[0];
  const activeSymptom =
    SYMPTOM_CARDS.find((s) => s.id === selectedSymptom) ?? SYMPTOM_CARDS[0];
  const completedStepsCount = [1, 2, 3, 4].filter((n) => checkedSteps[n]).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-midi-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Mobile Sheet Drag Handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Modal Header */}
        <div className="px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Android USB-OTG</span>
              <span aria-hidden="true">·</span>
              <span>Roland UM-ONE mk2 &amp; Class-Compliant MIDI</span>
            </div>
            <h2
              id="android-midi-guide-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug"
            >
              Roland MIDI Cable Setup &amp; Troubleshooter
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Connection Banner + Segmented Mode Tabs */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {midiState.hasHardwareDevice ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <Cable className="h-5 w-5 text-sky-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {midiState.hasHardwareDevice
                    ? `Detected: ${midiState.primaryDeviceName ?? 'USB-MIDI Cable'}`
                    : !midiState.supported
                      ? `Web MIDI unavailable in ${envInfo.browserLabel}`
                      : midiState.status === 'denied'
                        ? 'Chrome blocked MIDI permission'
                        : 'No USB-MIDI cable detected yet'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {midiState.hasHardwareDevice
                    ? liveTestNote
                      ? `Signal verified · Last key: ${midiToNoteName(liveTestNote.midi)} (Velocity ${liveTestNote.velocity}, Ch ${liveTestNote.channel})`
                      : 'Press any key on your keyboard right now to verify the 5-pin MIDI signal.'
                    : 'Follow the 4-step checklist below, then tap Rescan Cable.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleRescan()}
              disabled={isScanning}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${isScanning ? 'animate-spin' : ''}`} />
              {isScanning ? 'Scanning…' : 'Rescan Cable'}
            </button>
          </div>

          {/* Segmented Navigation */}
          <div
            className="inline-flex items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 w-full sm:w-auto"
            role="tablist"
            aria-label="Roland Android MIDI guide sections"
          >
            {(
              [
                { id: 'setup', label: 'Step-by-Step Setup', icon: Smartphone },
                { id: 'troubleshoot', label: 'Fix a Problem', icon: Wrench },
                { id: 'diagnostics', label: 'Live Diagnostics', icon: ShieldCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 sm:flex-initial inline-flex min-h-[40px] items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto studio-scroll px-5 sm:px-6 py-5 space-y-6">
          {/* ================================================================= */}
          {/* TAB 1: INTERACTIVE 4-STEP SETUP CHECKLIST                         */}
          {/* ================================================================= */}
          {activeTab === 'setup' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Tap each step once you verify it on your hardware</span>
                <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                  {completedStepsCount}/4 checked
                </span>
              </div>

              {/* STEP 1: ROLAND TAB vs COMP PHYSICAL SWITCH */}
              <section className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                      01. Driverless Mode (Most Important)
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                      Flip the Roland Side Switch to TAB — Not COMP
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStep(1)}
                    aria-pressed={Boolean(checkedSteps[1])}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      checkedSteps[1]
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkedSteps[1] ? 'Verified' : 'Mark Done'}
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  On the Roland UM-ONE mk2 inline box, <strong className="text-slate-900 dark:text-white">COMP</strong> uses Roland’s proprietary Windows/Mac driver, so Android will never detect it. Slide the physical switch to <strong className="text-slate-900 dark:text-white">TAB</strong> for standard USB Class-Compliant MIDI.
                </p>

                {/* Crisp Inline SVG Diagram of Roland UM-ONE mk2 Physical Box */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4">
                  <svg
                    viewBox="0 0 560 132"
                    className="w-full h-auto select-none"
                    role="img"
                    aria-label="Diagram of Roland UM-ONE mk2 showing the side switch set to TAB and the USB, IN, and OUT status LEDs"
                  >
                    {/* Left USB cable line */}
                    <line x1="16" y1="66" x2="112" y2="66" className="stroke-slate-400 dark:stroke-slate-600" strokeWidth="5" strokeLinecap="round" />
                    <text x="16" y="48" fontSize="11" className="fill-slate-500 dark:fill-slate-400 font-semibold">
                      To Android OTG
                    </text>

                    {/* Main Roland Box */}
                    <rect x="112" y="24" width="320" height="84" rx="14" className="fill-slate-900 dark:fill-slate-800 stroke-slate-700" strokeWidth="2" />
                    <text x="134" y="47" fontSize="12" fontWeight="700" className="fill-slate-300">
                      Roland UM-ONE mk2
                    </text>

                    {/* Status LEDs */}
                    <g transform="translate(278, 34)">
                      <circle cx="16" cy="10" r="5" className="fill-emerald-400" />
                      <text x="16" y="29" textAnchor="middle" fontSize="10" className="fill-slate-300 font-mono">
                        USB
                      </text>
                      <circle cx="62" cy="10" r="5" className="fill-sky-400" />
                      <text x="62" y="29" textAnchor="middle" fontSize="10" className="fill-slate-300 font-mono">
                        IN
                      </text>
                      <circle cx="108" cy="10" r="5" className="fill-slate-500" />
                      <text x="108" y="29" textAnchor="middle" fontSize="10" className="fill-slate-400 font-mono">
                        OUT
                      </text>
                    </g>

                    {/* Physical COMP / TAB Switch */}
                    <g transform="translate(134, 62)">
                      <rect x="0" y="0" width="118" height="32" rx="8" className="fill-slate-950 stroke-slate-600" strokeWidth="1.5" />
                      <text x="27" y="20" textAnchor="middle" fontSize="11" className="fill-slate-500 font-mono font-bold">
                        COMP
                      </text>
                      {/* Slider positioned on TAB */}
                      <rect x="60" y="4" width="54" height="24" rx="6" className="fill-sky-500" />
                      <text x="87" y="20" textAnchor="middle" fontSize="11" className="fill-white font-mono font-bold">
                        TAB
                      </text>
                    </g>

                    {/* Pointer label for TAB */}
                    <text x="274" y="83" fontSize="11" fontWeight="600" className="fill-sky-400">
                      ← Required for Android
                    </text>

                    {/* Right 5-pin cables */}
                    <line x1="432" y1="50" x2="542" y2="50" className="stroke-sky-500" strokeWidth="4" strokeLinecap="round" />
                    <text x="444" y="41" fontSize="10" className="fill-sky-600 dark:fill-sky-400 font-mono font-semibold">
                      TO MIDI OUT
                    </text>
                    <line x1="432" y1="84" x2="542" y2="84" className="stroke-slate-400 dark:stroke-slate-600" strokeWidth="4" strokeLinecap="round" />
                    <text x="444" y="102" fontSize="10" className="fill-slate-500 dark:fill-slate-400 font-mono">
                      TO MIDI IN
                    </text>
                  </svg>
                  <p className="mt-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
                    Unplug the USB cable first, flip the switch to TAB, then plug it back in. Flipping the switch while connected will not re-detect the cable.
                  </p>
                </div>
              </section>

              {/* STEP 2: ANDROID OTG PERMISSIONS BY PHONE BRAND */}
              <section className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                      02. USB-C OTG &amp; Android Permissions
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                      Enable USB OTG on Your Android Phone
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStep(2)}
                    aria-pressed={Boolean(checkedSteps[2])}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      checkedSteps[2]
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkedSteps[2] ? 'Verified' : 'Mark Done'}
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Connect the Roland’s USB-A end via a data-capable <strong className="text-slate-900 dark:text-white">USB-A to USB-C OTG adapter</strong>. Select your phone brand for exact OTG settings:
                </p>

                {/* Interactive Brand Selector */}
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Android phone brand">
                  {ANDROID_BRAND_GUIDES.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedBrand === brand.id}
                      onClick={() => setSelectedBrand(brand.id)}
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedBrand === brand.id
                          ? 'bg-slate-900 dark:bg-sky-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {brand.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Exact Settings Path
                    </div>
                    <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      {activeBrand.otgPath}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>
                      <strong className="text-slate-900 dark:text-white">USB Prompt:</strong>{' '}
                      {activeBrand.usbNote}
                    </p>
                    <p>
                      <strong className="text-slate-900 dark:text-white">Heads-Up:</strong>{' '}
                      {activeBrand.quirk}
                    </p>
                  </div>
                </div>
              </section>

              {/* STEP 3: 5-PIN DIN PLUG WIRING */}
              <section className="space-y-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                      03. 5-Pin Keyboard Connection
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                      Match the 5-Pin DIN Plugs &amp; Check the IN LED
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStep(3)}
                    aria-pressed={Boolean(checkedSteps[3])}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      checkedSteps[3]
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkedSteps[3] ? 'Verified' : 'Mark Done'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                    <div className="font-mono font-bold text-sky-600 dark:text-sky-400">
                      Roland “CONNECT TO MIDI OUT” → Keyboard MIDI OUT
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Required for playing lessons &amp; drills. Pressing any keyboard key should immediately blink the <strong className="text-slate-900 dark:text-white">IN</strong> LED on the Roland box.
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                    <div className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      Roland “CONNECT TO MIDI IN” → Keyboard MIDI IN
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Optional return path so accompaniment and demos play through your keyboard’s built-in speakers. (Generic cables labeled only IN/OUT plug IN → keyboard OUT.)
                    </p>
                  </div>
                </div>
              </section>

              {/* STEP 4: CHROME BROWSER & LIVE KEY TEST */}
              <section className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                      04. Chrome Web MIDI &amp; Live Key Check
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                      Open in Chrome &amp; Press a Key to Confirm
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStep(4)}
                    aria-pressed={Boolean(checkedSteps[4])}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      checkedSteps[4]
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {checkedSteps[4] ? 'Verified' : 'Mark Done'}
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Open this app directly in <strong className="text-slate-900 dark:text-white">Google Chrome for Android</strong>, tap <strong className="text-slate-900 dark:text-white">Rescan Cable</strong>, and tap <strong className="text-slate-900 dark:text-white">Allow</strong> if Chrome requests MIDI access. Then press any key on your keyboard:
                </p>

                {/* Live Key Press Verification Strip */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Piano
                      className={`h-5 w-5 shrink-0 ${
                        liveTestNote ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Live MIDI Input Monitor
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {liveTestNote
                          ? `${midiToNoteName(liveTestNote.midi)} · Vel ${liveTestNote.velocity}/127 · Ch ${liveTestNote.channel} (${noteCount} notes received)`
                          : midiState.hasHardwareDevice
                            ? 'Cable ready — press any piano key now…'
                            : 'Waiting for cable connection…'}
                      </div>
                    </div>
                  </div>
                  {liveTestNote && (
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      Working cleanly
                    </span>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: SYMPTOM-BASED QUICK TROUBLESHOOTER                         */}
          {/* ================================================================= */}
          {activeTab === 'troubleshoot' && (
            <div className="space-y-5">
              <div className="text-sm text-slate-600 dark:text-slate-300">
                Look at the lights on your Roland cable and choose what matches your screen:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SYMPTOM_CARDS.map((card) => {
                  const active = card.id === selectedSymptom;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setSelectedSymptom(card.id)}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        active
                          ? 'border-sky-500 bg-sky-500/10 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold leading-snug">
                          {card.title}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {card.ledVisual}
                        </div>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          active ? 'text-sky-500' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Selected Symptom Resolution Panel */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Likely Cause
                  </div>
                  <p className="mt-1 text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {activeSymptom.cause}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Do These Steps In Order
                  </div>
                  <ol className="space-y-2.5">
                    {activeSymptom.fixes.map((fix, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
                      >
                        <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums mt-0.5 shrink-0">
                          0{idx + 1}.
                        </span>
                        <span>{fix}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: LIVE BROWSER & DRIVER DIAGNOSTICS                          */}
          {/* ================================================================= */}
          {activeTab === 'diagnostics' && (
            <div className="space-y-5">
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70">
                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Detected Platform</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {envInfo.isAndroid ? 'Android' : 'Desktop / Non-Android'} · {envInfo.browserLabel}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Web MIDI API Support</span>
                  <span
                    className={`font-mono text-xs font-semibold inline-flex items-center gap-1.5 ${
                      midiState.supported
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {midiState.supported ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {midiState.supported ? 'Supported' : 'Unsupported in this browser'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">HTTPS &amp; Context</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {envInfo.isSecureContext ? 'HTTPS Secure' : 'Insecure HTTP'}
                    {envInfo.isInIframe ? ' · Embedded Frame' : ' · Standalone Tab'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Browser MIDI Permission</span>
                  <span
                    className={`font-mono text-xs font-semibold capitalize ${
                      permissionState === 'granted'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : permissionState === 'denied' || permissionState === 'unsupported'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {permissionState}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Detected MIDI Inputs</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    {midiState.devices.length} port{midiState.devices.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Detected MIDI Outputs</span>
                  <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                    {midiState.outputDevices.length} port{midiState.outputDevices.length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>

              {/* Enumerated Port List */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Hardware Ports Reported by Android / OS
                </div>
                {midiState.devices.length === 0 && midiState.outputDevices.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    No hardware MIDI ports are currently visible to the browser. Verify the Roland switch is set to <strong className="text-slate-900 dark:text-white">TAB</strong>, Android OTG is enabled, and tap <strong className="text-slate-900 dark:text-white">Rescan Cable</strong>.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {midiState.devices.map((d) => (
                      <div
                        key={`in-${d.id}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {d.name}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            Input · {d.manufacturer || 'Class-Compliant USB-MIDI'}
                          </div>
                        </div>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                          Connected
                        </span>
                      </div>
                    ))}
                    {midiState.outputDevices.map((d) => (
                      <div
                        key={`out-${d.id}`}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {d.name}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400">
                            Output · {d.manufacturer || 'Class-Compliant USB-MIDI'}
                          </div>
                        </div>
                        <span className="font-mono text-sky-600 dark:text-sky-400 shrink-0">
                          Connected
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(envInfo.isSamsungBrowser || envInfo.isInAppWebView || envInfo.isInIframe) && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
                  <HelpCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {envInfo.isSamsungBrowser || envInfo.isInAppWebView
                      ? `You are currently using ${envInfo.browserLabel}. Copy this page URL and open it directly in Google Chrome for Android for full USB-MIDI detection.`
                      : 'This page is running inside an embedded preview frame. If Android Chrome blocks MIDI inside the frame, open the standalone app URL directly in a new Chrome tab.'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar (Thumb-Friendly) */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {midiState.hasHardwareDevice
              ? 'Your Roland USB-MIDI cable is active across all lessons & drills.'
              : 'Tip: Unplug → flip Roland to TAB → enable OTG → replug → Rescan.'}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {midiState.hasHardwareDevice ? 'Done, Start Playing' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
