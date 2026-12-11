/** Portable subset of D1 used by the existing finance ledger and local SQLite adapter. */
export interface FinanceResult {results:Record<string,unknown>[];meta:{changes:number}}
/** Bound values are never interpolated into financial SQL. */
export interface FinanceStatement {
  bind(...values:unknown[]):FinanceStatement;
  first<T=Record<string,unknown>>():Promise<T|null>;
  all<T=Record<string,unknown>>():Promise<{results:T[]}>;
  run():Promise<FinanceResult>;
}
/** Production batches commit atomically; local tests implement the same contract. */
export interface FinanceDatabase {
  prepare(sql:string):FinanceStatement;
  batch(statements:FinanceStatement[]):Promise<FinanceResult[]>;
  withSession?(constraint:string):FinanceDatabase;
}
