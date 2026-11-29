// Cypher used by both the committed store tests and the browser demo.
// Holder is derived from the FIRST_HELD_BY + PASSED_TO path, never from a stored "current holder" field.

export const holderQuery = `
MATCH (item:Item {id: $id})-[:FIRST_HELD_BY]->(first:Person)
OPTIONAL MATCH path = (first)-[:PASSED_TO*]->(last:Person)
WHERE all(r IN relationships(path) WHERE r.itemId = $id)
WITH item, first, last, path
ORDER BY length(path) DESC
LIMIT 1
RETURN item.id AS id, item.name AS item, coalesce(last.name, first.name) AS holder, coalesce(last.key, first.key) AS holderKey
`

export const itemsQuery = `
MATCH (item:Item)-[:FIRST_HELD_BY]->(first:Person)
OPTIONAL MATCH path = (first)-[:PASSED_TO*]->(last:Person)
WHERE all(r IN relationships(path) WHERE r.itemId = item.id)
WITH item, first, last, path
ORDER BY item.name, length(path) DESC
WITH item, first, collect({last: last, len: length(path)})[0] AS pick
RETURN item.id AS id, item.name AS item, coalesce(pick.last.name, first.name) AS holder
ORDER BY item.name
`

export const trailQuery = `
MATCH (item:Item {id: $id})-[:FIRST_HELD_BY]->(first:Person)
OPTIONAL MATCH path = (first)-[:PASSED_TO*]->(last:Person)
WHERE all(r IN relationships(path) WHERE r.itemId = $id)
WITH first, path
ORDER BY length(path) DESC
LIMIT 1
RETURN first.name AS first, [r IN relationships(path) | endNode(r).name] AS later
`

export function passQuery({ fromKey, toKey, itemId, at }) {
  // Parameters only — never interpolate untrusted Cypher.
  return {
    statement: `
MATCH (item:Item {id: $itemId})-[:FIRST_HELD_BY]->(first:Person)
OPTIONAL MATCH path = (first)-[:PASSED_TO*]->(last:Person)
WHERE all(r IN relationships(path) WHERE r.itemId = $itemId)
WITH item, first, last, path
ORDER BY length(path) DESC
LIMIT 1
WITH item, coalesce(last, first) AS holder
MATCH (from:Person {key: $fromKey}), (to:Person {key: $toKey})
WHERE holder.key = $fromKey
CREATE (from)-[:PASSED_TO {itemId: $itemId, at: $at}]->(to)
RETURN from.name AS from, to.name AS to, holder.name AS was
`,
    params: { fromKey, toKey, itemId, at },
  }
}

export const peopleQuery = `
MATCH (p:Person)
RETURN p.key AS key, p.name AS name
ORDER BY p.name
`
