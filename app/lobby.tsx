import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Stage } from '../src/components/Stage';
import { Logo } from '../src/components/Logo';
import { PigButton } from '../src/components/PigButton';
import { ButtonNote } from '../src/components/ButtonNote';
import { LeaveButton } from '../src/components/LeaveButton';
import { TextLink } from '../src/components/TextLink';
import { showToast } from '../src/components/Toast';
import { IMAGES } from '../src/assets/assets';
import { useGame, maxPlayers, minPlayers } from '../src/state/GameContext';
import { rosterRows } from '../src/state/game/view';
import { roomLink } from '../src/lib/links';
import { useHeldFor } from '../src/lib/useHeldFor';
import { font, type Theme } from '../src/theme/tokens';
import { useThemedStyles } from '../src/theme/theme';
import { FONT_CAP, useUi } from '../src/theme/responsive';
import { DevPanel } from '../src/dev'; // local-only tooling (src/dev/local is gitignored)

// A small, fixed palette for player avatars; the color is picked deterministically
// from the name so a given player always keeps the same one. Each carries the
// ink its initial is drawn in — white only where white is readable (4.5:1+).
const AVATAR_COLORS = [
  { bg: '#DB7093', ink: '#212529' },
  { bg: '#4EA8DE', ink: '#212529' },
  { bg: '#F4A259', ink: '#212529' },
  { bg: '#6A4C93', ink: '#ffffff' },
  { bg: '#2A9D8F', ink: '#212529' },
  { bg: '#E76F51', ink: '#212529' },
];
const initialOf = (name: string) => {
  const m = name.match(/[a-z0-9]/i); // skip a leading emoji/space so names like "🤖 Piggo" show a letter
  return (m ? m[0] : name.trim()[0] ?? '?').toUpperCase();
};
const colorFor = (name: string) => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h + name.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h];
};

// In a browser on a phone or tablet the share button opens the system share
// sheet (navigator.share), as in the app. Desktop browsers either have no share
// sheet or one nobody expects, so there it copies the link to paste anywhere.
const COPY_LINK =
  Platform.OS === 'web' &&
  !(typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches);

// How long the connection may take to come up before the band says what
// might help.
const STALLED_MS = 15_000;

