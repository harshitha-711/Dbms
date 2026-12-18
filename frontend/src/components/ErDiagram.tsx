import React, { useState } from 'react';

interface TableNode {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  cols: Array<{ name: string; type: string; key?: 'PK' | 'FK' }>;
}

const TABLES: TableNode[] = [
  {
    id: 'categories',
    label: 'CATEGORIES',
    x: 20,
    y: 22,
    w: 205,
    cols: [
      { name: 'category_id', type: 'INT', key: 'PK' },
      { name: 'category_name', type: 'VARCHAR' },
      { name: 'description', type: 'VARCHAR' },
    ],
  },
  {
    id: 'dining_tables',
    label: 'DINING_TABLES',
    x: 265,
    y: 22,
    w: 205,
    cols: [
      { name: 'table_id', type: 'INT', key: 'PK' },
      { name: 'table_number', type: 'INT' },
      { name: 'capacity', type: 'INT' },
      { name: 'table_status', type: 'ENUM' },
    ],
  },
  {
    id: 'customers',
    label: 'CUSTOMERS',
    x: 515,
    y: 22,
    w: 215,
    cols: [
      { name: 'customer_id', type: 'INT', key: 'PK' },
      { name: 'customer_name', type: 'VARCHAR' },
      { name: 'phone / email', type: 'VARCHAR' },
      { name: 'registered_on', type: 'DATE' },
    ],
  },
  {
    id: 'employees',
    label: 'EMPLOYEES',
    x: 775,
    y: 22,
    w: 210,
    cols: [
      { name: 'employee_id', type: 'INT', key: 'PK' },
      { name: 'employee_name', type: 'VARCHAR' },
      { name: 'role / phone', type: 'VARCHAR' },
      { name: 'salary', type: 'DECIMAL' },
    ],
  },
  {
    id: 'food_items',
    label: 'FOOD_ITEMS',
    x: 20,
    y: 210,
    w: 205,
    cols: [
      { name: 'food_id', type: 'INT', key: 'PK' },
      { name: 'category_id', type: 'INT', key: 'FK' },
      { name: 'food_name', type: 'VARCHAR' },
      { name: 'price', type: 'DECIMAL' },
      { name: 'availability', type: 'BOOLEAN' },
    ],
  },
  {
    id: 'reservations',
    label: 'RESERVATIONS',
    x: 265,
    y: 210,
    w: 215,
    cols: [
      { name: 'reservation_id', type: 'INT', key: 'PK' },
      { name: 'customer_id', type: 'INT', key: 'FK' },
      { name: 'table_id', type: 'INT', key: 'FK' },
      { name: 'reservation_date', type: 'DATE' },
      { name: 'reservation_time', type: 'TIME' },
      { name: 'guests / status', type: 'INT/ENUM' },
    ],
  },
  {
    id: 'orders',
    label: 'ORDERS',
    x: 525,
    y: 210,
    w: 225,
    cols: [
      { name: 'order_id', type: 'INT', key: 'PK' },
      { name: 'customer_id', type: 'INT', key: 'FK' },
      { name: 'employee_id', type: 'INT (opt)', key: 'FK' },
      { name: 'table_id', type: 'INT (opt)', key: 'FK' },
      { name: 'order_date', type: 'DATETIME' },
      { name: 'order_type / status', type: 'ENUM' },
      { name: 'total_amount', type: 'DECIMAL' },
    ],
  },
  {
    id: 'order_items',
    label: 'ORDER_ITEMS',
    x: 220,
    y: 445,
    w: 225,
    cols: [
      { name: 'order_item_id', type: 'INT', key: 'PK' },
      { name: 'order_id', type: 'INT', key: 'FK' },
      { name: 'food_id', type: 'INT', key: 'FK' },
      { name: 'quantity', type: 'INT' },
      { name: 'unit_price', type: 'DECIMAL' },
    ],
  },
  {
    id: 'payments',
    label: 'PAYMENTS',
    x: 535,
    y: 445,
    w: 225,
    cols: [
      { name: 'payment_id', type: 'INT', key: 'PK' },
      { name: 'order_id', type: 'INT', key: 'FK' },
      { name: 'payment_date', type: 'DATETIME' },
      { name: 'payment_method', type: 'ENUM' },
      { name: 'amount / status', type: 'DEC/ENUM' },
    ],
  },
];

