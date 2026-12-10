import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), {recursive:true, mode:0o700});
  const sqlite=new DatabaseSync(file);
  sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
  const dir=new URL('../drizzle/',import.meta.url);
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    sqlite.exec('CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)');
    for(const name of readdirSync(dir).filter(x=>/^\d+_.*\.sql$/.test(x)).sort()){
      if(sqlite.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(name)) continue;
      sqlite.exec(readFileSync(new URL(name,dir),'utf8'));
      sqlite.prepare('INSERT INTO local_migrations VALUES (?)').run(name);
    }
    sqlite.exec('COMMIT');
  } catch(e) {sqlite.exec('ROLLBACK');sqlite.close();throw e;}
  return {
    prepare(query) {
      return {bind(...params){
        return {
          first:()=>sqlite.prepare(query).get(...params),
          run:()=>({meta:sqlite.prepare(query).run(...params)})
        };
      }};
    },
    batch(commands) {
      sqlite.exec('BEGIN IMMEDIATE');
      try{
        const result=commands.map(command=>command.run());
        sqlite.exec('COMMIT');
        return result;
      }catch(e){sqlite.exec('ROLLBACK');throw e;}
    },
    close:()=>sqlite.close()
  };
}
