import type { Panel as PanelData } from '@/data/story';
import PanelArt from './PanelArt';

// Frame shape per shot type -- aspect-ratio (height) only, matched to the
// mannygart panel-composition reference: one fixed reading column (set
// once by Chapter.tsx). Width never comes from here -- solo panels are
// full column width, row panels are half via PanelRow's flex layout.
export const FRAME_STYLES: Record<string, string> = {
  wide: 'aspect-[16/9]',
  tall: 'aspect-[3/4]',
  square: 'aspect-square',
  medium: 'aspect-[4/5]',
  hero: 'aspect-[3/4]',
};

export default function Panel({
  panel,
  priority = false,
}: {
  panel: PanelData;
  priority?: boolean;
}) {
  return (
    <div className={`relative w-full overflow-hidden ${FRAME_STYLES[panel.frame]}`}>
      <PanelArt
        type={panel.type}
        art={panel.art}
        poster={panel.poster}
        alt={panel.alt}
        priority={priority}
      />
    </div>
  );
}
