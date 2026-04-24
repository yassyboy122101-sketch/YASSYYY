import { Schema, Table, Relationship } from '../types';

// SQL Export Service
export const generateCreateTableSQL = (tables: Table[], relationships: Relationship[]): string => {
  let sql = '-- Generated Database Schema\n-- This script creates all tables with relationships\n\n';

  // Add tables
  sql += tables.map(table => {
    const columnDefs = table.columns.map(col => {
      let def = `  ${col.name} ${col.type}`;
      if (col.isPK) def += ' PRIMARY KEY AUTO_INCREMENT';
      if (col.nullable === false) def += ' NOT NULL';
      if (col.defaultValue) def += ` DEFAULT ${col.defaultValue}`;
      return def;
    }).join(',\n');

    return `CREATE TABLE \`${table.name}\` (\n${columnDefs}\n);\n`;
  }).join('\n');

  // Add foreign key constraints
  sql += '\n-- Foreign Key Relationships\n';
  relationships.forEach(rel => {
    sql += `ALTER TABLE \`${rel.fromTable}\` ADD CONSTRAINT fk_${rel.fromTable}_${rel.toTable} FOREIGN KEY (\`${rel.fromColumn}\`) REFERENCES \`${rel.toTable}\`(\`${rel.toColumn}\`);\n`;
  });

  return sql;
};

export const generateInsertStatements = (tables: Table[]): string => {
  return `-- Sample INSERT statements for each table\n${tables.map(table => `-- INSERT INTO \`${table.name}\` (${table.columns.map(c => c.name).join(', ')}) VALUES (...);\n`).join('')}`;
};

// Schema Validation Service
export const validateSchema = (schema: Schema) => {
  const issues: string[] = [];
  const warnings: string[] = [];
  const suggestions: string[] = [];

  // Check for tables without primary keys
  schema.tables.forEach(table => {
    if (!table.columns.some(c => c.isPK)) {
      issues.push(`❌ Table "${table.name}" has no primary key`);
    }
  });

  // Check for orphaned tables (no relationships)
  const referencedTables = new Set([
    ...schema.relationships.map(r => r.fromTable),
    ...schema.relationships.map(r => r.toTable)
  ]);
  
  schema.tables.forEach(table => {
    if (!referencedTables.has(table.name)) {
      warnings.push(`⚠️ Table "${table.name}" has no relationships`);
    }
  });

  // Check for circular relationships
  const findCircles = (from: string, to: string, visited = new Set()): boolean => {
    if (visited.has(to)) return from === to;
    visited.add(to);
    const nextRels = schema.relationships.filter(r => r.fromTable === to);
    return nextRels.some(r => findCircles(from, r.toTable, visited));
  };

  // Check for orphaned foreign keys
  schema.relationships.forEach(rel => {
    const fromTableExists = schema.tables.find(t => t.name === rel.fromTable);
    const toTableExists = schema.tables.find(t => t.name === rel.toTable);
    
    if (!fromTableExists) issues.push(`❌ Foreign key references non-existent table: ${rel.fromTable}`);
    if (!toTableExists) issues.push(`❌ Foreign key references non-existent table: ${rel.toTable}`);

    if (fromTableExists) {
      const colExists = fromTableExists.columns.find(c => c.name === rel.fromColumn);
      if (!colExists) issues.push(`❌ Column ${rel.fromColumn} not found in table ${rel.fromTable}`);
    }

    if (toTableExists) {
      const colExists = toTableExists.columns.find(c => c.name === rel.toColumn);
      if (!colExists) issues.push(`❌ Column ${rel.toColumn} not found in table ${rel.toTable}`);
    }
  });

  // Suggestions
  const totalRels = schema.relationships.length;
  const totalTables = schema.tables.length;
  if (totalRels < totalTables - 1) {
    suggestions.push(`💡 Your schema might be fragmented - only ${totalRels} relationships for ${totalTables} tables`);
  }

  const avgCols = schema.tables.reduce((acc, t) => acc + t.columns.length, 0) / schema.tables.length;
  schema.tables.forEach(table => {
    if (table.columns.length > avgCols * 2) {
      suggestions.push(`💡 Table "${table.name}" has many columns (${table.columns.length}) - consider normalization`);
    }
  });

  return { issues, warnings, suggestions, isValid: issues.length === 0 };
};

// Schema Statistics
export const calculateSchemaStats = (schema: Schema) => {
  const tables = schema.tables.length;
  const columns = schema.tables.reduce((acc, t) => acc + t.columns.length, 0);
  const primaryKeys = schema.tables.reduce((acc, t) => acc + t.columns.filter(c => c.isPK).length, 0);
  const foreignKeys = schema.tables.reduce((acc, t) => acc + t.columns.filter(c => c.isFK).length, 0);
  const relationships = schema.relationships.length;
  const nullable = schema.tables.reduce((acc, t) => acc + t.columns.filter(c => c.nullable !== false).length, 0);
  
  const dataTypes = new Set(schema.tables.flatMap(t => t.columns.map(c => c.type.split('(')[0])));
  const normalizedRatio = relationships / Math.max(tables - 1, 1);

  return {
    tables,
    columns,
    primaryKeys,
    foreignKeys,
    relationships,
    nullable,
    dataTypes: Array.from(dataTypes),
    normalizedRatio: (normalizedRatio * 100).toFixed(1),
    avgColumnsPerTable: (columns / tables).toFixed(1),
  };
};

// Auto Documentation Generator
export const generateMarkdownDocumentation = (schema: Schema): string => {
  let md = `# Database Schema Documentation\n\n`;
  md += `**Generated**: ${new Date().toLocaleString()}\n\n`;

  // Overview
  md += `## Overview\n\n`;
  const stats = calculateSchemaStats(schema);
  md += `- **Tables**: ${stats.tables}\n`;
  md += `- **Total Columns**: ${stats.columns}\n`;
  md += `- **Primary Keys**: ${stats.primaryKeys}\n`;
  md += `- **Foreign Keys**: ${stats.foreignKeys}\n`;
  md += `- **Relationships**: ${stats.relationships}\n`;
  md += `- **Data Types**: ${stats.dataTypes.join(', ')}\n\n`;

  // Entity Relationship Diagram (text-based)
  md += `## Relationships\n\n`;
  schema.relationships.forEach(rel => {
    md += `- \`${rel.fromTable}.${rel.fromColumn}\` → \`${rel.toTable}.${rel.toColumn}\`\n`;
  });
  md += '\n';

  // Tables
  md += `## Tables\n\n`;
  schema.tables.forEach(table => {
    md += `### ${table.name}\n`;
    if (table.tag) md += `**Tag**: \`${table.tag}\`\n\n`;
    
    md += `| Column | Type | PK | FK | Nullable | Default |\n`;
    md += `|--------|------|----|----|----------|----------|\n`;
    
    table.columns.forEach(col => {
      const pk = col.isPK ? '✓' : '';
      const fk = col.isFK ? '✓' : '';
      const nullable = col.nullable !== false ? '✓' : '✗';
      const def = col.defaultValue ? `\`${col.defaultValue}\`` : '';
      md += `| ${col.name} | \`${col.type}\` | ${pk} | ${fk} | ${nullable} | ${def} |\n`;
    });
    md += '\n';
  });

  return md;
};

