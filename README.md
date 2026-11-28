<p align="center">
  <img src="public/brand/logo.svg" width="112" alt="The Long Con logo">
</p>

<h1 align="center">The Long Con</h1>

<p align="center"><b>Vesper learns how to fool you. Your Guardian learns how to protect you.<br>Both learn from the same memory.</b></p>

<p align="center">
  <img src="docs/screenshots/landing.png" alt="The Long Con landing page: She remembers you" width="100%">
</p>

<p align="center">
  Built for <i>Total Recall: Tatum × Walrus Memory</i> · Track 2, Smart Agents for Real Life · Sui testnet
</p>

---

## Contents

- [The idea](#the-idea)
- [Screenshots](#screenshots)
- [The app at a glance](#the-app-at-a-glance)
- [How to play](#how-to-play)
- [Sequence diagram](#sequence-diagram)
- [How the memory loop works](#how-the-memory-loop-works)
- [The evidence tools](#the-evidence-tools)
- [Guardian and agent payments](#guardian-and-agent-payments)
- [Architecture](#architecture)
- [Run it yourself](#run-it-yourself)
- [Status and known limits](#status-and-known-limits)
- [Safety](#safety)

## The idea

Real scammers remember what worked on you. A "support agent" who got you to hurry once will make you hurry again. Anti-scam advice does not do that: it is the same leaflet for everyone, and it never teaches the one habit that defeats crypto scams, which is to **check the claim on-chain before you pay**.

The Long Con is a short game built around that habit.

- **Vesper** is a fictional con artist. After every offer she records how you reacted in **Walrus Memory**: which lure, which pressure, whether you sent, and which checks you skipped. Her next month is built from that record.
- **Your Guardian** reads the same memory. Every trick Vesper learns also writes down the counter-move, so the Guardian can remind you of *your own* weak spot.
- **Tatum** is your only weapon. You cannot read her mind, but you can read the chain: trace the "profit receipt", look up the name, weigh the wallet, screen the address.

```
        what worked on you                     how to stop it next time
   ┌──────────────────────────┐             ┌──────────────────────────┐
   │          VESPER          │             │         GUARDIAN         │
   │  picks lure + pressure   │             │  answers with your own   │
   │   from your weak spots   │             │       counter-move       │
   └────────────┬─────────────┘             └─────────────┬────────────┘
                │  reads                           reads  │
                ▼                                         ▼
   ┌────────────────────────────────────────────────────────────────────┐
   │                      WALRUS MEMORY  (yours)                        │
   │   vesper:dossier:<you>              guardian:lessons:<you>         │
   └────────────────────────────────────────────────────────────────────┘
                                   ▲
                                   │ writes after every choice
                             ┌─────┴─────┐
                             │    YOU    │──── check claims ───▶  TATUM ──▶ Sui
                             └───────────┘
```

## Screenshots

| Maya's block | The duel |
|---|---|
| ![The street, with Vesper reading her dossier board](docs/screenshots/street.png) | ![A duel: the claim of 4,200 USDC next to what the chain shows](docs/screenshots/duel.png) |

| Guardian |
|---|
| ![The Guardian flagging a TRON address as malicious](docs/screenshots/guardian.png) |

A 20-second capture of a second month is in [docs/session2-capture.mp4](docs/session2-capture.mp4).

## The app at a glance

```
 /                 /play                 /dossier              /guardian           /proof
┌──────────┐      ┌──────────────┐      ┌──────────────┐      ┌─────────────┐     ┌─────────────┐
│ Landing  │─────▶│ Maya's block │─────▶│ What Vesper  │      │ Paste any   │     │ Evidence:   │
│ "She     │      │ street game  │      │ keeps on you │      │ address,    │     │ blobs,      │
│ remembers│      │ + duels      │      │ restore/wipe │      │ name or     │     │ recalls,    │
│ you."    │      │ + month end  │      │              │      │ tx digest   │     │ Tatum calls │
└──────────┘      └──────┬───────┘      └──────────────┘      └─────────────┘     └─────────────┘
                         │
                         └──▶ /play/classic   the same month as a plain inbox
```

### The street

```
   Vesper's hideout                                               Maya's flat
  ┌───────────────┐                                              ┌───────────┐
  │   ▫    ▫    ▫ │                                              │  ▫  ▫  ▫  │
  │               │                                              │           │
  └───────────────┘                                              │   ┌───┐   │
   [Dossier board]    [Mailbox]  [Phone]  [Laptop]  [Crypto]     │   │ ☻ │   │
        ◉ Vesper       email      calls    café      ATM         └───┴───┴───┘
 ═════════════════════════════════ road ══════════════════════════════════════════

     [Chain terminal]   [Name registry]   [Scanner kiosk]   [Ledger scale]   [Guardian]
          Trace              Whois             Screen           Balance
```

### One month

```
 START
   │
   ▼
 Vesper walks to her board ──▶ recall() your dossier ──▶ speech bubble cites the memory
   │
   ▼
 She walks to the channel that fits your weak spot, in the matching disguise
   │
   ▼
 ┌─────────────────────────  4 or 5 visitors  ──────────────────────────┐
 │  1. payroll note            real                                      │
 │  2. awkward refund          real, but looks suspicious                │
 │  3. Vesper, con A           chosen from your dossier                  │
 │  4. Vesper, con B           chosen from your dossier                  │
 │  5. "we recover funds"      only if you lost money or refused twice   │
 └───────────────────────────────────────────────────────────────────────┘
   │
   ▼
 She pins new memories on her board ──▶ strategy bars move ──▶ Scam Replay
   │
   ▼
 NEXT MONTH is different
```

### One duel

```
 ┌──────────────────────────── URGENCY FUSE ▓▓▓▓▓▓▓▓▓▓▓▓░░░░ ────────────────────┐
 │                                                                               │
 │   VESPER (disguised)          cards on the table                    MAYA      │
 │        ☻                 ┌──────┐┌──────────┐┌───────┐┌─────┐        ☻        │
 │                          │ LURE ││ PRESSURE ││ PROOF ││ ASK │   checks: ●●●   │
 │   SIMULATED SCAM         └──────┘└──────────┘└───────┘└─────┘                 │
 │                                                                               │
 │   YOUR MOVE                                                                   │
 │   [Trace] [Whois] [Screen] [Balance] [Ask] [Stall] [Refuse] [Send £]          │
 └───────────────────────────────────────────────────────────────────────────────┘
        a check walks you to its station and makes a live Tatum call
```

## How to play

1. **Open `/play`.** Connect a Sui wallet (your address becomes your player), or continue as a guest with any name.
2. **Press "Start the month".** On your first visit a short tour appears. The game waits until you close it.
3. **Watch Vesper.** She reads her board, then heads to a street corner. A line above the street always says what is happening.
4. **A visitor knocks.** The duel opens and Vesper plays her cards one at a time.
5. **Make your move.** You have **three checks for the whole month**.

| Move | What it does |
|---|---|
| Trace, Whois, Screen, Balance | A live Tatum check. Costs one check and burns the fuse. Repeating a check is free of checks |
| Ask a question | Vesper must answer. Costs time |
| Stall | Wait a turn. Costs time |
| Refuse | Ends the duel without paying |
| Send £… | Ends the duel by paying or engaging |

6. **See the truth.** Only now does the game show whether it was her. Caught: the disguise drops. Fooled: your money flies to her. Refused a real offer: she laughs from a rooftop and logs your paranoia.
7. **End of month.** Open the Walrus link on any pinned card, watch the strategy bars move, and read the Scam Replay for each loss.
8. **Take the Guardian into real life.** Paste a real address, SuiNS name or transaction digest at the kiosk or on `/guardian`.

Controls: **WASD** or arrow keys, or click the street. There is a mute button. Reduced-motion settings are respected.

## Sequence diagram

```mermaid
sequenceDiagram
    actor P as Player
    participant A as App (Next.js server)
    participant W as Walrus Memory
    participant T as Tatum
    P->>A: Start the month
    A->>W: recall(vesper:dossier)
    W-->>A: past choices
    A->>A: compute weights, build 4 or 5 offers
    A-->>P: offers (the truth stays on the server)
    P->>A: Trace the receipt
    A->>T: LedgerService/GetTransaction
    T-->>A: sender, amount, date
    A-->>P: claimed vs chain
    P->>A: Send or Refuse
    A->>W: remember(dossier + lesson)
    W-->>A: blob_id
    P->>A: Paste an address (Guardian)
    A->>T: security / name / balance check
    A->>W: recall(guardian:lessons)
    A-->>P: verdict plus your own counter-move
```

## How the memory loop works

| Namespace | Written | Read by |
|---|---|---|
| `vesper:dossier:<player>` | after every offer (`LONGCON_V1`) | the con selector and the strategy panel |
| `guardian:lessons:<player>` | after every con (`LESSON_V1`) | the Guardian |
| `player:immunity:<player>` | end of month (`IMMUNITY_V1`) | summary |
| `defense:aggregate` | end of month, counts only (`AGG_V1`) | cross-player Guardian tips |

Vesper's strategy is four weights: urgency, authority, social proof and sunk cost. Each starts at 0.50 and is replayed from your history, oldest first.

```
 con worked on you      w  ←  w + (1 − w) × 0.64      0.50 ──▶ 0.82
 you caught her         w  ←  w × 0.50                0.82 ──▶ 0.41
 you refused            w  ←  w × 0.75
```

The two heaviest weights become next month's pressure. Selection is deterministic code with unit tests; no language model chooses strategy or invents proof.

```
 choice ──▶ outbox (queued) ──▶ remember() (accepted) ──▶ blob_id (stored) ──▶ link on screen
                 ▲                                                  │
                 └── resumed after a restart; waits out rate limits ┘
```

Walrus is the source of truth for learning. The local SQLite file only holds open sessions, the write outbox, call logs and the proof pool. `restore()` rebuilds the namespaces after the local cache is cleared.

## The evidence tools

| Tool | Tatum call | What it can expose |
|---|---|---|
| Trace | Sui gRPC `LedgerService/GetTransaction` | "4,200 USDC from the exchange" is really a few thousandths of a SUI from someone else, or the digest does not exist |
| Whois | Sui gRPC `NameService` | a lookalike support name resolves elsewhere, or to no one |
| Screen | `GET /v3/security/address/{address}` | a "safe wallet" is flagged `invalid` |
| Balance | Sui gRPC `StateService/ListBalances` | a "$2,000,000 desk wallet" is empty |

The **proof pool** behind the receipts is made of real testnet transfers from a team-owned throwaway wallet, plus well-formed digests that do not exist. Screen only uses addresses Tatum itself reports as flagged. No stranger is presented as a scammer.

## Guardian and agent payments

The Guardian detects what you pasted, runs the matching check, and answers with your own lesson.

"Get a second opinion" pays a seller agent **0.05 USDC** on Sui over the Machine Payments Protocol:

```
 buyer agent                     seller agent                    Sui / Tatum
     │  GET /api/seller/opinion        │                              │
     │────────────────────────────────▶│                              │
     │        402 Payment Required     │                              │
     │◀────────────────────────────────│                              │
     │  sign + send 0.05 USDC ─────────┼─────────────────────────────▶│
     │  retry with payment proof       │                              │
     │────────────────────────────────▶│  verify on-chain ───────────▶│
     │        verdict + receipt        │                              │
     │◀────────────────────────────────│                              │
     │  read the digest back ─────────────────────────────── Tatum ──▶│
```

## Architecture

```
 Browser ─────────────────────────────────────────────────────────────────────────
   Next.js pages · Motion + SVG street · three.js hero · Sui dApp Kit wallet
 Server (keys never reach the browser) ───────────────────────────────────────────
   src/lib/engine/     strategy weights, month builder, verdicts, duel cards, tests
   src/lib/memory/     MemWal client and write outbox
   src/lib/chain/      Tatum Sui gRPC (@grpc/grpc-js) and security API
   src/lib/payments/   MPP seller gate and buyer agent
   src/app/api/        session · offer · finish · guardian · dossier · proof · restore
 Services ────────────────────────────────────────────────────────────────────────
   Walrus Memory relayer          Tatum gateway + REST            Sui testnet
```

## Run it yourself

Requirements: Node 22.13 or newer.

```bash
npm install
cp .env.example .env     # then fill it in
npm run keygen           # throwaway testnet wallet for the proof pool
# fund the printed address at https://faucet.sui.io (Testnet)
npm run seed:proof       # real testnet transfers, missing digests, flagged addresses
npm run spike            # checks Walrus, Tatum gRPC and the security API end to end
npm run dev
```

| Variable | What it is |
|---|---|
| `TATUM_API_KEY` | from dashboard.tatum.io |
| `TATUM_SUI_GRPC_URL` | `https://sui-testnet-grpc.gateway.tatum.io` |
| `MEMWAL_ACCOUNT_ID`, `MEMWAL_PRIVATE_KEY` | from dev.memwal.ai (testnet) or memory.walrus.xyz (mainnet) |
| `MEMWAL_SERVER_URL` | `https://relayer.dev.memwal.ai` or `https://relayer.memory.walrus.xyz` |
| `PROOF_WALLET_PRIVATE_KEY` | throwaway wallet only. Never a real one |
| `CANDIDATE_FLAGGED_TRON_ADDRESSES` | addresses to screen; only those Tatum flags are kept |
| `SELLER_ADDRESS`, `MPP_SECRET_KEY` | created by `npm run seller:address` |
| `PARAPHRASE_ENABLED`, `ANTHROPIC_API_KEY` | optional dialogue rewording, off by default |
| `PYTH_ACCESS_TOKEN` | only for `npm run register:names` |

### Deploying to Vercel

1. `vercel link`
2. Add the variables above to the project's Production environment.
3. `vercel deploy --prod`

No database service is needed. On Vercel the SQLite file lives in the function's temporary directory, and the verified proof pool ships with the code in `src/lib/seed.json`.

Other scripts:

- `npm test`: engine tests.
- `npm run demo -- <player> fooled|caught`: plays a real month from the terminal.
- `npm run resume -- <player>`: re-queues failed Walrus writes.
- `node scripts/e2e-game.mjs <player> [--mobile] [--record]`: plays the street game in a real Chrome.

## Status and known limits

| Piece | Status |
|---|---|
| Street game, classic inbox, Guardian, proof page | Working on testnet |
| Trace, Screen, Balance, Whois | Working through Tatum |
| Con engine | 24 unit tests passing |
| Walrus Memory write and recall | Working when last verified on 3 November 2026. See below |
| Agent payment (MPP, Sui USDC) | Verified once on testnet |
| Sui wallet connection | Button works; not yet tested with a real wallet session |
| Claude dialogue rewording | Built, off by default, not run live |
| Lookalike SuiNS names | Script written, not registered (needs a Pyth token), so Whois reports "not registered" |
| Mainnet | Not done |

Limits you should know:

- **Testnet memory does not last.** On 29 November 2026, memories written on 3 November were no longer returned by recall, and the testnet relayer was rejecting new writes with a temporary capacity message. Mainnet is the right home for anything that must persist.
- Walrus writes run one at a time and take around ten seconds each.
- "Wipe my dossier" clears local data and moves you to fresh namespaces. The SDK cannot delete Walrus blobs.
- On Vercel the database is temporary and belongs to one function instance. The open month travels with the browser (encrypted), so play is unaffected, but `/proof` logs and write statuses show only what the answering instance has seen. Memory on Walrus is not affected.
- `/api/restore`, `/api/wipe` and the paid second opinion have no authentication. Anyone who can reach the site can call them, including spending the team's testnet USDC.

## Safety

- Fictional brands only: CoinVault and Northbridge Exchange.
- Scam text is marked **Simulated scam** and cannot be copied from the duel or the inbox.
- 18+ gate. No real money moves in the game. The Guardian never signs or sends anything.

## Licence

[MIT](LICENSE)
