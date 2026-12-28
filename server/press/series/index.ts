import type { Manuscript } from './author';
import p24 from './p24';
import p25 from './p25';
import p26 from './p26';
import p27 from './p27';
import p28 from './p28';
import p29 from './p29';
import p30 from './p30';
import p31 from './p31';
import p32 from './p32';
import p33 from './p33';
import p34 from './p34';
import p35 from './p35';
import p36 from './p36';
import p37 from './p37';
import p38 from './p38';
import p39 from './p39';
import p40 from './p40';
import p41 from './p41';
import p42 from './p42';
import p43 from './p43';
import p44 from './p44';
import p45 from './p45';
import p46 from './p46';
import p47 from './p47';
import p48 from './p48';
import p49 from './p49';
import p50 from './p50';
import p51 from './p51';
import p52 from './p52';
import p53 from './p53';
import p54 from './p54';
import p55 from './p55';
import p56 from './p56';
import p57 from './p57';
import p58 from './p58';
import p59 from './p59';
import p60 from './p60';
import p61 from './p61';
import p62 from './p62';
import p63 from './p63';
import p64 from './p64';
import p65 from './p65';
import p66 from './p66';
import p67 from './p67';
import p68 from './p68';
import p69 from './p69';
import p70 from './p70';
import p71 from './p71';
import p72 from './p72';
import p73 from './p73';
import p74 from './p74';
import p75 from './p75';
import p76 from './p76';
import p77 from './p77';
import p78 from './p78';
import p79 from './p79';
import p80 from './p80';
import p81 from './p81';
import p82 from './p82';
import p83 from './p83';
import p84 from './p84';
import p85 from './p85';
import p86 from './p86';
import p87 from './p87';
import p88 from './p88';
import p89 from './p89';
import p90 from './p90';
import p91 from './p91';
import p92 from './p92';
import p93 from './p93';
import p94 from './p94';
import p95 from './p95';
import p96 from './p96';
import p97 from './p97';
import p98 from './p98';
import p99 from './p99';
import p100 from './p100';
// A release passport selects the public listings.
export const series: Manuscript[] = [
  p24,
  p25,
  p26,
  p27,
  p28,
  p29,
  p30,
  p31,
  p32,
  p33,
  p34,
  p35,
  p36,
  p37,
  p38,
  p39,
  p40,
  p41,
  p42,
  p43,
  p44,
  p45,
  p46,
  p47,
  p48,
  p49,
  p50,
  p51,
  p52,
  p53,
  p54,
  p55,
  p56,
  p57,
  p58,
  p59,
  p60,
  p61,
  p62,
  p63,
  p64,
  p65,
  p66,
  p67,
  p68,
  p69,
  p70,
  p71,
  p72,
  p73,
  p74,
  p75,
  p76,
  p77,
  p78,
  p79,
  p80,
  p81,
  p82,
  p83,
  p84,
  p85,
  p86,
  p87,
  p88,
  p89,
  p90,
  p91,
  p92,
  p93,
  p94,
  p95,
  p96,
  p97,
  p98,
  p99,
  p100,
];
export function extraSample(key: string) {
  return series.find((m) => m.book.id === key)?.sample;
}
