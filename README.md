# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/upayy9234-art/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/upayy9234-art/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner** — a turn-based tactics campaign in four battles. Five heroes (Knight, Lancer, Archer, Mage, Cleric) rout bridge raiders, survive a forest ambush, slay the Ashen Tyrant himself, then hold the dawn shrine against his remnants, on an 11×8 grid where every unit acts in initiative order. Every foe telegraphs its intent — a red badge and dashed line show whom it means to strike, blast, guard against or advance on, recomputed live as you move — and the purple danger zone (X) shows every tile a foe can move to and strike next turn. Terrain matters: forests give cover, high ground extends ranged weapons, shrines heal, rivers and ruin walls block the way, and bridges are chokepoints. Flank for bonus hit and damage, surround for a +2 support strike, and read the damage forecast before you strike — hit chance, damage, crit, counterattack, HP before → after, and exactly why a shot might miss. Combine class specials: Shield Slam stuns, Ember Nova burns a cluster, Mend heals, Piercing Shot ignores cover, Banner Sweep hits everyone adjacent; every hero also carries one potion. The ambush and the shrine defence call telegraphed reinforcements mid-battle, and the Tyrant enrages at half health (+2 ATK, burning aura). Between missions the party levels up and you choose one of three boons (including a Phoenix Feather that raises each hero once); each mission earns up to three stars, in its own light — dawn fields, burning wood, stone court, first sunrise — and Story / Normal / Hard difficulties change the foe. The enemy AI scores every reachable square and target, focus-fires the wounded, hunts your back line, takes cover, braces when hurt, and makes for the shrine when you defend it. Synthesized WebAudio sound and music, keyboard + mouse, deterministic seeded battles, no dependencies, no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / dossier check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
