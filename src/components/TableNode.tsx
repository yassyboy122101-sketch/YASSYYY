import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Table } from '../types';
import { Key, Link, Hash, Clock, FileText, Database } from 'lucide-react';

interface TableNodeProps {
  data: Table;
}

const TableNode = ({ data }: TableNodeProps) => {
  return (
    <div className="bg-[#151619] border border-[#141414] rounded-lg shadow-2xl overflow-hidden min-w-[240px] font-mono text-sm group transition-all duration-300 hover:border-blue-500/50">
      <div className="bg-[#141414] px-4 py-2 border-bottom border-[#141414] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-blue-400" />
          <span className="text-white font-bold tracking-tight">{data.name}</span>
        </div>
        <span className="text-[10px] text-gray-500 border border-gray-800 px-1.5 py-0.5 rounded uppercase">TABLE</span>
      </div>
      
      <div className="py-2">
        {data.columns.map((col, idx) => (
          <div 
            key={`${data.name}-${col.name}`} 
            className="flex items-center justify-between px-4 py-1.5 hover:bg-blue-500/5 transition-colors group/row"
          >
            <div className="flex items-center gap-2">
              <div className="w-4 flex justify-center">
                {col.isPK ? (
                  <Key className="w-3.5 h-3.5 text-yellow-500" />
                ) : col.isFK ? (
                  <Link className="w-3.5 h-3.5 text-blue-400" />
                ) : col.type.includes('int') ? (
                  <Hash className="w-3.5 h-3.5 text-gray-600" />
                ) : col.type.includes('timestamp') || col.type.includes('datetime') ? (
                  <Clock className="w-3.5 h-3.5 text-gray-600" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-gray-600" />
                )}
              </div>
              <span className={`text-gray-300 ${col.isPK ? 'font-semibold' : ''}`}>
                {col.name}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-600 uppercase tracking-tighter">
                {col.type}
              </span>
              {col.nullable === false && (
                <span className="text-[9px] bg-red-950/30 text-red-400 px-1 rounded-sm border border-red-900/30">!</span>
              )}
            </div>

            {/* Connection Points */}
            <Handle
              type="target"
              position={Position.Left}
              id={`${col.name}-target`}
              style={{ visibility: 'hidden', left: 0 }}
            />
            <Handle
              type="source"
              position={Position.Right}
              id={`${col.name}-source`}
              style={{ visibility: 'hidden', right: 0 }}
            />
          </div>
        ))}
      </div>
      
      {/* Invisible default handles for table-level connections if needed */}
      <Handle type="target" position={Position.Top} style={{ visibility: 'hidden' }} />
      <Handle type="source" position={Position.Bottom} style={{ visibility: 'hidden' }} />
    </div>
  );
};

export default memo(TableNode);
