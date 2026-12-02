# Candle & Company

A lighthearted, AI-free tavern-tale RPG. Make a hero, pick a company, walk into the Rusty Flagon, and let the dice (and a punchline) do the rest.

Read **PLAN.md** for the full design, stack choice, and later milestones.

## Play it

From this folder:

```bash
python -m http.server 8000
```

Open http://localhost:8000 in a browser. No API key and no sign-up.

On an iPhone, join the same Wi-Fi as the PC and visit `http://YOUR-PC-LAN-IP:8000`.

## Testing

```bash
node tools/test-m3.mjs     # castle run + combat checks
node tools/sim.mjs 1000    # balance bot: win rates by class and party size
```
