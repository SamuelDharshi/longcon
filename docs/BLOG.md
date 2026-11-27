# She remembers you: building a scam that learns, and a Guardian that learns with it

Real scammers remember what worked on you. So we built one that does, and a defender that learns from the same memory.

**The Long Con** is a short game. Each "month" you get four or five offers. Some are real. Some are Vesper, an AI con artist. You have three checks to spend, and every check is a live call to the chain.

## How Walrus Memory drives both sides

Every offer you resolve writes a row to `vesper:dossier:<you>` in Walrus Memory: which lure, which pressure, whether you sent, how long it took, and which checks you skipped. Every con also writes a matching row to `guardian:lessons:<you>`.

The next month starts with `recall()`. Vesper's strategy is a set of weights computed from what comes back. A con that worked pulls its pressure up. A con you caught halves it.

Here is a real run, from our testnet logs. After one month of falling for every con, Vesper's weights were urgency 0.94 and authority 0.98. After a month where the player traced every receipt and caught all three cons, the same weights were urgency 0.12 and authority 0.25, and the next con switched to sunk cost and social proof. The player did nothing but play. The change came from blobs on Walrus.

`restore()` closes the loop: clear the local database, rebuild both namespaces from Walrus, and Vesper still knows the player.

## How Tatum is the only weapon

You cannot read minds. You can read the chain.

- **Trace** uses Sui gRPC `LedgerService/GetTransaction`. A "profit receipt" that claims 4,200 USDC from Northbridge Exchange turns out to be 0.002 SUI from a team wallet, or a digest that does not exist.
- **Whois** uses `NameService`. A lookalike support name resolves to someone else, or to no one.
- **Balance** uses `StateService`. A "$2,000,000 desk wallet" holds 0 SUI.
- **Screen** uses Tatum's security API. A TRON "safe wallet" returns `invalid · CryptoScamDB`.

Tatum's gateway speaks native gRPC, not grpc-web, so the client uses `@grpc/grpc-js`.

## The Guardian

Paste an address, a name or a digest. The Guardian runs the right check and answers with your own lesson from Walrus, for example: "Trace any profit receipt on-chain before depositing to unlock a withdrawal." Counts-only aggregates in a shared `defense:aggregate` namespace add tips like "sunk cost fooled 2 of 2". Nothing Vesper wrote is ever stored there.

## Agent payments

A "second opinion" button pays a seller agent 0.05 USDC on Sui over MPP. The seller answers HTTP 402 until the payment is verified on-chain, and we read the payment digest back through Tatum gRPC before showing the verdict.

## What we got wrong first

- Tatum's gateway rejected grpc-web with `unexpected response content type: application/grpc`. We switched to a native gRPC transport.
- A SuiNS lookup of an unregistered name comes back as gRPC `NOT_FOUND` with an empty message. Our first version only read the message and crashed the end-of-month replay.
- Walrus Memory rate-limits a delegate key to 60 weighted requests a minute. Writes now go through one serial queue and honour `retry_after_seconds`.
- The first memories failed with a 401 because the account was on mainnet and the relayer on testnet.

## Safety

Fictional brands only. Scam text is shown inline, marked "Simulated scam", and cannot be copied. There is an 18+ gate. No real money moves, and the Guardian never signs or sends anything.

## Numbers

- 50 memories stored on Walrus testnet across `vesper:dossier`, `guardian:lessons`, `player:immunity` and `defense:aggregate`
- 17 unit tests on the deterministic con engine
- 20 TRON addresses that Tatum itself flags, and 20 real testnet transactions and non-existent digests in the proof pool

Everything runs against live services. The testnet-to-mainnet switch is four environment variables.
