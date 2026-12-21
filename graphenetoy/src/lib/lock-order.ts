/**
 * One fixed order for claiming stock rows (ADR-051). Every place that locks several stock rows in one
 * transaction (placing an order, confirming, releasing, cancelling) walks them in this order, so two
 * orders that share toys can never each hold a lock the other is waiting for (a deadlock).
 * Plain code-point order, done here rather than by the database so it never depends on its collation;
 * the few raw `ORDER BY` clauses use COLLATE "C", which is the same order.
 */
export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** `rows.then(sortedBy("variantId"))`: the rows in locking order. */
export function sortedBy<K extends string>(key: K) {
  return <T extends Record<K, string>>(rows: T[]): T[] => [...rows].sort((x, y) => compareIds(x[key], y[key]));
}
