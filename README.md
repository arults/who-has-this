# Who Has This

See who has a key, a kit, or a tool, from the recorded handoffs.

## Use case

A shared workshop needs to know who has the front door key or the tool bag. The answer should come from the path of recorded handoffs, not from a status someone typed and later forgot to update. If the person who does not have the item tries to pass it, the handoff is refused and nothing is added.

## How it uses Relate

- Mode: single file (`store/kit.rl`) for the committed starting record that judges can inspect, plus the official Relate WebAssembly engine in the browser demo.
- Why this mode: a single-file store is portable and can be opened with the Relate CLI. The live page starts from that same record so people can see the product without installing anything.
- What the graph models: people, items, a `FIRST_HELD_BY` start, and `PASSED_TO` handoffs. Who has an item is the end of that path. There is no stored “current holder” field to drift out of date.

## Setup and run

Prerequisites: Node.js 20+, and optionally the official Relate CLI (`relate`) to inspect the store.

```bash
cd web
npm install
npm run dev
```

Open the local address Vite prints (http://localhost:5174). The first screen shows who has each item. Choose an item, pass it, and the large name updates. A handoff from the wrong person is refused.

To inspect the committed store:

```bash
relate query --database store/kit.rl --read-only \
  --param id='"front-door-key"' \
  'MATCH (item:Item {id: $id})-[:FIRST_HELD_BY]->(first:Person)
   OPTIONAL MATCH path = (first)-[:PASSED_TO*]->(last:Person)
   WHERE all(r IN relationships(path) WHERE r.itemId = $id)
   WITH item, first, last, path
   ORDER BY length(path) DESC
   LIMIT 1
   RETURN item.name AS item, coalesce(last.name, first.name) AS holder'
```

Tests:

```bash
node --test test/whohasthis.test.mjs
```

## Where the data lives

The persistent starting record is `store/kit.rl` in this repository (a Relate single-file store). The website loads the same facts from `web/public/seed.cypher` into the official Relate engine in the browser. Changes you make on the page stay in that tab until you restore the starting record or leave. They do not rewrite the file in the repository.

## What is live

- The public website (see the live URL in the submission pack).
- The committed store in this repository.
- The official Relate engine running in the browser (local copy from `npm run dev`, or the official 1.4.0 package on the public npm CDN for the hosted site).

## What is not live

- Sign-in, notifications, or a shared cloud database.
- Guessing who has an item that is not in the record.

## License

MIT
