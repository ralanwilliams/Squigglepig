import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Stage } from '../src/components/Stage';
import { Logo } from '../src/components/Logo';
import { PigButton } from '../src/components/PigButton';
import { PigInput } from '../src/components/PigInput';
import { IMAGES } from '../src/assets/assets';
import { NAME_MAX, useGame } from '../src/state/GameContext';
import { useRoomEntry } from '../src/state/useRoomEntry';
import { useLastName } from '../src/lib/useLastName';
import { cleanRoomCode, roomCodeIn } from '../src/lib/text';

// Join an existing game by room code (was pages/JoinGame.js). The theme music
// heard here is driven by the route in app/_layout.tsx, not by this screen.
// A shared room link (https://squigglepig.app/join?room=ABCD, see lib/links)
// opens this screen with the code filled in and the last-used name restored
// (src/lib/useLastName.ts), so the player only has to tap Lobby. The server
// says no to a game already in progress or a name already taken in the room,
// and this screen says why (src/state/useRoomEntry.ts).
// The code box only takes what a code can be (src/lib/text.ts): typed, it's
// capitalised, anything else is left out, and it stops at four; pasted, the
// code is read out of the invite or link it came in (roomCodeIn). The server
// capitalises too, so case never matters.
export default function Join() {
  const { room: current, returnToRoom } = useGame();
  const params = useLocalSearchParams<{ room?: string }>();
  const linked = cleanRoomCode(params.room);
  const [room, setRoom] = useState(linked);
  const [name, setName] = useLastName();
  // Long enough to read the room code messages, which say what to do next.
  const { busy, enter } = useRoomEntry(6000);

  // A room link: its code in the box, or, for the room this player is already
  // in, back to wherever that game is (the room's own screen, as it was, if
  // this opened over it: returnToRoom). On arrival, and again when another
  // link comes in while this screen is open: the router hands this screen the
  // new link rather than opening another. Not when `current` changes: joining
  // from here sets it to the same code, and that must not bounce the player
  // back out of the new lobby.
  useEffect(() => {
    if (!linked) return;
    setRoom(linked);
    if (linked === current) returnToRoom();
  }, [linked]);

  // A link tapped mid-game opens this screen over the old room; joining from
  // here moves the player to the new one, once they've said they're sure
  // (useRoomEntry), and only once the new room has taken them (the server
  // leaves the old one for them).
  return (
    <Stage
      menu
      focus={<Logo source={IMAGES.join} />}
      actions={
        <>
          <PigInput
            placeholder="Room Code"
            value={room}
            onChangeText={(text) => setRoom(roomCodeIn(text))}
            // Android keyboards that compose words (suggestions) can repeat
            // letters when the box rewrites what's typed; this keyboard
            // doesn't compose, and puts the number row on screen too.
            keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
            autoCapitalize="characters"
            autoComplete="off"
            importantForAutofill="no"
            spellCheck={false}
          />
          <PigInput placeholder="Player Name" value={name} onChangeText={setName} maxLength={NAME_MAX} />
          <PigButton name={busy ? 'Joining…' : 'Lobby'} onPress={() => enter(room, name)} />
        </>
      }
    />
  );
}
