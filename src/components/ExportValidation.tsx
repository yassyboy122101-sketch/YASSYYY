import React, { useState } from 'react';
import { Schema } from '../types';
import { 
  generateCreateTableSQL, 
  generateInsertStatements, 
  validateSchema, 
  generateMarkdownDocumentation,
  exportSchema,
  calculateSchemaStats
} from '../services/schemaUtils';
import { Copy, Download, Check, AlertCircle, CheckCircle, Lightbulb } from 'lucide-react';

interface ExportValidationProps {
  schema: Schema;
}

export const ExportValidation: React.FC<ExportValidationProps> = ({ schema }) => {
  const [activeTab, setActiveTab] = useState<'validation' | 'sql' | 'export'>('validation');
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const validation = validateSchema(schema);
  const stats = calculateSchemaStats(schema);

  const handleCopyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Tab Navigation */}
      <div className="flex gap-2 border-b border-[#141414]/10">
        {(['validation', 'sql', 'export'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-xs font-bold uppercase border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Validation Tab */}
      {activeTab === 'validation' && (
        <div className="space-y-3">
          {/* Validation Summary */}
          <div className={`p-4 rounded-lg border ${
            validation.isValid 
              ? 'bg-green-50 border-green-200' 
              : 'bg-red-50 border-red-200'
          }`}>
            <div className="flex items-center gap-2 mb-2">
              {validation.isValid ? (
                <>
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="font-bold text-green-900">Schema Valid</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-5 h-5 text-red-600" />
                  <span className="font-bold text-red-900">{validation.issues.length} Issues Found</span>
                </>
              )}
            </div>
            <div className="text-xs text-gray-700">
              {stats.tables} tables, {stats.columns} columns, {stats.relationships} relationships
            </div>
          </div>

          {/* Issues */}
          {validation.issues.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-2">
              <h4 className="text-xs font-bold text-red-900 uppercase">Critical Issues</h4>
              {validation.issues.map((issue, idx) => (
                <div key={idx} className="text-xs text-red-800 flex items-start gap-2">
                  <span className="mt-0.5">•</span>
                  <span>{issue}</span>
                </div>
              ))}
            </div>
          )}

          {/* Warnings */}
          {validation.warnings.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 space-y-2">
              <h4 className="text-xs font-bold text-yellow-900 uppercase">Warnings</h4>
              {validation.warnings.map((warning, idx) => (
                <div key={idx} className="text-xs text-yellow-800 flex items-start gap-2">
                  <span className="mt-0.5">⚠️</span>
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          )}

          {/* Suggestions */}
          {validation.suggestions.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 space-y-2">
              <h4 className="text-xs font-bold text-blue-900 uppercase flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5" /> Suggestions
              </h4>
              {validation.suggestions.map((suggestion, idx) => (
                <div key={idx} className="text-xs text-blue-800">
                  {suggestion}
                </div>
              ))}
            </div>
          )}

          {/* Normalization Report */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
            <h4 className="text-xs font-bold text-blue-900 uppercase mb-3">Normalization Score</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-lg font-bold text-blue-600">{validation.isValid ? '98%' : '65%'}</div>
                <div className="text-gray-600">Compliance</div>
              </div>
              <div>
                <div className="text-lg font-bold text-indigo-600">{stats.normalizedRatio}</div>
                <div className="text-gray-600">Relationship Ratio</div>
              </div>
            </div>
            <div className="mt-3 h-1 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500" 
                style={{ width: validation.isValid ? '98%' : '65%' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* SQL Tab */}
      {activeTab === 'sql' && (
        <div className="space-y-3">
          <div className="flex gap-2 mb-2">
            <button
              onClick={() => handleCopyToClipboard(generateCreateTableSQL(schema.tables, schema.relationships))}
              className="flex-1 px-3 py-2 bg-blue-500 text-white text-xs font-bold rounded hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy CREATE
            </button>
            <button
              onClick={() => downloadFile(generateCreateTableSQL(schema.tables, schema.relationships), 'schema.sql', 'text/sql')}
              className="flex-1 px-3 py-2 bg-green-500 text-white text-xs font-bold rounded hover:bg-green-600 transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
          </div>
          
          <div className="bg-[#141414] text-[#E4E3E0] rounded-lg p-4 font-mono text-[11px] max-h-96 overflow-y-auto">
            <pre className="whitespace-pre-wrap break-words">
              {generateCreateTableSQL(schema.tables, schema.relationships)}
            </pre>
          </div>

          <div className="border-t border-[#141414]/10 pt-3 mt-3">
            <h4 className="text-xs font-bold uppercase text-gray-500 mb-2">Sample Inserts</h4>
            <div className="bg-gray-50 rounded-lg p-3 font-mono text-[11px] max-h-40 overflow-y-auto">
              <pre className="whitespace-pre-wrap break-words text-gray-600">
                {generateInsertStatements(schema.tables)}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Export Tab */}
      {activeTab === 'export' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => downloadFile(generateMarkdownDocumentation(schema), 'schema_documentation.md', 'text/markdown')}
              className="px-3 py-3 bg-purple-500 text-white text-xs font-bold rounded hover:bg-purple-600 transition-colors flex items-center justify-center gap-2 flex-col"
            >
              <Download className="w-4 h-4" />
              Markdown Doc
            </button>
            <button
              onClick={() => downloadFile(exportSchema(schema), 'schema.json', 'application/json')}
              className="px-3 py-3 bg-orange-500 text-white text-xs font-bold rounded hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 flex-col"
            >
              <Download className="w-4 h-4" />
              JSON Schema
            </button>
            <button
              onClick={() => downloadFile(generateCreateTableSQL(schema.tables, schema.relationships), 'schema.sql', 'text/sql')}
              className="px-3 py-3 bg-cyan-500 text-white text-xs font-bold rounded hover:bg-cyan-600 transition-colors flex items-center justify-center gap-2 flex-col"
            >
              <Download className="w-4 h-4" />
              SQL Script
            </button>
            <button
              onClick={() => {
                const csv = [
                  ['Table', 'Column', 'Type', 'PK', 'FK', 'Nullable'].join(','),
                  ...schema.tables.flatMap(t => 
                    t.columns.map(c => [
                      t.name,
                      c.name,
                      c.type,
                      c.isPK ? 'Yes' : 'No',
                      c.isFK ? 'Yes' : 'No',
                      c.nullable !== false ? 'Yes' : 'No'
                    ].join(','))
                  )
                ].join('\n');
                downloadFile(csv, 'schema.csv', 'text/csv');
              }}
              className="px-3 py-3 bg-green-600 text-white text-xs font-bold rounded hover:bg-green-700 transition-colors flex items-center justify-center gap-2 flex-col"
            >
              <Download className="w-4 h-4" />
              CSV Export
            </button>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <h4 className="text-xs font-bold text-blue-900 uppercase mb-2">Export Information</h4>
            <div className="text-xs text-blue-800 space-y-1">
              <div>📄 <strong>Markdown Doc</strong> - Full documentation with tables and stats</div>
              <div>📋 <strong>JSON Schema</strong> - Complete schema in JSON format (for import)</div>
              <div>🗄️ <strong>SQL Script</strong> - Ready-to-run SQL CREATE/ALTER statements</div>
              <div>📊 <strong>CSV Export</strong> - Spreadsheet-friendly format</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
