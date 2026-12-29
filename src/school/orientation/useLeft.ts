import { leftText } from './text';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { profile } from '../profile';

function subscribe(onChange: () => void) {
  window.addEventListener('dm:hand', onChange);
  return () => window.removeEventListener('dm:hand', onChange);
}
export function isLeft() {
  return (document.documentElement.dataset.dmHand ?? profile().hand) === 'left';
}
export const PrintedSide = createContext(false);
export function useLeft() {
  const print = useContext(PrintedSide);
  return useSyncExternalStore(subscribe, isLeft, () => print);
}

const unchanged = (value: string) => value;
export function useWording() {
  return useLeft() ? leftText : unchanged;
}