const RELATIONS = [
  { from: 'categories', to: 'food_items', label: '1 : M', lx: 122, ly: 173, path: 'M 122 126 L 122 210' },
  { from: 'dining_tables', to: 'reservations', label: '1 : M', lx: 367, ly: 173, path: 'M 367 148 L 367 210' },
  { from: 'customers', to: 'reservations', label: '1 : M', lx: 475, ly: 182, path: 'M 555 148 L 555 182 L 420 182 L 420 210' },
  { from: 'customers', to: 'orders', label: '1 : M', lx: 635, ly: 178, path: 'M 635 148 L 635 210' },
  { from: 'employees', to: 'orders', label: '1 : M (opt)', lx: 825, ly: 245, path: 'M 880 148 L 880 245 L 750 245', dashed: true },
  { from: 'dining_tables', to: 'orders', label: '1 : M (opt)', lx: 500, ly: 280, path: 'M 470 85 L 498 85 L 498 280 L 525 280', dashed: true },
  { from: 'food_items', to: 'order_items', label: '1 : M', lx: 162, ly: 505, path: 'M 122 358 L 122 505 L 220 505' },
  { from: 'orders', to: 'order_items', label: '1 : M', lx: 445, ly: 424, path: 'M 565 402 L 565 424 L 332 424 L 332 445' },
  { from: 'orders', to: 'payments', label: '1 : M', lx: 650, ly: 424, path: 'M 650 402 L 650 445' },
];

export const ErDiagram: React.FC = () => {
  const [activeTable, setActiveTable] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#695F53]">
        <span>
          All 9 normalized entities &amp; cardinalities. Click any table to highlight its foreign-key links.
        </span>
        <div className="flex items-center gap-3 font-mono-num text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-[#A63F20] text-white font-semibold">PK</span> Primary Key
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-[#275E3F] text-white font-semibold">FK</span> Foreign Key
          </span>
          <span className="text-[#847A6C]">Dashed = Optional FK</span>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#DFD5C2] rounded-xl bg-[#FAF7F0] p-3">
        <svg viewBox="0 0 1010 610" className="w-full min-w-[840px] h-auto select-none">
          <defs>
            <marker
              id="arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#A63F20" />
            </marker>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#9E9281" />
            </marker>
          </defs>

          {RELATIONS.map((rel) => {
            const isHighlighted = activeTable === rel.from || activeTable === rel.to;
            const badgeW = rel.label.length > 6 ? 68 : 42;
            return (
              <g key={`${rel.from}-${rel.to}`}>
                <path
                  d={rel.path}
                  fill="none"
                  stroke={isHighlighted ? '#A63F20' : '#A99D8C'}
                  strokeWidth={isHighlighted ? 2.4 : 1.4}
                  strokeDasharray={rel.dashed ? '5 4' : undefined}
                  markerEnd={isHighlighted ? 'url(#arrow-active)' : 'url(#arrow-muted)'}
                />
                <g transform={`translate(${rel.lx - badgeW / 2}, ${rel.ly - 9})`}>
                  <rect
                    width={badgeW}
                    height="18"
                    rx="4"
                    fill={isHighlighted ? '#A63F20' : '#EEE6D7'}
                    stroke={isHighlighted ? '#A63F20' : '#D5C9B4'}
                  />
                  <text
                    x={badgeW / 2}
                    y="12.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    fill={isHighlighted ? '#FCFBF7' : '#4E463D'}
                  >
                    {rel.label}
                  </text>
                </g>
              </g>
            );
          })}

          {TABLES.map((t) => {
            const rowH = 22;
            const headerH = 28;
            const boxH = headerH + t.cols.length * rowH + 8;
            const isSelected = activeTable === t.id;
            const isConnected =
              activeTable &&
              RELATIONS.some(
                (r) =>
                  (r.from === activeTable && r.to === t.id) ||
                  (r.to === activeTable && r.from === t.id)
              );

            return (
              <g
                key={t.id}
                transform={`translate(${t.x}, ${t.y})`}
                onClick={() => setActiveTable(isSelected ? null : t.id)}
                className="cursor-pointer"
              >
                <rect
                  width={t.w}
                  height={boxH}
                  rx="8"
                  fill="#FCFAF5"
                  stroke={isSelected ? '#A63F20' : isConnected ? '#275E3F' : '#CFC3AE'}
                  strokeWidth={isSelected || isConnected ? 2.2 : 1.2}
                />
                <path
                  d={`M 0 8 Q 0 0 8 0 L ${t.w - 8} 0 Q ${t.w} 0 ${t.w} 8 L ${t.w} ${headerH} L 0 ${headerH} Z`}
                  fill={isSelected ? '#A63F20' : '#1C1814'}
                />
                <text
                  x="11"
                  y="18.5"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#FCFBF7"
                >
                  {t.label}
                </text>

                {t.cols.map((col, idx) => {
                  const cy = headerH + 17 + idx * rowH;
                  return (
                    <g key={col.name}>
                      {col.key && (
                        <g transform={`translate(9, ${cy - 10})`}>
                          <rect
                            width="21"
                            height="13.5"
                            rx="3"
                            fill={col.key === 'PK' ? '#A63F20' : '#275E3F'}
                          />
                          <text
                            x="10.5"
                            y="9.8"
                            textAnchor="middle"
                            fontSize="8"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                            fill="#FFFFFF"
                          >
                            {col.key}
                          </text>
                        </g>
                      )}
                      <text
                        x={col.key ? 35 : 10}
                        y={cy}
                        fontSize="10.5"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#1C1814"
                      >
                        {col.name}
                      </text>
                      <text
                        x={t.w - 9}
                        y={cy}
                        textAnchor="end"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#847A6C"
                      >
                        {col.type}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
