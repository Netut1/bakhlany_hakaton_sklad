import React, { useState } from "react";
import { getToken } from "../../host/auth";
import "./admin-pages.css";

type Props = { token?: string; apiUrl?: string };

function parseCsv(text: string): Record<string, string>[] {
  const lines: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); if (row.some(x => x.trim())) lines.push(row);
      row = []; cell = "";
    } else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) lines.push(row);
  if (lines.length < 2) return [];
  const headers = lines[0].map(x => x.trim().replace(/^\uFEFF/, ""));
  return lines.slice(1).map(values => Object.fromEntries(headers.map((h, i) => [h, (values[i] || "").trim()])));
}

export default function Upload({ token, apiUrl = "http://127.0.0.1:8080" }: Props) {
  const authToken = token || getToken() || "";
  const [kind, setKind] = useState("products");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<any>(null);

  async function importFile() {
    if (!file) { setError("Выберите CSV-файл."); return; }
    setBusy(true); setError(""); setResult(null);
    try {
      const rows = parseCsv(await file.text());
      if (!rows.length) throw new Error("CSV пустой или не содержит строки данных.");
      const response = await fetch(`${apiUrl}/admin/import`, {
        method: "POST",
        headers: {
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ type: kind, rows }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.ok === false) throw new Error(data.detail || data.error || `HTTP ${response.status}`);
      setResult(data.data || data);
      setFile(null);
      const input = document.getElementById("wms-admin-csv") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка импорта");
    } finally { setBusy(false); }
  }

  return <main className="admin-page">
    <header className="admin-page__header"><div><span className="admin-page__eyebrow">WMS / ADMIN</span><h1>Импорт данных</h1>
      <p>Загрузка каталога товаров, складских ячеек и начальных остатков из CSV.</p></div></header>
    {error && <div className="admin-alert admin-alert--error">{error}</div>}
    <section className="admin-card admin-upload-card">
      <label>Что импортируем?
        <select value={kind} onChange={e => setKind(e.target.value)}>
          <option value="products">Товары</option><option value="locations">Складские ячейки</option><option value="inventory">Остатки</option>
        </select>
      </label>
      <label className="admin-file-drop">CSV-файл
        <input id="wms-admin-csv" type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)}/>
        <span>{file ? file.name : "Нажмите, чтобы выбрать файл CSV"}</span>
      </label>
      <button className="admin-button--primary" onClick={() => void importFile()} disabled={busy || !file}>{busy ? "Импорт…" : "Загрузить данные"}</button>
    </section>
    {result && <section className="admin-card admin-result">
      <h2>Результат импорта</h2>
      <p>Импортировано: <b>{result.imported ?? result.created ?? "—"}</b></p>
      <p>Пропущено: <b>{result.skipped ?? "—"}</b></p>
      {result.errors?.length > 0 && <ul>{result.errors.map((e: any, i: number) => <li key={i}>{typeof e === "string" ? e : JSON.stringify(e)}</li>)}</ul>}
    </section>}
    <aside className="admin-info">
      <b>Структура CSV</b>
      <p><b>Товары:</b> product_id, sku, product_name, barcode, category, unit.</p>
      <p><b>Ячейки:</b> location_id, zone, aisle, rack, level, capacity_units, location_type.</p>
      <p><b>Остатки:</b> product_id, location_id, quantity, lot.</p>
      <p>Сохраните файл в UTF-8. Для импорта остатков товары и ячейки должны быть заранее добавлены в базу.</p>
    </aside>
  </main>;
}
