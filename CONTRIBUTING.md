# Contributing to Backstage Games

## Send an idea

[Browse open issues](https://github.com/dSaulJameson/backstage-games/issues) and add to an existing conversation if one fits. Otherwise [choose a form](https://github.com/dSaulJameson/backstage-games/issues/new/choose). A written description is enough. A comic can request changes privately through [Saul](mailto:Saul@execution.associates). Please keep account data, private photos and security reports out of public discussions.

## Submit a change

1. For a new game or large redesign, pitch the controls, win condition and player count before investing in the full build.
2. Fork this repository, clone your fork and create a branch with `git switch -c my-change`. Follow the [local setup](README.md#run-locally).
3. Keep the change focused. Add tests for the behavior, run `npm test`, and try the affected screens on a narrow phone and a desktop. For multiplayer, check a host and a second client.
4. Push your branch to your fork and open a pull request against `main`. Link the issue and provide steps to try it. A maintainer reviews the changes and handles production separately. A merged contribution may ship in a later release.

By submitting a contribution you agree to license your original work under AGPL-3.0-only. Only contribute material you have permission to license. Do not upload third-party game assets, private messages, unapproved likenesses, recordings or credentials. Use the sample art when prototyping. Keep feedback specific to the work. Harassment, threats and sharing someone's private information are grounds for removal.

## Add a comic

- Append an entry to [roster.json](roster.json) with a unique lowercase hyphenated ID, name, numeric style and a move with a name, description, origin and kind. Set `portrait` to `/fighters/<id>.webp` and `card` to `/cards/<id>.webp`. Use an existing move kind. Put the idea's source in the issue if useful. Source photos are unnecessary.
- Pick colors and a silhouette in [costumes.js](public/costumes.js). Running `npm start` or `npm test` prepares local placeholders from [samples](samples) for new IDs. The practice kit intentionally reuses designs. The site maintainer handles final media separately.
- With Playwright Chromium installed, `npm run export:cast -- <id>` bakes local poses. The generated cards and poses are ignored. For sample art development, `npm run demo:art` rebuilds the base robots, practice stage and sounds with Chromium and FFmpeg. The eight sample pose sheets come from running the cast exporter on the first eight roster entries and copying their pose files to `samples/pose-0.webp` through `samples/pose-7.webp` in roster order.

## Change a power

Start with [the duel simulation](public/combat2/duel.js). Its 60 Hz ticks control startup, contact, recovery and damage. Check [the rig](public/combat2/rig.js), [special effects](public/combat2/specials.js) and [props](public/combat2/props.js) against the contact frame. For Classic and co-op, check [shared powers](public/powers.js), [the Classic engine](engine.mjs), [the arena](public/arena.js) and [Heckler Havoc](public/arcade/street). Test a clean hit, a miss, a block and a mirror match. Explain what an opponent can do against the move.

## Add a game

Start with [Punchline Putt](public/arcade/minis/putt.js) for a short set or [Punchline Circuit](public/arcade/kart/index.js) for a standalone game. Register a short set in [minis/index.js](public/arcade/minis/index.js) or a standalone game in [catalog.js](public/arcade/catalog.js). Give it a stable ID, seat limits, layout, time limit, rules, CPU behavior, rendering and a final ranking.

[Session](public/arcade/session.js) runs on both the server and clients. Use the supplied seeded random function and fixed time step for gameplay. Keep time, DOM and drawing calls out of simulation decisions. Test all supported player counts, including CPU-only runs and timeouts. Add poster details in [covers.js](public/arcade/covers.js) for a featured game. Run `node scripts/check-home.mjs --build` after a catalog change using the sample kit. Include the catalog data and new thumbnails. Keep large recordings and real photos out of the pull request.
