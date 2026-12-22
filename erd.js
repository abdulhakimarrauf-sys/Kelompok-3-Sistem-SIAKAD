/**
 * Interactive SVG Relational ERD Renderer — 14 Tabel & 19 Relasi (termasuk Exclusive ARC)
 * SIAKAD Universitas Lampung (Kelompok 3 PSTI C)
 */

(function (global) {
  'use strict';

  const TABLE_LAYOUT = {
    jadwal_kuliah:     { x: 30,   y: 30,  w: 235 },
    kelas_perkuliahan: { x: 375,  y: 30,  w: 250 },
    semester:          { x: 755,  y: 30,  w: 235 },
    skala_nilai:       { x: 1055, y: 30,  w: 235 },

    ruangan:           { x: 30,   y: 235, w: 235 },
    mata_kuliah:       { x: 375,  y: 250, w: 250 },
    detail_krs:        { x: 1055, y: 245, w: 235 },

    gedung:            { x: 30,   y: 420, w: 235 },
    dosen:             { x: 375,  y: 475, w: 250 },
    krs:               { x: 755,  y: 325, w: 245 },

    program_studi:     { x: 30,   y: 590, w: 235 },
    fakultas:          { x: 30,   y: 775, w: 235 },
    mahasiswa:         { x: 375,  y: 705, w: 255 },
    log_aktivitas:     { x: 760,  y: 625, w: 270 }
  };

  const ROW_H = 19;
  const HEADER_H = 30;
  const PAD_BOTTOM = 10;

  function getTableHeight(tableName) {
    const meta = global.SIAKAD.SCHEMA_META[tableName];
    return HEADER_H + meta.columns.length * ROW_H + PAD_BOTTOM;
  }

  function getBoxRect(tableName) {
    const pos = TABLE_LAYOUT[tableName];
    const h = getTableHeight(tableName);
    return { x: pos.x, y: pos.y, w: pos.w, h, cx: pos.x + pos.w / 2, cy: pos.y + h / 2 };
  }

  function edgeAnchor(fromRect, toRect) {
    const dx = toRect.cx - fromRect.cx;
    const dy = toRect.cy - fromRect.cy;
    let x1, y1, x2, y2;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx >= 0) {
        x1 = fromRect.x + fromRect.w;
        y1 = fromRect.cy;
        x2 = toRect.x;
        y2 = toRect.cy;
      } else {
        x1 = fromRect.x;
        y1 = fromRect.cy;
        x2 = toRect.x + toRect.w;
        y2 = toRect.cy;
      }
    } else {
      if (dy >= 0) {
        x1 = fromRect.cx;
        y1 = fromRect.y + fromRect.h;
        x2 = toRect.cx;
        y2 = toRect.y;
      } else {
        x1 = fromRect.cx;
        y1 = fromRect.y;
        x2 = toRect.cx;
        y2 = toRect.y + toRect.h;
      }
    }
    return { x1, y1, x2, y2 };
  }

  function buildSmoothPath(a, offsetIdx) {
    const { x1, y1, x2, y2 } = a;
    const spread = (offsetIdx % 2 === 0 ? 1 : -1) * Math.floor((offsetIdx + 1) / 2) * 14;
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    if (dx > dy) {
      const mx = (x1 + x2) / 2 + spread;
      return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
    } else {
      const my = (y1 + y2) / 2 + spread;
      return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
    }
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderERD(containerEl, inspectorEl, state) {
    const { SCHEMA_META, RELATIONS_META, db } = global.SIAKAD;
    const selected = state.selectedTable || 'krs';
    const zoom = state.zoom || 0.85;

    const canvasW = 1330;
    const canvasH = 985;

    // Group edges between same pair so curves don't overlap
    const pairCount = {};
    const edgePaths = RELATIONS_META.map((rel) => {
      const key = [rel.from, rel.to].sort().join('|');
      pairCount[key] = (pairCount[key] || 0) + 1;
      const idx = pairCount[key] - 1;
      const rFrom = getBoxRect(rel.from);
      const rTo = getBoxRect(rel.to);
      const anchor = edgeAnchor(rFrom, rTo);
      const d = buildSmoothPath(anchor, idx);
      const isConnected = rel.from === selected || rel.to === selected;
      const stroke = rel.arc
        ? '#f59e0b'
        : isConnected
          ? '#38bdf8'
          : '#475569';
      const strokeWidth = isConnected ? 2.4 : 1.3;
      const opacity = isConnected ? 1 : 0.42;
      const dash = rel.arc ? 'stroke-dasharray="6 4"' : '';
      const marker = rel.arc
        ? 'url(#arrow-arc)'
        : isConnected
          ? 'url(#arrow-active)'
          : 'url(#arrow-muted)';

      const mx = (anchor.x1 + anchor.x2) / 2;
      const my = (anchor.y1 + anchor.y2) / 2;

      return `
        <g class="erd-edge" opacity="${opacity}">
          <path d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" ${dash} marker-end="${marker}" />
          ${isConnected ? `
            <rect x="${mx - 38}" y="${my - 9}" width="76" height="17" rx="4" fill="#0f172a" stroke="${stroke}" stroke-width="0.9"></rect>
            <text x="${mx}" y="${my + 3}" text-anchor="middle" fill="#f8fafc" font-size="9.5" font-family="JetBrains Mono, monospace">${esc(rel.fk)}</text>
          ` : ''}
        </g>
      `;
    }).join('');

    // Draw ARC XOR visual indicator near log_aktivitas
    const logRect = getBoxRect('log_aktivitas');
    const arcIndicator = `
      <g>
        <path d="M ${logRect.x - 28} ${logRect.y + 42} Q ${logRect.x - 42} ${logRect.y + 82}, ${logRect.x - 28} ${logRect.y + 122}" fill="none" stroke="#f59e0b" stroke-width="2.2" />
        <rect x="${logRect.x - 102}" y="${logRect.y + 72}" width="64" height="18" rx="9" fill="#78350f" stroke="#f59e0b" stroke-width="1" />
        <text x="${logRect.x - 70}" y="${logRect.y + 84}" text-anchor="middle" fill="#fef3c7" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">ARC XOR</text>
      </g>
    `;

    // Build table SVG cards
    const tableCards = Object.keys(TABLE_LAYOUT).map((tName) => {
      const meta = SCHEMA_META[tName];
      const rect = getBoxRect(tName);
      const rowCount = db.getAll(tName).length;
      const isSelected = tName === selected;
      const isNeighbor = RELATIONS_META.some(
        (r) => (r.from === selected && r.to === tName) || (r.to === selected && r.from === tName)
      );

      const headerFill = isSelected
        ? '#1d4ed8'
        : tName === 'log_aktivitas'
          ? '#92400e'
          : isNeighbor
            ? '#0f4c81'
            : '#1e293b';

      const borderStroke = isSelected
        ? '#60a5fa'
        : isNeighbor
          ? '#38bdf8'
          : '#334155';

      const colsSvg = meta.columns.map((col, i) => {
        const y = rect.y + HEADER_H + 14 + i * ROW_H;
        const badgeColor = col.pk
          ? '#fbbf24'
          : col.arc
            ? '#f87171'
            : col.fk
              ? '#60a5fa'
              : col.uk
                ? '#c084fc'
                : '#64748b';
        const badgeText = col.pk ? 'PK' : col.arc ? 'ARC' : col.fk ? 'FK' : col.uk ? 'UK' : '•';
        return `
          <text x="${rect.x + 10}" y="${y}" fill="${badgeColor}" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">${badgeText}</text>
          <text x="${rect.x + 36}" y="${y}" fill="#e2e8f0" font-size="10.5" font-family="JetBrains Mono, monospace">${esc(col.name)}</text>
          <text x="${rect.x + rect.w - 8}" y="${y}" text-anchor="end" fill="#94a3b8" font-size="9.2" font-family="JetBrains Mono, monospace">${esc(col.type)}</text>
        `;
      }).join('');

      return `
        <g class="erd-node" data-table="${tName}" style="cursor:pointer;">
          <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="8" fill="#111c2e" stroke="${borderStroke}" stroke-width="${isSelected ? 2.4 : 1.2}" />
          <path d="M ${rect.x} ${rect.y + 8} Q ${rect.x} ${rect.y} ${rect.x + 8} ${rect.y} L ${rect.x + rect.w - 8} ${rect.y} Q ${rect.x + rect.w} ${rect.y} ${rect.x + rect.w} ${rect.y + 8} L ${rect.x + rect.w} ${rect.y + HEADER_H} L ${rect.x} ${rect.y + HEADER_H} Z" fill="${headerFill}" />
          <text x="${rect.x + 10}" y="${rect.y + 19}" fill="#ffffff" font-size="11.5" font-weight="700" font-family="Plus Jakarta Sans, Segoe UI, sans-serif">${esc(tName.toUpperCase())}</text>
          <rect x="${rect.x + rect.w - 58}" y="${rect.y + 6}" width="50" height="17" rx="8" fill="rgba(15,23,42,0.5)" />
          <text x="${rect.x + rect.w - 33}" y="${rect.y + 18}" text-anchor="middle" fill="#cbd5e1" font-size="9.5" font-family="JetBrains Mono, monospace">${meta.alias} · ${rowCount}</text>
          ${colsSvg}
        </g>
      `;
    }).join('');

    containerEl.innerHTML = `
      <svg width="${Math.round(canvasW * zoom)}" height="${Math.round(canvasH * zoom)}" viewBox="0 0 ${canvasW} ${canvasH}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="arrow-muted" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
          </marker>
          <marker id="arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
          <marker id="arrow-arc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
          </marker>
        </defs>
        ${edgePaths}
        ${arcIndicator}
        ${tableCards}
      </svg>
    `;

    // Bind click on SVG table nodes
    containerEl.querySelectorAll('.erd-node').forEach((node) => {
      node.addEventListener('click', () => {
        state.selectedTable = node.getAttribute('data-table');
        renderERD(containerEl, inspectorEl, state);
      });
    });

    // Render Inspector panel
    if (inspectorEl) {
      const meta = SCHEMA_META[selected];
      const rows = db.getAll(selected);
      const related = RELATIONS_META.filter((r) => r.from === selected || r.to === selected);

      inspectorEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <span class="badge badge-info">${meta.alias}</span>
          <span class="code-pill">${rows.length} baris</span>
        </div>
        <h3 style="margin:0 0 4px;font-size:16px;">${meta.name.toUpperCase()}</h3>
        <p style="margin:0 0 14px;font-size:12.2px;color:var(--ink-secondary);">${meta.description}</p>

        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px;">Struktur Kolom (${meta.columns.length})</div>
        <div style="display:flex;flex-direction:column;gap:5px;margin-bottom:14px;">
          ${meta.columns.map((c) => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:6px;font-size:11.8px;">
              <div style="display:flex;align-items:center;gap:5px;">
                ${c.pk ? '<span class="key-tag pk">PK</span>' : ''}
                ${c.fk ? '<span class="key-tag fk">FK</span>' : ''}
                ${c.uk ? '<span class="key-tag uk">UK</span>' : ''}
                ${c.arc ? '<span class="key-tag arc">ARC</span>' : ''}
                <strong style="font-family:var(--font-mono);">${c.name}</strong>
              </div>
              <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--ink-muted);">${c.type}${c.nullable ? '' : ' *'}</span>
            </div>
          `).join('')}
        </div>

        ${meta.uniques.length ? `
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px;">Unique Constraints</div>
          <div style="margin-bottom:14px;display:flex;flex-direction:column;gap:5px;">
            ${meta.uniques.map((u) => `
              <div class="code-pill" style="font-size:11px;">${u.name.toUpperCase()} (${u.columns.join(', ')})</div>
            `).join('')}
          </div>
        ` : ''}

        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px;">Relasi Terhubung (${related.length})</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${related.map((r) => `
            <div style="padding:7px 9px;border:1px solid ${r.arc ? 'var(--warning-border)' : 'var(--border)'};background:${r.arc ? 'var(--warning-bg)' : '#fff'};border-radius:6px;font-size:11.8px;">
              <div style="font-weight:700;color:var(--ink);">#${r.no} ${r.from.toUpperCase()} → ${r.to.toUpperCase()}</div>
              <div style="color:var(--ink-secondary);font-size:11px;">${r.label} · <code>${r.fk}</code> · <strong>${r.card}</strong></div>
            </div>
          `).join('')}
        </div>
      `;
    }
  }

  global.SIAKAD_ERD = { renderERD };
})(window);
