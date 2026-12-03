    // ==================== CONSTANTES E ESTADO ====================
    const STORAGE_KEY = 'bpm7_araguari_servico_v2';

    const TELEFONES_POR_CIA = {
      '1ªCIA / PORTO-GRANDE': ['☎️3234 1190', '📱96 98806 9150'],
      '2ªCIA / PEDRA BRANCA': ['📱98811-4310', '📱98403-6870'],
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
    let rankError = false; // true depois de tentar prosseguir com patente em "ESCOLHA"
    let teamMembers = [
      { id: Date.now() + 1, role: 'CMT', roles: ['CMT'], rank: 'SGT', name: 'MARCO', phone: '96981071549' }
    ];

    // ==================== NAVEGAÇÃO ====================
    // Navegação por páginas: / (início), /ativar/ e /desativar/.
    // Os botões são links (<a href>) no HTML; não há mais troca por hash.

    function applyModeUI(mode) {
      const pageTitle = document.getElementById('form-page-title');
      const pageSubtitle = document.getElementById('form-page-subtitle');
      const badge = document.getElementById('mode-badge');
      const fixedServiceTitle = document.getElementById('fixed-service-title');
      const kmFinalWrapper = document.getElementById('km-final-wrapper');
      const kmRodadoWrapper = document.getElementById('km-rodado-wrapper');
      const obsWrapper = document.getElementById('obs-wrapper');

      if (mode === 'ativar') {
        pageTitle.textContent = 'ATIVAÇÃO DO SERVIÇO - 24H';
        pageSubtitle.textContent = 'Preencha os dados para ativar o serviço do dia.';
        badge.textContent = '🚨';
        badge.className = 'w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
        fixedServiceTitle.textContent = 'ATIVAÇÃO DO SERVIÇO - 24H';
        kmFinalWrapper.classList.add('hidden');
        kmRodadoWrapper.classList.add('hidden');
        obsWrapper.classList.add('hidden');
      } else {
        pageTitle.textContent = 'DESATIVAÇÃO DO SERVIÇO - 24H';
        pageSubtitle.textContent = 'Informe o KM final e encerre o serviço do dia.';
        badge.textContent = '🏁';
        badge.className = 'w-11 h-11 rounded-xl flex items-center justify-center text-xl font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30';
        fixedServiceTitle.textContent = 'DESATIVAÇÃO DO SERVIÇO - 24H';
        kmFinalWrapper.classList.remove('hidden');
        kmRodadoWrapper.classList.remove('hidden');
        obsWrapper.classList.remove('hidden');
      }

      handleCiaChange();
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

    function handleNumberOnlyInput(input) {
      input.value = input.value.replace(/\D/g, '');
      updatePreview();
    }

    function handleKmInput(input) {
      let digits = input.value.replace(/\D/g, '');
      if (digits.length > 3) {
        digits = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      }
      input.value = digits;
      updatePreview();
    }

    function parseKmNumber(kmStr) {
      if (!kmStr) return 0;
      return parseInt(kmStr.replace(/\D/g, ''), 10) || 0;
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

    // ==================== INTEGRANTES DINÂMICOS ====================
    function addMember() {
      // A partir do 2º integrante, não há campo de telefone
      teamMembers.push({
        id: Date.now() + Math.random(),
        role: 'MOT',
        roles: ['MOT'],
        rank: '',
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

    function updateMemberRank(id, rank, selectEl) {
      const member = teamMembers.find(m => m.id === id);
      if (!member) return;
      member.rank = rank;
      if (selectEl) selectEl.classList.remove('rank-error');
      if (rank && teamMembers.every(m => (m.rank || '').trim())) rankError = false;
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
      const badge = document.getElementById('team-count-badge');
      badge.textContent = `${teamMembers.length} ${teamMembers.length === 1 ? 'integrante' : 'integrantes'}`;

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
                onchange="updateMemberRank(${member.id}, this.value, this)"
                aria-label="Patente"
                class="bg-tactical-800 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-2 text-xs font-extrabold text-amber-400 outline-none shrink-0${rankError && !member.rank ? ' rank-error' : ''}"
              >
                <option value="" ${!member.rank ? 'selected' : ''}>ESCOLHA</option>
                <option value="CEL" ${member.rank === 'CEL' ? 'selected' : ''}>CEL</option>
                <option value="TC" ${member.rank === 'TC' ? 'selected' : ''}>TC</option>
                <option value="MAJ" ${member.rank === 'MAJ' ? 'selected' : ''}>MAJ</option>
                <option value="CAP" ${member.rank === 'CAP' ? 'selected' : ''}>CAP</option>
                <option value="TEN" ${member.rank === 'TEN' ? 'selected' : ''}>TEN</option>
                <option value="ST" ${member.rank === 'ST' ? 'selected' : ''}>ST</option>
                <option value="SGT" ${member.rank === 'SGT' ? 'selected' : ''}>SGT</option>
                <option value="CB" ${member.rank === 'CB' ? 'selected' : ''}>CB</option>
                <option value="SD" ${member.rank === 'SD' ? 'selected' : ''}>SD</option>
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

    // ==================== GERAÇÃO DA MENSAGEM ====================
    function generateMessageText() {
      const selectCia = document.getElementById('select-cia').value;
      const customCia = document.getElementById('input-custom-cia').value.trim().toUpperCase();
      const ciaText = selectCia === 'OUTROS' ? (customCia || 'OUTROS') : selectCia;

      const dateIso = document.getElementById('input-date').value;
      const formattedDate = formatDatePtBr(dateIso);
      document.getElementById('formatted-date-badge').textContent = formattedDate;

      const vtr = document.getElementById('input-vtr').value.trim() || '5625';
      const kmInicial = document.getElementById('input-km-inicial').value.trim() || '48.915';
      const kmFinal = document.getElementById('input-km-final').value.trim() || '______';
      const obs = document.getElementById('input-obs').value.trim();

      if (currentMode === 'desativar') {
        const iniNum = parseKmNumber(kmInicial);
        const fimNum = parseKmNumber(kmFinal);
        const diff = fimNum - iniNum;
        const rodadoEl = document.getElementById('km-rodado-display');
        if (fimNum > 0 && diff >= 0) {
          rodadoEl.textContent = `${diff.toLocaleString('pt-BR')} km`;
          rodadoEl.className = 'w-full bg-slate-950/70 border border-emerald-500/30 rounded-xl px-3.5 py-3 text-sm font-mono text-emerald-400 font-bold';
        } else if (fimNum > 0 && diff < 0) {
          rodadoEl.textContent = 'KM final menor que inicial';
          rodadoEl.className = 'w-full bg-slate-950/70 border border-rose-500/40 rounded-xl px-3.5 py-3 text-xs font-mono text-rose-400 font-bold';
        } else {
          rodadoEl.textContent = '0 km';
          rodadoEl.className = 'w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-3 text-sm font-mono text-amber-400 font-bold';
        }
      }

      const headerAction = currentMode === 'desativar'
        ? `*DESATIVAÇÃO DO SERVIÇO - 24H DIA ${formattedDate}`
        : `*ATIVAÇÃO DO SERVIÇO - 24H DIA ${formattedDate}`;

      const kmSection = currentMode === 'desativar'
        ? `KM inicial: ${kmInicial}\nKM final: ${kmFinal}`
        : `KM inicial: ${kmInicial}`;

      const membersLines = teamMembers.map((m, idx) => {
        const baseName = (m.name || '').trim().toUpperCase();
        const rankPart = (m.rank || '').trim().toUpperCase();
        const namePart = baseName
          ? (rankPart && !baseName.startsWith(rankPart + ' ') ? `${rankPart} ${baseName}` : baseName)
          : (rankPart || '________');
        const phonePart = (idx === 0 && (m.phone || '').trim()) ? ` ${formatPhoneBR(m.phone)}` : '';
        const roles = memberRoles(m);
        const spacing = roles[0] === 'MOT' ? ' ' : '  ';
        return `*${roles.join('/')}*:${spacing}${namePart}${phonePart}`;
      }).join('\n');

      const obsSection = (currentMode === 'desativar' && obs)
        ? `\n\n*OBS:* ${obs}`
        : '';

      const linkedPhones = TELEFONES_POR_CIA[selectCia];
      const phonesSection = (linkedPhones && linkedPhones.length > 0)
        ? `\n\n\n${linkedPhones.join('\n')}`
        : '\n';

      return `*🚨7°BPM - ARAGUARI🚨*
  *${ciaText}*

${headerAction}
*EQUIPE DE SERVIÇO:*
  
VTR: ${vtr}

${kmSection}

${membersLines}${obsSection}${phonesSection}

*⚡🇧🇷 ARAGUARI 🇧🇷*`;
    }

    function updatePreview() {
      const text = generateMessageText();
      document.getElementById('whatsapp-preview').textContent = text;
      saveStateToStorage();
    }

    // ==================== PERSISTÊNCIA LOCAL ====================
    function saveStateToStorage() {
      const payload = {
        ciaSelect: document.getElementById('select-cia').value,
        ciaOutros: document.getElementById('input-custom-cia').value,
        date: document.getElementById('input-date').value,
        vtr: document.getElementById('input-vtr').value,
        kmInicial: document.getElementById('input-km-inicial').value,
        kmFinal: document.getElementById('input-km-final').value,
        obs: document.getElementById('input-obs').value,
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
          document.getElementById('input-vtr').value = '5625';
          document.getElementById('input-km-inicial').value = '48.915';
          return;
        }
        const data = JSON.parse(raw);
        if (data.ciaSelect) document.getElementById('select-cia').value = data.ciaSelect;
        if (typeof data.ciaOutros === 'string') {
          document.getElementById('input-custom-cia').value = data.ciaOutros;
          document.getElementById('custom-cia-counter').textContent = `${data.ciaOutros.length}/20`;
        }
        document.getElementById('input-date').value = data.date || '2026-12-02';
        document.getElementById('input-vtr').value = data.vtr || '5625';
        document.getElementById('input-km-inicial').value = data.kmInicial || '48.915';
        if (typeof data.kmFinal === 'string') document.getElementById('input-km-final').value = data.kmFinal;
        if (typeof data.obs === 'string') document.getElementById('input-obs').value = data.obs;

        if (Array.isArray(data.teamMembers) && data.teamMembers.length > 0) {
          teamMembers = data.teamMembers.map((m, idx) => {
            const cleanName = (m.name || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s.']/g, '').toUpperCase();
            const savedRank = (m.rank || '').trim().toUpperCase();
            const rankFromName = RANKS.find(r => cleanName === r || cleanName.startsWith(r + ' '));
            const rank = savedRank || rankFromName || '';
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
        summary.textContent = `VTR: ${data.vtr || '5625'} • ${ciaLabel} • KM Inicial: ${data.kmInicial || '48.915'}`;
        banner.classList.remove('hidden');
      } catch (e) {
        banner.classList.add('hidden');
      }
    }

    function resetCurrentForm() {
      rankError = false;
      document.getElementById('select-cia').value = '1ªCIA / PORTO-GRANDE';
      document.getElementById('input-custom-cia').value = '';
      document.getElementById('custom-cia-counter').textContent = '0/20';
      document.getElementById('input-date').value = getTodayISO();
      document.getElementById('input-vtr').value = '';
      document.getElementById('input-km-inicial').value = '';
      document.getElementById('input-km-final').value = '';
      document.getElementById('input-obs').value = '';
      teamMembers = [
        { id: Date.now() + 1, role: 'CMT', roles: ['CMT'], rank: '', name: '', phone: '' }
      ];
      handleCiaChange();
      renderTeamList();
      updatePreview();
      showToast('Campos reiniciados!', '🧹');
    }

    // ==================== VALIDAÇÃO DA PATENTE ====================
    // "ESCOLHA" (sem patente) é sempre uma escolha inválida: não dá para
    // copiar nem enviar no WhatsApp sem escolher a patente de todos.
    function validateRanks() {
      if (teamMembers.every(m => (m.rank || '').trim())) {
        rankError = false;
        return true;
      }
      rankError = true;
      renderTeamList();
      showToast('Escolha a patente de todos os integrantes para continuar.', '⚠️');
      const selects = document.querySelectorAll('#team-list select[aria-label="Patente"]');
      const firstEmpty = Array.from(selects).find(el => !el.value);
      if (firstEmpty) firstEmpty.focus();
      const teamList = document.getElementById('team-list');
      if (teamList) teamList.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }

    // ==================== COPIAR E WHATSAPP ====================
    function copyText() {
      if (!validateRanks()) return;
      const text = generateMessageText();
      saveStateToStorage();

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
          showToast('Texto copiado para a área de transferência!', '✓');
        } else {
          showToast('Selecione o texto na prévia para copiar.', 'ℹ️');
        }
      } catch (e) {
        showToast('Não foi possível copiar automaticamente.', '⚠️');
      }

      document.body.removeChild(ta);
    }

    function sendWhatsApp() {
      if (!validateRanks()) return;
      const text = generateMessageText();
      saveStateToStorage();
      const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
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
      loadStateFromStorage();
      applyModeUI(mode);
    });
