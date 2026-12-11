# Contributing

The trainer is plain HTML, CSS and JavaScript, with no build step and no dependencies. Scripts are classic `<script>` tags that share one global scope. Load order is set in `index.html`: core first, app last.

## Add a tab

1. Create `js/views/mytab.js`:

```js
V.mytab = () => {
  setTimeout(() => {                 // bind handlers after the HTML is in the page
    $('#go').onclick = () => itemCopy($('#box'), { items: ['CQ', 'TEST'], reps: 1 });
  });
  return `<h2>My tab</h2><div class="card"><button class="pri" id="go">Start</button><div id="box"></div></div>`;
};
tab('mytab', 'My tab', 60);          // id, nav label, sort order (warm-ups 10 ... settings 90)
```

2. Add `<script src="js/views/mytab.js"></script>` to `index.html` before `js/app.js`.

The route is `#mytab`. Any timer or `play().then()` in your code should capture `const gen = GEN` and stop if `gen !== GEN`, since `teardown()` bumps it when the user leaves. When you leave a tab, `teardown()` stops audio, clears `D.sink`, `copyKey`, `replayFn` and `spaceOk`, and runs anything you pushed onto `cleanup`.

## Building blocks

| Name | What it does |
|---|---|
| `play(text, {wpm, eff, onTok})` | Plays text as CW. Returns a promise that resolves `true` when playback finishes. |
| `groupCopy / charCopy / itemCopy` | Copy drills, already scored and wired into the weak-spot stats. `itemCopy` items can be text or `{play, ans}`. |
| `sendSess(box, {groups, mimic, strict})` | Send drill using the paddle decoder, with a spacing report. |
| `D.sink = c => {}` | Receives decoded characters (`' '` = word gap, `'\b'` = erase). |
| `hitR(sent, ok, typed)` / `hitS(char, ok)` / `hitG(char, ok)` | Records a copy, send or spacing result for a character. |
| `QSO.make(kind, missendRate)` | Generated exchanges (`qso`, `cwt`, `sst`, `pota`, `fd`) as `{play, ans}` items. Add a kind to `QSO.kinds` and `QC` in `qso.js`. |
| `logTiming(st, acc)` / `historyCard()` | Timing history (`S.th`); `report()` logs automatically. |
| `align(sent, typed)` | Lines up sent and typed text: `[[sent, typed or null], ...]`. |
| `wpick(pool, fresh)` / `wlist(items, n)` | Random picks weighted toward weak characters. |
| `S` / `save()` | Saved state in `localStorage`: `S.set` settings, `S.prog` lessons, `S.cstat` character stats. |
| `replayFn` | Set it to make Space or `\` replay in your drill. |

## Conventions

- Keep files small and focused. New globals need unique names because all scripts share one scope.
- Store new data under its own key in `S` (e.g. `S.mytab`) and default it where you read it.
- Escape anything user-typed with `esc()` and prosigns with `pretty()`.
- Record each change in `CHANGELOG.md`.
- **Every release:** bump `VERSION` in `sw.js`, and add any new file to its `FILES` list. Otherwise home-screen and offline users keep the old cached copy.
