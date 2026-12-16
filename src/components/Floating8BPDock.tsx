import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Crosshair,
  Eye,
  EyeOff,
  GripHorizontal,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  MirrorSolution,
  POCKETS,
  POOL_BALL_STYLES,
  PocketId,
  RackLayout,
  RailId,
  RangeAndForceMetrics,
  ShotMode,
  TABLE,
  TableBall,
  Vec2,
} from '../lib/mirrorEngine';
import {
  AimLineColor,
  AimLineStyle,
  AimLineWidth,
  FeltThemeId,
  FrameThemeId,
  PocketScaleId,
  TapMoveTarget,
} from './MirrorTable';
import { CueSpinPad } from './CueSpinPad';

export type TableSizeMode = 'auto' | '9ft' | '8ft' | '7ft';

export const TABLE_SIZE_OPTIONS: Array<{
  id: TableSizeMode;
  label: string;
  spec: string;
  maxWidthClass: string;
}> = [
  { id: 'auto', label: 'Auto Phone', spec: 'Fits screen', maxWidthClass: 'max-w-full' },
  { id: '9ft', label: '9ft Pro', spec: '100 × 50"', maxWidthClass: 'max-w-full' },
  { id: '8ft', label: '8ft Club', spec: '88 × 44"', maxWidthClass: 'max-w-[760px]' },
  { id: '7ft', label: '7ft Bar', spec: '78 × 39"', maxWidthClass: 'max-w-[660px]' },
];

type MenuTab = 'aim' | 'power' | 'balls' | 'style';

interface Floating8BPDockProps {
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eightBallPoolUrl: string;
  // Core game & shot state
  cue: Vec2;
  balls: TableBall[];
  activeObj: TableBall;
  rackLayout: RackLayout;
  mode: ShotMode;
  rails: RailId[];
  pocketId: PocketId;
  solution: MirrorSolution;
  rangeMetrics: RangeAndForceMetrics;
  forcePct: number;
  ballRangeDiamonds: number;
  english: number;
  spinY: number;
  autoAimNotice: string | null;
  // Location & tap-to-place state
  tapMoveTarget: TapMoveTarget;
  nudgeTarget: 'cue' | 'activeBall';
  // Line & Table customization state
  lineStyle: AimLineStyle;
  lineColor: AimLineColor;
  lineWidth: AimLineWidth;
  tableSizeMode: TableSizeMode;
  viewport: { w: number; h: number };
  feltTheme: FeltThemeId;
  frameTheme: FrameThemeId;
  pocketScale: PocketScaleId;
  showStick: boolean;
  showWhiteBallRed: boolean;
  hasOverlayImage: boolean;
  overlayOpacity: number;
  isScanning: boolean;
  // Callbacks
  onRackLayoutChange: (layout: RackLayout) => void;
  onModeChange: (mode: ShotMode) => void;
  onAddRail: (rail: RailId) => void;
  onRemoveRail: (index: number) => void;
  onDirectAim: () => void;
  onSetSingleRail: (rail: RailId) => void;
  onAutoAim: () => void;
  onAutoCushion: () => void;
  onAutoAimBestBall: () => void;
  onPocketChange: (id: PocketId) => void;
  onForceChange: (val: number) => void;
  onBallRangeChange: (val: number) => void;
  onSpinChange: (english: number, spinY: number) => void;
  onActiveBallSelect: (id: number) => void;
  onTapMoveTargetChange: (target: TapMoveTarget) => void;
  onNudgeTargetChange: (target: 'cue' | 'activeBall') => void;
  onNudgeBall: (dx: number, dy: number) => void;
  onCoordinateInput: (axis: 'x' | 'y', raw: string) => void;
  onLineStyleChange: (style: AimLineStyle) => void;
  onLineColorChange: (color: AimLineColor) => void;
  onLineWidthChange: (width: AimLineWidth) => void;
  onTableSizeModeChange: (mode: TableSizeMode) => void;
  onFeltThemeChange: (theme: FeltThemeId) => void;
  onFrameThemeChange: (theme: FrameThemeId) => void;
  onPocketScaleChange: (scale: PocketScaleId) => void;
  onToggleStick: () => void;
  onToggleWhiteBallRed: () => void;
  onTriggerScan: () => void;
  onOverlayOpacityChange: (val: number) => void;
  onClearOverlay: () => void;
}