// Schema Import/Export Service
export const exportSchema = (schema: Schema): string => {
  return JSON.stringify(schema, null, 2);
};

export const importSchema = (jsonString: string): Schema | null => {
  try {
    const parsed = JSON.parse(jsonString);
    if (parsed.tables && parsed.relationships) {
      return parsed;
    }
    return null;
  } catch (e) {
    return null;
  }
};

// Query Builder Helpers
export const generateSelectQuery = (tableName: string, columns: string[] = ['*']): string => {
  return `SELECT ${columns.join(', ')} FROM \`${tableName}\`;`;
};

export const generateJoinQuery = (fromTable: string, toTable: string, onCondition: string): string => {
  return `SELECT * FROM \`${fromTable}\` JOIN \`${toTable}\` ON ${onCondition};`;
};

// Analytics
export const getTableRelationships = (schema: Schema, tableName: string) => {
  const outgoing = schema.relationships.filter(r => r.fromTable === tableName);
  const incoming = schema.relationships.filter(r => r.toTable === tableName);
  return { outgoing, incoming };
};

export const getDataTypeDistribution = (schema: Schema) => {
  const distribution: Record<string, number> = {};
  schema.tables.forEach(table => {
    table.columns.forEach(col => {
      const baseType = col.type.split('(')[0].toUpperCase();
      distribution[baseType] = (distribution[baseType] || 0) + 1;
    });
  });
  return distribution;
};
