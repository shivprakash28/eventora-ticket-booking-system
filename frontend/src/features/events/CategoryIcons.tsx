import {
  Cpu,
  Laugh,
  Mic2,
  Music,
  Sparkles,
  Theater,
  Trophy,
  Wrench
} from 'lucide-react';

export function CategoryIcon({
  category,
  className = 'h-4 w-4'
}: {
  category: string;
  className?: string;
}) {
  switch (category.toLowerCase()) {
    case 'music':
      return <Music className={className} aria-hidden="true" />;
    case 'technology':
      return <Cpu className={className} aria-hidden="true" />;
    case 'sports':
      return <Trophy className={className} aria-hidden="true" />;
    case 'theatre':
      return <Theater className={className} aria-hidden="true" />;
    case 'comedy':
      return <Laugh className={className} aria-hidden="true" />;
    case 'workshops':
      return <Wrench className={className} aria-hidden="true" />;
    case 'conferences':
      return <Mic2 className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
