// File copies can fail while the journal is available, for example when
// an output directory is temporarily a file. Queue the work in the same
// SQLite transaction as the record change. One older record is retried per
// pulse, round robin, so a blocked destination cannot starve later copies.
export function reportQueue(db,table,directory){
  if(!['readings','visits'].includes(table))throw Error('Unknown report family')
  if(!directory)return {publish:()=>true,pending:()=>false,retry:()=>{}}
  const queue=table+'_reports'
  db.exec(`CREATE TABLE IF NOT EXISTS ${queue} (n INTEGER PRIMARY KEY);
    CREATE TRIGGER IF NOT EXISTS queue_${table}_report AFTER UPDATE OF data ON ${table}
    BEGIN INSERT OR IGNORE INTO ${queue}(n) VALUES (new.n); END;`)
  const mark=db.prepare(`INSERT OR IGNORE INTO ${queue}(n) VALUES (?)`)
  const has=db.prepare(`SELECT 1 FROM ${queue} WHERE n=?`)
  const finish=db.prepare(`DELETE FROM ${queue} WHERE n=?`)
  const older=db.prepare(`SELECT q.n,t.data FROM ${queue} q JOIN ${table} t USING (n)
    WHERE q.n<? ORDER BY (q.n>?) DESC,q.n LIMIT 1`)
  const logged=new Set()
  let last=0
  function publish(n,save){
    try{
      save()
      finish.run(n)
      logged.delete(n)
      return true
    }catch(e){
      mark.run(n)
      if(!logged.has(n)){
        console.error('Pending '+table+' export. Record saved to SQLite.',e.code||e.name)
        logged.add(n)
      }
      return false
    }
  }
  function retry(current,save){
    const next=older.get(current,last)
    if(!next)return
    last=next.n
    save(JSON.parse(next.data))
  }
  return {publish,pending:n=>!!has.get(n),retry}
}
