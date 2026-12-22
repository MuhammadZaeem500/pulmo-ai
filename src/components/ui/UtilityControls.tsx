'use client';

import { LanguageDropdown } from '@/components/ui/LanguageDropdown';
import { PullCordSwitch } from '@/components/ui/PullCordSwitch';

/**
 * Language picker and theme switch as one unit, with the theme switch last on the right.
 * Headers that have other actions after these controls render LanguageDropdown and
 * PullCordSwitch separately, so the switch can sit at the far end.
 */
export function UtilityControls() {
  return (
    <div className="flex items-center gap-2 pe-1 sm:gap-3 sm:pe-2">
      <LanguageDropdown />
      <PullCordSwitch />
    </div>
  );
}
