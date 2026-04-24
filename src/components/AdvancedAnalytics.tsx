import React, { useMemo } from 'react';
import { Schema } from '../types';
import { calculateSchemaStats, getTableRelationships, getDataTypeDistribution } from '../services/schemaUtils';
import { BarChart3, TrendingUp, Database, Link2 } from 'lucide-react';

interface AdvancedAnalyticsProps {
  schema: Schema;
  selectedTable?: string | null;
}

export const AdvancedAnalytics: React.FC<AdvancedAnalyticsProps> = ({ schema, selectedTable }) => {
  const stats = useMemo(() => calculateSchemaStats(schema), [schema]);
  const dataTypeDistribution = useMemo(() => getDataTypeDistribution(schema), [schema]);
  const tableRels = useMemo(() => 
    selectedTable ? getTableRelationships(schema, selectedTable) : null, 
    [schema, selectedTable]
  );

  const maxDataTypeCount = Math.max(...Object.values(dataTypeDistribution));

  return (
    <div className="space-y-4">
      {/* Overview Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-blue-700">Tables</span>
            <Database className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-blue-900">{stats.tables}</div>
          <div className="text-xs text-blue-700 mt-1">{stats.avgColumnsPerTable} cols avg</div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-purple-700">Columns</span>
            <BarChart3 className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-purple-900">{stats.columns}</div>
          <div className="text-xs text-purple-700 mt-1">{stats.nullable} nullable</div>
        </div>

        <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 border border-yellow-200 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-yellow-700">Primary Keys</span>
            <TrendingUp className="w-4 h-4 text-yellow-600" />
          </div>
          <div className="text-2xl font-bold text-yellow-900">{stats.primaryKeys}</div>
          <div className="text-xs text-yellow-700 mt-1">Unique identifiers</div>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 border border-indigo-200 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase text-indigo-700">Relationships</span>
            <Link2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-900">{stats.relationships}</div>
          <div className="text-xs text-indigo-700 mt-1">{stats.normalizedRatio}% normalized</div>
        </div>
      </div>

      {/* Data Type Distribution */}
      <div className="bg-white border border-[#141414]/10 rounded-lg p-4">
        <h4 className="text-xs font-bold uppercase text-gray-600 mb-3">Data Type Distribution</h4>
        <div className="space-y-2">
          {Object.entries(dataTypeDistribution)
            .sort((a, b) => b[1] - a[1])
            .map(([type, count]) => (
              <div key={type} className="flex items-center gap-2">
                <span className="text-xs font-mono min-w-20 text-gray-600">{type}</span>
                <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-blue-500 to-indigo-500" 
                    style={{ width: `${(count / maxDataTypeCount) * 100}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-gray-700 w-6 text-right">{count}</span>
              </div>
            ))}
        </div>
      </div>

      {/* Table Relationships (if selected) */}
      {selectedTable && tableRels && (
        <div className="space-y-3 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-xs font-bold uppercase text-blue-900">
            Relationships for <span className="font-mono">{selectedTable}</span>
          </h4>
          
          {tableRels.outgoing.length > 0 && (
            <div>
              <span className="text-[10px] font-bold text-blue-700 uppercase block mb-2">Outgoing (FK references)</span>
              {tableRels.outgoing.map((rel, idx) => (
                <div key={idx} className="text-xs text-blue-800 mb-1">
                  <span className="font-mono">{rel.fromColumn}</span> → 
                  <span className="font-mono"> {rel.toTable}.{rel.toColumn}</span>
                </div>
              ))}
            </div>
          )}

          {tableRels.incoming.length > 0 && (
            <div>
              <span className="text-[10px] font-bold text-indigo-700 uppercase block mb-2">Incoming (Referenced by)</span>
              {tableRels.incoming.map((rel, idx) => (
                <div key={idx} className="text-xs text-indigo-800 mb-1">
                  <span className="font-mono">{rel.fromTable}.{rel.fromColumn}</span> → 
                  <span className="font-mono"> {rel.toColumn}</span>
                </div>
              ))}
            </div>
          )}

          {tableRels.incoming.length === 0 && tableRels.outgoing.length === 0 && (
            <div className="text-xs text-gray-600 italic">No relationships found for this table</div>
          )}
        </div>
      )}

      {/* Schema Health */}
      <div className="bg-[#141414] text-white rounded-lg p-4 space-y-3">
        <h4 className="text-xs font-bold uppercase text-gray-400">Schema Health Metrics</h4>
        
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span>Normalization</span>
            <span className="font-bold">{stats.normalizedRatio}%</span>
          </div>
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-green-500" 
              style={{ width: `${parseFloat(stats.normalizedRatio)}%` }}
            />
          </div>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span>FK Density</span>
          <span className="font-bold">
            {((stats.foreignKeys / stats.columns) * 100).toFixed(1)}%
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span>Avg Keys/Table</span>
          <span className="font-bold">
            {((stats.primaryKeys + stats.foreignKeys) / stats.tables).toFixed(1)}
          </span>
        </div>
      </div>
    </div>
  );
};
