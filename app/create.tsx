import React from 'react';
import { Stage } from '../src/components/Stage';
import { Logo } from '../src/components/Logo';
import { PigButton } from '../src/components/PigButton';
import { PigInput } from '../src/components/PigInput';
import { IMAGES } from '../src/assets/assets';
import { NAME_MAX } from '../src/state/GameContext';
import { useRoomEntry } from '../src/state/useRoomEntry';
import { useLastName } from '../src/lib/useLastName';

// Create a new game (was pages/CreateGame.js). The server makes the room and
// its code (supabase/rooms.sql), so no two rooms ever share one. The name box
// starts with the name last played under (src/lib/useLastName.ts), and going
// in is Join's way too (src/state/useRoomEntry.ts).

// Secret switches typed as the username: an exact phrase (case and outer
// spaces ignored) runs its action instead of becoming the name, and the field
// clears. None at the moment — add entries as `'phrase': () => { … }` (a
// showToast from src/components/Toast is a good way to confirm it worked).
const SWITCHES: Record<string, () => void> = {};

export default function Create() {
  const [name, setName] = useLastName();
  const { busy, enter } = useRoomEntry(3500);

  const onChangeName = (text: string) => {
    const action = SWITCHES[text.trim().toLowerCase()];
    if (!action) {
      setName(text);
      return;
    }
    setName('');
    action();
  };

  return (
    <Stage
      menu
      focus={<Logo source={IMAGES.home} />}
      actions={
        <>
          <PigInput placeholder="Player Name" value={name} onChangeText={onChangeName} maxLength={NAME_MAX} />
          <PigButton name={busy ? 'Creating…' : 'Create'} onPress={() => enter(null, name)} />
        </>
      }
    />
  );
}
