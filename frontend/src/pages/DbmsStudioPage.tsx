import React, { useEffect, useState } from 'react';
import { Database, Play, Table2 } from 'lucide-react';
import { SchemaObject, SqlPreset } from '../types';
import { api } from '../api';
import { ErDiagram } from '../components/ErDiagram';

export const DbmsStudioPage: React.FC = () => {
  const [subTab, setSubTab] = useState<'er' | 'sql'>('er');
  const [presets, setPresets] = useState<SqlPreset[]>([]);
  const [schemaInfo, setSchemaInfo] = useState<{ engine: string; objects: SchemaObject[] } | null>(null);

  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [sqlInput, setSqlInput] = useState<string>('');
  const [result, setResult] = useState<{
    columns: string[];
    rows: Record<string, unknown>[];
    totalRows: number;
    truncated: boolean;
    durationMs: number;
  } | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api.getSqlPresets().then((list) => {
      setPresets(list);
      if (list.length > 0) {
        setSelectedPresetId(list[0].id);
        setSqlInput(list[0].sql);
      }
    });
    api.getSqlSchema().then(setSchemaInfo);
  }, []);

  const runQuery = async (sqlToRun?: string) => {
    const query = sqlToRun ?? sqlInput;
    setRunning(true);
    setSqlError(null);
    try {
      const res = await api.executeSql(query);
      setResult(res);
    } catch (err) {
      setResult(null);
      setSqlError(err instanceof Error ? err.message : 'Query execution failed');
    } finally {
      setRunning(false);
    }
  };

  const choosePreset = (preset: SqlPreset) => {
    setSelectedPresetId(preset.id);
    setSqlInput(preset.sql);
    runQuery(preset.sql);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            DBMS Architecture &amp; Live Query Explorer
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            ER Modeling, 3NF &amp; SQL Lab
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            9-Entity ER diagram, 3NF normalization proof, stored Views, Joins, Subqueries, and live SQL execution.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D4C9B5] bg-[#EEE6D7] p-1">
          <button
            onClick={() => setSubTab('er')}
            className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold cursor-pointer ${
              subTab === 'er' ? 'bg-[#FCFAF5] text-[#1C1814] shadow-xs' : 'text-[#695F53]'
            }`}
          >
            ER Diagram &amp; 3NF Schema
          </button>
          <button
            onClick={() => {
              setSubTab('sql');
              if (!result && sqlInput) runQuery(sqlInput);
            }}
            className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold cursor-pointer ${
              subTab === 'sql' ? 'bg-[#FCFAF5] text-[#1C1814] shadow-xs' : 'text-[#695F53]'
            }`}
          >
            Live SQL Query Workbench
          </button>
        </div>
      </div>

      {subTab === 'er' ? (
        <div className="space-y-6">
          <div className="ledger-card p-5">
            <h2 className="font-display text-[24px] text-[#1C1814] mb-3">
              Entity-Relationship Diagram (9 Normalized Tables)
            </h2>
            <ErDiagram />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="ledger-card p-5 space-y-2">
              <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[#A63F20]">
                1NF · First Normal Form
              </div>
              <h3 className="font-semibold text-[15px] text-[#1C1814]">Atomic Attributes</h3>
              <p className="text-[12.5px] text-[#695F53] leading-relaxed">
                All 9 tables store strictly atomic columns. Line items live in <code className="font-mono-num">order_items</code>, table bookings in <code className="font-mono-num">reservations</code>, and split settlements in <code className="font-mono-num">payments</code>.
              </p>
            </div>
            <div className="ledger-card p-5 space-y-2">
              <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[#275E3F]">
                2NF · Second Normal Form
              </div>
              <h3 className="font-semibold text-[15px] text-[#1C1814]">Full Key Dependency</h3>
              <p className="text-[12.5px] text-[#695F53] leading-relaxed">
                Every entity has a single-column surrogate PK, eliminating partial dependencies. In <code className="font-mono-num">order_items</code>, <code className="font-mono-num">quantity</code> and <code className="font-mono-num">unit_price</code> depend strictly on <code className="font-mono-num">order_item_id</code>.
              </p>
            </div>
            <div className="ledger-card p-5 space-y-2">
              <div className="text-[11px] font-mono-num font-bold uppercase tracking-wider text-[#9C6214]">
                3NF · Third Normal Form
              </div>
              <h3 className="font-semibold text-[15px] text-[#1C1814]">No Transitive Dependencies</h3>
              <p className="text-[12.5px] text-[#695F53] leading-relaxed">
                Staff details (<code className="font-mono-num">employees</code>), seating (<code className="font-mono-num">dining_tables</code>), categories (<code className="font-mono-num">categories</code>), and guest info (<code className="font-mono-num">customers</code>) are isolated and referenced via foreign keys.
              </p>
            </div>
          </div>

          {schemaInfo && (
            <div className="ledger-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#A63F20]" />
                  <h2 className="font-display text-[23px] text-[#1C1814]">
                    Live Database Catalog ({schemaInfo.objects.length} Objects)
                  </h2>
                </div>
                <span className="font-mono-num text-[12px] text-[#695F53]">{schemaInfo.engine}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {schemaInfo.objects.map((obj) => (
                  <div
                    key={obj.name}
                    className="border border-[#DFD5C2] rounded-lg overflow-hidden bg-[#FAF7F0]"
                  >
                    <div className="px-4 py-2.5 bg-[#EEE6D7] border-b border-[#DFD5C2] flex items-center justify-between">
                      <div className="flex items-center gap-2 font-mono-num text-[13px] font-semibold text-[#1C1814]">
                        <Table2 className="w-3.5 h-3.5 text-[#A63F20]" />
                        {obj.name}
                      </div>
                      <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[#FCFAF5] border border-[#D4C9B5] text-[#5C5349]">
                        {obj.type.toUpperCase()} · {obj.rowCount} rows
                      </span>
                    </div>
                    <div className="p-3 space-y-1 font-mono-num text-[11.5px]">
                      {obj.columns.map((col) => (
                        <div key={col.name} className="flex items-center justify-between text-[#3E372F]">
                          <span>
                            {col.pk ? <strong className="text-[#A63F20]">PK </strong> : ''}
                            {col.name}
                          </span>
                          <span className="text-[#847A6C]">{col.type || 'VIEW COL'}</span>
                        </div>
                      ))}
                      {obj.foreignKeys.length > 0 && (
                        <div className="pt-2 mt-2 border-t border-[#DFD5C2] text-[11px] text-[#275E3F]">
                          {obj.foreignKeys.map((fk, idx) => (
                            <div key={idx}>
                              FK {fk.from} → {fk.table}({fk.to}) [DEL: {fk.on_delete}]
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53] px-1">
              DBMS Rubric Showcase Queries
            </div>
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => choosePreset(p)}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                  selectedPresetId === p.id
                    ? 'bg-[#FDF8F4] border-[#A63F20]'
                    : 'bg-[#FCFAF5] border-[#DFD5C2] hover:bg-[#F8F4EC]'
                }`}
              >
                <div className="font-mono-num text-[10.5px] font-semibold uppercase tracking-wider text-[#A63F20]">
                  {p.concept}
                </div>
                <div className="font-semibold text-[13.5px] text-[#1C1814] mt-0.5">{p.title}</div>
                <div className="text-[12px] text-[#695F53] mt-1">{p.description}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="ledger-card overflow-hidden">
              <div className="px-4 py-3 bg-[#1C1814] text-[#FCFAF5] flex items-center justify-between">
                <span className="font-mono-num text-[12px] text-[#D8CFC2]">
                  Read-Only SQL Console (SELECT / WITH / PRAGMA)
                </span>
                <button
                  onClick={() => runQuery()}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#A63F20] text-white text-[12px] font-semibold hover:bg-[#893218] cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  {running ? 'Running...' : 'Run Query'}
                </button>
              </div>
              <textarea
                rows={10}
                value={sqlInput}
                onChange={(e) => setSqlInput(e.target.value)}
                spellCheck={false}
                className="w-full p-4 bg-[#FAF7F0] text-[#1C1814] font-mono-num text-[12.5px] leading-relaxed focus:outline-none resize-y"
              />
            </div>

            {sqlError && (
              <div className="p-4 rounded-lg border border-[#E7C2BE] bg-[#FAE9E7] text-[#982F28] text-[13px] font-mono-num">
                {sqlError}
              </div>
            )}

            {result && (
              <div className="ledger-card overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F8F4EC] border-b border-[#E7DFCF] flex items-center justify-between text-[12px] text-[#695F53]">
                  <span>
                    Returned <strong className="text-[#1C1814]">{result.totalRows}</strong> rows
                    {result.truncated ? ' (showing first 200)' : ''}
                  </span>
                  <span className="font-mono-num">{result.durationMs} ms</span>
                </div>
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E7DFCF] bg-[#FAF7F0] font-mono-num text-[11px] text-[#5C5349]">
                        {result.columns.map((col) => (
                          <th key={col} className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE6D8] font-mono-num text-[12px]">
                      {result.rows.length === 0 ? (
                        <tr>
                          <td colSpan={Math.max(result.columns.length, 1)} className="p-4 text-[#695F53]">
                            Query succeeded with 0 rows.
                          </td>
                        </tr>
                      ) : (
                        result.rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-[#F9F6EE]">
                            {result.columns.map((col) => (
                              <td key={col} className="py-2 px-3.5 whitespace-nowrap text-[#1C1814]">
                                {row[col] === null || row[col] === undefined ? (
                                  <span className="text-[#94897B] italic">NULL</span>
                                ) : (
                                  String(row[col])
                                )}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
