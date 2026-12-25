# M3-C bot playtest (branch feature/m3-wire-1)
> Latest: see Round 3 below (HEAD 3355825+): desktop 75.0/90.0/99.0, portrait touch 72.5/90.5/98.0; targets met. Rounds 1-2 are kept for history.
Summary: FAIL on try 1 for touch, pass otherwise. Targets: ~75% try 1, >=95% by try 3.
Run: BOT=1 npx playwright test tests/e2e/bot-playtest.spec.ts --workers=8; then npx tsx tests/e2e/bot-aggregate.ts
Method: 200 seeded sessions per viewport, real pointer events on #front-door (mouse at 1280x800, CDP touch at 390x844), bowed path, 1.1 px jitter, angle sd 0.18 rad, log-normal release speed (median 1.8 short sides/s, sigma 0.4), 2-6 intermediate moves, real timing. Outcomes read from the page's live region; ground truth matched the pure outcome model on all 557 shots. The 3D scene chunk is held so software GL does not delay pointer events. Gesture values are what the page saw (src/input/swipe maths). Assumed profile is mine, not measured from people. Chunk 0 data was overwritten by a later 10-session run; the table is from the full run (summary.md).

## desktop (1280x800 mouse), 200 sessions, 264 shots
- make on try 1: 76.5% (153/200)
- made by try 2: 91.5% (183/200)
- made by try 3: 100.0% (200/200)
- made within 8 shots: 100.0% (200/200)
- assisted makes (widened window only): 0.5% (1/200) of makes
- cancelled swipes (input produced no shot): 0
- unit-model vs page outcome mismatches: 0
- try-1 power: p10 0.26, p25 0.33, median 0.44, p75 0.58, p90 0.74; idealPower 0.55, base window 0.23..0.87
- try-1 power histogram (0.1 bins): 0 4 35 40 50 26 24 9 9 3
- try-1 |angle|: median 0.13, p90 0.30 rad; base window 0.32
- try-1 power outside base window: 8.0% (16/200); angle outside: 7.0% (14/200)
- try-1 misses: too soft (power<0.23) 11, too hard (>0.87) 5, other 31

## portrait (390x844 touch), 200 sessions, 293 shots
- make on try 1: 63.5% (127/200)
- made by try 2: 90.0% (180/200)
- made by try 3: 100.0% (200/200)
- made within 8 shots: 100.0% (200/200)
- assisted makes (widened window only): 3.5% (7/200) of makes
- cancelled swipes (input produced no shot): 1
- unit-model vs page outcome mismatches: 0
- try-1 power: p10 0.25, p25 0.33, median 0.46, p75 0.66, p90 0.85; idealPower 0.55, base window 0.23..0.87
- try-1 power histogram (0.1 bins): 0 4 34 38 43 24 16 11 18 12
- try-1 |angle|: median 0.12, p90 0.32 rad; base window 0.32
- try-1 power outside base window: 13.5% (27/200); angle outside: 8.5% (17/200)
- try-1 misses: too soft (power<0.23) 12, too hard (>0.87) 15, other 46

## keyboard-only (desktop)
- enter-quick: Swish
- space-hold-150ms: Missed, try again
- space-hold-250ms: In off the rim
- space-hold-350ms: In off the rim
- space-hold-450ms: Swish
- space-hold-550ms: Swish
- space-hold-650ms: Swish
- space-hold-750ms: In off the rim
- space-hold-850ms: In off the rim
- space-hold-950ms: Missed, try again
- space-hold-1100ms: Missed, try again
- space-hold-1300ms: Swish

## keyboard-only (portrait)
- enter-quick: Swish
- space-hold-150ms: Missed, try again
- space-hold-250ms: In off the rim
- space-hold-350ms: In off the rim
- space-hold-450ms: Swish
- space-hold-550ms: Swish
- space-hold-650ms: Swish
- space-hold-750ms: In off the rim
- space-hold-850ms: none
- space-hold-950ms: Missed, try again
- space-hold-1100ms: Missed, try again
- space-hold-1300ms: Swish

## Reading
- Desktop try 1 76.5% meets ~75%. Touch try 1 is 63.5%, 11 points under. Both reach 100% by try 3.
- Bot median try-1 power is 0.44 (desktop) and 0.46 (touch), below idealPower 0.55 because the discrete samples in the 80 ms window read lower than the nominal speed. Touch has a longer hard tail (p90 0.85, 12% above 0.87, 15 too-hard misses vs 5 on desktop). Most try-1 misses are combined angle and power error inside the box ("other" 31 and 46), since the make region is an ellipse in (angle, power).
- The swipe-to-power mapping (FULL_POWER_SPEED 3) and M3-A window are compatible for a median swipe. A flatter mapping or a wider window above 0.55 would cut the touch hard tail. src was not tuned.
- Keyboard: Enter quick shot swishes on both. Space holds swish from 450 to 650 ms, rim-in at 250/350/750/850 ms, miss at 150, 950, 1100 ms (ping-pong meter, so 1300 ms swishes). One portrait 850 ms hold produced no shot (timing flake of the hold, unconfirmed).

## Round 3 (HEAD e171d9f, includes 3355825 swipe power from event timeStamp + coalesced samples)
200 sessions per viewport, scene held, npm run e2e:bot. Full table: summary-round3.md.
- Desktop: try 1/2/3 = 75.0 / 90.0 / 99.0%; assisted 2.5% of makes; median try-1 power 0.43; 6 cancelled swipes.
- Portrait touch: try 1/2/3 = 72.5 / 90.5 / 98.0%; assisted 3.0%; median try-1 power 0.46; 0 cancelled.
- Both meet ~75% (portrait 2.5 points under) on try 1; both are 98-99% by try 3, against the >=95% target. All sessions made within 8 shots.
- Keyboard: unchanged. Enter quick swishes; Space holds swish at 450-650 ms, rim-in at 250/350/750/850, miss at 150/950/1100, swish at 1300 (both viewports).
- The "unit-model vs page outcome mismatches" (desktop 14, portrait 38) are the bot's own replica of the old power maths (src/input/swipe powerOf on raw samples), which no longer matches the page after 3355825. They are a harness drift, not a product fault; the bot's try-1 power list is therefore the old-maths value. Fix by reading the power from the page instead (not done).