const RAIL_OPTIONS: Array<{ id: RailId; label: string }> = [
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

const MODE_OPTIONS: Array<{ id: ShotMode; label: string; hint: string }> = [
  { id: 'bank', label: 'Bank Shot', hint: 'Object ball rebounds off rails into pocket' },
  { id: 'kick_pot', label: 'Kick to Pot', hint: 'Cue ball rebounds off rails into ghost ball' },
  { id: 'kick_hit', label: 'Kick Escape', hint: 'Cue ball rebounds off rails into object center' },
  {
    id: 'cushion',
    label: 'Cushion Shot',
    hint: '1 rail: cue off cushion into ghost ball · 2+ rails: cue off cushion(s), then object banks off final cushion',
  },
];

const FELT_SWATCHES: Array<{ id: FeltThemeId; label: string; color: string }> = [
  { id: 'emerald', label: 'Emerald', color: '#0f5132' },
  { id: 'blue', label: 'Pro Blue', color: '#1e40af' },
  { id: 'crimson', label: 'Ruby Red', color: '#7f1d1d' },
  { id: 'slate', label: 'Slate', color: '#1e293b' },
];

const FRAME_OPTIONS: Array<{ id: FrameThemeId; label: string }> = [
  { id: 'mahogany', label: 'Mahogany' },
  { id: 'walnut', label: 'Walnut' },
  { id: 'carbon', label: 'Carbon' },
];

const POCKET_OPTIONS: Array<{ id: PocketScaleId; label: string }> = [
  { id: 'tight', label: 'Tight' },
  { id: 'standard', label: 'Standard' },
  { id: 'wide', label: 'Wide' },
];

export const Floating8BPDock: React.FC<Floating8BPDockProps> = ({
  visible,
  onVisibleChange,
  open,
  onOpenChange,
  eightBallPoolUrl,
  cue,
  balls,
  activeObj,
  rackLayout,
  mode,
  rails,
  pocketId,
  solution,
  rangeMetrics,
  forcePct,
  ballRangeDiamonds,
  english,
  spinY,
  autoAimNotice,
  tapMoveTarget,
  nudgeTarget,
  lineStyle,
  lineColor,
  lineWidth,
  tableSizeMode,
  viewport,
  feltTheme,
  frameTheme,
  pocketScale,
  showStick,
  showWhiteBallRed,
  hasOverlayImage,
  overlayOpacity,
  isScanning,
  onRackLayoutChange,
  onModeChange,
  onAddRail,
  onRemoveRail,
  onDirectAim,
  onSetSingleRail,
  onAutoAim,
  onAutoCushion,
  onAutoAimBestBall,
  onPocketChange,
  onForceChange,
  onBallRangeChange,
  onSpinChange,
  onActiveBallSelect,
  onTapMoveTargetChange,
  onNudgeTargetChange,
  onNudgeBall,
  onCoordinateInput,
  onLineStyleChange,
  onLineColorChange,
  onLineWidthChange,
  onTableSizeModeChange,
  onFeltThemeChange,
  onFrameThemeChange,
  onPocketScaleChange,
  onToggleStick,
  onToggleWhiteBallRed,
  onTriggerScan,
  onOverlayOpacityChange,
  onClearOverlay,
}) => {
  const [activeTab, setActiveTab] = useState<MenuTab>('aim');
  const [frozen, setFrozen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rnax107_dock_frozen') === 'true';
    } catch {
      return false;
    }
  });
  const [dockPos, setDockPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem('rnax107_dock_pos');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { x: number; y: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') return parsed;
      return null;
    } catch {
      return null;
    }
  });

  const [togglePos, setTogglePos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem('rnax107_toggle_pos');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { x: number; y: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') return parsed;
      return null;
    } catch {
      return null;
    }
  });

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const toggleDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const defaultX = Math.max(8, viewport.w - 72);
  const defaultY = Math.max(68, Math.round(viewport.h / 2 - 135));
  const rawPos = dockPos ?? { x: defaultX, y: defaultY };
  const clampedX = Math.max(6, Math.min(Math.max(6, viewport.w - 66), rawPos.x));
  const clampedY = Math.max(62, Math.min(Math.max(62, viewport.h - 260), rawPos.y));

  const defaultToggleX = 10;
  const defaultToggleY = Math.max(68, Math.round(viewport.h / 2 - 28));
  const rawTogglePos = togglePos ?? { x: defaultToggleX, y: defaultToggleY };
  const clampedToggleX = Math.max(6, Math.min(Math.max(6, viewport.w - 78), rawTogglePos.x));
  const clampedToggleY = Math.max(62, Math.min(Math.max(62, viewport.h - 58), rawTogglePos.y));

  useEffect(() => {
    try {
      localStorage.setItem('rnax107_dock_frozen', String(frozen));
    } catch {
      // ignore storage errors
    }
  }, [frozen]);

  useEffect(() => {
    try {
      if (dockPos) localStorage.setItem('rnax107_dock_pos', JSON.stringify(dockPos));
      else localStorage.removeItem('rnax107_dock_pos');
    } catch {
      // ignore storage errors
    }
  }, [dockPos]);

  useEffect(() => {
    try {
      if (togglePos) localStorage.setItem('rnax107_toggle_pos', JSON.stringify(togglePos));
      else localStorage.removeItem('rnax107_toggle_pos');
    } catch {
      // ignore storage errors
    }
  }, [togglePos]);

  const handleDragStart = (e: React.PointerEvent) => {
    if (frozen) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: clampedX,
      origY: clampedY,
    };
  };

  const handleDragMove = (e: React.PointerEvent) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId || frozen) return;
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    const nextX = Math.max(6, Math.min(Math.max(6, viewport.w - 66), st.origX + dx));
    const nextY = Math.max(62, Math.min(Math.max(62, viewport.h - 260), st.origY + dy));
    setDockPos({ x: nextX, y: nextY });
  };

  const handleDragEnd = (e: React.PointerEvent) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleTogglePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    toggleDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: clampedToggleX,
      origY: clampedToggleY,
      moved: false,
    };
  };

  const handleTogglePointerMove = (e: React.PointerEvent) => {
    const st = toggleDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
    }
    if (st.moved) {
      const nextX = Math.max(6, Math.min(Math.max(6, viewport.w - 78), st.origX + dx));
      const nextY = Math.max(62, Math.min(Math.max(62, viewport.h - 58), st.origY + dy));
      setTogglePos({ x: nextX, y: nextY });
    }
  };

  const handleTogglePointerUp = (e: React.PointerEvent) => {
    const st = toggleDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    toggleDragRef.current = null;
    if (!st.moved) {
      onVisibleChange(!visible);
    }
  };

  const openLeft = clampedX + 30 >= viewport.w / 2;
  const sideSpace = openLeft ? clampedX - 16 : viewport.w - (clampedX + 66) - 8;
  const desiredWidth = Math.min(390, Math.max(270, viewport.w - 24));
  const drawerMaxH = Math.min(560, Math.max(280, Math.round(viewport.h * 0.78)));
  const drawerTop = Math.max(10, Math.min(viewport.h - drawerMaxH - 10, clampedY - 40));

  const drawerPosStyle: React.CSSProperties =
    sideSpace >= 270
      ? {
          top: `${drawerTop}px`,
          maxHeight: `${drawerMaxH}px`,
          width: `${Math.min(desiredWidth, sideSpace)}px`,
          ...(openLeft ? { right: `${viewport.w - clampedX + 8}px` } : { left: `${clampedX + 66}px` }),
        }
      : {
          top: `${clampedY > viewport.h * 0.5 ? Math.max(10, clampedY - drawerMaxH - 8) : Math.min(viewport.h - drawerMaxH - 10, clampedY + 220)}px`,
          maxHeight: `${drawerMaxH}px`,
          left: '12px',
          width: `${Math.min(390, viewport.w - 24)}px`,
        };

  return (
    <>
      {/* Left-Side Unfrozen (Freely Draggable) Hide / Show 8BP Button */}
      <button
        type="button"
        onPointerDown={handleTogglePointerDown}
        onPointerMove={handleTogglePointerMove}
        onPointerUp={handleTogglePointerUp}
        onPointerCancel={handleTogglePointerUp}
        style={{ left: `${clampedToggleX}px`, top: `${clampedToggleY}px` }}
        aria-label={visible ? 'Hide 8BP logo and menu' : 'Show 8BP logo and menu'}
        title="Tap to Hide/Show 8BP · Drag anywhere to move"
        className={`fixed z-40 inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border backdrop-blur-md shadow-xl text-xs font-semibold select-none touch-none cursor-grab active:cursor-grabbing transition-colors ${
          visible
            ? 'border-amber-500/50 bg-[#0b101b]/95 text-amber-300 hover:border-amber-400'
            : 'border-emerald-500/60 bg-emerald-950/90 text-emerald-300 hover:bg-emerald-900/90'
        }`}
      >
        <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        {visible ? <EyeOff className="w-3.5 h-3.5 shrink-0" /> : <Eye className="w-3.5 h-3.5 shrink-0" />}
        <span>{visible ? 'Hide' : 'Show'}</span>
      </button>

      {/* Full Tabbed 8BP Control Menu Drawer */}
      {visible && open && (
        <div
          style={drawerPosStyle}
          className="fixed z-40 flex flex-col rounded-2xl border border-slate-700/90 bg-[#0b101b]/95 backdrop-blur-md shadow-2xl overflow-hidden"
        >
          {/* Draggable Menu Header */}
          <div
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            className={`flex items-center justify-between px-3.5 py-2.5 border-b border-slate-800 shrink-0 select-none ${
              frozen ? 'cursor-default' : 'cursor-grab active:cursor-grabbing touch-none'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripHorizontal className={`w-4 h-4 shrink-0 ${frozen ? 'text-slate-600' : 'text-emerald-400'}`} />
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="5" fill="#f8fafc" />
                <text x="12" y="14.2" textAnchor="middle" fill="#0f172a" fontSize="7.5" fontWeight="800">
                  8
                </text>
              </svg>
              <span className="text-xs font-bold tracking-wide text-slate-100 truncate">
                RNAX107 · 8BP Menu
              </span>
            </div>
            <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setFrozen((v) => !v)}
                aria-label={frozen ? 'Unfreeze dock position' : 'Freeze dock position'}
                title={frozen ? 'Unfreeze (Allow Drag)' : 'Freeze Position'}
                className={`p-1 rounded cursor-pointer ${
                  frozen ? 'text-amber-300 hover:text-amber-200' : 'text-emerald-400 hover:text-emerald-300'
                }`}
              >
                {frozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDockPos(null);
                  setTogglePos(null);
                }}
                aria-label="Reset dock position"
                title="Reset Dock & Toggle Position"
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onVisibleChange(false)}
                aria-label="Hide 8BP logo and menu"
                title="Hide 8BP Logo & Menu"
                className="p-1 rounded text-slate-400 hover:text-red-300 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close dock menu"
                title="Minimize Menu"
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4-Tab Navigation Strip */}
          <div className="grid grid-cols-4 gap-1 p-1.5 bg-slate-950/90 border-b border-slate-800 shrink-0">
            {(
              [
                { id: 'aim', label: 'Shot & Aim' },
                { id: 'power', label: 'Force & Spin' },
                { id: 'balls', label: 'Balls & Loc' },
                { id: 'style', label: 'Style & Table' },
              ] as Array<{ id: MenuTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-1.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Scrollable Tab Content */}
          <div className="p-4 overflow-y-auto space-y-4 flex-1">
            {activeTab === 'aim' && (
              <>
                {/* Table Balls Rack Setup */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">Table Balls</span>
                    <span className="text-xs font-mono text-amber-300">Target: #{activeObj.id}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                    {(
                      [
                        { id: 'scatter', label: 'All 16' },
                        { id: 'rack', label: '15-Rack' },
                        { id: 'focus', label: '2 Balls' },
                      ] as Array<{ id: RackLayout; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onRackLayoutChange(opt.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          rackLayout === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Shot Mode */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <span className="block text-xs font-semibold text-slate-200">Shot Mode</span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                    {MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onModeChange(opt.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                          mode === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {MODE_OPTIONS.find((m) => m.id === mode)?.hint}
                  </p>
                </div>

                {/* Mirror Rail Sequence + Auto Aim / Auto Cushion */}
                <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">Mirror Rail Sequence</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onAutoCushion}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-amber-500/15 border border-amber-500/50 text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Auto Cushion</span>
                      </button>
                      <button
                        type="button"
                        onClick={onAutoAim}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/35 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Auto Aim</span>
                      </button>
                      <span className="text-[11px] text-slate-400 font-mono">{rails.length}/3</span>
                    </div>
                  </div>

                  {autoAimNotice && (
                    <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-md px-2.5 py-1.5">
                      {autoAimNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 min-h-[32px]">
                    {rails.length === 0 ? (
                      <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-md bg-sky-950/60 border border-sky-700/60 text-sky-300">
                        Direct Aim (0 Rails)
                      </span>
                    ) : (
                      rails.map((rail, idx) => {
                        const roleTag =
                          mode === 'cushion' && rails.length >= 2
                            ? idx < rails.length - 1
                              ? 'Cue'
                              : 'Obj'
                            : null;
                        return (
                          <button
                            key={`${rail}-${idx}`}
                            type="button"
                            onClick={() => onRemoveRail(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-slate-800 border border-slate-700 text-amber-300 hover:border-amber-500/60 cursor-pointer"
                          >
                            <span className="font-mono text-slate-400">{idx + 1}.</span>
                            <span className="capitalize">{rail}</span>
                            {roleTag && (
                              <span
                                className={`text-[10px] font-mono ${
                                  roleTag === 'Cue' ? 'text-sky-300' : 'text-amber-200'
                                }`}
                              >
                                ({roleTag})
                              </span>
                            )}
                            <span className="text-slate-500">×</span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {RAIL_OPTIONS.map((opt) => {
                      const allowSameForCushionObj = mode === 'cushion' && rails.length >= 1;
                      const disabled =
                        rails.length >= 3 ||
                        (!allowSameForCushionObj && rails[rails.length - 1] === opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => onAddRail(opt.id)}
                          className="px-2 py-1.5 text-xs font-medium rounded-lg border border-slate-800 bg-slate-950 text-slate-200 hover:border-slate-600 disabled:opacity-35 cursor-pointer"
                        >
                          + {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>Quick:</span>
                    <button
                      type="button"
                      onClick={onDirectAim}
                      className={`cursor-pointer ${
                        rails.length === 0 ? 'text-sky-400 font-semibold underline' : 'hover:text-sky-300'
                      }`}
                    >
                      Direct (0)
                    </button>
                    {RAIL_OPTIONS.map((opt) => (
                      <button
                        key={`q-${opt.id}`}
                        type="button"
                        onClick={() => onSetSingleRail(opt.id)}
                        className={`cursor-pointer ${
                          rails.length === 1 && rails[0] === opt.id
                            ? 'text-emerald-400 font-semibold underline'
                            : 'hover:text-emerald-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Pocket */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <span className="block text-xs font-semibold text-slate-200">Target Pocket</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {POCKETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onPocketChange(p.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          pocketId === p.id
                            ? 'bg-amber-500/15 border-amber-500/70 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bounce Breakdown Telemetry */}
                {solution.bounces.length > 0 && (
                  <div className="pt-3 border-t border-slate-800/80 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-300">Cushion Contact Telemetry</div>
                    {solution.bounces.map((b, idx) => {
                      const tag =
                        mode === 'cushion' && rails.length >= 2
                          ? idx < (solution.cueBounceCount ?? 0)
                            ? 'CUE · '
                            : 'OBJ · '
                          : '';
                      return (
                        <div
                          key={`${b.rail}-${idx}`}
                          className="flex items-center justify-between text-[11px] py-1 px-2.5 rounded bg-slate-950/70 border border-slate-800/70 font-mono tabular-nums"
                        >
                          <span className="text-slate-300">
                            Bounce {idx + 1} · {tag}
                            {b.rail.toUpperCase()}
                          </span>
                          <span className="text-amber-300">
                            Diamond {b.diamond} · {b.incidenceDeg}°
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {activeTab === 'power' && (
              <>
                {/* Shot Force */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="menu-force-slider" className="font-semibold text-slate-200">
                      Stick &amp; Shot Force
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-emerald-300">
                        {forcePct}% ({rangeMetrics.launchSpeed} v₀)
                      </span>
                      {solution.valid && forcePct < rangeMetrics.requiredForcePct && (
                        <button
                          type="button"
                          onClick={() => onForceChange(rangeMetrics.requiredForcePct)}
                          className="text-amber-300 underline cursor-pointer"
                        >
                          Min {rangeMetrics.requiredForcePct}%
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="menu-force-slider"
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={forcePct}
                    onChange={(e) => onForceChange(parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Soft (10%)</span>
                    <span>Reach: {rangeMetrics.maxReachPx}px</span>
                    <span>Power (100%)</span>
                  </div>
                </div>

                {/* Ball Range */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="menu-range-slider" className="font-semibold text-slate-200">
                      Ball Range Ring
                    </label>
                    <span
                      className={`font-mono tabular-nums ${
                        rangeMetrics.inBallRange ? 'text-sky-300' : 'text-amber-300'
                      }`}
                    >
                      {ballRangeDiamonds.toFixed(1)} D ·{' '}
                      {rangeMetrics.inBallRange ? 'In Range' : `Need ${rangeMetrics.targetDistanceDiamonds}D`}
                    </span>
                  </div>
                  <input
                    id="menu-range-slider"
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={ballRangeDiamonds}
                    onChange={(e) => onBallRangeChange(parseFloat(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>1.0D</span>
                    <span>4.5D</span>
                    <span>8.0D</span>
                  </div>
                </div>

                {/* Cue Ball 2D Spin Pad */}
                <div className="pt-3 border-t border-slate-800/80">
                  <CueSpinPad english={english} spinY={spinY} onChange={onSpinChange} />
                </div>
              </>
            )}

            {activeTab === 'balls' && (
              <>
                {/* Tap Felt & Directional Nudge */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                      <span>Tap Felt to Place Ball</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{balls.length + 1} Balls</span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                    {(
                      [
                        { id: 'none', label: 'Off' },
                        { id: 'cue', label: 'Place Cue' },
                        { id: 'activeBall', label: `Place #${activeObj.id}` },
                      ] as Array<{ id: TapMoveTarget; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onTapMoveTargetChange(opt.id);
                          if (opt.id !== 'none') onNudgeTargetChange(opt.id);
                        }}
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          tapMoveTarget === opt.id
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Fine Nudge & Numeric Coordinates */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                    <div className="inline-flex rounded bg-slate-900 border border-slate-800 p-0.5">
                      <button
                        type="button"
                        onClick={() => onNudgeTargetChange('cue')}
                        className={`px-2 py-1 text-xs font-medium rounded cursor-pointer ${
                          nudgeTarget === 'cue' ? 'bg-slate-700 text-white' : 'text-slate-400'
                        }`}
                      >
                        Cue
                      </button>
                      <button
                        type="button"
                        onClick={() => onNudgeTargetChange('activeBall')}
                        className={`px-2 py-1 text-xs font-medium rounded cursor-pointer ${
                          nudgeTarget === 'activeBall' ? 'bg-amber-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        #{activeObj.id}
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Move left"
                        onClick={() => onNudgeBall(-5, 0)}
                        className="p-1.5 rounded border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move up"
                        onClick={() => onNudgeBall(0, -5)}
                        className="p-1.5 rounded border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move down"
                        onClick={() => onNudgeBall(0, 5)}
                        className="p-1.5 rounded border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move right"
                        onClick={() => onNudgeBall(5, 0)}
                        className="p-1.5 rounded border border-slate-800 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-mono w-full pt-1">
                      <label className="text-slate-400 flex-1 flex items-center justify-between bg-slate-900 px-2 py-1 rounded border border-slate-800">
                        <span>X</span>
                        <input
                          type="number"
                          min={15}
                          max={785}
                          value={Math.round(nudgeTarget === 'cue' ? cue.x : activeObj.x)}
                          onChange={(e) => onCoordinateInput('x', e.target.value)}
                          className="w-14 bg-transparent text-right text-slate-100 focus:outline-none tabular-nums"
                        />
                      </label>
                      <label className="text-slate-400 flex-1 flex items-center justify-between bg-slate-900 px-2 py-1 rounded border border-slate-800">
                        <span>Y</span>
                        <input
                          type="number"
                          min={15}
                          max={385}
                          value={Math.round(nudgeTarget === 'cue' ? cue.y : activeObj.y)}
                          onChange={(e) => onCoordinateInput('y', e.target.value)}
                          className="w-14 bg-transparent text-right text-slate-100 focus:outline-none tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Ball Destinations Summary */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800/80 space-y-1">
                    <div className="font-semibold text-slate-200">
                      Cue Ball · ({Math.round(cue.x)}, {Math.round(cue.y)}) · D(
                      {((cue.x / TABLE.width) * 8).toFixed(1)}, {((cue.y / TABLE.height) * 4).toFixed(1)})
                    </div>
                    <div className="font-mono text-[11px] text-sky-300">
                      {solution.valid && solution.cueDeflectionPath.length > 1
                        ? `Deflects -> (${Math.round(
                            solution.cueDeflectionPath[solution.cueDeflectionPath.length - 1].x
                          )}, ${Math.round(
                            solution.cueDeflectionPath[solution.cueDeflectionPath.length - 1].y
                          )})${solution.cueScratchPocket ? ` [SCRATCH ${solution.cueScratchPocket.id}]` : ''}`
                        : solution.valid
                          ? `Straight into Ball #${activeObj.id}`
                          : 'No clear trajectory'}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800/80 space-y-1">
                    <div className="font-semibold text-slate-200">
                      Target #{activeObj.id} · ({Math.round(activeObj.x)}, {Math.round(activeObj.y)}) · D(
                      {((activeObj.x / TABLE.width) * 8).toFixed(1)},{' '}
                      {((activeObj.y / TABLE.height) * 4).toFixed(1)})
                    </div>
                    <div className="font-mono text-[11px] text-amber-300">
                      {solution.valid
                        ? rangeMetrics.hasEnoughForce
                          ? `${solution.diamondFormula} -> Pocket ${pocketId}`
                          : `Stops short (${Math.round(rangeMetrics.stopPoint?.x ?? activeObj.x)}, ${Math.round(
                              rangeMetrics.stopPoint?.y ?? activeObj.y
                            )})`
                        : 'Path blocked or invalid angle'}
                    </div>
                  </div>
                </div>

                {/* All Balls Selector & Locations Grid */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <div className="text-xs font-semibold text-slate-200">All Ball Locations</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {balls.map((b) => {
                      const style = POOL_BALL_STYLES[b.id];
                      const isTarget = b.id === activeObj.id;
                      const isBlocked = solution.blockedByBallId === b.id;
                      const dx = ((b.x / TABLE.width) * 8).toFixed(1);
                      const dy = ((b.y / TABLE.height) * 4).toFixed(1);

                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onActiveBallSelect(b.id)}
                          className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            isTarget
                              ? 'bg-amber-500/15 border-amber-500/70 text-amber-200'
                              : isBlocked
                                ? 'bg-red-950/35 border-red-500/60 text-red-200'
                                : 'bg-slate-950/70 border-slate-800/80 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-slate-600"
                              style={{ backgroundColor: style?.color ?? '#0f172a' }}
                            />
                            <span className="text-[11px] font-semibold">#{b.id}</span>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums text-slate-400">
                            {dx},{dy}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'style' && (
              <>
                {/* Aim Line Style, Color & Thickness */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">Aim Line Style</span>
                    <span className="text-[11px] font-mono text-slate-400 capitalize">
                      {lineStyle} · {lineWidth}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                    {(
                      [
                        { id: 'dashed', label: 'Dashed' },
                        { id: 'solid', label: 'Laser' },
                        { id: 'dotted', label: 'Dotted' },
                        { id: 'pro', label: 'Pro' },
                      ] as Array<{ id: AimLineStyle; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onLineStyleChange(opt.id)}
                        className={`px-1.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          lineStyle === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'amber', swatch: '#fbbf24', label: 'Amber line' },
                          { id: 'cyan', swatch: '#38bdf8', label: 'Cyan line' },
                          { id: 'emerald', swatch: '#34d399', label: 'Emerald line' },
                          { id: 'rose', swatch: '#fb7185', label: 'Rose line' },
                        ] as Array<{ id: AimLineColor; swatch: string; label: string }>
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          aria-label={c.label}
                          onClick={() => onLineColorChange(c.id)}
                          className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                            lineColor === c.id
                              ? 'border-white scale-110'
                              : 'border-slate-700 opacity-75 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c.swatch }}
                        />
                      ))}
                    </div>

                    <div className="inline-flex rounded-md bg-slate-950 border border-slate-800 p-0.5">
                      {(
                        [
                          { id: 'thin', label: 'Thin' },
                          { id: 'medium', label: 'Med' },
                          { id: 'bold', label: 'Bold' },
                        ] as Array<{ id: AimLineWidth; label: string }>
                      ).map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => onLineWidthChange(w.id)}
                          className={`px-2 py-1 text-xs font-medium rounded cursor-pointer ${
                            lineWidth === w.id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Auto Table Size (All Phones) */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Auto Table Size (Phone)</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {viewport.w}×{viewport.h}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
                    {TABLE_SIZE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onTableSizeModeChange(opt.id)}
                        className={`px-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                          tableSizeMode === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Table Customizer */}
                <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
                  <span className="block text-xs font-semibold text-slate-200">Table Customizer</span>

                  <div className="grid grid-cols-4 gap-1.5">
                    {FELT_SWATCHES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onFeltThemeChange(f.id)}
                        className={`px-1.5 py-1.5 rounded-md border text-[11px] font-medium flex flex-col items-center gap-1 cursor-pointer ${
                          feltTheme === f.id
                            ? 'border-amber-400 bg-slate-800 text-white'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/25"
                          style={{ backgroundColor: f.color }}
                        />
                        <span className="truncate w-full text-center">{f.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                    {FRAME_OPTIONS.map((fr) => (
                      <button
                        key={fr.id}
                        type="button"
                        onClick={() => onFrameThemeChange(fr.id)}
                        className={`py-1 text-xs font-medium rounded cursor-pointer ${
                          frameTheme === fr.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {fr.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                    {POCKET_OPTIONS.map((pk) => (
                      <button
                        key={pk.id}
                        type="button"
                        onClick={() => onPocketScaleChange(pk.id)}
                        className={`py-1 text-xs font-medium rounded cursor-pointer ${
                          pocketScale === pk.id ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {pk.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleStick}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        showStick
                          ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Cue Stick: {showStick ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={onToggleWhiteBallRed}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        showWhiteBallRed
                          ? 'bg-red-950/70 border-red-500/60 text-red-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Red Cue: {showWhiteBallRed ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Screenshot Scan + Overlay */}
                <div className="space-y-2 pt-3 border-t border-slate-800/80">
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={onTriggerScan}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>{isScanning ? 'Scanning Screenshot...' : 'Scan Screenshot + Auto Aim'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAutoAimBestBall}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto Detect Best Ball Aim</span>
                    </button>
                  </div>

                  {hasOverlayImage && (
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">Screenshot Overlay ({Math.round(overlayOpacity * 100)}%)</span>
                        <button
                          type="button"
                          onClick={onClearOverlay}
                          className="text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.05}
                        value={overlayOpacity}
                        onChange={(e) => onOverlayOpacityChange(parseFloat(e.target.value))}
                        className="w-full accent-emerald-500 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Direct 8BP Link Footer inside Menu */}
            <div className="pt-3 border-t border-slate-800/80">
              <a
                href={eightBallPoolUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <span>Open 8 Ball Pool</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Movable & Hideable 8BP Logo & Quick Dock */}
      {visible && (
        <div
          style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
          className="fixed z-40 flex flex-col items-center gap-1.5 p-1.5 rounded-2xl border border-amber-500/50 bg-[#0b101b]/95 backdrop-blur-md shadow-xl select-none"
        >
        {/* Drag Handle (Unfrozen Move Bar) */}
        <div
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          title={frozen ? 'Position frozen (tap Unlock below to move)' : 'Drag anywhere on screen'}
          className={`w-full flex items-center justify-center py-1 rounded-lg border border-slate-800 bg-slate-900/90 ${
            frozen
              ? 'cursor-not-allowed text-slate-600'
              : 'cursor-grab active:cursor-grabbing text-emerald-400 touch-none'
          }`}
        >
          <GripHorizontal className="w-4 h-4" />
        </div>

        <a
          href={eightBallPoolUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open 8 Ball Pool"
          className="flex flex-col items-center gap-1 p-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 transition-colors"
        >
          <svg className="w-8 h-8" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="16" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
            <circle cx="18" cy="18" r="7.5" fill="#f8fafc" />
            <text x="18" y="21" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="900">
              8
            </text>
          </svg>
          <span className="text-[10px] font-bold tracking-wider text-amber-300">8BP</span>
        </a>

        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-label="Toggle full 8BP menu"
          title="Open Full 8BP Menu"
          className={`w-full flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl border text-[10px] font-semibold transition-colors cursor-pointer ${
            open
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500/60'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Menu</span>
        </button>

        <button
          type="button"
          onClick={onAutoAimBestBall}
          aria-label="Auto detect best aim"
          title="Auto Aim Best Ball"
          className="w-full flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl border border-slate-700 bg-slate-900 text-emerald-300 hover:border-emerald-500/60 text-[10px] font-semibold transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Auto</span>
        </button>

        <div className="w-full grid grid-cols-2 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => setFrozen((v) => !v)}
            aria-label={frozen ? 'Unfreeze 8BP dock' : 'Freeze 8BP dock'}
            title={frozen ? 'Unfreeze (Drag Anywhere)' : 'Freeze Position'}
            className={`flex items-center justify-center p-1.5 rounded-lg border text-[10px] cursor-pointer ${
              frozen
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-emerald-400 hover:border-emerald-500/60'
            }`}
          >
            {frozen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onVisibleChange(false)}
            aria-label="Hide 8BP logo dock"
            title="Hide 8BP Dock"
            className="flex items-center justify-center p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:text-red-300 hover:border-red-500/50 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      )}
    </>
  );
};
