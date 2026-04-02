import React, { useMemo, useState } from 'react';
import Papa from 'papaparse';
import {
  Upload,
  Search,
  Droplets,
  Wind,
  BarChart3,
  GitCompare,
  Table2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ScatterChart,
  Scatter,
} from 'recharts';

const HEADER_ALIASES = {
  filter: ['filter', 'filter id', 'sample', 'minta', 'id', 'tipus', 'típus', 'filter_no', 'filter no'],
  diameter: ['diameter', 'átmérő', 'atmero', 'dia', 'd'],
  pd: ['pd', 'pressure drop', 'pdrop', 'ellenallas', 'ellenállás', 'szivasi ellenallas', 'szívási ellenállás'],
  weight: ['weight', 'súly', 'suly', 'mass', 'tomeg', 'tömeg'],
};

function normalizeHeader(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[_.-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function detectColumn(headers, key) {
  const normalized = headers.map((raw) => ({ raw, norm: normalizeHeader(raw) }));
  const aliases = HEADER_ALIASES[key] || [];

  for (const alias of aliases) {
    const exact = normalized.find((item) => item.norm === alias);
    if (exact) return exact.raw;
  }
  for (const alias of aliases) {
    const partial = normalized.find((item) => item.norm.includes(alias));
    if (partial) return partial.raw;
  }
  return headers[0] || '';
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const cleaned = String(value).replace(',', '.').replace(/[^0-9.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function avg(values) {
  const clean = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (!clean.length) return null;
  return clean.reduce((a, b) => a + b, 0) / clean.length;
}

function stdDev(values) {
  const clean = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (clean.length < 2) return null;
  const mean = avg(clean);
  const variance = clean.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (clean.length - 1);
  return Math.sqrt(variance);
}

function fmt(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return value.toFixed(digits);
}

function buildDataset(rows, mapping, state) {
  return rows
    .map((row, idx) => ({
      index: idx + 1,
      filter: row[mapping.filter] ?? `Filter ${idx + 1}`,
      diameter: toNumber(row[mapping.diameter]),
      pd: toNumber(row[mapping.pd]),
      weight: toNumber(row[mapping.weight]),
      state,
    }))
    .filter((item) => item.diameter !== null || item.pd !== null || item.weight !== null);
}

function parseCsv(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: resolve,
      error: reject,
    });
  });
}

function StatsCard({ title, wetValue, dryValue, unit }) {
  const diff = wetValue !== null && dryValue !== null ? dryValue - wetValue : null;
  const pct = wetValue ? (diff / wetValue) * 100 : null;

  return (
    <div className="card stat-card">
      <div className="card-title">{title}</div>
      <div className="stat-row"><span>Nedves</span><strong>{fmt(wetValue)} {unit}</strong></div>
      <div className="stat-row"><span>Száraz</span><strong>{fmt(dryValue)} {unit}</strong></div>
      <div className="stat-row divider"><span>Eltérés</span><strong>{diff === null ? '-' : `${fmt(diff)} ${unit}`}</strong></div>
      <div className="stat-row"><span>Eltérés %</span><strong>{pct === null ? '-' : `${fmt(pct)} %`}</strong></div>
    </div>
  );
}

function ColumnMapping({ title, headers, mapping, onChange }) {
  const fields = [
    ['filter', 'Filter'],
    ['diameter', 'Átmérő'],
    ['pd', 'PD'],
    ['weight', 'Súly'],
  ];

  return (
    <div className="card">
      <div className="card-title">{title}</div>
      <div className="grid two">
        {fields.map(([key, label]) => (
          <label className="field" key={key}>
            <span>{label}</span>
            <select value={mapping[key] || ''} onChange={(e) => onChange(key, e.target.value)}>
              {headers.map((header) => (
                <option key={header} value={header}>{header}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}

function DataTable({ title, data }) {
  return (
    <div className="card">
      <div className="card-title">{title}</div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Filter</th>
              <th>Átmérő</th>
              <th>PD</th>
              <th>Súly</th>
              <th>Állapot</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={`${row.state}-${row.index}`}>
                <td>{row.index}</td>
                <td>{String(row.filter)}</td>
                <td>{row.diameter ?? '-'}</td>
                <td>{row.pd ?? '-'}</td>
                <td>{row.weight ?? '-'}</td>
                <td>{row.state}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon: Icon, children }) {
  return (
    <button className={`tab-btn ${active ? 'active' : ''}`} onClick={onClick}>
      <Icon size={16} /> {children}
    </button>
  );
}

export default function App() {
  const [wetRows, setWetRows] = useState([]);
  const [dryRows, setDryRows] = useState([]);
  const [wetHeaders, setWetHeaders] = useState([]);
  const [dryHeaders, setDryHeaders] = useState([]);
  const [wetName, setWetName] = useState('');
  const [dryName, setDryName] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('charts');
  const [wetMapping, setWetMapping] = useState({ filter: '', diameter: '', pd: '', weight: '' });
  const [dryMapping, setDryMapping] = useState({ filter: '', diameter: '', pd: '', weight: '' });

  async function loadFile(file, type) {
    if (!file) return;
    const parsed = await parseCsv(file);
    const headers = parsed.meta.fields || [];
    const auto = {
      filter: detectColumn(headers, 'filter'),
      diameter: detectColumn(headers, 'diameter'),
      pd: detectColumn(headers, 'pd'),
      weight: detectColumn(headers, 'weight'),
    };

    if (type === 'wet') {
      setWetRows(parsed.data);
      setWetHeaders(headers);
      setWetMapping(auto);
      setWetName(file.name);
    } else {
      setDryRows(parsed.data);
      setDryHeaders(headers);
      setDryMapping(auto);
      setDryName(file.name);
    }
  }

  const wetData = useMemo(() => buildDataset(wetRows, wetMapping, 'Nedves'), [wetRows, wetMapping]);
  const dryData = useMemo(() => buildDataset(dryRows, dryMapping, 'Száraz'), [dryRows, dryMapping]);

  const comparisonData = useMemo(() => {
    const maxLength = Math.max(wetData.length, dryData.length);
    return Array.from({ length: maxLength }).map((_, i) => ({
      index: i + 1,
      filter: wetData[i]?.filter || dryData[i]?.filter || `Filter ${i + 1}`,
      wetDiameter: wetData[i]?.diameter ?? null,
      dryDiameter: dryData[i]?.diameter ?? null,
      wetPd: wetData[i]?.pd ?? null,
      dryPd: dryData[i]?.pd ?? null,
      wetWeight: wetData[i]?.weight ?? null,
      dryWeight: dryData[i]?.weight ?? null,
    }));
  }, [wetData, dryData]);

  const filterSearch = (rows) => {
    if (!search.trim()) return rows;
    return rows.filter((row) => String(row.filter).toLowerCase().includes(search.toLowerCase()));
  };

  return (
    <div className="app-shell">
      <div className="container">
        <div className="hero card">
          <div>
            <div className="badge">Vercel-ready</div>
            <h1>Filter CSV összehasonlító</h1>
            <p>
              CSV-ből beolvassa a filter, átmérő, PD és súly adatokat, diagramon mutatja a trendeket,
              és összehasonlítja a nedves illetve száradás utáni mérést.
            </p>
          </div>
          <label className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Keresés filter azonosítóra"
            />
          </label>
        </div>

        <div className="grid two top-grid">
          <div className="card upload-card">
            <div className="card-title row-title"><Droplets size={18} /> Nedves mérés CSV</div>
            <label className="upload-area">
              <Upload size={30} />
              <strong>CSV feltöltése</strong>
              <span>Nedves mérés fájl</span>
              {wetName && <small>{wetName}</small>}
              <input type="file" accept=".csv,text/csv" hidden onChange={(e) => loadFile(e.target.files?.[0], 'wet')} />
            </label>
          </div>

          <div className="card upload-card">
            <div className="card-title row-title"><Wind size={18} /> Száradás utáni mérés CSV</div>
            <label className="upload-area">
              <Upload size={30} />
              <strong>CSV feltöltése</strong>
              <span>Száraz mérés fájl</span>
              {dryName && <small>{dryName}</small>}
              <input type="file" accept=".csv,text/csv" hidden onChange={(e) => loadFile(e.target.files?.[0], 'dry')} />
            </label>
          </div>
        </div>

        {!!wetHeaders.length && (
          <ColumnMapping
            title="Nedves fájl oszlop-hozzárendelés"
            headers={wetHeaders}
            mapping={wetMapping}
            onChange={(key, value) => setWetMapping((prev) => ({ ...prev, [key]: value }))}
          />
        )}

        {!!dryHeaders.length && (
          <ColumnMapping
            title="Száraz fájl oszlop-hozzárendelés"
            headers={dryHeaders}
            mapping={dryMapping}
            onChange={(key, value) => setDryMapping((prev) => ({ ...prev, [key]: value }))}
          />
        )}

        <div className="grid three">
          <StatsCard title="Átlag átmérő" wetValue={avg(wetData.map((d) => d.diameter))} dryValue={avg(dryData.map((d) => d.diameter))} unit="mm" />
          <StatsCard title="Átlag PD" wetValue={avg(wetData.map((d) => d.pd))} dryValue={avg(dryData.map((d) => d.pd))} unit="" />
          <StatsCard title="Átlag súly" wetValue={avg(wetData.map((d) => d.weight))} dryValue={avg(dryData.map((d) => d.weight))} unit="mg" />
        </div>

        <div className="grid three">
          <StatsCard title="Stdev átmérő" wetValue={stdDev(wetData.map((d) => d.diameter))} dryValue={stdDev(dryData.map((d) => d.diameter))} unit="mm" />
          <StatsCard title="Stdev PD" wetValue={stdDev(wetData.map((d) => d.pd))} dryValue={stdDev(dryData.map((d) => d.pd))} unit="" />
          <StatsCard title="Stdev súly" wetValue={stdDev(wetData.map((d) => d.weight))} dryValue={stdDev(dryData.map((d) => d.weight))} unit="mg" />
        </div>

        <div className="tabs">
          <TabButton active={tab === 'charts'} onClick={() => setTab('charts')} icon={BarChart3}>Diagramok</TabButton>
          <TabButton active={tab === 'compare'} onClick={() => setTab('compare')} icon={GitCompare}>Összehasonlítás</TabButton>
          <TabButton active={tab === 'table'} onClick={() => setTab('table')} icon={Table2}>Táblázat</TabButton>
        </div>

        {tab === 'charts' && (
          <div className="grid two">
            <div className="card chart-card">
              <div className="card-title">PD trend</div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="index" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="wetPd" name="Nedves PD" strokeWidth={2} dot={false} stroke="#2563eb" />
                    <Line type="monotone" dataKey="dryPd" name="Száraz PD" strokeWidth={2} dot={false} stroke="#dc2626" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card chart-card">
              <div className="card-title">Átmérő trend</div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="index" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="wetDiameter" name="Nedves átmérő" strokeWidth={2} dot={false} stroke="#2563eb" />
                    <Line type="monotone" dataKey="dryDiameter" name="Száraz átmérő" strokeWidth={2} dot={false} stroke="#dc2626" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card chart-card">
              <div className="card-title">Súly trend</div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparisonData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="index" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="wetWeight" name="Nedves súly" strokeWidth={2} dot={false} stroke="#2563eb" />
                    <Line type="monotone" dataKey="dryWeight" name="Száraz súly" strokeWidth={2} dot={false} stroke="#dc2626" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card chart-card">
              <div className="card-title">PD vs súly kapcsolat</div>
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="weight" name="Súly" />
                    <YAxis dataKey="pd" name="PD" />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Legend />
                    <Scatter name="Nedves" data={wetData.filter((d) => d.weight !== null && d.pd !== null)} fill="#2563eb" />
                    <Scatter name="Száraz" data={dryData.filter((d) => d.weight !== null && d.pd !== null)} fill="#dc2626" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {tab === 'compare' && (
          <div className="card">
            <div className="card-title">Összehasonlító nézet filterenként</div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Filter</th>
                    <th>Nedves átmérő</th>
                    <th>Száraz átmérő</th>
                    <th>Nedves PD</th>
                    <th>Száraz PD</th>
                    <th>Nedves súly</th>
                    <th>Száraz súly</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonData.map((row) => (
                    <tr key={row.index}>
                      <td>{row.index}</td>
                      <td>{String(row.filter)}</td>
                      <td>{row.wetDiameter ?? '-'}</td>
                      <td>{row.dryDiameter ?? '-'}</td>
                      <td>{row.wetPd ?? '-'}</td>
                      <td>{row.dryPd ?? '-'}</td>
                      <td>{row.wetWeight ?? '-'}</td>
                      <td>{row.dryWeight ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'table' && (
          <div className="grid two">
            <DataTable title="Nedves mérés adatai" data={filterSearch(wetData)} />
            <DataTable title="Száraz mérés adatai" data={filterSearch(dryData)} />
          </div>
        )}

        <div className="card help-card">
          <div className="card-title">Használat</div>
          <div className="grid two">
            <div className="help-item"><strong>1. CSV feltöltés</strong><span>Töltsd fel külön a nedves és a száradás utáni mérési fájlt.</span></div>
            <div className="help-item"><strong>2. Oszlopok beállítása</strong><span>Ha az automatikus felismerés nem pontos, kézzel át tudod állítani az oszlopokat.</span></div>
            <div className="help-item"><strong>3. Diagramok</strong><span>Külön trenddiagram az átmérő, PD és súly adatokhoz.</span></div>
            <div className="help-item"><strong>4. Nedves vs száraz</strong><span>Táblázatban és grafikonon is össze tudod hasonlítani őket.</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
