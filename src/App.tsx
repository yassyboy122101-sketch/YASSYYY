/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useMemo, useState, useEffect } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  MarkerType,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { motion } from 'motion/react';
import { Database, Share2, Layers, Search, Info, Settings2, MessageSquare, BarChart3, ChevronRight, Send, Loader2, Maximize2, Minimize2, Moon, Sun, Code2, CheckSquare, Upload, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

import TableNode from './components/TableNode';
import { QueryBuilder } from './components/QueryBuilder';
import { ExportValidation } from './components/ExportValidation';
import { AdvancedAnalytics } from './components/AdvancedAnalytics';
import { schoolEventsSchema } from './schema-data';
import { Table, Relationship, Schema } from './types';
import { schemaAI } from './services/schemaAI';
import { importSchema, exportSchema } from './services/schemaUtils';

const nodeTypes = {
  table: TableNode,
};

type ViewMode = 'entities' | 'ai' | 'stats' | 'query-builder' | 'export' | 'analytics';

const getLayoutedElements = (tables: Table[], relationships: Relationship[], direction: 'LR' | 'TB' = 'LR') => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: direction, nodesep: 100, ranksep: 200 });

  const initialNodes = tables.map((table) => {
    const node = {
      id: table.name,
      type: 'table' as const,
      data: table,
      position: { x: 0, y: 0 },
    };
    dagreGraph.setNode(table.name, { width: 300, height: 400 });
    return node;
  });

  const initialEdges = relationships.map((rel, idx) => {
    const edgeId = `e-${rel.fromTable}-${rel.toTable}-${idx}`;
    dagreGraph.setEdge(rel.fromTable, rel.toTable);
    return {
      id: edgeId,
      source: rel.fromTable,
      target: rel.toTable,
      sourceHandle: `${rel.fromColumn}-source`,
      targetHandle: `${rel.toColumn}-target`,
      animated: false,
      style: { stroke: '#3b82f6', strokeWidth: 1.5, opacity: 0.6 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: '#3b82f6',
      },
    };
  });

  dagre.layout(dagreGraph);

  const nodes = initialNodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPosition.x - 150,
        y: nodeWithPosition.y - 200,
      },
    };
  });

  return { nodes, edges: initialEdges };
};

