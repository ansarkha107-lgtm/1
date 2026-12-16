import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
  CheckCircle2,
  CircleDot,
  Eye,
  EyeOff,
  Grid3x3,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PocketId,
  RackLayout,
  RailId,
  SHOT_PRESETS,
  ShotMode,
  ShotPreset,
  TABLE,
  TableBall,
  Vec2,
  computeRangeAndForceMetrics,
  createBallRack,
  dist,
  findBestCushionShot,
  findBestMirrorPath,
  findBestShotAcrossPockets,
  normalize,
  solveMirrorShot,
  sub,
} from './lib/mirrorEngine';
import {
  AimLineColor,
  AimLineStyle,
  AimLineWidth,
  FeltThemeId,
  FrameThemeId,
  MirrorTable,
  PocketScaleId,
  TapMoveTarget,
} from './components/MirrorTable';
import { CodeWorkbench } from './components/CodeWorkbench';
import {
  Floating8BPDock,
  TABLE_SIZE_OPTIONS,
  TableSizeMode,
} from './components/Floating8BPDock';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import { generateStandaloneHtmlApp } from './lib/standaloneAppGenerator';
import { analyzeTableScreenshot } from './lib/tableVision';

export default function App() {
  const initialPreset = SHOT_PRESETS[0];
  const initialScatter = createBallRack('scatter');

  const [mode, setMode] = useState<ShotMode>(initialPreset.mode);
  const [rails, setRails] = useState<RailId[]>(initialPreset.rails);
  const [pocketId, setPocketId] = useState<PocketId>(initialPreset.pocketId);
  const [rackLayout, setRackLayout] = useState<RackLayout>('scatter');
  const [cue, setCue] = useState<Vec2>(initialScatter.cue);
  const [balls, setBalls] = useState<TableBall[]>(initialScatter.balls);
  const [activeBallId, setActiveBallId] = useState<number>(8);
  const [english, setEnglish] = useState<number>(0);
  const [spinY, setSpinY] = useState<number>(0);
  const [forcePct, setForcePct] = useState<number>(70);
  const [ballRangeDiamonds, setBallRangeDiamonds] = useState<number>(4.5);
  const [tableSizeMode, setTableSizeMode] = useState<TableSizeMode>('auto');
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const [showMirrorPlane, setShowMirrorPlane] = useState<boolean>(true);
  const [showDiamonds, setShowDiamonds] = useState<boolean>(true);
  const [showRangeRing, setShowRangeRing] = useState<boolean>(true);
  const [lineStyle, setLineStyle] = useState<AimLineStyle>('pro');
  const [lineColor, setLineColor] = useState<AimLineColor>('amber');
  const [lineWidth, setLineWidth] = useState<AimLineWidth>('medium');
  const [tapMoveTarget, setTapMoveTarget] = useState<TapMoveTarget>('none');
  const [nudgeTarget, setNudgeTarget] = useState<'cue' | 'activeBall'>('cue');
  const [feltTheme, setFeltTheme] = useState<FeltThemeId>('emerald');
  const [frameTheme, setFrameTheme] = useState<FrameThemeId>('mahogany');
  const [pocketScale, setPocketScale] = useState<PocketScaleId>('standard');
  const [showStick, setShowStick] = useState<boolean>(true);
  const [showWhiteBallRed, setShowWhiteBallRed] = useState<boolean>(true);
  const [tableOverlayUrl, setTableOverlayUrl] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.45);
  const [autoAimNotice, setAutoAimNotice] = useState<string | null>(null);
  const [dockVisible, setDockVisible] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rnax107_dock_visible') !== 'false';
    } catch {
      return true;
    }
  });
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);

  useEffect(() => {
    try {
      localStorage.setItem('rnax107_dock_visible', String(dockVisible));
    } catch {
      // ignore storage errors
    }
  }, [dockVisible]);

  const { isAndroid } = usePWAInstall();

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeObj = useMemo(
    () => balls.find((b) => b.id === activeBallId) ?? balls[0],
    [balls, activeBallId]
  );
  const object: Vec2 = activeObj;

  const obstacles = useMemo(
    () => balls.filter((b) => b.id !== activeObj.id),
    [balls, activeObj.id]
  );

  const solution = useMemo(
    () =>
      solveMirrorShot({
        cue,
        object,
        pocketId,
        rails,
        mode,
        english,
        spinY,
        obstacles,
      }),
    [cue, object, pocketId, rails, mode, english, spinY, obstacles]
  );

  const rangeMetrics = useMemo(
    () => computeRangeAndForceMetrics(solution, cue, object, forcePct, ballRangeDiamonds),
    [solution, cue, object, forcePct, ballRangeDiamonds]
  );

  const eightBallPoolUrl = isAndroid
    ? 'https://play.google.com/store/apps/details?id=com.miniclip.eightballpool'
    : 'https://8ballpool.com/en/game';

  const applyRackLayout = (layout: RackLayout) => {
    setIsPlaying(false);
    setActivePresetId('');
    setRackLayout(layout);
    const next = createBallRack(layout);
    setCue(next.cue);
    setBalls(next.balls);
    setActiveBallId(8);
  };

  const applyPreset = (preset: ShotPreset) => {
    setIsPlaying(false);
    setActivePresetId(preset.id);
    setMode(preset.mode);
    setRails(preset.rails);
    setPocketId(preset.pocketId);
    setCue(preset.cue);
    setBalls((prev) =>
      prev.map((b) => (b.id === activeObj.id ? { ...b, x: preset.object.x, y: preset.object.y } : b))
    );
    setEnglish(0);
    setSpinY(0);
  };

  const handleReset = () => {
    setRackLayout('scatter');
    const next = createBallRack('scatter');
    setIsPlaying(false);
    setActivePresetId(SHOT_PRESETS[0].id);
    setMode(SHOT_PRESETS[0].mode);
    setRails(SHOT_PRESETS[0].rails);
    setPocketId(SHOT_PRESETS[0].pocketId);
    setCue(next.cue);
    setBalls(next.balls);
    setActiveBallId(8);
    setEnglish(0);
    setSpinY(0);
    setScanMessage(null);
    setTableOverlayUrl(null);
    setAutoAimNotice(null);
  };

  const handleAutoScanFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsScanning(true);
    setScanMessage(null);
    setAutoAimNotice(null);
    try {
      const result = await analyzeTableScreenshot(file);
      setIsPlaying(false);
      setActivePresetId('');
      setCue(result.cue);
      setBalls(result.balls);
      setTableOverlayUrl(result.previewDataUrl || null);

      const preferred = result.balls.find((b) => b.id === 8) ?? result.balls[0];
      const autoAim = findBestShotAcrossPockets({
        cue: result.cue,
        balls: result.balls,
        preferredBallId: preferred?.id,
        english,
        spinY,
      });

      if (autoAim) {
        setActiveBallId(autoAim.ballId);
        setPocketId(autoAim.pocketId);
        setMode(autoAim.mode);
        setRails(autoAim.rails);
        setScanMessage(
          `${result.summary} · Auto Aim: Ball #${autoAim.ballId} -> ${autoAim.pocketId} (${autoAim.solution.diamondFormula})`
        );
      } else {
        if (preferred) setActiveBallId(preferred.id);
        setScanMessage(result.summary);
      }
    } catch {
      setScanMessage('Could not scan image — try a clear top-down screenshot or photo.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAutoAimBestBall = () => {
    const best = findBestShotAcrossPockets({
      cue,
      balls,
      preferredBallId: activeObj.id,
      english,
      spinY,
    });
    setActivePresetId('');
    if (best) {
      setActiveBallId(best.ballId);
      setPocketId(best.pocketId);
      setMode(best.mode);
      setRails(best.rails);
      setAutoAimNotice(null);
      setScanMessage(
        `Auto Aim Detected: Ball #${best.ballId} -> Pocket ${best.pocketId} (${best.solution.diamondFormula})`
      );
    } else {
      setAutoAimNotice('No clear 0–2 rail path detected across table balls.');
    }
  };

  const handleAddRail = (rail: RailId) => {
    if (rails.length >= 3) return;
    // Prevent hitting the exact same rail twice consecutively unless switching from cue->obj in cushion mode
    const allowSameForCushion = mode === 'cushion' && rails.length >= 1;
    if (!allowSameForCushion && rails[rails.length - 1] === rail) return;
    setActivePresetId('');
    setAutoAimNotice(null);
    setRails((prev) => [...prev, rail]);
  };

  const handleRemoveRail = (index: number) => {
    setActivePresetId('');
    setAutoAimNotice(null);
    setRails((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleClearOrSetSingleRail = (rail: RailId) => {
    setActivePresetId('');
    setAutoAimNotice(null);
    setRails([rail]);
  };

  const handleDirectAim = () => {
    setActivePresetId('');
    setAutoAimNotice(null);
    setRails([]);
  };

  const handleModeChange = (nextMode: ShotMode) => {
    setIsPlaying(false);
    setActivePresetId('');
    setAutoAimNotice(null);
    setMode(nextMode);

    if (nextMode === 'cushion') {
      const currentValid =
        rails.length >= 2 &&
        solveMirrorShot({
          cue,
          object,
          pocketId,
          rails,
          mode: 'cushion',
          english,
          spinY,
          obstacles,
        }).valid;

      if (!currentValid) {
        const bestForPocket = findBestMirrorPath({
          cue,
          object,
          pocketId,
          mode: 'cushion',
          english,
          spinY,
          obstacles,
        });
        if (bestForPocket) {
          setRails(bestForPocket.rails);
        } else if (rails.length === 0) {
          setRails(['bottom', 'top']);
        }
      }
    }
  };

  const handleAutoAim = () => {
    const best = findBestMirrorPath({
      cue,
      object,
      pocketId,
      mode,
      english,
      spinY,
      obstacles,
    });
    setActivePresetId('');
    if (best) {
      setRails(best.rails);
      setAutoAimNotice(null);
    } else {
      setAutoAimNotice('No clear 0–2 rail path to this pocket — try another pocket or move a blocking ball.');
    }
  };

  const handleAutoCushion = () => {
    setIsPlaying(false);
    setActivePresetId('');
    const best = findBestCushionShot({
      cue,
      balls,
      preferredBallId: activeObj.id,
      preferredPocketId: pocketId,
      english,
      spinY,
    });
    if (best) {
      setActiveBallId(best.ballId);
      setPocketId(best.pocketId);
      setMode(best.mode);
      setRails(best.rails);
      setAutoAimNotice(null);
      setScanMessage(
        `Cushion Shot: Ball #${best.ballId} -> Pocket ${best.pocketId} (${best.solution.diamondFormula})`
      );
    } else {
      setAutoAimNotice('No clear 1–2 rail cushion shot found — move a blocking ball or adjust pocket.');
    }
  };

  const clampBallWithOthers = (pt: Vec2, others: Vec2[]): Vec2 => {
    const r = TABLE.ballRadius;
    let x = Math.max(r + 2, Math.min(TABLE.width - r - 2, pt.x));
    let y = Math.max(r + 2, Math.min(TABLE.height - r - 2, pt.y));
    const minSep = r * 2.08;
    for (const other of others) {
      const d = dist({ x, y }, other);
      if (d < minSep && d > 0.001) {
        const push = normalize(sub({ x, y }, other));
        x = Math.max(r + 2, Math.min(TABLE.width - r - 2, other.x + push.x * minSep));
        y = Math.max(r + 2, Math.min(TABLE.height - r - 2, other.y + push.y * minSep));
      }
    }
    return { x, y };
  };

  const handleNudgeBall = (dx: number, dy: number) => {
    setActivePresetId('');
    if (nudgeTarget === 'cue') {
      setCue((prev) => clampBallWithOthers({ x: prev.x + dx, y: prev.y + dy }, balls));
    } else {
      const others: Vec2[] = [cue, ...balls.filter((b) => b.id !== activeObj.id)];
      setBalls((prev) =>
        prev.map((b) =>
          b.id === activeObj.id ? { ...b, ...clampBallWithOthers({ x: b.x + dx, y: b.y + dy }, others) } : b
        )
      );
    }
  };

  const handleCoordinateInput = (axis: 'x' | 'y', raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setActivePresetId('');
    if (nudgeTarget === 'cue') {
      setCue((prev) =>
        clampBallWithOthers(
          { x: axis === 'x' ? parsed : prev.x, y: axis === 'y' ? parsed : prev.y },
          balls
        )
      );
    } else {
      const others: Vec2[] = [cue, ...balls.filter((b) => b.id !== activeObj.id)];
      setBalls((prev) =>
        prev.map((b) =>
          b.id === activeObj.id
            ? {
                ...b,
                ...clampBallWithOthers(
                  { x: axis === 'x' ? parsed : b.x, y: axis === 'y' ? parsed : b.y },
                  others
                ),
              }
            : b
        )
      );
    }
  };

  const handleDownloadStandaloneApp = () => {
    const html = generateStandaloneHtmlApp({
      cue,
      object,
      pocketId,
      rails,
      mode,
      english,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '8bp-mirror-app.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-800/80 bg-[#090d16]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#simulator"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            <svg className="w-7 h-7 shrink-0" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="10" fill="#0f5132" stroke="#b45309" strokeWidth="2" />
              <polyline points="8,28 20,10 32,28" fill="none" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="20" cy="24" r="7.5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
              <circle cx="20" cy="24" r="3.4" fill="#f8fafc" />
              <text x="20" y="26" textAnchor="middle" fill="#0f172a" fontSize="5.5" fontWeight="800">8</text>
            </svg>
            <span>RNAX107 · 8BP Mirror</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <a
              href="#simulator"
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Simulator
            </a>
            <a
              href="#presets"
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Shot Presets
            </a>
            <a
              href="#source-code"
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Source Code
            </a>
            <a
              href="#formula-guide"
              className="hover:text-slate-100 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Mirror Math
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              disabled={!isPlaying && !solution.valid}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isPlaying
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop Shot</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Test Shot</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1360px] w-full mx-auto px-6 py-7 space-y-10 flex-1">
        {/* Main Full-Width Pool Table Stage */}
        <section id="simulator" className="space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-100 text-balance">
                  Bank &amp; Kick Mirror Ray-Tracer
                </h1>
                <p className="text-sm text-slate-400 mt-0.5">
                  Drag balls on the felt, tap any pocket, or open the right-side 8BP Menu for all shot, spin, style &amp; location controls.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!dockVisible) {
                      setDockVisible(true);
                      setMenuOpen(true);
                    } else {
                      setMenuOpen((v) => !v);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    menuOpen && dockVisible
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 border-emerald-500/60 text-emerald-300 hover:bg-emerald-950/60'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{menuOpen && dockVisible ? 'Close Menu' : '8BP Menu'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDockVisible((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dockVisible
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {dockVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{dockVisible ? 'Hide 8BP Logo' : 'Show 8BP Logo'}</span>
                </button>

                <a
                  href={eightBallPoolUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="10.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                    <circle cx="12" cy="12" r="5" fill="#f8fafc" />
                    <text x="12" y="14.2" textAnchor="middle" fill="#0f172a" fontSize="7.5" fontWeight="800">8</text>
                  </svg>
                  <span>Open 8 Ball Pool</span>
                </a>

                <input
                  ref={scanInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAutoScanFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => scanInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-emerald-600/60 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isScanning ? 'Scanning...' : 'Auto Detect Balls'}</span>
                </button>

                <PWAInstallButton />

                <button
                  type="button"
                  onClick={handleDownloadStandaloneApp}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border bg-slate-900 border-slate-700 text-slate-100 hover:border-emerald-500/60 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <AppWindow className="w-3.5 h-3.5" />
                  <span>Download App (.html)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowMirrorPlane((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showMirrorPlane
                      ? 'bg-emerald-950/70 border-emerald-700/70 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {showMirrorPlane ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Mirror Plane</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRangeRing((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showRangeRing
                      ? 'bg-sky-950/70 border-sky-700/70 text-sky-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CircleDot className="w-3.5 h-3.5" />
                  <span>Ball Range</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowDiamonds((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showDiamonds
                      ? 'bg-slate-800 border-slate-700 text-slate-100'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                  <span>Diamonds</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
                  className="inline-flex items-center justify-center p-2 text-xs font-medium rounded-lg border bg-slate-900 border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border bg-slate-900 border-slate-800 text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {scanMessage && (
              <div className="flex flex-wrap items-center justify-between gap-2 pl-4 pr-16 sm:pr-4 py-2.5 rounded-lg border border-emerald-600/40 bg-emerald-950/30 text-xs text-emerald-200">
                <span className="min-w-0 break-words">{scanMessage}</span>
                <button
                  type="button"
                  onClick={() => setScanMessage(null)}
                  className="text-emerald-400 hover:text-emerald-200 cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Quick Shot Mode & Cushion Shot Selector Bar */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-800 bg-slate-900/60">
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5" role="group" aria-label="Shot mode selector">
                {(
                  [
                    { id: 'bank', label: 'Bank Shot' },
                    { id: 'kick_pot', label: 'Kick to Pot' },
                    { id: 'kick_hit', label: 'Kick Escape' },
                    { id: 'cushion', label: 'Cushion Shot' },
                  ] as Array<{ id: ShotMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleModeChange(opt.id)}
                    aria-pressed={mode === opt.id}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      mode === opt.id
                        ? opt.id === 'cushion'
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-slate-400">
                  {rails.length === 0
                    ? '0 Rails (Direct)'
                    : mode === 'cushion' && rails.length >= 2
                      ? `Cue: ${rails.slice(0, -1).map((r) => r.toUpperCase()).join('->')} · Obj: ${rails[rails.length - 1].toUpperCase()}`
                      : `Rails: ${rails.map((r) => r.toUpperCase()).join(' -> ')}`}
                </span>
                <button
                  type="button"
                  onClick={handleAutoCushion}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto Cushion</span>
                </button>
              </div>
            </div>

            <div
              className={`mx-auto transition-all duration-200 ${
                TABLE_SIZE_OPTIONS.find((t) => t.id === tableSizeMode)?.maxWidthClass ?? 'max-w-full'
              }`}
            >
              <MirrorTable
                cue={cue}
                balls={balls}
                activeBallId={activeObj.id}
                pocketId={pocketId}
                rails={rails}
                solution={solution}
                rangeMetrics={rangeMetrics}
                forcePct={forcePct}
                english={english}
                spinY={spinY}
                showMirrorPlane={showMirrorPlane}
                showDiamonds={showDiamonds}
                showRangeRing={showRangeRing}
                lineStyle={lineStyle}
                lineColor={lineColor}
                lineWidth={lineWidth}
                tapMoveTarget={tapMoveTarget}
                feltTheme={feltTheme}
                frameTheme={frameTheme}
                pocketScale={pocketScale}
                showStick={showStick}
                showWhiteBallRed={showWhiteBallRed}
                tableOverlayUrl={tableOverlayUrl}
                overlayOpacity={overlayOpacity}
                isPlaying={isPlaying}
                soundEnabled={soundEnabled}
                onCueChange={(pt) => {
                  setActivePresetId('');
                  setCue(pt);
                }}
                onBallMove={(id, pt) => {
                  setActivePresetId('');
                  setBalls((prev) => prev.map((b) => (b.id === id ? { ...b, x: pt.x, y: pt.y } : b)));
                }}
                onBallSelect={(id) => setActiveBallId(id)}
                onPocketSelect={(id) => {
                  setActivePresetId('');
                  setAutoAimNotice(null);
                  setPocketId(id);
                }}
                onPlaybackEnd={() => setIsPlaying(false)}
              />
            </div>

            {/* Single-elevation telemetry readout row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-800 bg-slate-900/50">
              <div>
                <div className="text-xs text-slate-400">Shot Feasibility</div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
                  {solution.valid ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-emerald-300">Valid Trajectory</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-amber-300">Blocked / Steep</span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400">Cut Angle · Range</div>
                <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-slate-100">
                  {solution.cutAngleDeg !== null ? `${solution.cutAngleDeg}°` : 'Direct'} ·{' '}
                  <span className={rangeMetrics.inBallRange ? 'text-sky-300' : 'text-amber-300'}>
                    {rangeMetrics.targetDistanceDiamonds}D
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400">Shot Force Check</div>
                <div className="mt-1 text-sm font-semibold font-mono tabular-nums">
                  {rangeMetrics.hasEnoughForce ? (
                    <span className="text-emerald-300">
                      {forcePct}% OK (Min {rangeMetrics.requiredForcePct}%)
                    </span>
                  ) : (
                    <span className="text-amber-300">
                      Low ({forcePct}% / Need {rangeMetrics.requiredForcePct}%)
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400">Rail Diamond Targets</div>
                <div className="mt-1 text-sm font-semibold font-mono tabular-nums text-amber-300 truncate">
                  {solution.bounces.length > 0 || solution.rails.length === 0 ? solution.diamondFormula : '—'}
                </div>
              </div>
            </div>

            {!solution.valid && solution.reason && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg border border-amber-500/30 bg-amber-950/25 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{solution.reason}</span>
              </div>
            )}

            {solution.valid && solution.cueScratchPocket && (
              <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg border border-red-500/35 bg-red-950/25 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>
                  Cue ball deflection heads into pocket {solution.cueScratchPocket.id} (scratch risk). Adjust cut angle or side spin.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Curated Shot Presets */}
        <section id="presets" className="pt-4 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
              Classic 8BP Mirror Presets
            </h2>
            <span className="text-xs text-slate-400">Select a scenario to load geometry</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SHOT_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    active
                      ? 'bg-emerald-950/40 border-emerald-600/70'
                      : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="text-xs text-slate-400">
                      {preset.category} · {preset.pocketId}
                    </div>
                    <div className="text-sm font-semibold text-slate-100 mt-1">{preset.name}</div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {preset.description}
                    </p>
                  </div>
                  <div className="text-xs font-mono text-emerald-400">
                    {preset.rails.map((r) => r.toUpperCase()).join(' -> ')}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Exportable Source Code Workbench */}
        <CodeWorkbench
          params={{
            cue,
            object,
            pocketId,
            rails,
            mode,
            english,
          }}
        />

        {/* Concise Mirror Math Reference */}
        <section id="formula-guide" className="pt-8 border-t border-slate-800/80 pb-8">
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight mb-4">
            How the 8BP Mirror Method Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/45 space-y-2">
              <h3 className="text-sm font-semibold text-slate-100">01. Ball-Center Rail Plane</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                A ball rebounds when its center reaches one ball radius <code className="text-slate-200">R</code> inside the cushion, not at the outer wood edge. All reflections use the inner rectangle <code className="text-slate-200">[R, W - R] × [R, H - R]</code>.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/45 space-y-2">
              <h3 className="text-sm font-semibold text-slate-100">02. Reverse Virtual Unfolding</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                For a multi-rail sequence <code className="text-slate-200">[r₁, r₂, ..., rₙ]</code>, reflect the target pocket across <code className="text-slate-200">rₙ</code> first and work backward to <code className="text-slate-200">r₁</code>. Aiming straight at the virtual point guarantees equal angles of incidence and reflection.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-800 bg-slate-900/45 space-y-2">
              <h3 className="text-sm font-semibold text-slate-100">03. Ghost Ball Cut Alignment</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                To drive the object ball along the first bounce vector <code className="text-slate-200">û</code>, place the ghost ball center at <code className="text-slate-200">Object - 2R · û</code>. Any cut angle under 86° is physically reachable without cue deflection.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Floating8BPDock
        visible={dockVisible}
        onVisibleChange={setDockVisible}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        eightBallPoolUrl={eightBallPoolUrl}
        cue={cue}
        balls={balls}
        activeObj={activeObj}
        rackLayout={rackLayout}
        mode={mode}
        rails={rails}
        pocketId={pocketId}
        solution={solution}
        rangeMetrics={rangeMetrics}
        forcePct={forcePct}
        ballRangeDiamonds={ballRangeDiamonds}
        english={english}
        spinY={spinY}
        autoAimNotice={autoAimNotice}
        tapMoveTarget={tapMoveTarget}
        nudgeTarget={nudgeTarget}
        lineStyle={lineStyle}
        lineColor={lineColor}
        lineWidth={lineWidth}
        tableSizeMode={tableSizeMode}
        viewport={viewport}
        feltTheme={feltTheme}
        frameTheme={frameTheme}
        pocketScale={pocketScale}
        showStick={showStick}
        showWhiteBallRed={showWhiteBallRed}
        hasOverlayImage={Boolean(tableOverlayUrl)}
        overlayOpacity={overlayOpacity}
        isScanning={isScanning}
        onRackLayoutChange={applyRackLayout}
        onModeChange={handleModeChange}
        onAddRail={handleAddRail}
        onRemoveRail={handleRemoveRail}
        onDirectAim={handleDirectAim}
        onSetSingleRail={handleClearOrSetSingleRail}
        onAutoAim={handleAutoAim}
        onAutoCushion={handleAutoCushion}
        onAutoAimBestBall={handleAutoAimBestBall}
        onPocketChange={(id) => {
          setActivePresetId('');
          setAutoAimNotice(null);
          setPocketId(id);
        }}
        onForceChange={setForcePct}
        onBallRangeChange={setBallRangeDiamonds}
        onSpinChange={(nextEnglish, nextSpinY) => {
          setEnglish(nextEnglish);
          setSpinY(nextSpinY);
        }}
        onActiveBallSelect={setActiveBallId}
        onTapMoveTargetChange={setTapMoveTarget}
        onNudgeTargetChange={setNudgeTarget}
        onNudgeBall={handleNudgeBall}
        onCoordinateInput={handleCoordinateInput}
        onLineStyleChange={setLineStyle}
        onLineColorChange={setLineColor}
        onLineWidthChange={setLineWidth}
        onTableSizeModeChange={setTableSizeMode}
        onFeltThemeChange={setFeltTheme}
        onFrameThemeChange={setFrameTheme}
        onPocketScaleChange={setPocketScale}
        onToggleStick={() => setShowStick((v) => !v)}
        onToggleWhiteBallRed={() => setShowWhiteBallRed((v) => !v)}
        onTriggerScan={() => scanInputRef.current?.click()}
        onOverlayOpacityChange={setOverlayOpacity}
        onClearOverlay={() => setTableOverlayUrl(null)}
      />
      <OfflineIndicator />
    </div>
  );
}
