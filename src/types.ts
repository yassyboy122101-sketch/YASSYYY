export interface Column {
  name: string;
  type: string;
  isPK?: boolean;
  isFK?: boolean;
  nullable?: boolean;
  defaultValue?: string;
}

export interface Table {
  name: string;
  columns: Column[];
  tag?: 'Core' | 'Auth' | 'Metadata';
}

export interface Relationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export interface Schema {
  tables: Table[];
  relationships: Relationship[];
}
