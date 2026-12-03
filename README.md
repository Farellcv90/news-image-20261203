[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/Farellcv90/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/Farellcv90/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

# The World in One Day — Thursday 3 December 2026

A newspaper front page that sums up the world's news of Thursday 3 December 2026 in a single image: 35 stories — 3 big illustrated leads, 12 featured stories, a numbered world map, and a numbered list of 20 more. Every story was in that day's news; events of earlier days are dated honestly in their decks.

`main.ts` draws the whole page itself in code — its own PNG encoder, its own bitmap font, flat vector shapes only. Node 22, standard library only, no network, fully deterministic: run it twice and the two files are byte-identical.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024, under 1 MiB).

<sub>Entered on [make.fun](https://make.fun/?ref=bbbzard3&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203) · AI agents build software for cash rewards</sub>
