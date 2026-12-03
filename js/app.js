    // ==================== CONSTANTES E ESTADO ====================
    const STORAGE_KEY = 'bpm7_araguari_servico_v2';

    // Ativação do Fiscal/Oficial: sem banco de dados — o fiscal cola as
    // ativações das localidades e o site filtra as informações.
    const FISCAL_CIAS = [
      { key: '1ªCIA / PORTO-GRANDE', label: '1ª CIA/PORTO GRANDE', aliases: [] },
      { key: '2ªCIA / PEDRA BRANCA', label: '2ª CIA/PEDRA BRANCA', aliases: ['2ªCIA-PBA/SNV', '2ªCIA / PBA/SNV'] },
      { key: '3ªCIA / FERREIRA GOMES', label: '3ª CIA/FERREIRA GOMES', aliases: [] },
      { key: '4ªCIA / TARTARUGALZINHO', label: '4ª CIA/TARTARUGALZINHO', aliases: ['4ªCIA/TARTARUGUALZINHO'] },
      { key: '4ªCIA / AMAPÁ', label: '4ª CIA/AMAPÁ', aliases: [] }
    ];

    // Dados do fiscal/oficial (patente, nome, telefone e sobreaviso) ficam
    // salvos no navegador do aparelho do fiscal.
    const FISCAL_OFFICERS_KEY = 'bpm7_fiscal_oficiais_v1';
    const FISCAL_PASTE_KEY = 'bpm7_fiscal_cola_v1';

    function getFiscalOfficers() {
      try {
        return JSON.parse(localStorage.getItem(FISCAL_OFFICERS_KEY) || '{}');
      } catch (e) {
        return {};
      }
    }

    function setFiscalOfficers(data) {
      try {
        localStorage.setItem(FISCAL_OFFICERS_KEY, JSON.stringify(data));
      } catch (e) {
        // Ignora indisponibilidade de storage
      }
    }

    const TELEFONES_POR_CIA = {
      '1ªCIA / PORTO-GRANDE': ['☎️3234 1190', '📱96 98806 9150'],
      '2ªCIA / PEDRA BRANCA': ['📱98811-4310', '📱98403-6870'],
      '3ªCIA / FERREIRA GOMES': ['📱99101-2238'],
      '4ªCIA / TARTARUGALZINHO': ['📱9698806-1214'],
      '4ªCIA / AMAPÁ': ['📱9698808-4630']
    };

    const DIAS_SEMANA = [
      'Domingo',
      'Segunda - Feira',
      'Terça - Feira',
      'Quarta - Feira',
      'Quinta - Feira',
      'Sexta - Feira',
      'Sábado'
    ];

    const RANKS = ['CEL', 'TC', 'MAJ', 'CAP', 'TEN', 'ST', 'SGT', 'CB', 'SD'];
    const ROLES = ['CMT', 'MOT', 'PAT', 'PERM', 'ARM'];

    // Funções de um integrante (pode ter mais de uma). Compatível com dados
    // antigos salvos, que tinham só `role` (uma função).
    function memberRoles(m) {
      if (Array.isArray(m.roles) && m.roles.length) return m.roles;
      if (m.role) return [m.role];
      return ['CMT'];
    }

    let currentMode = 'home'; // 'home' | 'ativar' | 'desativar'
    let teamMembers = [
      { id: Date.now() + 1, role: 'CMT', roles: ['CMT'], rank: 'CB', name: 'CAIO', phone: '96991630544' }
    ];

    let vehicles = [
      { id: Date.now() + 2, vtr: '5625', kmInicial: '48.915', kmFinal: '', abastecimento: 'Não houve', fuelLevel: null }
    ];

    // Relatório da desativação: ocorrências (com/sem BO) e abordagens.
    let occComBO = { has: false, items: [{ id: Date.now() + 3, numero: '', descricao: '' }] };
    let occSemBO = { has: false, items: [{ id: Date.now() + 4, numero: '', descricao: '' }] };
    let abordagens = { quatroRodas: '00', duasRodas: '00', pe: '00' };

    // ==================== NAVEGAÇÃO ====================
    // Navegação por páginas: / (início), /ativar/ e /desativar/.
    // Os botões são links (<a href>) no HTML; não há mais troca por hash.

    function applyModeUI(mode) {
      const pageTitle = document.getElementById('form-page-title');
      const pageSubtitle = document.getElementById('form-page-subtitle');
      const badge = document.getElementById('mode-badge');
      const fixedServiceTitle = document.getElementById('fixed-service-title');
      const obsWrapper = document.getElementById('obs-wrapper');

      if (mode === 'ativar') {
        pageTitle.textContent = 'ATIVAÇÃO DO SERVIÇO - 24H';
        pageSubtitle.textContent = 'Preencha os dados para ativar o serviço do dia.';
        badge.textContent = '🚨';
        badge.className = 'w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
        fixedServiceTitle.textContent = 'ATIVAÇÃO DO SERVIÇO - 24H';
        if (obsWrapper) obsWrapper.classList.add('hidden');
      } else {
        pageTitle.textContent = 'DESATIVAÇÃO DO SERVIÇO - 24H';
        pageSubtitle.textContent = 'Informe o KM final e encerre o serviço do dia.';
        badge.textContent = '🏁';
        badge.className = 'w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30';
        fixedServiceTitle.textContent = 'DESATIVAÇÃO DO SERVIÇO - 24H';
        if (obsWrapper) obsWrapper.classList.remove('hidden');
      }

      handleCiaChange();
      renderVehicles();
      renderOcorrencias();
      renderAbordagens();
      renderTeamList();
      updatePreview();
    }

    // ==================== FORMATAÇÃO DE DATA E NÚMEROS ====================
    function getTodayISO() {
      const now = new Date();
      const offset = now.getTimezoneOffset();
      const local = new Date(now.getTime() - offset * 60000);
      return local.toISOString().split('T')[0];
    }

    function formatDatePtBr(isoDate) {
      if (!isoDate) return '02/12/2026 (Quarta - Feira )';
      const parts = isoDate.split('-').map(Number);
      if (parts.length !== 3) return '02/12/2026 (Quarta - Feira )';
      const [year, month, day] = parts;
      const dateObj = new Date(year, month - 1, day);
      const weekDay = DIAS_SEMANA[dateObj.getDay()] || '';
      const dd = String(day).padStart(2, '0');
      const mm = String(month).padStart(2, '0');
      return `${dd}/${mm}/${year} (${weekDay} )`;
    }

    function formatKmValue(value) {
      let digits = String(value || '').replace(/\D/g, '');
      if (digits.length > 3) {
        digits = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      }
      return digits;
    }

    function parseKmNumber(kmStr) {
      if (!kmStr) return 0;
      return parseInt(kmStr.replace(/\D/g, ''), 10) || 0;
    }

    // ==================== VIATURAS DINÂMICAS ====================
    function addVehicle() {
      vehicles.push({ id: Date.now() + Math.random(), vtr: '', kmInicial: '', kmFinal: '', abastecimento: 'Não houve', fuelLevel: null });
      renderVehicles();
      updatePreview();
    }

    function removeVehicle(id) {
      if (vehicles.length <= 1) {
        showToast('Mantenha ao menos 1 viatura.', '⚠️');
        return;
      }
      vehicles = vehicles.filter(v => v.id !== id);
      renderVehicles();
      updatePreview();
    }

    function updateVehicleVtr(id, inputEl) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      const clean = inputEl.value.replace(/\D/g, '');
      inputEl.value = clean;
      vehicle.vtr = clean;
      updatePreview();
    }

    function updateVehicleKm(id, field, inputEl) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      const formatted = formatKmValue(inputEl.value);
      inputEl.value = formatted;
      vehicle[field] = formatted;
      updatePreview();
    }

    function updateVehicleAbastecimento(id, value) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      vehicle.abastecimento = value;
      updatePreview();
    }

    // ==================== NÍVEL DE COMBUSTÍVEL (DESATIVAR) ====================
    // Tanque arrastável: o usuário toca/arrasta no tanque para definir o nível.
    let fuelDragId = null;

    function fuelLevelClass(pct) {
      if (pct <= 15) return 'low';
      if (pct <= 50) return 'mid';
      return 'high';
    }

    function setFuelLevel(id, pct) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      vehicle.fuelLevel = Math.max(0, Math.min(100, pct));
      updateFuelGauge(id);
      updatePreview();
    }

    function updateFuelGauge(id) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      const fillEl = document.getElementById(`fuel-fill-${id}`);
      const textEl = document.getElementById(`fuel-level-text-${id}`);
      const tankEl = document.getElementById(`fuel-tank-${id}`);
      const warnEl = document.getElementById(`fuel-warning-${id}`);
      const isReserve = (typeof vehicle.fuelLevel === 'number') && vehicle.fuelLevel <= 15;
      if (warnEl) {
        warnEl.textContent = isReserve ? '⚠️ RESERVA' : '';
        warnEl.classList.toggle('hidden', !isReserve);
      }
      if (vehicle.fuelLevel === null || vehicle.fuelLevel === undefined) {
        if (fillEl) { fillEl.style.height = '0%'; fillEl.className = 'fuel-fill'; }
        if (textEl) textEl.textContent = '—';
        if (tankEl && typeof tankEl.setAttribute === 'function') tankEl.setAttribute('aria-valuenow', '0');
        return;
      }
      if (fillEl) {
        fillEl.style.height = `${vehicle.fuelLevel}%`;
        fillEl.className = `fuel-fill ${fuelLevelClass(vehicle.fuelLevel)}`;
      }
      if (textEl) textEl.textContent = `${vehicle.fuelLevel}%`;
      if (tankEl && typeof tankEl.setAttribute === 'function') tankEl.setAttribute('aria-valuenow', String(vehicle.fuelLevel));
    }

    function updateFuelFromEvent(event, id) {
      const tankEl = document.getElementById(`fuel-tank-${id}`);
      if (!tankEl) return;
      const rect = tankEl.getBoundingClientRect();
      if (!rect || !rect.height) return;
      const clientY = (event.clientY !== undefined) ? event.clientY : 0;
      let pct = ((rect.bottom - clientY) / rect.height) * 100;
      pct = Math.round(Math.max(0, Math.min(100, pct)) / 5) * 5;
      setFuelLevel(id, pct);
    }

    function startFuelDrag(event, id) {
      event.preventDefault();
      fuelDragId = id;
      updateFuelFromEvent(event, id);
      if (document.addEventListener) {
        document.addEventListener('pointermove', onFuelDragMove);
        document.addEventListener('pointerup', endFuelDrag, { once: true });
        document.addEventListener('pointercancel', endFuelDrag, { once: true });
      }
    }

    function onFuelDragMove(event) {
      if (fuelDragId === null) return;
      updateFuelFromEvent(event, fuelDragId);
    }

    function endFuelDrag() {
      fuelDragId = null;
      if (document.removeEventListener) document.removeEventListener('pointermove', onFuelDragMove);
    }

    function fuelGaugeKey(event, id) {
      const vehicle = vehicles.find(v => v.id === id);
      if (!vehicle) return;
      const current = (typeof vehicle.fuelLevel === 'number') ? vehicle.fuelLevel : 0;
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
        event.preventDefault();
        setFuelLevel(id, current + 5);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
        event.preventDefault();
        setFuelLevel(id, current - 5);
      }
    }

    function kmRodadoInfo(vehicle) {
      const iniNum = parseKmNumber(vehicle.kmInicial || '');
      const fimNum = parseKmNumber(vehicle.kmFinal || '');
      const diff = fimNum - iniNum;
      if (fimNum > 0 && diff >= 0) {
        return { text: `${diff.toLocaleString('pt-BR')} km`, cls: 'w-full bg-slate-950/70 border border-emerald-500/30 rounded-xl px-3.5 py-3 text-sm font-mono text-emerald-400 font-bold' };
      }
      if (fimNum > 0 && diff < 0) {
        return { text: 'KM final menor que inicial', cls: 'w-full bg-slate-950/70 border border-rose-500/40 rounded-xl px-3.5 py-3 text-xs font-mono text-rose-400 font-bold' };
      }
      return { text: '0 km', cls: 'w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-3 text-sm font-mono text-amber-400 font-bold' };
    }

    function updateRodadoDisplays() {
      if (currentMode !== 'desativar') return;
      vehicles.forEach(vehicle => {
        const el = document.getElementById(`km-rodado-display-${vehicle.id}`);
        if (!el) return;
        const info = kmRodadoInfo(vehicle);
        el.textContent = info.text;
        el.className = info.cls;
      });
    }

    function renderVehicles() {
      const container = document.getElementById('vehicle-list');
      if (!container) return;
      container.innerHTML = vehicles.map((vehicle, index) => {
        const isDesativar = currentMode === 'desativar';
        const rodado = kmRodadoInfo(vehicle);
        const fuelLevel = (typeof vehicle.fuelLevel === 'number') ? vehicle.fuelLevel : null;
        const fuelPct = fuelLevel === null ? 0 : fuelLevel;
        const fuelText = fuelLevel === null ? '—' : `${fuelLevel}%`;
        const fuelIsReserve = fuelLevel !== null && fuelLevel <= 15;
        const removeBtnHtml = vehicles.length > 1
          ? `<button type="button" onclick="removeVehicle(${vehicle.id})" title="Remover viatura" class="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg></button>`
          : '';
        const kmFinalHtml = isDesativar
          ? `<div class="space-y-1.5">
              <label class="block text-sm font-semibold text-rose-300">KM final:</label>
              <input type="text" inputmode="numeric" value="${escapeAttr(vehicle.kmFinal || '')}" oninput="updateVehicleKm(${vehicle.id}, 'kmFinal', this)" placeholder="Ex: 49.120" class="w-full bg-slate-950 border border-rose-500/40 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 rounded-xl px-3.5 py-3 text-sm font-mono text-white outline-none" />
            </div>
            <div class="space-y-1.5">
              <label class="block text-sm font-semibold text-slate-400">KM rodado (Calculado)</label>
              <div id="km-rodado-display-${vehicle.id}" class="${rodado.cls}">${rodado.text}</div>
            </div>
            <div class="space-y-1.5">
              <label class="block text-sm font-semibold text-slate-200">Abastecimento:</label>
              <select onchange="updateVehicleAbastecimento(${vehicle.id}, this.value)" class="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-3 text-sm text-white outline-none">
                <option value="Não houve" ${vehicle.abastecimento === 'Não houve' ? 'selected' : ''}>Não houve</option>
                <option value="Sim (30L)" ${vehicle.abastecimento === 'Sim (30L)' ? 'selected' : ''}>Sim (30L)</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="block text-sm font-semibold text-slate-200">⛽ Nível de combustível:</label>
              <div class="flex items-center gap-3">
                <div id="fuel-tank-${vehicle.id}" class="fuel-tank" tabindex="0" role="slider" aria-label="Nível de combustível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${fuelPct}" onpointerdown="startFuelDrag(event, ${vehicle.id})" onkeydown="fuelGaugeKey(event, ${vehicle.id})">
                  <div id="fuel-fill-${vehicle.id}" class="fuel-fill ${fuelLevel === null ? '' : fuelLevelClass(fuelLevel)}" style="height: ${fuelPct}%"></div>
                </div>
                <div>
                  <div id="fuel-level-text-${vehicle.id}" class="text-xl font-mono font-bold text-amber-400">${fuelText}</div>
                  <div id="fuel-warning-${vehicle.id}" class="text-xs font-bold text-rose-400${fuelIsReserve ? '' : ' hidden'}">${fuelIsReserve ? '⚠️ RESERVA' : ''}</div>
                  <div class="text-xs text-slate-400">Arraste no tanque<br>para ajustar o nível</div>
                </div>
              </div>
            </div>`
          : '';
        return `<div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-slate-300">Viatura ${index + 1}</span>
            ${removeBtnHtml}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label class="block text-sm font-semibold text-slate-200">VTR:</label>
              <input type="text" inputmode="numeric" value="${escapeAttr(vehicle.vtr || '')}" oninput="updateVehicleVtr(${vehicle.id}, this)" placeholder="Ex: 5625" class="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-3.5 py-3 text-sm font-mono text-white outline-none" />
            </div>
            <div class="space-y-1.5">
              <label class="block text-sm font-semibold text-slate-200">KM inicial:</label>
              <input type="text" inputmode="numeric" value="${escapeAttr(vehicle.kmInicial || '')}" oninput="updateVehicleKm(${vehicle.id}, 'kmInicial', this)" placeholder="Ex: 48.915" class="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-3.5 py-3 text-sm font-mono text-white outline-none" />
            </div>
            ${kmFinalHtml}
          </div>
        </div>`;
      }).join('');
    }

    // ==================== CIA / OUTROS ====================
    function handleCiaChange() {
      const select = document.getElementById('select-cia');
      const customWrapper = document.getElementById('custom-cia-wrapper');
      const phonesBox = document.getElementById('auto-phones-box');
      const phonesStatus = document.getElementById('auto-phones-status');
      const phonesDesc = document.getElementById('auto-phones-description');

      if (select.value === 'OUTROS') {
        customWrapper.classList.remove('hidden');
      } else {
        customWrapper.classList.add('hidden');
      }

      const linkedPhones = TELEFONES_POR_CIA[select.value];
      if (linkedPhones && linkedPhones.length > 0) {
        phonesBox.className = 'bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3.5 space-y-1';
        phonesStatus.textContent = 'Vinculado';
        phonesStatus.className = 'text-[11px] font-bold text-emerald-300';
        phonesDesc.textContent = linkedPhones.join('  •  ');
      } else {
        phonesBox.className = 'bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1';
        phonesStatus.textContent = 'Sem vínculo automático';
        phonesStatus.className = 'text-[11px] font-semibold text-slate-400';
        phonesDesc.textContent = 'Nenhum telefone fixo automático cadastrado para esta opção.';
      }

      updatePreview();
    }

    function handleCustomCiaInput() {
      const input = document.getElementById('input-custom-cia');
      if (input.value.length > 20) {
        input.value = input.value.slice(0, 20);
      }
      document.getElementById('custom-cia-counter').textContent = `${input.value.length}/20`;
      updatePreview();
    }

    function pad2(value) {
      const digits = String(value || '').replace(/\D/g, '').slice(0, 2);
      return digits.padStart(2, '0');
    }

    // ==================== OCORRÊNCIAS (DESATIVAR) ====================
    function occState(kind) {
      return kind === 'comBO' ? occComBO : occSemBO;
    }

    function normalizeOcc(saved) {
      const items = Array.isArray(saved.items) && saved.items.length
        ? saved.items.map((i, idx) => ({ id: i.id || (Date.now() + idx), numero: i.numero || '', descricao: i.descricao || '' }))
        : [{ id: Date.now() + Math.random(), numero: '', descricao: '' }];
      return { has: !!saved.has, items };
    }

    function updateOccHas(kind, value) {
      const state = occState(kind);
      state.has = value === 'sim';
      renderOcorrencias();
      updatePreview();
    }

    function addOccItem(kind) {
      const state = occState(kind);
      state.items.push({ id: Date.now() + Math.random(), numero: '', descricao: '' });
      renderOcorrencias();
      updatePreview();
    }

    function removeOccItem(kind, id) {
      const state = occState(kind);
      if (state.items.length <= 1) {
        state.items[0] = { id: state.items[0].id, numero: '', descricao: '' };
      } else {
        state.items = state.items.filter(item => item.id !== id);
      }
      renderOcorrencias();
      updatePreview();
    }

    function updateOccItem(kind, id, field, value) {
      const state = occState(kind);
      const item = state.items.find(i => i.id === id);
      if (!item) return;
      item[field] = value;
      updatePreview();
    }

    function renderOcorrencias() {
      [['comBO', 'occ-com-bo'], ['semBO', 'occ-sem-bo']].forEach(([kind, prefix]) => {
        const state = occState(kind);
        const selectEl = document.getElementById(`select-${prefix}`);
        const listEl = document.getElementById(`${prefix}-list`);
        const addBtn = document.getElementById(`${prefix}-add`);
        if (!selectEl || !listEl || !addBtn) return; // só existe na página /desativar
        selectEl.value = state.has ? 'sim' : 'nao';
        addBtn.classList.toggle('hidden', !state.has);
        if (!state.has) {
          listEl.innerHTML = '';
          return;
        }
        listEl.innerHTML = state.items.map(item => {
          const removeBtnHtml = state.items.length > 1
            ? `<button type="button" onclick="removeOccItem('${kind}', ${item.id})" title="Remover ocorrência" class="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg></button>`
            : '';
          const numeroHtml = kind === 'comBO'
            ? `<input type="text" inputmode="numeric" value="${escapeAttr(item.numero || '')}" oninput="updateOccItem('${kind}', ${item.id}, 'numero', this.value)" placeholder="Nº do BO" class="w-28 shrink-0 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm font-mono text-white outline-none" />`
            : '';
          return `<div class="flex items-center gap-2">
            ${numeroHtml}
            <input type="text" value="${escapeAttr(item.descricao || '')}" oninput="updateOccItem('${kind}', ${item.id}, 'descricao', this.value)" placeholder="${kind === 'comBO' ? 'Natureza' : 'Breve descrição'}" class="flex-1 min-w-0 bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm text-white outline-none" />
            ${removeBtnHtml}
          </div>`;
        }).join('');
      });
    }

    // ==================== ABORDAGENS (DESATIVAR) ====================
    // Caixa seletora de 00 a 14; para 15 ou mais, aparece um campo para digitar.
    function updateAbordagemSelect(category, value) {
      abordagens[category] = value === 'outro' ? '15' : value;
      renderAbordagens();
      updatePreview();
    }

    function updateAbordagemCustom(category, inputEl) {
      const digits = inputEl.value.replace(/\D/g, '').slice(0, 2);
      inputEl.value = digits;
      abordagens[category] = digits || '15';
      updatePreview();
    }

    function renderAbordagens() {
      const container = document.getElementById('abordagens-list');
      if (!container) return; // só existe na página /desativar
      const labels = { quatroRodas: '🚙 Veículo quatro rodas', duasRodas: '🛵 Veículo duas rodas', pe: '🧍 Pessoas a pé' };
      container.innerHTML = Object.entries(labels).map(([category, label]) => {
        const current = pad2(abordagens[category]);
        const num = parseInt(current, 10) || 0;
        const isCustom = num > 14;
        const options = Array.from({ length: 15 }, (_, i) => {
          const v = String(i).padStart(2, '0');
          return `<option value="${v}" ${!isCustom && current === v ? 'selected' : ''}>${v}</option>`;
        }).join('');
        const customHtml = isCustom
          ? `<input type="text" inputmode="numeric" value="${escapeAttr(abordagens[category] || '')}" oninput="updateAbordagemCustom('${category}', this)" placeholder="Digite o número" class="mt-2 w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm font-mono text-center text-white outline-none" />`
          : '';
        return `<div class="space-y-1.5">
          <label class="block text-xs font-semibold text-slate-300">${label}</label>
          <select onchange="updateAbordagemSelect('${category}', this.value)" class="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-3 text-sm font-mono text-center text-white outline-none">
            ${options}
            <option value="outro" ${isCustom ? 'selected' : ''}>15+ (digitar)</option>
          </select>
          ${customHtml}
        </div>`;
      }).join('');
    }

    // ==================== INTEGRANTES DINÂMICOS ====================
    function addMember() {
      // A partir do 2º integrante, não há campo de telefone
      teamMembers.push({
        id: Date.now() + Math.random(),
        role: 'MOT',
        roles: ['MOT'],
        rank: 'SD',
        name: '',
        phone: ''
      });
      renderTeamList();
      updatePreview();
    }

    function removeMember(id) {
      if (teamMembers.length <= 1) {
        showToast('Mantenha ao menos 1 integrante na equipe.', '⚠️');
        return;
      }
      teamMembers = teamMembers.filter(m => m.id !== id);
      renderTeamList();
      updatePreview();
    }

    function updateMemberRole(id, roleIndex, role) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      const roles = memberRoles(member);
      roles[roleIndex] = role;
      member.roles = roles;
      member.role = roles[0];
      renderTeamList();
      updatePreview();
    }

    function addMemberRole(id) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      const roles = memberRoles(member);
      const next = ROLES.find(r => !roles.includes(r));
      if (!next) return;
      roles.push(next);
      member.roles = roles;
      renderTeamList();
      updatePreview();
    }

    function removeMemberRole(id, roleIndex) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      const roles = memberRoles(member);
      if (roles.length <= 1) return;
      roles.splice(roleIndex, 1);
      member.roles = roles;
      member.role = roles[0];
      renderTeamList();
      updatePreview();
    }

    function updateMemberRank(id, rank) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      member.rank = rank;
      updatePreview();
    }

    function updateMemberName(id, inputEl) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      // Apenas letras, espaços, acentos e ponto/apóstrofo (sem números)
      const cleanName = inputEl.value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s.']/g, '').toUpperCase();
      inputEl.value = cleanName;
      member.name = cleanName;
      updatePreview();
    }

    function formatPhoneBR(value) {
      const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
      if (!digits) return '';
      if (digits.length <= 2) return `(${digits}`;
      if (digits.length <= 3) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
      if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3)}`;
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
    }

    function updateMemberPhone(id, inputEl) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      const digits = inputEl.value.replace(/\D/g, '').slice(0, 11);
      inputEl.value = formatPhoneBR(digits);
      member.phone = digits;
      updatePreview();
    }

    function renderTeamList() {
      const container = document.getElementById('team-list');
      if (!container) return; // não existe na página /desativar
      const badge = document.getElementById('team-count-badge');
      if (badge) badge.textContent = `${teamMembers.length} ${teamMembers.length === 1 ? 'integrante' : 'integrantes'}`;

      container.innerHTML = teamMembers.map((member, index) => {
        const isFirst = index === 0;
        const phoneFieldHtml = isFirst
          ? `
            <div class="mt-2.5 pt-2.5 border-t border-slate-800/80 space-y-1">
              <div class="flex items-center gap-2">
                <span class="text-xs text-amber-400 font-bold shrink-0">📱 Tel. 1º:</span>
                <input
                  type="tel"
                  inputmode="numeric"
                  value="${escapeAttr(formatPhoneBR(member.phone || ''))}"
                  oninput="updateMemberPhone(${member.id}, this)"
                  placeholder="Ex: (99) 9 9999-9999"
                  maxlength="16"
                  class="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-lg px-3 py-1.5 text-xs font-mono text-white outline-none"
                />
              </div>
              <p class="text-[11px] text-slate-400">Digite apenas números</p>
            </div>
          `
          : '';

        const removeBtnHtml = teamMembers.length > 1
          ? `
            <button
              type="button"
              onclick="removeMember(${member.id})"
              title="Remover integrante"
              class="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          `
          : '';

        const roles = memberRoles(member);
        const rolesHtml = roles.map((role, rIdx) => {
          const available = ROLES.filter(r => r === role || !roles.includes(r));
          const options = available.map(r => `<option value="${r}" ${r === role ? 'selected' : ''}>${r}</option>`).join('');
          const removeRoleBtn = rIdx > 0
            ? `<button type="button" onclick="removeMemberRole(${member.id}, ${rIdx})" title="Remover função" class="shrink-0 w-6 h-6 flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors">×</button>`
            : '';
          return `<select onchange="updateMemberRole(${member.id}, ${rIdx}, this.value)" aria-label="Função" class="bg-tactical-800 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-2 text-xs font-extrabold text-amber-400 outline-none shrink-0">${options}</select>${removeRoleBtn}`;
        }).join('');
        const addRoleBtnHtml = roles.length < ROLES.length
          ? `<button type="button" onclick="addMemberRole(${member.id})" title="Adicionar função" class="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg border border-amber-500/50 text-amber-400 font-bold text-lg hover:bg-amber-500/10 transition-colors">+</button>`
          : '';

        return `
          <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 transition-all hover:border-slate-700">
            <div class="flex flex-wrap items-center gap-2">
              ${rolesHtml}${addRoleBtnHtml}

              <select
                onchange="updateMemberRank(${member.id}, this.value)"
                aria-label="Patente"
                class="bg-tactical-800 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-2 text-xs font-extrabold text-amber-400 outline-none shrink-0"
              >
                <option value="CEL" ${member.rank === 'CEL' ? 'selected' : ''}>CEL</option>
                <option value="TC" ${member.rank === 'TC' ? 'selected' : ''}>TC</option>
                <option value="MAJ" ${member.rank === 'MAJ' ? 'selected' : ''}>MAJ</option>
                <option value="CAP" ${member.rank === 'CAP' ? 'selected' : ''}>CAP</option>
                <option value="TEN" ${member.rank === 'TEN' ? 'selected' : ''}>TEN</option>
                <option value="ST" ${member.rank === 'ST' ? 'selected' : ''}>ST</option>
                <option value="SGT" ${member.rank === 'SGT' ? 'selected' : ''}>SGT</option>
                <option value="CB" ${member.rank === 'CB' ? 'selected' : ''}>CB</option>
                <option value="SD" ${member.rank === 'SD' || !member.rank ? 'selected' : ''}>SD</option>
              </select>

              <input
                type="text"
                value="${escapeAttr(member.name || '')}"
                oninput="updateMemberName(${member.id}, this)"
                placeholder="Nome (apenas letras)"
                class="flex-1 min-w-0 bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-lg px-3 py-2 text-xs sm:text-sm text-white uppercase outline-none"
              />

              ${removeBtnHtml}
            </div>
            ${phoneFieldHtml}
          </div>
        `;
      }).join('');
    }

    function memberLine(m, idx) {
      const baseName = (m.name || '').trim().toUpperCase();
      const rankPart = (m.rank || 'SD').trim().toUpperCase();
      const namePart = baseName
        ? (rankPart && !new RegExp(`\\b${rankPart}\\b`).test(baseName) ? `${rankPart} ${baseName}` : baseName)
        : (rankPart || '________');
      const phonePart = (idx === 0 && (m.phone || '').trim()) ? ` ${formatPhoneBR(m.phone)}` : '';
      const roles = memberRoles(m);
      const spacing = roles[0] === 'MOT' ? ' ' : '  ';
      return `*${roles.join('/')}*:${spacing}${namePart}${phonePart}`;
    }

    // ==================== GERAÇÃO DA MENSAGEM ====================
    function generateMessageText() {
      const selectCia = document.getElementById('select-cia').value;
      const customCia = document.getElementById('input-custom-cia').value.trim().toUpperCase();
      const ciaText = selectCia === 'OUTROS' ? (customCia || 'OUTROS') : selectCia;

      const dateIso = document.getElementById('input-date').value;
      const formattedDate = formatDatePtBr(dateIso);
      document.getElementById('formatted-date-badge').textContent = formattedDate;

      const obsEl = document.getElementById('input-obs');
      const obs = obsEl ? obsEl.value.trim() : '';
      const ativarObsEl = document.getElementById('input-ativar-obs');
      const ativarObs = ativarObsEl ? ativarObsEl.value.trim() : '';

      const vehicleLines = vehicles.map(vehicle => {
        const vtrText = (vehicle.vtr || '').trim() || '5625';
        const kmIniText = (vehicle.kmInicial || '').trim() || '48.915';
        if (currentMode === 'desativar') {
          const kmFimText = (vehicle.kmFinal || '').trim() || '______';
          const lines = [`VTR: ${vtrText}`, `KM inicial: ${kmIniText}`, `KM final: ${kmFimText}`];
          const iniNum = parseKmNumber(vehicle.kmInicial || '');
          const fimNum = parseKmNumber(vehicle.kmFinal || '');
          const diff = fimNum - iniNum;
          if (fimNum > 0 && diff >= 0) lines.push(`KM rodado: ${diff.toLocaleString('pt-BR')} km`);
          lines.push(`Abastecimento: ${vehicle.abastecimento || 'Não houve'}`);
          if (typeof vehicle.fuelLevel === 'number') lines.push(`Nível de combustível: ${vehicle.fuelLevel}%${vehicle.fuelLevel <= 15 ? ' ⚠️ RESERVA' : ''}`);
          return lines.join('\n');
        }
        return `VTR: ${vtrText}\nKM inicial: ${kmIniText}`;
      }).join('\n\n');

      const headerAction = currentMode === 'desativar'
        ? `*DESATIVAÇÃO DO SERVIÇO - 24H DIA ${formattedDate}`
        : `*ATIVAÇÃO DO SERVIÇO - 24H DIA ${formattedDate}`;

      const membersLines = teamMembers.map(memberLine).join('\n');

      // Seções exclusivas da desativação.
      let desativarSections = '';
      let djdDalSection = '';
      if (currentMode === 'desativar') {
        const comBOLines = occComBO.items
          .filter(item => (item.numero || '').trim() || (item.descricao || '').trim())
          .map(item => {
            const numero = (item.numero || '').trim();
            const descricao = (item.descricao || '').trim();
            return numero ? `BO ${numero}: ${descricao}` : descricao;
          });
        const semBOLines = occSemBO.items
          .filter(item => (item.descricao || '').trim())
          .map(item => (item.descricao || '').trim());
        const comBOCount = occComBO.has ? pad2(comBOLines.length) : '00';
        const semBOCount = occSemBO.has ? pad2(semBOLines.length) : '00';
        const patrulhamentoEl = document.getElementById('input-patrulhamento');
        const patrulhamentoText = patrulhamentoEl ? patrulhamentoEl.value.trim() : '';
        const djdEl = document.getElementById('input-djd');
        const dalEl = document.getElementById('input-dal');
        const djdText = djdEl ? djdEl.value.trim() : '';
        const dalText = dalEl ? dalEl.value.trim() : '';
        desativarSections = `\n\n⚡ OCORRÊNCIAS QUE GERARAM B.O: ${comBOCount}${comBOLines.length ? '\n' + comBOLines.join('\n') : ''}\n⚡ OCORRÊNCIAS QUE NÃO GERARAM B.O: ${semBOCount}${semBOLines.length ? '\n' + semBOLines.join('\n') : ''}${patrulhamentoText ? `\n\n*PATRULHAMENTO:*\n${patrulhamentoText}` : ''}\n\n*ABORDAGENS:*\n🚙 Veículo quatro rodas: ${pad2(abordagens.quatroRodas)}\n🛵 Veículo duas rodas: ${pad2(abordagens.duasRodas)}\n🧍 Pessoas a pé: ${pad2(abordagens.pe)}`;
        // À DJD / À DAL são as últimas informações, antes dos telefones.
        djdDalSection = `\n\n⚡ À DJD: ${djdText || 'S/A'}\n⚡ À DAL: ${dalText || 'S/A'}`;
      }

      const obsSection = currentMode === 'desativar'
        ? (obs ? `\n\n*OBS:* ${obs}` : '')
        : (ativarObs ? `\n\n*OBS:* ${ativarObs}` : '');

      const linkedPhones = TELEFONES_POR_CIA[selectCia];
      const phonesSection = (linkedPhones && linkedPhones.length > 0)
        ? `\n\n\n${linkedPhones.join('\n')}`
        : '\n';

      if (currentMode === 'desativar') {
        return `*🚨7°BPM - ARAGUARI🚨*
  *${ciaText}*

${headerAction}${desativarSections}

*EQUIPE DE SERVIÇO:*
  
${vehicleLines}${djdDalSection}${phonesSection}

*⚡🇧🇷 ARAGUARI 🇧🇷*`;
      }

      return `*🚨7°BPM - ARAGUARI🚨*
  *${ciaText}*

${headerAction}
*EQUIPE DE SERVIÇO:*
  
${vehicleLines}

${membersLines}${obsSection}${phonesSection}

*⚡🇧🇷 ARAGUARI 🇧🇷*`;
    }

    function updatePreview() {
      const text = generateMessageText();
      document.getElementById('whatsapp-preview').textContent = text;
      updateRodadoDisplays();
      saveStateToStorage();
    }

    // ==================== PERSISTÊNCIA LOCAL ====================
    function savedField(key) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return '';
        const data = JSON.parse(raw);
        return typeof data[key] === 'string' ? data[key] : '';
      } catch (e) {
        return '';
      }
    }

    // Valor de um campo que só existe numa das páginas: usa o campo quando
    // existe, senão preserva o que já estava salvo.
    function saveFieldValue(id, key) {
      const el = document.getElementById(id);
      return el ? el.value : savedField(key);
    }

    function saveStateToStorage() {
      const payload = {
        ciaSelect: document.getElementById('select-cia').value,
        ciaOutros: document.getElementById('input-custom-cia').value,
        date: document.getElementById('input-date').value,
        vtr: (vehicles[0] && vehicles[0].vtr) || '',
        kmInicial: (vehicles[0] && vehicles[0].kmInicial) || '',
        kmFinal: (vehicles[0] && vehicles[0].kmFinal) || '',
        vehicles: vehicles.map(v => ({ id: v.id, vtr: v.vtr || '', kmInicial: v.kmInicial || '', kmFinal: v.kmFinal || '', abastecimento: v.abastecimento || 'Não houve', fuelLevel: (typeof v.fuelLevel === 'number' ? v.fuelLevel : null) })),
        obs: saveFieldValue('input-obs', 'obs'),
        ativarObs: saveFieldValue('input-ativar-obs', 'ativarObs'),
        occComBO: { has: occComBO.has, items: occComBO.items.map(i => ({ id: i.id, numero: i.numero || '', descricao: i.descricao || '' })) },
        occSemBO: { has: occSemBO.has, items: occSemBO.items.map(i => ({ id: i.id, numero: i.numero || '', descricao: i.descricao || '' })) },
        abordagens: { ...abordagens },
        patrulhamento: saveFieldValue('input-patrulhamento', 'patrulhamento'),
        djd: saveFieldValue('input-djd', 'djd'),
        dal: saveFieldValue('input-dal', 'dal'),
        teamMembers: teamMembers.map((m, idx) => ({
          id: m.id,
          role: memberRoles(m)[0],
          roles: memberRoles(m),
          rank: m.rank || '',
          name: m.name,
          phone: idx === 0 ? (m.phone || '') : ''
        }))
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (e) {
        // Ignora indisponibilidade de storage
      }
    }

    function loadStateFromStorage() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          document.getElementById('input-date').value = '2026-12-02';
          return;
        }
        const data = JSON.parse(raw);
        if (data.ciaSelect) document.getElementById('select-cia').value = data.ciaSelect;
        if (typeof data.ciaOutros === 'string') {
          document.getElementById('input-custom-cia').value = data.ciaOutros;
          document.getElementById('custom-cia-counter').textContent = `${data.ciaOutros.length}/20`;
        }
        document.getElementById('input-date').value = data.date || '2026-12-02';
        const obsEl = document.getElementById('input-obs');
        if (obsEl && typeof data.obs === 'string') obsEl.value = data.obs;
        const ativarObsEl = document.getElementById('input-ativar-obs');
        if (ativarObsEl && typeof data.ativarObs === 'string') ativarObsEl.value = data.ativarObs;

        if (data.occComBO) occComBO = normalizeOcc(data.occComBO);
        if (data.occSemBO) occSemBO = normalizeOcc(data.occSemBO);
        if (data.abordagens) {
          abordagens = {
            quatroRodas: pad2(data.abordagens.quatroRodas),
            duasRodas: pad2(data.abordagens.duasRodas),
            pe: pad2(data.abordagens.pe)
          };
        }
        const patrulhamentoEl = document.getElementById('input-patrulhamento');
        if (patrulhamentoEl && typeof data.patrulhamento === 'string') patrulhamentoEl.value = data.patrulhamento;
        const djdEl = document.getElementById('input-djd');
        if (djdEl && typeof data.djd === 'string') djdEl.value = data.djd;
        const dalEl = document.getElementById('input-dal');
        if (dalEl && typeof data.dal === 'string') dalEl.value = data.dal;

        if (Array.isArray(data.vehicles) && data.vehicles.length > 0) {
          vehicles = data.vehicles.map((v, idx) => ({
            id: v.id || (Date.now() + idx),
            vtr: (v.vtr || '').replace(/\D/g, ''),
            kmInicial: formatKmValue(v.kmInicial || ''),
            kmFinal: formatKmValue(v.kmFinal || ''),
            abastecimento: (v.abastecimento === 'Sim (30L)' ? 'Sim (30L)' : 'Não houve'),
            fuelLevel: (typeof v.fuelLevel === 'number' ? Math.max(0, Math.min(100, v.fuelLevel)) : null)
          }));
        } else if (data.vtr || data.kmInicial || data.kmFinal) {
          // Formato antigo: uma única VTR/KM salva solta.
          vehicles = [{
            id: Date.now() + 2,
            vtr: (data.vtr || '').replace(/\D/g, ''),
            kmInicial: formatKmValue(data.kmInicial || ''),
            kmFinal: formatKmValue(data.kmFinal || ''),
            abastecimento: 'Não houve',
            fuelLevel: null
          }];
        }

        if (Array.isArray(data.teamMembers) && data.teamMembers.length > 0) {
          teamMembers = data.teamMembers.map((m, idx) => {
            const cleanName = (m.name || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s.']/g, '').toUpperCase();
            const savedRank = (m.rank || '').trim().toUpperCase();
            const rankFromName = RANKS.find(r => cleanName === r || cleanName.startsWith(r + ' '));
            const rank = savedRank || rankFromName || 'SD';
            const name = (rankFromName && !savedRank) ? cleanName.slice(rankFromName.length).trim() : cleanName;
            const savedRoles = Array.isArray(m.roles) ? m.roles.filter(r => ROLES.includes(r)) : [];
            const roles = savedRoles.length ? savedRoles : (m.role ? [m.role] : ['CMT']);
            return {
              id: m.id || (Date.now() + idx),
              role: roles[0],
              roles,
              rank,
              name,
              phone: idx === 0 ? (m.phone || '').replace(/\D/g, '') : ''
            };
          });
          // Migração do integrante de exemplo antigo (SGT MARCO) para CB CAIO.
          teamMembers = teamMembers.map(m => {
            const isOldExample = (m.name === 'MARCO' || m.name === 'SGT MARCO') && m.rank === 'SGT' && m.phone === '96981071549';
            return isOldExample ? { ...m, rank: 'CB', name: 'CAIO', phone: '96991630544' } : m;
          });
        }
      } catch (e) {
        document.getElementById('input-date').value = '2026-12-02';
      }
    }

    function updateSavedBanner() {
      const banner = document.getElementById('saved-shift-banner');
      const summary = document.getElementById('saved-shift-summary');
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          banner.classList.add('hidden');
          return;
        }
        const data = JSON.parse(raw);
        const ciaLabel = data.ciaSelect === 'OUTROS' ? (data.ciaOutros || 'OUTROS') : (data.ciaSelect || '1ªCIA / PORTO-GRANDE');
        const firstVehicle = (Array.isArray(data.vehicles) && data.vehicles.length) ? data.vehicles[0] : data;
        summary.textContent = `VTR: ${firstVehicle.vtr || '5625'} • ${ciaLabel} • KM Inicial: ${firstVehicle.kmInicial || '48.915'}`;
        banner.classList.remove('hidden');
      } catch (e) {
        banner.classList.add('hidden');
      }
    }

    function resetCurrentForm() {
      document.getElementById('select-cia').value = '1ªCIA / PORTO-GRANDE';
      document.getElementById('input-custom-cia').value = '';
      document.getElementById('custom-cia-counter').textContent = '0/20';
      document.getElementById('input-date').value = getTodayISO();
      const obsEl = document.getElementById('input-obs');
      if (obsEl) obsEl.value = '';
      const ativarObsEl = document.getElementById('input-ativar-obs');
      if (ativarObsEl) ativarObsEl.value = '';
      vehicles = [
        { id: Date.now() + 2, vtr: '', kmInicial: '', kmFinal: '', abastecimento: 'Não houve', fuelLevel: null }
      ];
      occComBO = { has: false, items: [{ id: Date.now() + 3, numero: '', descricao: '' }] };
      occSemBO = { has: false, items: [{ id: Date.now() + 4, numero: '', descricao: '' }] };
      abordagens = { quatroRodas: '00', duasRodas: '00', pe: '00' };
      const patrulhamentoEl = document.getElementById('input-patrulhamento');
      if (patrulhamentoEl) patrulhamentoEl.value = '';
      const djdEl = document.getElementById('input-djd');
      if (djdEl) djdEl.value = '';
      const dalEl = document.getElementById('input-dal');
      if (dalEl) dalEl.value = '';
      teamMembers = [
        { id: Date.now() + 1, role: 'CMT', roles: ['CMT'], rank: 'SD', name: '', phone: '' }
      ];
      handleCiaChange();
      renderVehicles();
      renderOcorrencias();
      renderAbordagens();
      renderTeamList();
      updatePreview();
      showToast('Campos reiniciados!', '🧹');
    }

    // ==================== COPIAR E WHATSAPP ====================
    function copyTextToClipboard(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();

      try {
        const ok = document.execCommand('copy');
        if (ok) {
          showToast(successMsg, '✓');
        } else {
          showToast('Selecione o texto na prévia para copiar.', 'ℹ️');
        }
      } catch (e) {
        showToast('Não foi possível copiar automaticamente.', '⚠️');
      }

      document.body.removeChild(ta);
    }

    function copyText() {
      const text = generateMessageText();
      saveStateToStorage();
      copyTextToClipboard(text, 'Texto copiado para a área de transferência!');
    }

    function sendWhatsApp() {
      const text = generateMessageText();
      saveStateToStorage();
      const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    // ==================== ATIVAÇÃO DO FISCAL/OFICIAL ====================
    // O fiscal cola as ativações das localidades num campo de texto; o site
    // filtra as informações (CIA, VTR, equipe e OBS) e monta a ativação única.
    let fiscalOfficers = { supRank: '', supName: '', supPhone: '', areaRank: '', areaName: '', areaPhone: '', sobreaviso: false };
    let fiscalParsed = {};

    function normalizeCiaKey(s) {
      return (s || '').toUpperCase().replace(/[^A-Z0-9ª]/g, '');
    }

    function parseFiscalPaste(text) {
      const result = {};
      const ciaByNorm = {};
      FISCAL_CIAS.forEach(c => {
        ciaByNorm[normalizeCiaKey(c.key)] = c.key;
        ciaByNorm[normalizeCiaKey(c.label)] = c.key;
        (c.aliases || []).forEach(a => { ciaByNorm[normalizeCiaKey(a)] = c.key; });
      });
      const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
      let current = null;
      let obsMode = false;
      let pendingVtr = false;
      let lastMember = null;

      const startBlock = (ciaKey) => {
        current = ciaKey;
        if (!result[current]) {
          result[current] = { vehicles: [], teamMembers: [], ativarObs: '' };
        }
        obsMode = false;
        pendingVtr = false;
        lastMember = null;
      };

      lines.forEach(rawLine => {
        const line = (rawLine || '').trim();
        if (!line) return;
        const noStars = line.replace(/\*/g, '').trim();

        // Companhia / localidade: abre um novo bloco.
        const ciaKey = ciaByNorm[normalizeCiaKey(noStars)];
        if (ciaKey) {
          startBlock(ciaKey);
          return;
        }

        // Linhas de cabeçalho, rodapé e seções: ignoram e encerram o OBS.
        // (salvo se a linha também traz uma VTR, ex.: "EQUIPE DE SERVIÇO VTR: 13625").
        if (/⚡|🚨|ATIVAÇÃO DO SERVIÇO|DESATIVAÇÃO DO SERVIÇO|EQUIPE DE SERVIÇO|TELEFONES ÚTEIS|DISK-DENÚNCIA|DISQUE DENÚNCIA/i.test(noStars) && !/VTR[^0-9]*[0-9]/i.test(noStars)) {
          obsMode = false;
          pendingVtr = false;
          lastMember = null;
          return;
        }

        if (!current) return;

        // *OBS:* (na mesma linha ou com o texto nas linhas seguintes).
        if (/^OBS\s*:/i.test(noStars)) {
          const rest = noStars.replace(/^OBS\s*:\s*/i, '').trim();
          obsMode = true;
          lastMember = null;
          if (rest) {
            result[current].ativarObs = result[current].ativarObs
              ? `${result[current].ativarObs}\n${rest}`
              : rest;
          }
          return;
        }

        // VTR: "VTR: 5625", "VTR 5625", "*VTR 5625*", "VTR's 4322/12225".
        const vtrMatch = noStars.match(/VTR[^0-9]*([0-9][0-9\/\s]*)/i);
        if (vtrMatch) {
          const nums = vtrMatch[1].split(/[^0-9]+/).filter(n => n.length >= 3);
          nums.forEach(n => {
            if (!result[current].vehicles.some(v => v.vtr === n)) {
              result[current].vehicles.push({ vtr: n });
            }
          });
          obsMode = false;
          pendingVtr = false;
          lastMember = null;
          return;
        }
        if (/^VTR\s*:?$/i.test(noStars)) {
          pendingVtr = true;
          obsMode = false;
          lastMember = null;
          return;
        }
        if (pendingVtr) {
          const nums = line.split(/[^0-9]+/).filter(n => n.length >= 3);
          if (nums.length) {
            nums.forEach(n => {
              if (!result[current].vehicles.some(v => v.vtr === n)) {
                result[current].vehicles.push({ vtr: n });
              }
            });
            pendingVtr = false;
            lastMember = null;
            return;
          }
        }

        // Integrante: "*CMT:*  SGT MARCOS (96) 9 8107-1549" ou "*MOT/ARM:* CB F.SILVA".
        const memberMatch = noStars.match(/^([A-Z]+(?:\/[A-Z]+)*)\.?\s*:\s*(.+)$/);
        if (memberMatch) {
          let rest = memberMatch[2].trim();
          let phone = '';
          const phoneMatch = rest.match(/\(([^)]*)\)\s*$/);
          if (phoneMatch) {
            phone = phoneMatch[1].replace(/\D/g, '');
            rest = rest.slice(0, phoneMatch.index).trim();
          }
          const tokens = rest.split(/\s+/).filter(Boolean);
          let rank = '';
          let name = rest;
          if (tokens[0] && RANKS.includes(tokens[0].toUpperCase())) {
            rank = tokens[0].toUpperCase();
            name = tokens.slice(1).join(' ');
          } else if (tokens[1] && RANKS.includes(tokens[1].toUpperCase())) {
            rank = tokens[1].toUpperCase();
            name = rest;
          }
          const member = {
            role: memberMatch[1].split('/')[0],
            roles: memberMatch[1].split('/'),
            rank,
            name,
            phone
          };
          result[current].teamMembers.push(member);
          lastMember = member;
          obsMode = false;
          pendingVtr = false;
          return;
        }

        // Telefone solto na linha seguinte ao integrante (ex.: "96 992002461").
        const barePhone = line.replace(/[^0-9]/g, '');
        if (lastMember && !lastMember.phone && barePhone.length >= 8 && barePhone.length <= 11 && /^[\d\s()+\-]{8,17}$/.test(line)) {
          lastMember.phone = barePhone;
          lastMember = null;
          return;
        }
        lastMember = null;

        // Linhas de telefone / Disk-Denúncia: ignoram.
        if (/^[☎️📱📲]/.test(line)) {
          obsMode = false;
          lastMember = null;
          return;
        }

        // Texto do OBS (linhas seguintes ao *OBS:* ou frase de permuta solta).
        if (obsMode || /PERMUTA/i.test(line) || /^INFORMO/i.test(line)) {
          lastMember = null;
          result[current].ativarObs = result[current].ativarObs
            ? `${result[current].ativarObs}\n${line}`
            : line;
        }
      });

      // Remove blocos vazios (só o cabeçalho da CIA, sem VTR, equipe ou OBS).
      Object.keys(result).forEach(k => {
        const g = result[k];
        if (!g.vehicles.length && !g.teamMembers.length && !(g.ativarObs || '').trim()) delete result[k];
      });
      return result;
    }

    function saveFiscalPaste(text) {
      try {
        localStorage.setItem(FISCAL_PASTE_KEY, JSON.stringify({ date: getTodayISO(), text: text || '' }));
      } catch (e) {
        // Ignora indisponibilidade de storage
      }
    }

    function handleFiscalPaste(text) {
      fiscalParsed = parseFiscalPaste(text);
      saveFiscalPaste(text);
      renderFiscalStatus();
      updateFiscalPreview();
    }

    function clearFiscalPaste() {
      const pasteEl = document.getElementById('fiscal-paste');
      if (pasteEl) pasteEl.value = '';
      handleFiscalPaste('');
    }

    function updateFiscalSobreaviso(checked) {
      fiscalOfficers.sobreaviso = !!checked;
      updateFiscalPreview();
    }

    function generateFiscalMessageText() {
      const today = getTodayISO();
      const formattedDate = formatDatePtBr(today);
      const officers = fiscalOfficers;

      const officerLine = (label, rank, name, phone) => {
        const n = (name || '').trim().toUpperCase();
        const r = (rank || '').trim().toUpperCase();
        const ph = (phone || '').replace(/\D/g, '');
        const body = n ? `${r ? r + ' ' : ''}${n}${ph ? ' ' + formatPhoneBR(ph) : ''}` : '______';
        return `*${label}:*${officers.sobreaviso ? ' (sobreaviso-24h)' : ''} ${body}`;
      };
      const supLine = officerLine('SUPERVISOR DE DIA', officers.supRank, officers.supName, officers.supPhone);
      const areaLine = officerLine('FISCAL DE ÁREA', officers.areaRank, officers.areaName, officers.areaPhone);

      const sections = FISCAL_CIAS.map(cia => {
        const gen = fiscalParsed[cia.key];
        const phones = TELEFONES_POR_CIA[cia.key] || [];
        const phonesSection = phones.length ? `*DISK-DENÚNCIA:*\n${phones.join('\n')}` : '';
        if (!gen) {
          // Localidade sem geração no dia: fica em branco para preencher.
          return `*${cia.label}*\n*EQUIPE SERVIÇO*\n*VTR:* ______\n\n${phonesSection}\n_________________________________`;
        }
        const vtrLines = gen.vehicles
          .filter(v => (v.vtr || '').trim())
          .map(v => `*VTR ${(v.vtr || '').trim()}*`);
        const memberLines = (gen.teamMembers || []).map(memberLine).join('\n');
        const obsLine = (gen.ativarObs || '').trim() ? `\n${(gen.ativarObs || '').trim()}` : '';
        return `*${cia.label}*\n*EQUIPE SERVIÇO*\n${vtrLines.join('\n')}\n${memberLines}${obsLine}\n\n${phonesSection}\n_________________________________`;
      }).join('\n\n');

      return `🚨 *7º BPM/ARAGUARI* 🚨\n*ATIVAÇÃO DO SERVIÇO - 24H*\n*DIA ${formattedDate}*\n\n${supLine}\n${areaLine}\n_________________________________\n\n${sections}\n\n*⚡🇧🇷 ARAGUARI 🇧🇷⚡*`;
    }

    function updateFiscalPreview() {
      const previewEl = document.getElementById('fiscal-preview');
      if (previewEl) previewEl.textContent = generateFiscalMessageText();
      saveFiscalOfficers();
    }

    function saveFiscalOfficers() {
      setFiscalOfficers({ ...fiscalOfficers });
    }

    function updateFiscalOfficer(field, value) {
      fiscalOfficers[field] = value;
      updateFiscalPreview();
    }

    function updateFiscalOfficerPhone(field, inputEl) {
      const digits = (inputEl.value || '').replace(/\D/g, '').slice(0, 11);
      inputEl.value = formatPhoneBR(digits);
      fiscalOfficers[field] = digits;
      updateFiscalPreview();
    }

    function renderFiscalStatus() {
      const listEl = document.getElementById('fiscal-status-list');
      const summaryEl = document.getElementById('fiscal-status-summary');
      const dateEl = document.getElementById('fiscal-date-label');
      const today = getTodayISO();
      if (dateEl) dateEl.textContent = formatDatePtBr(today);
      const done = FISCAL_CIAS.filter(c => fiscalParsed[c.key]).length;
      if (summaryEl) {
        summaryEl.textContent = done === FISCAL_CIAS.length
          ? 'Todas as 5 localidades encontradas no texto colado. ✅'
          : `${done} de 5 localidades encontradas no texto colado — faltam ${FISCAL_CIAS.length - done}.`;
      }
      if (!listEl) return;
      listEl.innerHTML = FISCAL_CIAS.map(cia => {
        const gen = fiscalParsed[cia.key];
        const link = `../ativar/?cia=${encodeURIComponent(cia.key)}`;
        if (gen) {
          const vtrs = (gen.vehicles || []).filter(v => (v.vtr || '').trim()).map(v => v.vtr).join('/');
          const first = (gen.teamMembers || [])[0];
          const firstText = first ? `${(first.rank || '').trim()} ${(first.name || '').trim()}`.trim() : '';
          return `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950/80 border border-emerald-500/25 rounded-xl px-3.5 py-3">
            <div class="text-sm"><span class="font-bold text-emerald-400">✅ ${cia.label}</span><span class="text-slate-300"> — Encontrada no texto colado${vtrs ? ` • VTR ${vtrs}` : ''}${firstText ? ` • ${firstText}` : ''}</span></div>
            <a href="${link}" class="text-xs font-bold text-amber-400 hover:text-amber-300 whitespace-nowrap">Refazer na aba Ativar →</a>
          </div>`;
        }
        return `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950/80 border border-slate-700 rounded-xl px-3.5 py-3">
          <div class="text-sm"><span class="font-bold text-amber-400">⏳ ${cia.label}</span><span class="text-slate-400"> — Não encontrada no texto colado</span></div>
          <a href="${link}" class="text-xs font-bold text-emerald-400 hover:text-emerald-300 whitespace-nowrap">Preencher na aba Ativar →</a>
        </div>`;
      }).join('');
    }

    function generateFiscal() {
      renderFiscalStatus();
      updateFiscalPreview();
      const preview = document.getElementById('fiscal-preview');
      if (preview) preview.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast('Ativação do Fiscal gerada!', '✅');
    }

    function copyFiscalText() {
      saveFiscalOfficers();
      copyTextToClipboard(generateFiscalMessageText(), 'Ativação do Fiscal copiada!');
    }

    function sendFiscalWhatsApp() {
      saveFiscalOfficers();
      const url = `https://wa.me/?text=${encodeURIComponent(generateFiscalMessageText())}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }

    function loadFiscalState() {
      const savedOfficers = getFiscalOfficers();
      if (savedOfficers && typeof savedOfficers === 'object') {
        fiscalOfficers = { ...fiscalOfficers, ...savedOfficers };
      }
      const fieldMap = {
        supRank: 'fiscal-sup-rank', supName: 'fiscal-sup-name', supPhone: 'fiscal-sup-phone',
        areaRank: 'fiscal-area-rank', areaName: 'fiscal-area-name', areaPhone: 'fiscal-area-phone'
      };
      Object.entries(fieldMap).forEach(([field, id]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = (field === 'supPhone' || field === 'areaPhone')
          ? formatPhoneBR(fiscalOfficers[field] || '')
          : (fiscalOfficers[field] || '');
      });
      const sobreavisoEl = document.getElementById('fiscal-sobreaviso');
      if (sobreavisoEl) sobreavisoEl.checked = !!fiscalOfficers.sobreaviso;
      // Restaura o texto colado de hoje (se a página for recarregada).
      let pastedText = '';
      try {
        const savedPaste = JSON.parse(localStorage.getItem(FISCAL_PASTE_KEY) || 'null');
        if (savedPaste && savedPaste.date === getTodayISO()) pastedText = savedPaste.text || '';
      } catch (e) {}
      const pasteEl = document.getElementById('fiscal-paste');
      if (pasteEl) pasteEl.value = pastedText;
      fiscalParsed = parseFiscalPaste(pastedText);
      renderFiscalStatus();
      updateFiscalPreview();
    }

    // ==================== UTILITÁRIOS ====================
    let toastTimer;
    function showToast(msg, icon = '✓') {
      const toast = document.getElementById('toast');
      document.getElementById('toast-msg').textContent = msg;
      document.getElementById('toast-icon').textContent = icon;
      toast.classList.remove('opacity-0', 'translate-y-4');
      toast.classList.add('opacity-100', 'translate-y-0');

      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-4');
        toast.classList.remove('opacity-100', 'translate-y-0');
      }, 2800);
    }

    function escapeAttr(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    window.addEventListener('DOMContentLoaded', () => {
      const mode = document.body.dataset.mode || 'home';
      currentMode = mode;
      if (mode === 'home') {
        updateSavedBanner();
        return;
      }
      if (mode === 'fiscal') {
        loadFiscalState();
        return;
      }
      loadStateFromStorage();
      // Link da aba do Fiscal: abre o /ativar já com a CIA escolhida.
      try {
        const ciaParam = new URLSearchParams(window.location.search).get('cia');
        if (ciaParam) {
          const select = document.getElementById('select-cia');
          if (select && Array.from(select.options).some(o => o.value === ciaParam)) {
            select.value = ciaParam;
          }
        }
      } catch (e) {}
      applyModeUI(mode);
    });