// Lobby: the pig fills the left of the stage; on the right a single card groups
// everything the host touches — room code, the points-to-win stepper, Start, and
// the roster: everyone in the room, oldest first. A player without the app open
// is dimmed and tagged AWAY (they're still in, until they tap Leave game). The
// host can take a player who's away out of the room (Remove: someone who
// joined and went off, or the seat a player left behind on another phone or
// browser, which holds their name); they can join again with the code. The
// host is the longest-in player, and stays host while they're away (their
// HOST tag goes quiet like an AWAY one); meanwhile anyone here can start the
// game. Nothing scrolls: the roster shows as many rows as the pane has room
// for and collapses the rest to "+N more", and Stage's FitBox shrinks the card
// if it is still too tall. The menu's pages open over it (the player is still
// in the room, and Back comes back here); if the game starts meanwhile, the
// player is taken to it.
export default function Lobby() {
  const ui = useUi();
  const styles = useThemedStyles(makeStyles);
  const { room, mode, players, away, host, username, canStart, outdated, startGame, askToRemove, status, statusDetail } =
    useGame();
  // How many the room's game takes: 3 to 12 for a party game, 2 for two player.
  const fewest = minPlayers(mode);
  const most = maxPlayers(mode);
  const [target, setTarget] = useState(5);

  const bump = (delta: number) => setTarget((t) => Math.min(20, Math.max(1, t + delta)));

  // Hands the link to the system share sheet (SMS, Signal, Messenger, …). The
  // code rides along in the text so it still works where the link doesn't open
  // the app. Dismissing the sheet resolves normally; only a real failure throws.
  // A desktop browser copies the link instead (see COPY_LINK).
  const shareRoom = () => {
    const link = roomLink(room);
    if (COPY_LINK) {
      navigator.clipboard
        .writeText(link)
        .then(() => showToast('Room link copied', 2000))
        .catch(() => showToast(`Couldn't copy — room code ${room}`, 3000));
      return;
    }
    Share.share({ message: `Join my Squigglepig game! ${link} (room code ${room})` }).catch(() => {});
  };

  const enough = players.length >= fewest;
  const connected = status === 'connected';
  // Only the host takes players out, and only ones who are away (not
  // themselves): the server holds them to the first (rooms.sql remove_player).
  const isHost = username !== '' && username === host;
  const canRemove = (p: string) => isHost && p !== username && away.includes(p);

  // The band says something only when this phone's connection is the problem:
  // who's in and who's away is in the roster. It's one short line (shrunk to
  // fit if it must be) inside the band's fixed height, so the screen under it
  // never moves as it comes and goes. A lost connection comes back by itself
  // (the channel rejoins), so it says so; what went wrong goes to the log,
  // not the screen. One that still isn't up after STALLED_MS is most often a
  // network that won't carry the room's live connection (some office, school
  // and hotel Wi-Fi), which the other kind of network gets round, so then it
  // says that.
  const stalled = useHeldFor(!connected, STALLED_MS);
  const banner = connected
    ? null
    : stalled
      ? '⚠ Still connecting. Try switching Wi-Fi or mobile data.'
      : status === 'connecting'
        ? 'Connecting to server…'
        : '⚠ Connection lost. Reconnecting…';
  useEffect(() => {
    if (status === 'error') console.warn('[lobby] connection lost:', statusDetail || 'unknown');
  }, [status, statusDetail]);

  // Roster rows the pane can hold at full size beneath the card's fixed chrome.
  // The rest collapse to "+N more", which counts the away ones among them,
  // since their AWAY tags aren't on screen. The host's own row and the players
  // who are away get the rows first (rosterRows), so every Remove the host
  // could need is on screen, as far as there's room.
  const visible = Math.max(4, Math.floor((ui.paneH - ui.sp(300)) / ui.sp(34)));
  const shown = rosterRows(players, visible, isHost ? [username, ...away] : []);
  const hidden = players.length - shown.length;
  const hiddenAway = away.filter((p) => !shown.includes(p)).length;

  const header = banner && (
    <Text
      style={[styles.status, { fontSize: ui.f(13) }]}
      maxFontSizeMultiplier={FONT_CAP}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {banner}
    </Text>
  );

  const focus = <Logo source={IMAGES.lobby} />;

  const step = ui.sp(32);
  const avatar = ui.sp(26);
  // The host's controls (the points-to-win row, then Start) and everyone
  // else's "waiting" share one slot of this height, so the card doesn't grow
  // or shrink when this phone can start the game (or stops being able to).
  const controlsH = step + ui.sp(3) * 2 + ui.sp(10) + ui.sp(44);

  const actions = (
    <View style={{ gap: ui.sp(8) }}>
      <View style={[styles.card, { borderRadius: ui.sp(18), padding: ui.sp(14), gap: ui.sp(10) }]}>
        <View
          style={[
            styles.codeChip,
            { borderRadius: ui.sp(12), paddingHorizontal: ui.sp(14), paddingVertical: ui.sp(10) },
          ]}
        >
          <Text style={[styles.codeLabel, { fontSize: ui.f(11) }]} maxFontSizeMultiplier={FONT_CAP}>
            ROOM CODE
          </Text>
          <Text style={[styles.code, { fontSize: ui.f(24) }]} maxFontSizeMultiplier={FONT_CAP}>
            {room}
          </Text>
        </View>

        <View style={[styles.controls, { minHeight: controlsH, gap: ui.sp(10) }]}>
          {canStart ? (
            <>
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, { fontSize: ui.f(14) }]} maxFontSizeMultiplier={FONT_CAP}>
                  Points to win
                </Text>
                <View style={[styles.pill, { padding: ui.sp(3), gap: ui.sp(2) }]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => bump(-1)}
                    style={[styles.step, { width: step, height: step, borderRadius: step / 2 }]}
                    hitSlop={8}
                  >
                    <Text style={[styles.stepText, { fontSize: ui.f(20) }]} maxFontSizeMultiplier={FONT_CAP}>−</Text>
                  </Pressable>
                  <Text
                    style={[styles.stepVal, { minWidth: ui.sp(34), fontSize: ui.f(19) }]}
                    maxFontSizeMultiplier={FONT_CAP}
                  >
                    {target}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => bump(1)}
                    style={[styles.step, { width: step, height: step, borderRadius: step / 2 }]}
                    hitSlop={8}
                  >
                    <Text style={[styles.stepText, { fontSize: ui.f(20) }]} maxFontSizeMultiplier={FONT_CAP}>+</Text>
                  </Pressable>
                </View>
              </View>
              {!enough ? (
                <ButtonNote text={fewest === most ? `Need ${fewest} players` : `Need ${fewest}+ players`} />
              ) : outdated.length ? (
                // A phone on an older app plays the game another way (GameContext outdated).
                <ButtonNote text={outdated.length === 1 ? `${outdated[0]} must update the app` : `${outdated.length} players must update`} />
              ) : (
                <PigButton name="Start Game" onPress={() => startGame(target)} />
              )}
            </>
          ) : (
            <Text style={[styles.waiting, { fontSize: ui.f(15) }]} maxFontSizeMultiplier={FONT_CAP} numberOfLines={2}>
              {connected && host ? `Waiting for ${host} to start…` : 'Waiting for the host to start…'}
            </Text>
          )}
        </View>

        {/* A two-player room says so where the roster starts. */}
        <View style={styles.playersHead}>
          <Text style={[styles.playersLabel, { fontSize: ui.f(11) }]} maxFontSizeMultiplier={FONT_CAP}>
            {mode === 'two' ? 'TWO PLAYER' : 'PLAYERS'}
          </Text>
          <Text style={[styles.playersCount, { fontSize: ui.f(11) }]} maxFontSizeMultiplier={FONT_CAP} accessibilityLabel={`${players.length} of ${most}`}>
            {players.length}/{most}
          </Text>
        </View>
        <View style={{ gap: ui.sp(2) }}>
          {shown.map((p) => (
            <View key={p} style={[styles.playerRow, { gap: ui.sp(10), paddingVertical: ui.sp(3) }]}>
              <View
                style={[
                  styles.avatar,
                  { width: avatar, height: avatar, borderRadius: avatar / 2, backgroundColor: colorFor(p).bg },
                  away.includes(p) && styles.awayAvatar,
                ]}
              >
                <Text style={[styles.avatarText, { fontSize: ui.f(12), color: colorFor(p).ink }]} maxFontSizeMultiplier={FONT_CAP}>
                  {initialOf(p)}
                </Text>
              </View>
              <Text
                style={[styles.playerName, { fontSize: ui.f(15) }]}
                maxFontSizeMultiplier={FONT_CAP}
                numberOfLines={1}
              >
                {p}
                {p === username ? ' (you)' : ''}
              </Text>
              {p === host ? (
                <Text
                  style={[
                    away.includes(p) ? styles.awayBadge : styles.hostBadge,
                    { fontSize: ui.f(10), paddingHorizontal: ui.sp(7), paddingVertical: ui.sp(2) },
                  ]}
                  maxFontSizeMultiplier={FONT_CAP}
                  accessibilityLabel={away.includes(p) ? 'Host, away' : 'Host'}
                >
                  HOST
                </Text>
              ) : away.includes(p) ? (
                <Text
                  style={[styles.awayBadge, { fontSize: ui.f(10), paddingHorizontal: ui.sp(7), paddingVertical: ui.sp(2) }]}
                  maxFontSizeMultiplier={FONT_CAP}
                >
                  AWAY
                </Text>
              ) : null}
              {canRemove(p) ? (
                <TextLink label="Remove" spoken={`Remove ${p}`} onPress={() => askToRemove(p)} size={12} dense />
              ) : null}
            </View>
          ))}
          {hidden > 0 && (
            <Text
              style={[styles.morePlayers, { fontSize: ui.f(12) }]}
              maxFontSizeMultiplier={FONT_CAP}
              accessibilityLabel={
                `${hidden} more player${hidden === 1 ? '' : 's'}` + (hiddenAway ? `, ${hiddenAway} of them away` : '')
              }
            >
              +{hidden} more{hiddenAway ? ` · ${hiddenAway} away` : ''}
            </Text>
          )}
        </View>
      </View>

      <PigButton name={COPY_LINK ? 'Copy Room Link' : 'Share Room Link'} onPress={shareRoom} />
      <DevPanel />
      <LeaveButton />
    </View>
  );

  return <Stage menu header={header} focus={focus} actions={actions} />;
}

