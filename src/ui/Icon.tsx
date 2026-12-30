import Svg, { Path } from 'react-native-svg';
import { eyeCore, eyeLine } from '../lib/motif';

// 24 birimlik ızgarada köşeli çizgiler; kilim basamağıyla aynı dil
const LINES = {
  plan: 'M4 5h16v15H4zM4 10h16M9.3 10v10M14.7 10v10M8 2.5V5M16 2.5V5',
  odak: 'M1.5 12L7 7.5h10L22.5 12 17 16.5H7zM9 10.4v3.2M12 10.4v3.2M15 10.4v3.2',
  liste: 'M4 5h3v3H4zM4 10.5h3v3H4zM4 16h3v3H4zM10.5 6.5H20M10.5 12H20M10.5 17.5H16',
  arti: 'M12 4v16M4 12h16',
  eksi: 'M4 12h16',
  geri: 'M15 5l-7 7 7 7',
  ileri: 'M9 5l7 7-7 7',
  kapat: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  ayar: 'M4 7h9M17 7h3M13 4.5h4v5h-4zM4 17h3M11 17h9M7 14.5h4v5H7z',
  sil: 'M4 6.5h16M9 6.5V3.5h6v3M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6',
  dur: 'M8 5v14M16 5v14',
  oynat: 'M7 4.5v15l12-7.5z',
  zil: 'M6 17V10a6 6 0 0 1 12 0v7M4 17h16M10 20.5h4',
  tekrar: 'M4 11V9l3-3h12M16 3l3 3-3 3M20 13v2l-3 3H5M8 21l-3-3 3-3',
  hedef: 'M12 3l3 3 3 3 3 3-3 3-3 3-3 3-3-3-3-3-3-3 3-3 3-3zM12 9l3 3-3 3-3-3z',
  saat: 'M12 3l6.4 2.6L21 12l-2.6 6.4L12 21l-6.4-2.6L3 12l2.6-6.4zM12 7.5V12l3 2',
  tamam: 'M4.5 12.5l5 5 10-11',
  bolum: 'M4 5.5h16M4 11.5h9M4 17.5h7M17.5 12.5v9M13 17h9',
  tarz: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  isler: 'M4 4h16v16H4zM8 8.8h8M8 12h8M8 15.2h5',
  ara: 'M10.5 4l4.6 1.9 1.9 4.6-1.9 4.6-4.6 1.9-4.6-1.9L4 10.5l1.9-4.6zM15.5 15.5l5 5',
  sepet: 'M3.5 9h17l-2 11h-13zM8 9l3-6M16 9l-3-6',
} as const;
export type IconName = keyof typeof LINES | 'bugun';

export function Icon({ name, size = 24, color, fill, weight = 1.9 }: { name: IconName; size?: number; color: string; fill?: string; weight?: number }) {
  if (name === 'bugun') {
    return (
      <Svg width={size} height={size} viewBox="-1.2 -1.2 10.4 10.4">
        <Path d={eyeLine} fill={fill ?? 'none'} stroke={color} strokeWidth={weight * 0.43} />
        <Path d={eyeCore} fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={LINES[name]} fill={fill ?? 'none'} stroke={color} strokeWidth={weight} strokeLinejoin="miter" strokeLinecap="square" />
    </Svg>
  );
}
