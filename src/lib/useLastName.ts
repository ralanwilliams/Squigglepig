import { useEffect, useState } from 'react';
import { loadName } from './session';

// The name box on Create and Join: it starts with the name this player last
// went into a room with (./session.ts), once that has loaded, unless they've
// already started typing.
export function useLastName(): [string, (name: string) => void] {
  const [name, setName] = useState('');
  useEffect(() => {
    let active = true;
    loadName().then((saved) => {
      if (active && saved) setName((typed) => typed || saved);
    });
    return () => {
      active = false;
    };
  }, []);
  return [name, setName];
}
