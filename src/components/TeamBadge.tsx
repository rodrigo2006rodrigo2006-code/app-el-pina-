import { TEAM_CRESTS } from '../data/seedData';
import {
  getTeamInitials,
  isClubTeamName,
  resolveTeamCrestUrl,
} from '../utils/clubLogic';
import { ResilientImage } from './ResilientImage';

type BadgeSize = 'xs' | 'sm' | 'md' | 'lg';

interface TeamBadgeProps {
  teamName: string;
  size?: BadgeSize;
  className?: string;
}

const SIZE_CLASSES: Record<BadgeSize, { box: string; text: string }> = {
  xs: { box: 'w-6 h-6 p-0.5', text: 'text-[9px]' },
  sm: { box: 'w-7 h-7 p-0.5', text: 'text-[10px]' },
  md: { box: 'w-9 h-9 p-0.5', text: 'text-xs' },
  lg: { box: 'w-11 h-11 sm:w-12 sm:h-12 p-1', text: 'text-sm' },
};

export function TeamBadge({ teamName, size = 'sm', className = '' }: TeamBadgeProps) {
  const crestUrl = resolveTeamCrestUrl(teamName, TEAM_CRESTS);
  const isClub = isClubTeamName(teamName);
  const initials = getTeamInitials(teamName);
  const dims = SIZE_CLASSES[size];

  if (!crestUrl) {
    return (
      <span
        aria-hidden="true"
        className={`rounded-full bg-[#1C1F26] border ${
          isClub ? 'border-[#D4AF37]/80 text-[#D4AF37]' : 'border-white/15 text-[#F4F2EC]'
        } flex items-center justify-center font-display font-bold shrink-0 ${dims.box} ${dims.text} ${className}`}
      >
        {initials}
      </span>
    );
  }

  return (
    <span
      className={`rounded-full bg-white border ${
        isClub ? 'border-[#D4AF37]/85' : 'border-white/20'
      } flex items-center justify-center overflow-hidden shrink-0 ${dims.box} ${className}`}
    >
      <ResilientImage
        src={crestUrl}
        alt={`Emblema ${teamName}`}
        className="w-full h-full object-contain"
        fallbackLabel={initials}
      />
    </span>
  );
}