const makeStyles = (t: Theme) => StyleSheet.create({
  // Header: the connection banner, shown only while connecting or reconnecting.
  // It's in the plain text color (the pink is too light for small text on the
  // teal); the banner's own ⚠ carries a warning.
  status: { fontFamily: font.regular, color: t.text },

  card: {
    backgroundColor: t.surface,
    borderWidth: t.edge,
    borderColor: t.surfaceBorder,
    shadowColor: t.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },

  // Room code chip.
  codeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.surfaceInset,
  },
  codeLabel: { fontFamily: font.bold, letterSpacing: 1.5, color: t.textMuted },
  code: { fontFamily: font.bold, letterSpacing: 3, color: t.surfaceText },

  // Points-to-win setting row with a pill stepper.
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingLabel: { fontFamily: font.medium, color: t.surfaceText },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.surfaceInset, borderRadius: 999 },
  step: {
    backgroundColor: t.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: t.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  stepText: { color: t.link, fontFamily: font.bold },
  stepVal: { textAlign: 'center', fontFamily: font.bold, color: t.surfaceText },

  waiting: { fontFamily: font.regular, color: t.surfaceText, textAlign: 'center' },
  controls: { justifyContent: 'center' },

  // Players roster.
  playersHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  playersLabel: { fontFamily: font.bold, letterSpacing: 1, color: t.textMuted },
  playersCount: { fontFamily: font.bold, color: t.textMuted },
  playerRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: font.bold },

  playerName: { flex: 1, fontFamily: font.medium, color: t.surfaceText },
  hostBadge: {
    fontFamily: font.bold,
    letterSpacing: 0.5,
    color: t.accentText,
    backgroundColor: t.accent,
    borderRadius: 999,
    overflow: 'hidden',
  },
  // Away: still in the room, app not open. The avatar fades (the name keeps
  // its full contrast); the tag is an outline in the muted text color,
  // quieter than HOST's filled pill.
  awayAvatar: { opacity: 0.45 },
  awayBadge: {
    fontFamily: font.bold,
    letterSpacing: 0.5,
    color: t.textMuted,
    borderWidth: 1,
    borderColor: t.textMuted,
    borderRadius: 999,
    overflow: 'hidden',
  },
  morePlayers: { color: t.textMuted, fontFamily: font.regular, textAlign: 'center' },
});