export default function App() {
  const { setCenter, fitView } = useReactFlow();

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // Schema State
  const [currentSchema, setCurrentSchema] = useState<Schema>(schoolEventsSchema);
  
  const [direction, setDirection] = useState<'LR' | 'TB'>('LR');
  const { nodes: layoutedNodes, edges: layoutedEdges } = useMemo(
    () => getLayoutedElements(currentSchema.tables, currentSchema.relationships, direction),
    [direction, currentSchema]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(layoutedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('entities');
  const [activeTag, setActiveTag] = useState<'All' | 'Core' | 'Auth' | 'Metadata'>('All');
  const [filterType, setFilterType] = useState<'name' | 'columns' | 'tags'>('name');
  
  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Schema Load/Save
  const handleLoadSchema = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event: any) => {
        const loaded = importSchema(event.target.result);
        if (loaded) {
          setCurrentSchema(loaded);
          alert('Schema loaded successfully!');
        } else {
          alert('Invalid schema file');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const handleSaveSchema = () => {
    const json = exportSchema(currentSchema);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `schema_${new Date().getTime()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Sync nodes when direction or schema changes
  useEffect(() => {
    setNodes(layoutedNodes);
    setEdges(layoutedEdges);
  }, [layoutedNodes, layoutedEdges]);

  useEffect(() => {
    setTimeout(() => fitView({ duration: 800 }), 50);
  }, [direction, currentSchema, fitView]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // Highlighting Logic
  useEffect(() => {
    if (!hoveredNode) {
      setEdges(layoutedEdges);
      setNodes(layoutedNodes);
      return;
    }

    setEdges((eds) =>
      eds.map((edge) => {
        const isHighlighted = edge.source === hoveredNode || edge.target === hoveredNode;
        
        return {
          ...edge,
          animated: isHighlighted,
          style: {
            ...edge.style,
            stroke: isHighlighted ? '#60a5fa' : '#3b82f6',
            strokeWidth: isHighlighted ? 3 : 1.5,
            opacity: isHighlighted ? 1 : 0.1,
          },
        };
      })
    );

    setNodes((nds) =>
      nds.map((node) => {
        const isRelated = node.id === hoveredNode || layoutedEdges.some(e => 
          (e.source === hoveredNode && e.target === node.id) || 
          (e.target === hoveredNode && e.source === node.id)
        );

        return {
          ...node,
          style: {
            ...node.style,
            opacity: isRelated ? 1 : 0.3,
          },
        };
      })
    );
  }, [hoveredNode, layoutedEdges, layoutedNodes, setEdges, setNodes]);

  const handleTableClick = (tableName: string) => {
    const table = currentSchema.tables.find(t => t.name === tableName);
    const node = nodes.find((n) => n.id === tableName);
    if (table && node) {
      setSelectedTable(table);
      setCenter(node.position.x + 150, node.position.y + 200, { zoom: 1, duration: 800 });
    }
  };

  const filteredTables = useMemo(() => {
    let result = currentSchema.tables;
    if (activeTag !== 'All') {
      result = result.filter(t => t.tag === activeTag);
    }
    if (searchQuery) {
      if (filterType === 'name') {
        result = result.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()));
      } else if (filterType === 'columns') {
        result = result.filter(t => 
          t.columns.some(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
        );
      } else if (filterType === 'tags') {
        result = result.filter(t => t.tag?.toLowerCase().includes(searchQuery.toLowerCase()));
      }
    }
    return result;
  }, [searchQuery, activeTag, filterType, currentSchema]);

  // Handle graph filtering
  useEffect(() => {
    const visibleTableNames = filteredTables.map(t => t.name);
    setNodes(layoutedNodes.filter(n => visibleTableNames.includes(n.id)));
    setEdges(layoutedEdges.filter(e => visibleTableNames.includes(e.source) && visibleTableNames.includes(e.target)));
    setTimeout(() => fitView({ duration: 800, padding: 0.2 }), 100);
  }, [filteredTables, layoutedNodes, layoutedEdges, setNodes, setEdges, fitView]);

  const handleAiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim() || isAiLoading) return;
    setIsAiLoading(true);
    const response = await schemaAI.generateQuery(aiPrompt);
    setAiResponse(response || 'No response generated.');
    setIsAiLoading(false);
  };

  const schemaStats = useMemo(() => {
    const totalCols = currentSchema.tables.reduce((acc, t) => acc + t.columns.length, 0);
    const pkCount = currentSchema.tables.reduce((acc, t) => acc + t.columns.filter(c => c.isPK).length, 0);
    const fkCount = currentSchema.tables.reduce((acc, t) => acc + t.columns.filter(c => c.isFK).length, 0);
    return { tables: currentSchema.tables.length, cols: totalCols, pks: pkCount, fks: fkCount, rels: currentSchema.relationships.length };
  }, [currentSchema]);

  return (
    <div className={`flex h-screen w-full ${isDarkMode ? 'bg-[#1a1a1a]' : 'bg-[#E4E3E0]'} overflow-hidden font-sans transition-colors duration-300`}>
      {/* Navigation Rail */}
      <nav className={`w-16 border-r ${isDarkMode ? 'border-gray-700 bg-[#0f0f0f]' : 'border-[#141414] bg-[#141414]'} flex flex-col items-center py-6 gap-6 z-30`}>
        <div className="p-1.5 bg-blue-500 rounded-md">
          <Database className={`w-6 h-6 ${isDarkMode ? 'text-white' : 'text-[#141414]'}`} />
        </div>
        <div className={`h-[1px] w-8 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-800'}`} />
        
        <button 
          onClick={() => setViewMode('entities')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'entities' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="Entity Explorer"
        >
          <Layers className="w-5 h-5" />
        </button>
        
        <button 
          onClick={() => setViewMode('ai')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'ai' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="AI Assistant"
        >
          <MessageSquare className="w-5 h-5" />
        </button>
        
        <button 
          onClick={() => setViewMode('stats')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'stats' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="Health & Stats"
        >
          <BarChart3 className="w-5 h-5" />
        </button>

        <button 
          onClick={() => setViewMode('query-builder')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'query-builder' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="Query Builder"
        >
          <Code2 className="w-5 h-5" />
        </button>

        <button 
          onClick={() => setViewMode('export')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'export' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="Export & Validate"
        >
          <CheckSquare className="w-5 h-5" />
        </button>

        <button 
          onClick={() => setViewMode('analytics')}
          className={`p-3 rounded-lg transition-all ${viewMode === 'analytics' ? `${isDarkMode ? 'bg-white/10 text-white' : 'bg-white/10 text-white'}` : `${isDarkMode ? 'text-gray-400' : 'text-gray-500'} hover:${isDarkMode ? 'text-gray-200' : 'text-gray-300'}`}`}
          title="Analytics"
        >
          <Info className="w-5 h-5" />
        </button>

        <div className={`h-[1px] w-8 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-800'}`} />

        <button 
          onClick={() => setIsDarkMode(!isDarkMode)}
          className={`p-3 rounded-lg transition-all text-yellow-500 hover:bg-yellow-500/20`}
          title="Toggle theme"
        >
          {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </nav>

      {/* Sidebar */}
      <aside className={`w-80 border-r ${isDarkMode ? 'border-gray-700 bg-[#1a1a1a]' : 'border-[#141414] bg-[#E4E3E0]'} flex flex-col z-20 transition-colors duration-300`}>
        <div className={`p-6 border-b ${isDarkMode ? 'border-gray-700' : 'border-[#141414]'}`}>
          <h1 className={`text-xl font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-[#141414]'} capitalize`}>
            {viewMode === 'entities' ? (selectedTable ? 'Entity Details' : 'Schema Explorer') : 
             viewMode === 'ai' ? 'AI Assistant' : 
             viewMode === 'stats' ? 'Schema Stats' :
             viewMode === 'query-builder' ? 'Query Builder' :
             viewMode === 'export' ? 'Export & Validate' : 'Analytics'}
          </h1>
          {viewMode === 'entities' && !selectedTable && (
            <div className="relative mt-4 space-y-2">
              <input 
                type="text"
                placeholder="Search schema..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-[#141414]/5 border-[#141414]/20'} border rounded-md py-1.5 pl-9 pr-3 text-xs placeholder:${isDarkMode ? 'text-gray-500' : 'text-gray-400'} focus:outline-none focus:border-blue-500/50 transition-colors shadow-inner`}
                style={{
                  backgroundImage: `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='%23${isDarkMode ? '666' : '999'}'%3e%3cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.397h-.001c.2.2.33.496.33.783a1.5 1.5 0 1 0 3 0c0-1.201-.756-2.236-2.452-3.02z'/%3e%3c/svg%3e")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'right 0.75rem center',
                  backgroundSize: '16px 12px',
                  paddingRight: '2.5rem'
                }}
              />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className={`w-full ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-200'} border rounded px-2 py-1 text-xs`}
              >
                <option value="name">Filter by Name</option>
                <option value="columns">Filter by Columns</option>
                <option value="tags">Filter by Tags</option>
              </select>
            </div>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto p-4 custom-scrollbar ${isDarkMode ? 'bg-[#1a1a1a]' : ''}`}>
          {viewMode === 'entities' && (
            selectedTable ? (
              <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <button onClick={() => setSelectedTable(null)} className={`flex items-center gap-1 text-xs font-bold ${isDarkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-950'} uppercase group`}>
                  <ChevronRight className="w-3 h-3 rotate-180 group-hover:-translate-x-1 transition-transform" />
                  Back to List
                </button>
                <div className="space-y-4">
                  <h2 className={`text-lg font-bold font-mono ${isDarkMode ? 'text-white border-blue-400' : 'text-[#141414] border-blue-500'} border-b inline-block px-1`}>{selectedTable.name}</h2>
                  {selectedTable.columns.map((col) => (
                    <div key={col.name} className={`${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/10'} border p-3 rounded-lg shadow-sm hover:shadow-md transition-shadow group`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-sm font-mono font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-[#141414]'}`}>{col.name}</span>
                        <span className={`text-[10px] font-mono ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>{col.type}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {col.isPK && <span className="px-2 py-0.5 bg-yellow-400 text-[#141414] rounded text-[9px] font-bold">PK</span>}
                        {col.isFK && <span className="px-2 py-0.5 bg-blue-500 text-white rounded text-[9px] font-bold">FK</span>}
                        {col.nullable === false && <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded text-[9px] font-bold">NOT NULL</span>}
                        {col.defaultValue && <span className={`px-2 py-0.5 ${isDarkMode ? 'bg-gray-700 text-gray-200' : 'bg-gray-100 text-gray-600'} rounded text-[9px] font-mono border ${isDarkMode ? 'border-gray-600' : 'border-gray-200'} uppercase`}>DEF: {col.defaultValue}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            ) : (
              <div className="space-y-1">
                <div className="flex gap-1 mb-4 overflow-x-auto pb-2 scrollbar-hide">
                  {['All', 'Core', 'Auth', 'Metadata'].map((tag) => (
                    <button 
                      key={tag}
                      onClick={() => setActiveTag(tag as any)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all border ${activeTag === tag ? `${isDarkMode ? 'bg-white text-[#1a1a1a]' : 'bg-[#141414] text-white'} border-${isDarkMode ? 'white' : '[#141414]'}` : `${isDarkMode ? 'bg-gray-800 text-gray-300 border-gray-700' : 'bg-white text-gray-500 border-gray-200'} hover:${isDarkMode ? 'border-gray-600' : 'border-[#141414]'}`}`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                {filteredTables.map((table) => (
                  <button
                    key={table.name}
                    onClick={() => handleTableClick(table.name)}
                    onMouseEnter={() => setHoveredNode(table.name)}
                    onMouseLeave={() => setHoveredNode(null)}
                    className={`w-full text-left px-4 py-2.5 rounded-lg text-sm font-mono ${isDarkMode ? 'text-gray-200 hover:bg-gray-800 hover:text-white' : 'text-[#141414] hover:bg-[#141414] hover:text-white'} transition-all flex items-center justify-between group`}
                  >
                    <span>{table.name}</span>
                    <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all translate-x-1" />
                  </button>
                ))}
              </div>
            )
          )}

          {viewMode === 'ai' && (
            <div className="space-y-6 h-full flex flex-col">
              <div className="flex-1 overflow-y-auto space-y-4">
                <div className={`${isDarkMode ? 'bg-blue-950 border-blue-800' : 'bg-blue-500/10 border-blue-500/20'} border p-4 rounded-xl`}>
                  <p className={`text-xs ${isDarkMode ? 'text-blue-200' : 'text-blue-900'} leading-relaxed font-medium`}>
                    Ask me any SQL related question about your schema. I can generate JOINs, filters, or explain relationship logic.
                  </p>
                </div>
                {aiResponse && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`p-4 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/10'} rounded-xl border shadow-sm overflow-x-auto text-sm markdown-body`}>
                    <ReactMarkdown>{aiResponse}</ReactMarkdown>
                  </motion.div>
                )}
              </div>
              <form onSubmit={handleAiSearch} className="relative mt-auto pt-4">
                <input 
                  type="text"
                  placeholder="e.g. List all users by event..."
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className={`w-full ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-[#141414]/20'} border rounded-xl py-3 pl-4 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-lg`}
                />
                <button type="submit" disabled={isAiLoading} className={`absolute right-2 top-[calc(50%+8px)] -translate-y-1/2 p-2 ${isDarkMode ? 'bg-blue-600 hover:bg-blue-700' : 'bg-[#141414] hover:bg-black'} text-white rounded-lg transition-colors disabled:opacity-50`}>
                  {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </form>
            </div>
          )}

          {viewMode === 'stats' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3">
                <div className={`${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/5'} p-4 rounded-2xl border shadow-sm text-center`}>
                  <span className={`block text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-[#141414]'}`}>{schemaStats.tables}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Tables</span>
                </div>
                <div className={`${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/5'} p-4 rounded-2xl border shadow-sm text-center`}>
                  <span className={`block text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-[#141414]'}`}>{schemaStats.cols}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Columns</span>
                </div>
                <div className={`${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/5'} p-4 rounded-2xl border shadow-sm text-center`}>
                  <span className="block text-2xl font-bold text-yellow-600">{schemaStats.pks}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Primary Keys</span>
                </div>
                <div className={`${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-[#141414]/5'} p-4 rounded-2xl border shadow-sm text-center`}>
                  <span className="block text-2xl font-bold text-blue-500">{schemaStats.fks}</span>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Foreign Keys</span>
                </div>
              </div>
              <div className={`${isDarkMode ? 'bg-gray-800' : 'bg-[#141414]'} p-5 rounded-2xl ${isDarkMode ? 'text-gray-100' : 'text-white'} space-y-4 shadow-xl`}>
                <h3 className={`text-xs font-bold uppercase tracking-[2px] ${isDarkMode ? 'text-gray-500' : 'text-gray-500'}`}>Normalization Report</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="block text-lg font-bold">3NF Ready</span>
                      <span className={`text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-400'}`}>Database Engine: InnoDB</span>
                    </div>
                    <div className={`w-12 h-12 rounded-full border-4 border-green-500 border-t-transparent animate-spin-slow flex items-center justify-center ${isDarkMode ? 'text-white' : 'text-white'}`}>
                      <span className="text-[10px] font-bold">98%</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className={`h-1 ${isDarkMode ? 'bg-gray-700' : 'bg-gray-800'} rounded-full overflow-hidden`}>
                      <div className="h-full bg-blue-500 w-[92%]" />
                    </div>
                    <span className={`text-[9px] uppercase tracking-tighter ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Relationship Density Score</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {viewMode === 'query-builder' && <QueryBuilder schema={currentSchema} />}
          {viewMode === 'export' && <ExportValidation schema={currentSchema} />}
          {viewMode === 'analytics' && <AdvancedAnalytics schema={currentSchema} selectedTable={selectedTable?.name} />}
        </div>

        <div className={`p-4 border-t ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-[#141414] bg-[#141414]/5'}`}>
          <div className="flex items-center gap-2 mb-3">
            <span className={`text-[10px] font-bold uppercase ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>Graph Layout</span>
            <div className={`flex ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-md border p-0.5`}>
              <button 
                onClick={() => setDirection('LR')}
                className={`p-1.5 rounded transition-all ${direction === 'LR' ? `${isDarkMode ? 'bg-gray-700 text-white' : 'bg-[#141414] text-white'}` : `${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}`}
              >
                <Maximize2 className="w-3.5 h-3.5 rotate-90" />
              </button>
              <button 
                onClick={() => setDirection('TB')}
                className={`p-1.5 rounded transition-all ${direction === 'TB' ? `${isDarkMode ? 'bg-gray-700 text-white' : 'bg-[#141414] text-white'}` : `${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}`}
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={handleLoadSchema}
              className={`flex-1 ${isDarkMode ? 'bg-blue-700 hover:bg-blue-800' : 'bg-blue-600 hover:bg-blue-700'} text-white py-2 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold active:scale-95 transition-all shadow-lg`}
            >
              <Upload className="w-3.5 h-3.5" />
              Load
            </button>
            <button 
              onClick={handleSaveSchema}
              className={`flex-1 ${isDarkMode ? 'bg-green-700 hover:bg-green-800' : 'bg-green-600 hover:bg-green-700'} text-white py-2 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold active:scale-95 transition-all shadow-lg`}
            >
              <Download className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>
      </aside>

      {/* Main View */}
      <main className={`flex-1 relative ${isDarkMode ? 'bg-[#0f0f0f]' : 'bg-[#fcfcfc]'} transition-colors duration-300`}>
        {/* Decorative Grid Overlay */}
        <div 
          className="absolute inset-0 pointer-events-none opacity-[0.03]" 
          style={{ 
            backgroundImage: `radial-gradient(${isDarkMode ? '#ffffff' : '#141414'} 1px, transparent 1px)`, 
            backgroundSize: '24px 24px' 
          }} 
        />

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          onNodeMouseEnter={(_, node) => setHoveredNode(node.id)}
          onNodeMouseLeave={() => setHoveredNode(null)}
          onNodeClick={(_, node) => handleTableClick(node.id)}
          fitView
          minZoom={0.2}
          maxZoom={1.5}
          className={isDarkMode ? 'bg-[#0f0f0f]' : 'bg-transparent'}
        >
          <Background color={isDarkMode ? '#333333' : '#141414'} gap={20} size={1} />
          <Controls 
            className={`!${isDarkMode ? 'bg-gray-900 border-gray-700' : 'bg-[#151619] border-[#141414]'} !border-gray-700 [&_button]:!${isDarkMode ? 'border-gray-700 bg-gray-800' : 'border-[#141414] bg-transparent'} [&_path]:!${isDarkMode ? 'fill-gray-500' : 'fill-gray-400'}`} 
          />
          <MiniMap 
            nodeColor={() => '#3b82f6'} 
            maskColor={isDarkMode ? 'rgba(15, 15, 15, 0.7)' : 'rgba(228, 227, 224, 0.7)'}
            className={`!${isDarkMode ? 'bg-gray-900 border-gray-700' : 'bg-[#151619] border-[#141414]'}`}
          />
        </ReactFlow>

        {/* Toolbar Overlay */}
        <div className="absolute top-6 right-6 flex items-center gap-2 z-10">
          <div className={`flex ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-[#141414]'} rounded-lg p-1 shadow-xl border`}>
            <button className={`p-2 ${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-white'} transition-colors`}><Search className="w-4 h-4" /></button>
            <div className={`w-[1px] ${isDarkMode ? 'bg-gray-700' : 'bg-gray-800'} my-1 mx-1`}></div>
            <button className={`p-2 ${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-white'} transition-colors`}><Settings2 className="w-4 h-4" /></button>
          </div>
        </div>

        {/* Quick Legend Overlay */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`absolute bottom-6 left-1/2 -translate-x-1/2 ${isDarkMode ? 'bg-gray-900 text-gray-200 border-gray-700' : 'bg-[#141414] text-[#E4E3E0] border-white/5'} px-4 py-2 rounded-full shadow-2xl flex items-center gap-6 text-[10px] font-mono tracking-wider uppercase border z-10`}
        >
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-yellow-500 rounded-full border border-black/50"></div>
            <span>PK (Primary Key)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full border border-black/50"></div>
            <span>FK (Foreign Key)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-[1px] bg-blue-500"></div>
            <span>Relation</span>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
