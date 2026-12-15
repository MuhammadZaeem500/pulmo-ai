'use client';

import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useLocale } from '@/components/providers/LocaleProvider';
import { playSwitchClick } from '@/lib/switch-sound';
import { prefersReducedMotion } from '@/lib/motion';

const subscribeToNothing = () => () => {};

/** How far the cord stretches and the acorn drops while it is pulled, in px. */
const PULL_DISTANCE_PX = 14;
/** How long the cord stays stretched before the spring releases it, in ms. */
const PULL_HOLD_MS = 160;
/** Resting cord length in the SVG coordinate system (cap bottom to acorn top). */
const CORD_LENGTH = 100;
const CORD_TOP_Y = 4;
const CORD_BOTTOM_Y = CORD_TOP_Y + CORD_LENGTH;
const BEAD_INDEXES = [0, 1, 2, 3, 4, 5];

/**
 * A long vintage pendant pull-cord hanging from the header's top edge. It has a brass ceiling
 * cap, a beaded cord, and a weighted acorn handle, with no boxed frame. Only the cord hit area
 * takes pointer events. The layout slot stays 40px tall, so the header does not change height.
 * ON (brass, lit) is light mode. OFF (bronze, unlit) is dark mode.
 */
export function PullCordSwitch() {
  const { t } = useLocale();
  const { isDark, setTheme } = useTheme();
  // False during SSR and hydration, true on the client afterwards.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const [pulling, setPulling] = useState(false);
  const gradientBase = useId().replace(/:/g, '');
  const brassId = `${gradientBase}-brass`;
  const bronzeId = `${gradientBase}-bronze`;

  useEffect(() => {
    if (!pulling) return;
    const timer = window.setTimeout(() => setPulling(false), PULL_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [pulling]);

  // Use the resolved state, not the stored value, so "system" follows the OS theme.
  const isLight = !isDark;
  // The switch keeps a stable accessible name. The visible label shows the current state.
  const switchName = t('lightModeSwitch', 'Light mode');
  const stateLabel = isLight ? switchName : t('darkModeSwitch', 'Dark mode');

  if (!mounted) {
    return <span aria-hidden="true" className="relative block h-10 w-8 shrink-0" />;
  }

  const handleToggle = () => {
    if (!prefersReducedMotion()) setPulling(true);
    playSwitchClick();
    setTheme(isLight ? 'dark' : 'light');
  };

  const fill = isLight ? brassId : bronzeId;
  const cordColor = isLight ? '#E7D7AE' : '#5C4B33';
  const stretchScale = pulling ? (CORD_LENGTH + PULL_DISTANCE_PX) / CORD_LENGTH : 1;
  // Quick ease-out on the pull down. Spring overshoot on the release.
  const pullTiming = pulling
    ? 'duration-150 ease-out'
    : 'duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]';

  return (
    // The layout slot is pointer-events-none so the header and the content beside it stay
    // clickable. Only the cord hit area below is pointer-events-auto.
    <span className="pointer-events-none relative block h-10 w-8 shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={switchName}
        title={stateLabel}
        onClick={handleToggle}
        className="pull-cord-switch group pointer-events-auto absolute left-0 top-0 h-24 w-8 cursor-pointer focus-visible:outline-none"
      >
        <span className="pull-cord-pivot absolute inset-0 block">
          <svg
            aria-hidden="true"
            viewBox="0 0 32 96"
            className="h-24 w-8 overflow-visible"
          >
            <defs>
              <linearGradient id={brassId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#D4A017" />
                <stop offset="100%" stopColor="#8A6412" />
              </linearGradient>
              <linearGradient id={bronzeId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#7C6A4F" />
                <stop offset="55%" stopColor="#4A3B28" />
                <stop offset="100%" stopColor="#2A2116" />
              </linearGradient>
            </defs>

            {/* Ceiling cap */}
            <rect x="10" y="0" width="12" height="4" rx="2" fill={`url(#${fill})`} />

            {/* Cord: stretched from its top, so the beads spread out as it is pulled */}
            <g
              className={`transition-transform ${pullTiming}`}
              style={{
                transform: `scaleY(${stretchScale})`,
                transformOrigin: `16px ${CORD_TOP_Y}px`,
              }}
            >
              <line x1="16" x2="16" y1={CORD_TOP_Y} y2={CORD_BOTTOM_Y} stroke={cordColor} strokeWidth="1.5" strokeDasharray="2 1" />
              {BEAD_INDEXES.map((i) => (
                <circle key={i} cx="16" cy={14 + i * 11} r="1.2" fill={cordColor} />
              ))}
            </g>

            {/* Acorn handle with a horizontal toggle pin. It drops with the stretch. */}
            <g
              className={`transition-transform ${pullTiming}`}
              style={{ transform: `translateY(${pulling ? PULL_DISTANCE_PX : 0}px)` }}
            >
              <path
                d={`M16 ${CORD_BOTTOM_Y} C12 ${CORD_BOTTOM_Y} 10 ${CORD_BOTTOM_Y + 4} 10 ${CORD_BOTTOM_Y + 8} C10 ${CORD_BOTTOM_Y + 12} 13 ${CORD_BOTTOM_Y + 14} 16 ${CORD_BOTTOM_Y + 14} C19 ${CORD_BOTTOM_Y + 14} 22 ${CORD_BOTTOM_Y + 12} 22 ${CORD_BOTTOM_Y + 8} C22 ${CORD_BOTTOM_Y + 4} 20 ${CORD_BOTTOM_Y} 16 ${CORD_BOTTOM_Y} Z`}
                fill={`url(#${fill})`}
                className="stroke-transparent stroke-2 group-focus-visible:stroke-blue-500"
              />
              <rect x="11" y={CORD_BOTTOM_Y + 6.5} width="10" height="1.5" rx="0.75" fill={isLight ? '#8A6412' : '#1C160E'} />
            </g>
          </svg>
        </span>
        {/* Label sits below the acorn and is anchored to the cord's right edge, so it extends
            leftward under the header row and never over LanguageDropdown. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-[6.5rem] whitespace-nowrap rounded-full border border-white/20 bg-slate-900/95 px-2.5 py-1 text-xs font-semibold text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
        >
          {stateLabel}
        </span>
      </button>
    </span>
  );
}
