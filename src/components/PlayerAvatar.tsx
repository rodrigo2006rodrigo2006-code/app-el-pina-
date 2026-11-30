import { useId } from 'react';
import { Player } from '../types';
import {
  getPlayerPhotoPositionClass,
  isValidPlayerPhotoUrl,
  normalizePlayerPosition,
} from '../utils/clubLogic';
import { ResilientImage } from './ResilientImage';

interface PlayerAvatarProps {
  player: Pick<Player, 'name' | 'number' | 'position' | 'photoUrl'>;
  size?: 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  md: 'w-16 h-16',
  lg: 'w-20 h-20 sm:w-24 sm:h-24',
  xl: 'w-24 h-24 sm:w-28 sm:h-28',
};

export function PlayerAvatar({
  player,
  size = 'lg',
  className = '',
}: PlayerAvatarProps) {
  const uid = useId();
  const hasPhoto = Boolean(player.photoUrl && isValidPlayerPhotoUrl(player.photoUrl));
  const isGoalkeeper = normalizePlayerPosition(player.position) === 'Guarda-Redes';
  const dorsalText = player.number > 0 ? `${player.number}` : 'EP';
  const sizeClass = SIZE_CLASSES[size];

  if (hasPhoto) {
    return (
      <div
        className={`relative ${sizeClass} rounded-xl overflow-hidden bg-[#0B0C0E] border border-[#D4AF37]/45 shrink-0 ${className}`}
      >
        <ResilientImage
          src={player.photoUrl!}
          alt={`${player.name} — El Pina d'Or FC`}
          className={`w-full h-full object-cover ${getPlayerPhotoPositionClass(player.photoUrl)}`}
          fallbackLabel={player.number > 0 ? `#${player.number}` : 'EP'}
        />
        {player.number > 0 && (
          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-[#0B0C0E]/90 border border-[#D4AF37]/40 font-mono text-[11px] font-bold text-[#D4AF37] tabular-nums leading-none shadow-sm">
            #{player.number}
          </span>
        )}
      </div>
    );
  }

  const outfieldGradId = `${uid}-outfield`;
  const gkGradId = `${uid}-gk`;
  const jerseyFill = isGoalkeeper ? `url(#${gkGradId})` : `url(#${outfieldGradId})`;

  return (
    <div
      className={`relative ${sizeClass} rounded-xl overflow-hidden bg-gradient-to-b from-[#1A1D24] to-[#0C0E12] border border-white/12 shrink-0 flex items-center justify-center p-1.5 ${className}`}
      aria-label={`Equipamento oficial de ${player.name}`}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={outfieldGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E5C158" />
            <stop offset="100%" stopColor="#B89124" />
          </linearGradient>
          <linearGradient id={gkGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F1A7D2" />
            <stop offset="100%" stopColor="#C86BA2" />
          </linearGradient>
        </defs>

        {/* Jersey Silhouette */}
        <path
          d="M28 16 L39 13 Q50 22 61 13 L72 16 L90 31 L81 47 L73 42 L73 88 L27 88 L27 42 L19 47 L10 31 Z"
          fill={jerseyFill}
          stroke="#0B0C0E"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Signature vertical black & white club stripe on outfield kit */}
        {!isGoalkeeper && (
          <>
            <rect x="59" y="15" width="4.5" height="72" fill="#0B0C0E" opacity="0.92" />
            <rect x="63.5" y="16" width="3" height="71" fill="#F4F2EC" opacity="0.95" />
          </>
        )}

        {/* Shoulder trim stripes */}
        <path
          d="M27 17 L13 29 M29 19.5 L15.5 31"
          stroke={isGoalkeeper ? '#F4F2EC' : '#0B0C0E'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M73 17 L87 29 M71 19.5 L84.5 31"
          stroke={isGoalkeeper ? '#F4F2EC' : '#0B0C0E'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* White V-neck collar & sleeve cuffs */}
        <path
          d="M39 13 L50 24 L61 13"
          fill="none"
          stroke="#F4F2EC"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M10.5 31.5 L19 46.5" stroke="#F4F2EC" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M89.5 31.5 L81 46.5" stroke="#F4F2EC" strokeWidth="2.5" strokeLinecap="round" />

        {/* Chest Crest Shield */}
        <circle cx="63" cy="34" r="5" fill="#0B0C0E" stroke="#F4F2EC" strokeWidth="1" />
        <circle cx="63" cy="34" r="2.2" fill="#D4AF37" />

        {/* Dorsal Number */}
        <text
          x="45"
          y="63"
          textAnchor="middle"
          fill="#0B0C0E"
          fontSize={dorsalText.length > 1 ? '23' : '26'}
          fontWeight="800"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="-1"
        >
          {dorsalText}
        </text>
      </svg>
    </div>
  );
}
