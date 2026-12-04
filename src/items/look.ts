import { signed, type Item } from './catalog';

// How an item is drawn (ItemArt.tsx), worked out from what it does, so an
// item added that does what one already does (a −10 s, a longer mud) is drawn
// without any art of its own:
//   mud     — a splat of mud with a pig's snout in it;
//   sausage — a sausage: the widest brush there is;
//   bolt    — a lightning bolt: time taken off everyone else at once;
//   clock   — a stopwatch with the seconds on its face (`face`, +15 or −30),
//             green for seconds gained (`gain`), red for seconds lost.
// A new kind of effect needs a look here (and its art in ItemArt.tsx):
// TypeScript won't build lookOf until it has one.
export type Look = { art: 'mud' } | { art: 'sausage' } | { art: 'bolt' } | { art: 'clock'; gain: boolean; face: string };

export function lookOf(item: Pick<Item, 'aim' | 'effect'>): Look {
  const { effect } = item;
  switch (effect.type) {
    case 'mud':
      return { art: 'mud' };
    case 'widestBrush':
      return { art: 'sausage' };
    case 'time':
      return item.aim === 'all' ? { art: 'bolt' } : { art: 'clock', gain: effect.seconds > 0, face: signed(effect.seconds) };
  }
}
