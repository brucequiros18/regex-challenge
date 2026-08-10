# Regex Challenge Game — Design Brief

## 1. Product purpose

A single-file arcade game that shows the player a regular expression and rewards typing a string that matches it — points decay every second, so learning happens fast and against a clock.

## 2. Primary user

A developer or CS student in the evening, on a laptop in a dimly lit room, who wants a 3-minute warm-up that feels like a game instead of a quiz — comfortable with patterns but in it for the dopamine as much as the practice.

## 3. Principles (ranked for conflict)

1. **Losing is the lesson.** A wrong answer must feel like feedback, not punishment — shake, clear why, try again. Speed rewards cleverness; confusion should never be met with dead ends. (Wins every tension between "punish slowness" and "stay friendly": keep the countdown, never the sting.)
2. **Dark, but never dead.** Near-black canvas carries the mood; colour does the emotional work forward. Bright syntax tokens pop on deep panels. Pure black backgrounds are a failure.
3. **Feedback answers every keystroke.** Every action signals back under ~250ms — hover, focus, shake, glow, pop. A silent interface reads as broken.
4. **The clock is a feature, not a threat.** Time decay is the arcade pressure that creates the game; it should read as exciting (amber → rose), never as judgment.

## 4. Success metric

Player submits a correct match in under 3 seconds on at least 7 of 10 rounds, and immediately replays the game without being prompted. Sessions commonly include ≥2 playthroughs.

## 5. Out of scope

- No accounts, leaderboards, or saved high-scores (single-session only)
- No procedurally generated patterns — a vetted deck of ~10 grouped into levels
- No unlock/progression gates — every level is immediately selectable
- No multi-player or daily-challenge modes

## 6. Learned constraints

- **2026-08-07** — Theme must be fun AND dark; the terminal-window chrome (traffic-light dots + path bar) is the signature element and stays. *Why:* the "playable terminal" concept is the differentiator.
- **2026-08-09** — **UI is flat minimal, not terminal.** The terminal-window chrome (traffic-light dots, path bars, filename-style level names, `//` code comments, syntax-token rainbow) is removed. Screens are single neutral panels with hairline borders; copy is plain sentence-case English ("Choose a level", "Points now", "Rank: regex wizard"); the regex renders as plain text. *Why:* user asked for simple, understandable words and no random colors — this replaces the 2026-08-07 terminal constraint. The blinking `_` cursor on titles is the one kept signature detail.
- **2026-08-07** — UX must be user-friendly AND fun/interactive; nothing may be added purely for decoration without a feedback answer (see principle 3).
- **2026-08-07** — Level select is a terminal `ls`-style list, not a card grid; levels render as selectable rows with filename-style names. *Why:* preserves the terminal signature and avoids the identical-card-grid AI tell.
- **2026-08-08** — Audio is in scope and follows a sound contract: wrong answers play the "FAHHH" sound ladder that escalates with each consecutive miss — 1st: FAAAH ("Faaaah" by Taileons), 2nd: TOBOL (raul6664), 3rd: "Malupiton ARAY KO!!" (darel46), 4th: BRUH (tyronebigthugs213), 5th+: "LAHAT NG MURA TRASHTALK" (napapadaan) — all MP3s in `sounds/`, all via Myinstants, credits recorded in `sound.js`; the streak resets on a correct answer or skip. The current ladder sound **loops** until the round resolves (correct / skip / leaving the level), so the comedy keeps playing while you're stuck. Correct answers get a two-note chime; the end screen gets a four-note rise; buttons get a subtle tick. Every audio cue has a visual equivalent (shake + hint on wrong, accent pulse on correct). A `[Sound on/off]` toggle sits fixed top-right, persists in localStorage, defaults to off for `prefers-reduced-motion` users, and is overridable by the explicit toggle. *Why:* the escalating FAHHH ladder is the user-specified signature feedback — comedy compounds with failure, but sound must never be the only signal and must never be un-removable.
- **2026-08-09** — Correct answers chain a **combo multiplier**: earned points = base (10 − seconds, floor 0) × combo, combo climbs x1 → x5 (cap) per consecutive correct answer and resets on a wrong answer or skip. The HUD shows the current multiplier (`x1` dim → `xN` accent with a pop as it climbs) between Score and the clock; the "Points now" ticker and the feedback line both show the multiplied value (`Correct! +20 points (x3)`). The correct-answer chime rises a major third per combo level. The end screen reports `best combo xN`. *Why:* scoring rewards consistency, not just speed — a growth axis that keeps replays chasing their own record.
- **2026-08-09** — **Palette is neutral + one accent.** All color is removed except: violet `--accent` (primary button, focus rings, typing glow, combo, correct feedback, best-score chip) and rose `--danger` reserved for errors only (wrong answer text, dying clock). Syntax highlighting is gone — the pattern is plain text. *Why:* user asked for no random colors; two semantic hues are the floor for unmistakable correct/wrong feedback. Every audio cue has a visual equivalent (shake + hint on wrong, violet pulse on correct). A `[Sound on/off]` toggle sits fixed top-right, persists in localStorage, defaults to off for `prefers-reduced-motion` users, and is overridable by the explicit toggle. *Why:* the escalating FAHHH ladder is the user-specified signature feedback — comedy compounds with failure, but sound must never be the only signal and must never be un-removable.
- **2026-08-09** — **Gameplay music is a procedural lo-fi loop.** A 4-chord loop (Am7 – Fmaj7 – Cmaj7 – G6) at 76 BPM is synthesized live with Web Audio (`Sound.musicStart/Stop` in sound.js) — no audio file, works offline. It plays only while a level is running (starts on level start, stops on end screen / back to levels / welcome), follows the existing mute toggle (muting kills it; unmuting does not auto-restart), and pauses when the tab is hidden. Arpeggio lead (triangle) + sine bass + soft hats/kick, all well under the SFX volume. *Why:* a warm background bed makes the game screen feel alive without competing with the FAHHH ladder, and procedural means no licensing or file to ship. The persistent sound toggle is its visual equivalent (sound.md contract).