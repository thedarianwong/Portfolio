# ADR-005: one golden-hour look for every room

**Date:** 2027-01-01   **Status:** accepted (Darian approved mock draft 7)

## Decision
Every room shares one film look: late sun, warm wood, slate blue, purple shade, navy pen lines. Rooms differ by their
place, one button colour and one Japanese title, not by a whole theme. This replaces the room themes of ADR-004 and the
palette table of ADR-002. What the look may never do is blur or wash out names, plates, jerseys, tapes, signs or the jumbotron.

## Room palettes
| Room | field | accent | keyLight | rimLight |
| --- | --- | --- | --- | --- |
| court, personal | #2F86BE | #8CCBEA | #FFEBCB | #4FA3D6 |
| education | #F3E3BF | #F5CF85 | #FFE6BC | #4FA3D6 |
| projects | #E9B85C | #F5CF85 | #FFE6BC | #4FA3D6 |
| work | #3F97CC | #8CCBEA | #FFDDAA | #4FA3D6 |
| research | #62BBDD | #A5DDF0 | #DDF1FA | #4FA3D6 |
| press | #CFE8F3 | #BFE3F2 | #FFF1DA | #4FA3D6 |

## Why
Darian tried a theme per room and found the rooms felt like different worlds. Details: docs/specs/m6-b-vibes.md.

## Cost
A full-screen pass on every frame. Phones get a lighter version; its numbers are in artifacts/m6-b/perf.md.
