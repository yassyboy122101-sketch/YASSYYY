import React, { useState } from 'react';
import { Schema, Table } from '../types';
import { Copy, Check } from 'lucide-react';

interface QueryBuilderProps {
  schema: Schema;
}

export const QueryBuilder: React.FC<QueryBuilderProps> = ({ schema }) => {
  const [queryType, setQueryType] = useState<'select' | 'join' | 'aggregate'>('select');
  const [selectedTable, setSelectedTable] = useState<string>(schema.tables[0]?.name || '');
  const [selectedColumns, setSelectedColumns] = useState<string[]>(['*']);
  const [joinTable, setJoinTable] = useState<string>('');
  const [aggregateFunc, setAggregateFunc] = useState<'COUNT' | 'SUM' | 'AVG' | 'MAX' | 'MIN'>('COUNT');
  const [copied, setCopied] = useState(false);

  const currentTable = schema.tables.find(t => t.name === selectedTable);

  const generateQuery = (): string => {
    switch (queryType) {
      case 'select':
        const cols = selectedColumns.includes('*') ? '*' : selectedColumns.join(', ');
        return `SELECT ${cols}\nFROM \`${selectedTable}\`\nLIMIT 10;`;
      
      case 'join':
        const relationship = schema.relationships.find(
          r => r.fromTable === selectedTable && r.toTable === joinTable
        );
        if (!relationship) return '-- Select a valid join table';
        return `SELECT *\nFROM \`${selectedTable}\`\nINNER JOIN \`${joinTable}\`\n  ON \`${selectedTable}\`.\`${relationship.fromColumn}\` = \`${joinTable}\`.\`${relationship.toColumn}\`\nLIMIT 10;`;
      
      case 'aggregate':
        return `SELECT ${aggregateFunc}(*) as result\nFROM \`${selectedTable}\`;`;
      
      default:
        return '';
    }
  };

  const query = generateQuery();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(query);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#141414]/10 rounded-lg p-4 space-y-4">
        {/* Query Type Selection */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-500 block mb-2">Query Type</label>
          <div className="flex gap-2">
            {(['select', 'join', 'aggregate'] as const).map(type => (
              <button
                key={type}
                onClick={() => setQueryType(type)}
                className={`px-3 py-1.5 rounded text-xs font-bold uppercase transition-all ${
                  queryType === type
                    ? 'bg-[#141414] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Table Selection */}
        <div>
          <label className="text-xs font-bold uppercase text-gray-500 block mb-2">From Table</label>
          <select
            value={selectedTable}
            onChange={(e) => setSelectedTable(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {schema.tables.map(table => (
              <option key={table.name} value={table.name}>{table.name}</option>
            ))}
          </select>
        </div>

        {/* Columns Selection (for SELECT) */}
        {queryType === 'select' && (
          <div>
            <label className="text-xs font-bold uppercase text-gray-500 block mb-2">Columns</label>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedColumns.includes('*')}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedColumns(['*']);
                    } else {
                      setSelectedColumns(currentTable?.columns.map(c => c.name) || []);
                    }
                  }}
                  className="rounded"
                />
                <span className="text-sm">All Columns (*)</span>
              </label>
              {currentTable?.columns.map(col => (
                <label key={col.name} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedColumns.includes(col.name)}
                    disabled={selectedColumns.includes('*')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedColumns([...selectedColumns, col.name]);
                      } else {
                        setSelectedColumns(selectedColumns.filter(c => c !== col.name));
                      }
                    }}
                    className="rounded"
                  />
                  <span className="text-sm font-mono text-gray-600">{col.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Join Table Selection */}
        {queryType === 'join' && (
          <div>
            <label className="text-xs font-bold uppercase text-gray-500 block mb-2">Join With</label>
            <select
              value={joinTable}
              onChange={(e) => setJoinTable(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Select table --</option>
              {schema.tables
                .filter(t => {
                  const hasRelationship = schema.relationships.some(
                    r => r.fromTable === selectedTable && r.toTable === t.name
                  );
                  return t.name !== selectedTable && hasRelationship;
                })
                .map(table => (
                  <option key={table.name} value={table.name}>{table.name}</option>
                ))}
            </select>
          </div>
        )}

        {/* Aggregate Function */}
        {queryType === 'aggregate' && (
          <div>
            <label className="text-xs font-bold uppercase text-gray-500 block mb-2">Function</label>
            <select
              value={aggregateFunc}
              onChange={(e) => setAggregateFunc(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="COUNT">COUNT(*)</option>
              <option value="SUM">SUM()</option>
              <option value="AVG">AVG()</option>
              <option value="MAX">MAX()</option>
              <option value="MIN">MIN()</option>
            </select>
          </div>
        )}
      </div>

      {/* Generated Query Display */}
      <div className="bg-[#141414] text-[#E4E3E0] rounded-lg p-4 font-mono text-xs overflow-x-auto relative">
        <pre className="whitespace-pre-wrap break-words">{query}</pre>
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 p-2 bg-white/10 hover:bg-white/20 rounded transition-colors"
          title="Copy query"
        >
          {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
