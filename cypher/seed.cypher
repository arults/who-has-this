// Committed starting record for WhoHasThis.
// Who has an item is derived from this graph, not from a typed status field.
CREATE (mei:Person {key: 'mei', name: 'Mei'}),
       (sam:Person {key: 'sam', name: 'Sam'}),
       (noor:Person {key: 'noor', name: 'Noor'}),
       (key:Item {id: 'front-door-key', name: 'Front door key'}),
       (kit:Item {id: 'tool-bag', name: 'Tool bag'}),
       (key)-[:FIRST_HELD_BY {at: '2026-11-20T10:00:00+08:00'}]->(mei),
       (kit)-[:FIRST_HELD_BY {at: '2026-11-20T10:05:00+08:00'}]->(mei),
       (mei)-[:PASSED_TO {itemId: 'front-door-key', at: '2026-11-21T09:00:00+08:00'}]->(sam);
