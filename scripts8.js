

    /********************************************************************
     * 8. SIMPLE LEFT/RIGHT CAROUSEL CHARACTER SELECTION
     ********************************************************************/
    function assignDistinctAICharacters(humanCharId) {
      const humanChar = getCharById(humanCharId);
      if (state.players[0]) {
        state.players[0].isAI = false;
        state.players[0].charId = humanChar.id;
        state.players[0].tokenName = humanChar.name;
        state.players[0].avatar = humanChar.img;
      }
      const remainingChars = CHARACTER_ROSTER.filter(c => c.id !== humanChar.id);
      for (let i = 1; i < state.players.length; i++) {
        const aiChar = remainingChars[(i - 1) % remainingChars.length];
        state.players[i].isAI = true;
        state.players[i].charId = aiChar.id;
        state.players[i].tokenName = aiChar.name;
        state.players[i].avatar = aiChar.img;
      }
    }

    function selectHumanCharacterById(charId) {
      assignDistinctAICharacters(charId);
      sfxBuild();
      setPreviewCharacterModel(charId);
      rebuildPlayerTokensOnBoard();
      updateHUD();
      renderCharSelectModal();
    }

    function stepCharacterCarousel(direction) {
      const humanPlayer = state.players[0];
      const curId = humanPlayer ? humanPlayer.charId : state.previewCharId;
      const curIdx = Math.max(0, CHARACTER_ROSTER.findIndex(c => c.id === curId));
      const nextIdx = (curIdx + direction + CHARACTER_ROSTER.length) % CHARACTER_ROSTER.length;
      selectHumanCharacterById(CHARACTER_ROSTER[nextIdx].id);
    }

    function renderCharSelectModal() {
      const gridBox = document.getElementById('character-grid-container');
      if (!gridBox) return;

      const humanPlayer = state.players[0];
      const humanChar = getCharById(humanPlayer ? humanPlayer.charId : 'vku');

      gridBox.innerHTML = CHARACTER_ROSTER.map((ch) => {
        const isMyChar = humanChar.id === ch.id;
        return `
          <button type="button" data-char-id="${ch.id}" title="${ch.name}" class="char-card ${isMyChar ? 'active' : ''}">
            <span class="check-badge absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#D9232A] text-white text-[10px] font-black items-center justify-center shadow">✓</span>
            <img src="${ch.img}" alt="${ch.name}" class="w-12 h-12 sm:w-14 sm:h-14 object-contain" />
            <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-700 truncate w-full text-center leading-tight">
              ${ch.shortTag || ch.name}
            </span>
          </button>
        `;
      }).join('');

      gridBox.querySelectorAll('.char-card').forEach(btn => {
        btn.addEventListener('click', () => {
          const cid = btn.getAttribute('data-char-id');
          selectHumanCharacterById(cid);
        });
      });
    }

    function applyCustomHumanName(rawName) {
      const cleaned = (rawName || '').trim() || 'Người Chơi';
      INITIAL_PLAYERS[0].name = cleaned;
      if (state.players[0]) {
        state.players[0].name = cleaned;
      }
      const inputEl = document.getElementById('input-human-player-name');
      if (inputEl && inputEl.value !== cleaned && document.activeElement !== inputEl) {
        inputEl.value = cleaned;
      }
      // Refresh player 0's 3D overhead shape-text texture if it changed
      if (tokenGroups[0] && tokenGroups[0].userData.nameSprite && tokenGroups[0].userData.lastRenderedName !== cleaned) {
        tokenGroups[0].userData.nameSprite.material.map = createPlayerOverheadShapeTexture(cleaned, state.players[0].color);
        tokenGroups[0].userData.nameSprite.material.needsUpdate = true;
        tokenGroups[0].userData.lastRenderedName = cleaned;
      }
      updateHUD();
    }

    function focusCameraOnPlayerToken(playerIdx) {
      const p = state.players[playerIdx];
      const token = tokenGroups[playerIdx];
      if (!p || !token) return;

      // Show overhead 3D shape text & ground ring on the selected player's character
      state.focusedPlayerIndex = playerIdx;
      tokenGroups.forEach((tk, idx) => {
        if (tk.userData.nameSprite) {
          if (idx === playerIdx && tk.userData.lastRenderedName !== state.players[idx].name) {
            tk.userData.nameSprite.material.map = createPlayerOverheadShapeTexture(state.players[idx].name, state.players[idx].color);
            tk.userData.nameSprite.material.needsUpdate = true;
            tk.userData.lastRenderedName = state.players[idx].name;
          }
          tk.userData.nameSprite.visible = (idx === playerIdx);
        }
        if (tk.userData.focusRing) {
          tk.userData.focusRing.visible = (idx === playerIdx);
        }
      });

      const targetX = token.position.x;
      const targetZ = token.position.z;
      const desiredTheta = Math.atan2(targetX, targetZ) + 0.32;
      if (typeof window.startSmoothCameraGlide === 'function') {
        window.startSmoothCameraGlide({
          targetX,
          targetY: 1.45,
          targetZ,
          radius: 17.5,
          zoom: 1.0,
          phi: 0.66,
          theta: desiredTheta,
          duration: 580
        });
      }
    }

    function renderPlayerAssetPanel(playerIdx) {
      const p = state.players[playerIdx];
      const panel = document.getElementById('player-asset-panel');
      if (!p || !panel) return;

      const ch = getCharById(p.charId);
      const curTile = BOARD_TILES[p.position];
      const netWorth = p.bankrupt ? 0 : calculateNetWorth(p);
      const ownedIds = Object.keys(state.ownership)
        .map(Number)
        .filter(tid => state.ownership[tid].ownerId === p.id);

      document.getElementById('player-panel-color-bar').style.background = p.color;
      document.getElementById('player-panel-avatar').src = ch.img;
      document.getElementById('player-panel-name').textContent = p.name;
      document.getElementById('player-panel-name').style.color = p.color;

      const roleEl = document.getElementById('player-panel-role');
      roleEl.textContent = p.isAI ? 'MÁY' : 'BẠN';
      roleEl.className = p.isAI
        ? 'text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-50 text-[#0052A5] border border-blue-200'
        : 'text-[10px] font-black px-1.5 py-0.5 rounded bg-[#D9232A] text-white shadow-sm';

      const locEl = document.getElementById('player-panel-location');
      if (p.bankrupt) {
        locEl.textContent = '💥 Đã phá sản';
        locEl.className = 'text-[11px] text-[#D9232A] font-bold mt-0.5';
      } else if (p.inJail) {
        locEl.textContent = `🔒 Đang ở Ô #10 Học lại (${p.jailTurns} lượt)`;
        locEl.className = 'text-[11px] text-amber-600 font-bold mt-0.5';
      } else {
        locEl.textContent = `📍 Đang ở Ô #${p.position} (${curTile ? curTile.name : ''})`;
        locEl.className = 'text-[11px] text-[#0052A5] font-semibold mt-0.5';
      }

      document.getElementById('player-panel-cash').textContent = formatMoney(p.money);
      document.getElementById('player-panel-networth').textContent = formatMoney(netWorth);
      document.getElementById('player-panel-cards').textContent = `${p.freeCards.length} thẻ`;
      document.getElementById('player-panel-deed-count').textContent = `${ownedIds.length} ô`;

      const listEl = document.getElementById('player-panel-props-list');
   if (ownedIds.length === 0) {
     listEl.innerHTML = `<div class="text-xs text-slate-500 font-medium text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-300">${p.name} hiện chưa sở hữu khế đất nào.</div>`;
   } else {
     const isHumanSelf = !p.isAI;
     listEl.innerHTML = ownedIds.map(tid => {
       const t = BOARD_TILES[tid];
       const own = state.ownership[tid];
       const mortVal = t.mortgage || Math.floor(t.price / 2);
       const canRedeemNow = isHumanSelf && own.mortgaged && p.money >= mortVal && !state.isRolling && !state.isMoving;
       const lvLabel = own.mortgaged ? 'THẾ CHẤP' : `LV.${(own.houses || 0) + 1}`;
       const rentStr = own.mortgaged
         ? 'Miễn thuê'
         : (t.type === 'utility' ? 'x4/x10 XX' : formatMoney(calculateExactRent(t, 7)));

       return `
         <div data-panel-tile="${t.id}" class="player-panel-prop-item cursor-pointer flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 hover:bg-blue-50/80 border border-slate-200 hover:border-blue-300 transition">
           <div class="flex items-center gap-2 min-w-0">
             <span class="w-2.5 h-7 rounded-full shrink-0" style="background:${t.color}"></span>
             <div class="truncate">
               <div class="text-xs font-extrabold text-slate-900 truncate">${t.name} <span class="text-[10px] text-slate-500 font-bold">(#${t.id})</span></div>
               <div class="text-[10px] text-slate-500 font-semibold">Giá: ${formatMoney(t.price)} • Thuê: <strong class="text-emerald-600 font-extrabold">${rentStr}</strong></div>
             </div>
           </div>
           <div class="flex items-center gap-1.5 shrink-0">
             ${isHumanSelf && own.mortgaged ? `
               <button type="button" data-panel-redeem="${t.id}" ${canRedeemNow ? '' : 'disabled'}
                 title="${canRedeemNow ? `Chuộc lại ${t.name} với giá ${formatMoney(mortVal)}` : `Cần ${formatMoney(mortVal)} để chuộc lại`}"
                 class="btn-panel-redeem text-[10px] font-black px-2 py-1 rounded-md transition ${canRedeemNow ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm cursor-pointer' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">
                 🔓 Chuộc (-${formatMoney(mortVal)})
               </button>
             ` : `
               <span class="text-[10px] font-black px-2 py-0.5 rounded-md ${own.mortgaged ? 'bg-rose-50 text-[#D9232A] border border-rose-200' : 'bg-amber-50 text-amber-700 border border-amber-300'}">${lvLabel}</span>
             `}
           </div>
         </div>
       `;
     }).join('');

     listEl.querySelectorAll('.player-panel-prop-item').forEach(row => {
       row.addEventListener('click', (e) => {
         if (e.target.closest('.btn-panel-redeem')) return;
         const tid = Number(row.getAttribute('data-panel-tile'));
         showTileTooltip(tid);
       });
     });

     listEl.querySelectorAll('.btn-panel-redeem').forEach(btn => {
       btn.addEventListener('click', (e) => {
         e.stopPropagation();
         const tid = Number(btn.getAttribute('data-panel-redeem'));
         if (unmortgageTile(p, BOARD_TILES[tid])) {
           renderPlayerAssetPanel(playerIdx);
         }
       });
     });
   }

      panel.classList.remove('hidden');
    }

    function inspectAndFocusPlayer(playerIdx) {
      sfxStep();
      focusCameraOnPlayerToken(playerIdx);
      renderPlayerAssetPanel(playerIdx);
    }

    function closePlayerAssetPanel() {
      const panel = document.getElementById('player-asset-panel');
      if (panel) panel.classList.add('hidden');
      state.focusedPlayerIndex = null;
      tokenGroups.forEach(tk => {
        if (tk.userData.nameSprite) tk.userData.nameSprite.visible = false;
        if (tk.userData.focusRing) tk.userData.focusRing.visible = false;
      });
    }

    function openCharSelectModal() {
      const p = state.players[0];
      if (p) {
        setPreviewCharacterModel(p.charId);
        const inputEl = document.getElementById('input-human-player-name');
        if (inputEl) inputEl.value = p.name;
      }
      renderCharSelectModal();
      document.getElementById('char-select-modal').classList.remove('hidden');
      setTimeout(resizePreviewTurntable, 40);
    }

    function closeCharSelectModal() {
      const inputEl = document.getElementById('input-human-player-name');
      if (inputEl) {
        applyCustomHumanName(inputEl.value);
      }
      document.getElementById('char-select-modal').classList.add('hidden');
      const cur = state.players[state.currentPlayerIndex];
      if (cur && cur.isAI && !state.isRolling && !state.isMoving && !state.modalOpen && !state.gameOver) {
        triggerTurnAction();
      }
    }

    function rollForFirstPlayer() {
      sfxDice();
      let bestIdx = 0;
      let bestScore = -1;
      const summary = [];
      state.players.forEach((p, idx) => {
        const r = Math.floor(Math.random() * 11) + 2;
        summary.push(`${p.name}: ${r} nút`);
        if (r > bestScore) {
          bestScore = r;
          bestIdx = idx;
        }
      });
      state.currentPlayerIndex = bestIdx;
      state.doublesStreak = 0;
      const winner = state.players[bestIdx];
      addLog(`🎲 Đổ xúc xắc chọn người đi đầu: ${summary.join(' | ')} ➔ ${winner.name} đi đầu!`);
      showToast(`🎲 Kết quả chọn người đi đầu: ${winner.name} cao nhất (${bestScore} nút) và được đi trước!`);
      updateHUD();
    }

    

    /********************************************************************
     * 9. CORE GAMEPLAY ENGINE
     ********************************************************************/
    function initNewGame(preserveChoices = false) {
      const prevHumanCharId = preserveChoices && state.players[0] ? state.players[0].charId : INITIAL_PLAYERS[0].charId;
      const aiNames = getRandomAINames(3);

      state.players = INITIAL_PLAYERS.map((p, idx) => {
        const ch = getCharById(p.charId);
        return {
          ...p,
          name: idx === 0 ? p.name : aiNames[idx - 1],
          tokenName: ch.name,
          avatar: ch.img,
          money: 200,
          position: 0,
          lapCount: 1,
          inJail: false,
          jailTurns: 0,
          freeCards: [],
          skipTurns: 0,
          freeRentOnce: false,
          bankrupt: false
        };
      });

      assignDistinctAICharacters(prevHumanCharId);

      state.ownership = {};
      state.bankHouses = 32;
      state.bankHotels = 12;
      state.chanceDeck = shuffleArray(INITIAL_CHANCE_CARDS);
      state.chestDeck = shuffleArray(INITIAL_CHEST_CARDS);
      state.currentPlayerIndex = 0;
      state.doublesStreak = 0;
      state.lastMoveWasDouble = false;
      state.isRolling = false;
      state.isMoving = false;
      state.modalOpen = false;
      state.gameOver = false;
      state.logs = [];

      Object.keys(houseMeshesByTile).forEach(k => {
        boardGroup.remove(houseMeshesByTile[k]);
      });
      houseMeshesByTile = {};
      if (window.preplacedBuildingsByTile) {
        Object.values(window.preplacedBuildingsByTile).forEach(holder => {
          if (holder.userData && holder.userData.campusModel) {
            holder.userData.campusModel.scale.set(1.50, 1.56, 1.50);
          }
        });
      }
const diceBadge = document.getElementById('dice-result-badge');
      if (diceBadge) diceBadge.classList.add('hidden');
      if (window.stepHighlightMesh) window.stepHighlightMesh.visible = false;

      if (typeof window.stopVictoryCelebration === 'function') {
        window.stopVictoryCelebration();
      }
      if (typeof window.stopFailSubjectFX === 'function') {
        window.stopFailSubjectFX();
      }
      if (typeof window.resetAITradeState === 'function') {
        window.resetAITradeState();
      }
      if (typeof window.stopStepMovementFX === 'function') {
        window.stopStepMovementFX();
      }
      if (typeof window.stopDrawCard3DFX === 'function') {
        window.stopDrawCard3DFX();
      }
      window._prevPlayerMoney = {};
      state.players.forEach((p, idx) => {
        window._prevPlayerMoney[idx] = p.money;
      });

      rebuildPlayerTokensOnBoard();
      addLog('Khởi tạo ván mới Cờ Tỷ Phú VKU 3D: Mỗi người nhận $200 vốn khởi đầu.');
      updateHUD();
    }

    function updateHUD() {
      if (!window._prevPlayerMoney) window._prevPlayerMoney = {};
      state.players.forEach((p, idx) => {
        const ch = getCharById(p.charId);
        const card = document.getElementById(`player-card-${idx}`);
        const nameEl = document.getElementById(`player-name-${idx}`);
        const moneyEl = document.getElementById(`player-money-${idx}`);
        const avatarEl = document.getElementById(`player-avatar-${idx}`);
        const aiBadge = document.getElementById(`badge-ai-${idx}`);
        const jailBadge = document.getElementById(`badge-jail-${idx}`);

        const prevMoney = window._prevPlayerMoney[idx];
        if (typeof prevMoney === 'number' && prevMoney !== p.money) {
          const delta = p.money - prevMoney;
          if (typeof window.spawnFloatingMoneyDelta === 'function') {
            window.spawnFloatingMoneyDelta(idx, delta);
          }
        }
        window._prevPlayerMoney[idx] = p.money;

        if (nameEl) nameEl.textContent = p.name;
        if (moneyEl) moneyEl.textContent = formatMoney(p.money);
        if (avatarEl) avatarEl.src = ch.img;
        if (aiBadge) aiBadge.classList.toggle('hidden', !p.isAI);
        if (jailBadge) {
          jailBadge.classList.toggle('hidden', !p.inJail);
          if (p.inJail) jailBadge.textContent = `🔒HỌC LẠI ${p.jailTurns}`;
        }
        if (card) {
          card.classList.toggle('active-turn', idx === state.currentPlayerIndex && !p.bankrupt);
          card.classList.toggle('bankrupt', p.bankrupt);
        }
      });

      const cur = state.players[state.currentPlayerIndex];
      if (cur) {
        document.getElementById('turn-text').textContent = `Lượt: ${cur.name}${cur.inJail ? ` [Học lại ${cur.jailTurns}]` : ''}`;
        document.getElementById('turn-dot').style.backgroundColor = cur.color;
      }

      const doublesEl = document.getElementById('doubles-badge');
      if (doublesEl) {
        if (state.doublesStreak > 0) {
          doublesEl.textContent = `🎲 SỐ ĐÔI x${state.doublesStreak}`;
          doublesEl.classList.remove('hidden');
        } else {
          doublesEl.classList.add('hidden');
        }
      }

      const bhEl = document.getElementById('bank-houses-count');
      const bhtEl = document.getElementById('bank-hotels-count');
      if (bhEl) bhEl.textContent = `🏠 ${state.bankHouses}/32`;
      if (bhtEl) bhtEl.textContent = `🏨 ${state.bankHotels}/12`;

      const totalBuyable = BOARD_TILES.filter(t => t.price).length;
      const ownedCount = Object.keys(state.ownership).length;
      document.getElementById('tile-counter-badge').textContent = `${ownedCount}/${totalBuyable} Khế Đất`;

      const goBtn = document.getElementById('btn-go');
      const goWrapper = document.getElementById('go-btn-wrapper');
      const isMyTurnReady = Boolean(
        cur &&
        !cur.isAI &&
        !cur.bankrupt &&
        !state.isRolling &&
        !state.isMoving &&
        !state.modalOpen &&
        !state.gameOver
      );
      if (goBtn) goBtn.disabled = !isMyTurnReady;
      if (goWrapper) goWrapper.classList.toggle('go-hidden', !isMyTurnReady);
      if (typeof state.focusedPlayerIndex === 'number' && state.focusedPlayerIndex !== null) {
        const panel = document.getElementById('player-asset-panel');
        if (panel && !panel.classList.contains('hidden')) {
          renderPlayerAssetPanel(state.focusedPlayerIndex);
        }
      }
    }

    function triggerTurnAction() {
      const charModal = document.getElementById('char-select-modal');
      if (charModal && !charModal.classList.contains('hidden')) return;

      const player = state.players[state.currentPlayerIndex];
      if (!player || player.bankrupt || state.isRolling || state.isMoving || state.modalOpen) return;

      if (player.inJail) {
        if (player.isAI) {
          handleAIJailTurn(player);
        } else {
          openJailDecisionModal(player);
        }
        return;
      }

      executeDiceRoll(player, false);
    }

    function openJailDecisionModal(player) {
      state.modalOpen = true;
      updateHUD();
      const modal = document.getElementById('action-modal');
      document.getElementById('modal-color-bar').style.background = '#475569';
      document.getElementById('modal-title').textContent =
    `🔒 Đang Học Lại (${player.name} - Lượt ${player.jailTurns + 1})`;

      document.getElementById('modal-badge').textContent = 'Ô #10 Học Lại';

      document.getElementById('modal-desc').textContent =
    'Bạn có thể nộp $500 học phí học lại hoặc dùng Thẻ Miễn Học Lại TRƯỚC khi đổ xúc xắc, hoặc thử vận may đổ ra Số Đôi. Không giới hạn số lượt!';
      document.getElementById('modal-stats').innerHTML = `
        <div class="flex justify-between"><span>Số dư hiện tại:</span><strong class="text-emerald-400">${formatMoney(player.money)}</strong></div>
        <div class="flex justify-between"><span>Thẻ Miễn Học Lại đang giữ:</span><strong class="text-amber-300">${player.freeCards.length} thẻ</strong></div>
        <div class="flex justify-between"><span>Số lượt đã ở ô Học lại:</span><strong>${player.jailTurns} lượt</strong></div>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';

      const rollBtn = document.createElement('button');
      rollBtn.className = 'px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs';
      rollBtn.textContent = '🎲 Đổ xúc xắc cầu Số Đôi';
      rollBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        executeDiceRoll(player, true);
      });
      actions.appendChild(rollBtn);

      if (player.freeCards.length > 0) {
        const cardBtn = document.createElement('button');
        cardBtn.className = 'px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs';
        cardBtn.textContent = '🎟️ Dùng Thẻ Miễn Học Lại';
        cardBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          state.modalOpen = false;
          useFreeJailCard(player);
          executeDiceRoll(player, false);
        });
        actions.appendChild(cardBtn);
      }

      if (player.money >= 500) {
        const payBtn = document.createElement('button');
        payBtn.className = 'px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs';
        payBtn.textContent = '💵 Nộp $500 đi ngay';
        payBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          state.modalOpen = false;
          player.money -= 500;
          player.inJail = false;
          player.jailTurns = 0;
          syncTokenPositions();
          sfxCash();
          addLog(`${player.name} nộp $500 phí học lại trước khi đổ xúc xắc.`);
          showToast(`🎓 ${player.name} đã nộp $500 qua môn và rời phòng học lại!`);
          updateHUD();
          executeDiceRoll(player, false);
        });
        actions.appendChild(payBtn);
      }

      modal.classList.remove('hidden');
    }

    function useFreeJailCard(player) {
      if (!player.freeCards || player.freeCards.length === 0) return;
      const usedCard = player.freeCards.shift();
      if (usedCard.deck === 'chance') {
        state.chanceDeck.push(usedCard);
      } else {
        state.chestDeck.push(usedCard);
      }
      player.inJail = false;
      player.jailTurns = 0;
      syncTokenPositions();
      sfxCash();
      addLog(`${player.name} sử dụng Thẻ Miễn Học Lại.`);
      showToast(`🎟️ ${player.name} đã dùng Thẻ Miễn Học Lại!`);
      updateHUD();
    }

    function handleAIJailTurn(player) {
      if (player.freeCards.length > 0) {
        useFreeJailCard(player);
        executeDiceRoll(player, false);
        return;
      }
      if (player.money >= 1500) {
        player.money -= 500;
        player.inJail = false;
        player.jailTurns = 0;
        syncTokenPositions();
        addLog(`${player.name} (Máy) nộp $500 trước khi đổ xúc xắc.`);
        showToast(`🎓 ${player.name} nộp $500 qua môn!`);
        updateHUD();
        executeDiceRoll(player, false);
        return;
      }
      executeDiceRoll(player, true);
    }

    function sendPlayerToJail(player, reasonMsg, options = {}) {
      const fromTileId = player.position;
      state.doublesStreak = 0;
      state.lastMoveWasDouble = false;

      const finalizeJailLanding = () => {
        player.position = 10;
        player.inJail = true;
        player.jailTurns = 0;
        state.isMoving = false;
        syncTokenPositions();
        addLog(`📚 ${player.name} phải về phòng Học lại (#10): ${reasonMsg} (Không được lĩnh $200).`);
        showToast(`🚨 ${player.name} RỚT MÔN: ${reasonMsg}!`);
        updateHUD();
        advanceToNextPlayerTurn();
      };

      const startFlightToStudyRoom = () => {
        if (typeof window.animateTokenToStudyRoom === 'function') {
          window.animateTokenToStudyRoom(player, fromTileId, finalizeJailLanding);
        } else {
          finalizeJailLanding();
        }
      };

      // Phát hiệu ứng cảnh báo Rớt Môn (Âm thanh + Sóng đỏ & điểm F văng trên bàn cờ + Viền đỏ màn hình)
      if (typeof window.playFailSubjectSFX === 'function') {
        window.playFailSubjectSFX();
      } else {
        sfxPay();
      }
      if (typeof window.spawnFailSubjectBoardFX === 'function') {
        window.spawnFailSubjectBoardFX(fromTileId);
      }

      // Nếu đi từ Ô #30 Rớt môn hoặc Đổ 3 Số Đôi -> hiện Hộp thoại Sân khấu 3D Rớt Môn trước khi bay về Ô #10
      if (!options.skipModal && typeof window.openFailSubjectModal === 'function') {
        window.openFailSubjectModal(player, reasonMsg, startFlightToStudyRoom);
      } else {
        startFlightToStudyRoom();
      }
    }

    function executeDiceRoll(player, rollingInJail) {
      state.isRolling = true;
      updateHUD();
      sfxDice();

      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const sum = d1 + d2;
      const isDouble = (d1 === d2);
      state.lastDiceSum = sum;

      const duration = state.fastMode ? 300 : 720;
      const start = performance.now();

      diceMeshes.forEach((die, idx) => {
        const tumbleMats = (window.diceTumbleMaterialsByDie && window.diceTumbleMaterialsByDie[idx]) || window.diceTumbleMaterials;
        if (tumbleMats) die.material = tumbleMats;
      });

      function animateDice(now) {
        const t = Math.min(1, (now - start) / duration);
        diceMeshes.forEach((die, idx) => {
          die.position.y = 1.19 + Math.sin(t * Math.PI) * 3.4;
          die.rotation.x += 0.35 * (idx + 1);
          die.rotation.z += 0.28 * (2 - idx);
        });
        if (t < 1) {
          requestAnimationFrame(animateDice);
        } else {
          const rolledValues = [d1, d2];
          diceMeshes.forEach((die, idx) => {
            die.position.y = 1.19;
            die.rotation.set(0, 0, 0);
            const singleMap = (window.diceSingleFaceMatsByDie && window.diceSingleFaceMatsByDie[idx]) || window.diceSingleFaceMat;
            if (singleMap && singleMap[rolledValues[idx]]) {
              die.material = Array(6).fill(singleMap[rolledValues[idx]]);
            }
          });
          const badge = document.getElementById('dice-result-badge');
          badge.innerHTML = `<span class="inline-flex items-center gap-1">${createDicePipHTML(d1, 'red')} <span>+</span> ${createDicePipHTML(d2, 'blue')} <span class="ml-1">= ${sum} ô${isDouble ? ' (ĐÔI!)' : ''}</span></span>`;
          badge.classList.remove('hidden');
          state.isRolling = false;

          
if (rollingInJail) {
    if (isDouble) {
        player.inJail = false;
        player.jailTurns = 0;
        state.doublesStreak = 0;
        state.lastMoveWasDouble = false;

        addLog(`🎲 ${player.name} đổ được Số Đôi (${d1}+${d2}) và qua môn miễn phí! Di chuyển ${sum} bước.`);
        showToast(`🎉 ${player.name} đổ ra Số Đôi (${d1}+${d2})! Qua môn miễn phí!`);

        updateHUD();
        movePlayerSteps(player, sum);
    } else {
        player.jailTurns++;

        addLog(`🔒 ${player.name} đổ ${d1}+${d2} (chưa ra số đôi). Tiếp tục ở ô Học lại (Lượt ${player.jailTurns}).`);
        showToast(`🔒 Chưa ra Số Đôi! ${player.name} tiếp tục ở ô Học lại.`);

        updateHUD();
        advanceToNextPlayerTurn();
    }

    return;
}

          if (isDouble) {
            state.doublesStreak++;
            if (state.doublesStreak >= 3) {
              sendPlayerToJail(player, `Đổ Số Đôi 3 lần liên tiếp (${d1}+${d2})`);
              return;
            }
            state.lastMoveWasDouble = true;
            addLog(`🎲 ${player.name} đổ được SỐ ĐÔI (${d1}+${d2} = ${sum}, lần ${state.doublesStreak}/3)! Được quyền đổ tiếp 1 lượt nữa.`);
          } else {
            state.doublesStreak = 0;
            state.lastMoveWasDouble = false;
            addLog(`🎲 ${player.name} đổ xúc xắc được ${d1} + ${d2} = ${sum} nút.`);
          }

          updateHUD();
          movePlayerSteps(player, sum);
        }
      }
      requestAnimationFrame(animateDice);
    }

    function movePlayerSteps(player, stepsRemaining, collectGoSalary = true) {
      if (typeof window.animateSmoothPlayerSteps === 'function') {
        window.animateSmoothPlayerSteps(player, stepsRemaining, collectGoSalary);
        return;
      }
      state.isMoving = true;
      const totalSteps = Math.abs(stepsRemaining);
      let currentStepCount = 0;
      const startTileIndex = player.position;
      updateHUD();

      const stepDelay = state.fastMode ? 110 : 220;

      function doNextStep() {
        if (stepsRemaining === 0) {
          state.isMoving = false;
          if (state.cameraMode === 2) applyCameraPreset(2);
          const landedTile = BOARD_TILES[player.position];
          addLog(`📍 ${player.name} đi từ ô #${startTileIndex} đủ ${totalSteps} ô ➔ dừng tại ô #${player.position} (${landedTile.name}).`);
          handleTileLanding(player);
          return;
        }
        const goingForward = stepsRemaining > 0;
        stepsRemaining += goingForward ? -1 : 1;
        currentStepCount++;
        const prevPos = player.position;
        player.position = (player.position + (goingForward ? 1 : -1) + NUM_TILES) % NUM_TILES;

        if (window.stepHighlightMesh) {
          window.stepHighlightMesh.visible = false;
        }
        const steppedTile = BOARD_TILES[player.position];
        document.getElementById('turn-text').textContent = `${player.name}: Bước ${currentStepCount}/${totalSteps} ➔ Ô #${player.position} (${steppedTile.name})`;

        if (goingForward && collectGoSalary && player.position === 0 && prevPos !== 0) {
          player.lapCount = (player.lapCount || 1) + 1;
          player.money += 200;
          sfxCash();
          showToast(`🎉 ${player.name} qua ô Bắt đầu (Bước sang Vòng ${player.lapCount}), nhận +$200!`);
          addLog(`${player.name} đi qua trạm Bắt đầu (Vòng ${player.lapCount}), nhận +$200.`);
          updateHUD();
        }

        sfxStep();
        syncTokenPositions();
        const token = tokenGroups[player.id];
        if (token) token.position.y = 1.05;
        setTimeout(() => {
          if (token) token.position.y = (player.position === 10) ? 0.58 : 0.35;
          doNextStep();
        }, stepDelay);
      }

      doNextStep();
    }

    function handleTileLanding(player) {
      const tile = BOARD_TILES[player.position];
      updateHUD();

      if (tile.type === 'go') {
        showToast(`${player.name} dừng tại trạm Bắt đầu!`);
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (tile.type === 'jail_corner') {
        showToast(`👀 ${player.name} chỉ ghé qua ô Học lại (không mất phí).`);
        addLog(`${player.name} dừng tại ô Học lại.`);
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (tile.type === 'park') {
        showToast(`🎓 ${player.name} dừng nghỉ tại ô Thực tập (miễn phí).`);
        addLog(`${player.name} dừng nghỉ tại ô Thực tập.`);
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (tile.type === 'gotojail') {
        sendPlayerToJail(player, 'Đi vào ô Rớt môn (#30)');
        return;
      }

      if (tile.type === 'tax') {
        const currentLap = player.lapCount || 1;
        const tax = tile.taxAmount;

        // Miễn phí trong 5 vòng bản đồ đầu tiên (Vòng 1 đến hết Vòng 5)
        if (currentLap <= 5) {
          sfxCash();
          const freeMsg = `🎉 ${player.name} vào ô ${tile.name} nhưng đang ở Vòng ${currentLap}/5 nên được MIỄN PHÍ ${formatMoney(tax)}!`;
          addLog(freeMsg);
          showToast(freeMsg);
          completeCurrentMoveOrExtraRoll();
          return;
        }

        sfxPay();
        addLog(`💸 ${player.name} (Vòng ${currentLap}) vào ô ${tile.name}, phải nộp ${formatMoney(tax)} cho Ngân hàng.`);
        showToast(`💸 ${player.name} nộp ${tile.name}: ${formatMoney(tax)}!`);
        chargePlayerObligation(player, tax, 'bank', tile.name, () => {
          completeCurrentMoveOrExtraRoll();
        });
        return;
      }

      if (tile.type === 'chance' || tile.type === 'chest') {
        drawAndExecuteCard(player, tile.type === 'chance' ? 'chance' : 'chest');
        return;
      }

      const own = state.ownership[tile.id];
      if (!own) {
        if (player.isAI) {
          if (player.money >= tile.price) {
            buyProperty(player, tile);
          } else {
            addLog(`${player.name} bỏ qua mua ${tile.name}.`);
          }
          completeCurrentMoveOrExtraRoll();
        } else {
          openBuyPropertyModal(player, tile);
        }
        return;
      }

      if (own.ownerId === player.id) {
        const buildCheck = canBuildOnTile(player, tile);
        if (buildCheck.ok) {
          if (player.isAI) {
            if (player.money >= tile.houseCost + 100) {
              upgradePropertyEvenly(player, tile);
            }
            completeCurrentMoveOrExtraRoll();
          } else {
            openUpgradePropertyModal(player, tile);
          }
        } else {
          if (tile.type === 'property' && !own.mortgaged) {
            if (own.houses >= 5) {
              showToast(`🏆 ${player.name} ghé thăm ${tile.name} (Đã đạt LV.6 tối đa!).`);
            } else {
              showToast(`🏠 ${player.name} quay lại ${tile.name} (LV.${own.houses + 1}) — ${buildCheck.reason}.`);
            }
          } else {
            showToast(`${player.name} ghé thăm ${tile.name}.`);
          }
          completeCurrentMoveOrExtraRoll();
        }
        return;
      }

      const ownerIdNum = Number(own.ownerId);
      const owner = state.players.find(p => Number(p.id) === ownerIdNum) || state.players[ownerIdNum];
      if (!owner || owner.bankrupt) {
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (own.mortgaged) {
        showToast(`🏦 ${tile.name} của ${owner.name} đang thế chấp nên không thu tiền thuê!`);
        addLog(`${player.name} đi vào ${tile.name} (${owner.name}) nhưng ô đất đang thế chấp nên miễn tiền thuê.`);
        completeCurrentMoveOrExtraRoll();
        return;
      }
    if (player.freeRentOnce) {
        player.freeRentOnce = false;
        sfxCash();
        showToast(`🎟️ ${player.name} dùng quyền Miễn phí tiền thuê (CLB) tại ${tile.name}!`);
        addLog(`🎟️ ${player.name} được MIỄN PHÍ tiền thuê tại ${tile.name} nhờ thẻ Tham gia CLB.`);
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      const rentAmount = Number(calculateExactRent(tile, state.lastDiceSum)) || 0;
      sfxPay();

      chargePlayerObligation(player, rentAmount, owner.id, `Tiền thuê tại ${tile.name}`, () => {
        updateHUD();
        completeCurrentMoveOrExtraRoll();
      });
      
    }

    function drawAndExecuteCard(player, deckType) {
      const deck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
      if (deck.length === 0) {
        if (deckType === 'chance') state.chanceDeck = shuffleArray(INITIAL_CHANCE_CARDS);
        else state.chestDeck = shuffleArray(INITIAL_CHEST_CARDS);
      }
      const activeDeck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
      const card = activeDeck.shift();

      if (player.isAI) {
        showToast(`🃏 ${player.name} dừng tại ô #${player.position} và rút thẻ: "${card.title}"`);
        setTimeout(() => {
          executeCardEffect(player, card, activeDeck);
        }, state.fastMode ? 450 : 950);
      } else {
        openCardModal(player, card, activeDeck, deckType);
      }
    }

    function openChooseAnyTileModal(player) {
      state.modalOpen = true;
      updateHUD();
      const modal = document.getElementById('action-modal');
      modal.classList.remove('real-card-mode');
      document.getElementById('modal-color-bar').style.background = '#2563eb';
      document.getElementById('modal-title').textContent = '✈️ ĐI TRAO ĐỔI SINH VIÊN';
      document.getElementById('modal-badge').textContent = 'Chọn 1 ô bất kỳ';
      document.getElementById('modal-desc').textContent = 'Chọn địa điểm bất kỳ trên bàn cờ bạn muốn di chuyển tới (đi qua ô Bắt đầu được +$200):';

      document.getElementById('modal-stats').innerHTML = `
        <select id="select-exchange-tile" class="w-full px-3 py-2.5 rounded-xl bg-white border-2 border-slate-300 text-slate-900 font-bold text-sm">
          ${BOARD_TILES.map(t => `<option value="${t.id}">#${t.id} - ${t.name}${t.price ? ` ($${t.price})` : ''}</option>`).join('')}
        </select>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';
      const goBtn = document.createElement('button');
      goBtn.className = 'w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-sm';
      goBtn.textContent = '🚀 Di Chuyển Ngay';
      goBtn.addEventListener('click', () => {
        const targetId = Number(document.getElementById('select-exchange-tile').value) || 0;
        modal.classList.add('hidden');
        state.modalOpen = false;
        const steps = (targetId - player.position + NUM_TILES) % NUM_TILES;
        movePlayerSteps(player, steps === 0 ? NUM_TILES : steps, true);
      });
      actions.appendChild(goBtn);
      modal.classList.remove('hidden');
    }

    function executeCardEffect(player, card, activeDeck) {
      addLog(`🃏 ${player.name} rút thẻ ${card.deck === 'chance' ? 'Cơ hội' : 'Khí vận'}: "${card.title}"`);
      showToast(`🃏 ${player.name}: ${card.title}`);

      if (card.isFreeJailCard) {
        player.freeCards.push(card);
        sfxCash();
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      activeDeck.push(card);

      if (card.goToJail) {
        sendPlayerToJail(player, `Rút trúng thẻ RỚT MÔN - ĐI HỌC LẠI`, { skipModal: true });
        return;
      }

      if (card.chooseAnyTile) {
        if (player.isAI) {
          const unowned = BOARD_TILES.find(t => t.price && !state.ownership[t.id] && player.money >= t.price);
          const targetId = unowned ? unowned.id : 0;
          const steps = (targetId - player.position + NUM_TILES) % NUM_TILES;
          movePlayerSteps(player, steps === 0 ? NUM_TILES : steps, true);
        } else {
          openChooseAnyTileModal(player);
        }
        return;
      }

      if (typeof card.moveTarget === 'number') {
        const steps = (card.moveTarget - player.position + NUM_TILES) % NUM_TILES;
        movePlayerSteps(player, steps === 0 ? NUM_TILES : steps, true);
        return;
      }

      if (typeof card.stepForward === 'number') {
        movePlayerSteps(player, card.stepForward, true);
        return;
      }

      if (typeof card.stepBack === 'number') {
        movePlayerSteps(player, -card.stepBack, false);
        return;
      }

      if (card.freeRentOnce) {
        player.freeRentOnce = true;
        sfxCash();
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (card.extraTurn && typeof card.moneyDelta !== 'number') {
        state.lastMoveWasDouble = true;
        sfxCash();
        showToast(`🎲 ${player.name} được ĐỔ THÊM 1 LẦN XÚC XẮC!`);
        addLog(`🎲 ${player.name} nhận quyền đổ thêm 1 lần xúc xắc từ thẻ "${card.title}".`);
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (typeof card.skipTurns === 'number' && card.skipTurns > 0) {
        player.skipTurns = (player.skipTurns || 0) + card.skipTurns;
        state.lastMoveWasDouble = false;
        sfxPay();
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (typeof card.moneyDelta === 'number') {
        if (card.extraTurn) state.lastMoveWasDouble = true;
        if (card.moneyDelta >= 0) {
          player.money += card.moneyDelta;
          sfxCash();
          updateHUD();
          completeCurrentMoveOrExtraRoll();
        } else {
          chargePlayerObligation(player, Math.abs(card.moneyDelta), 'bank', card.title, () => {
            completeCurrentMoveOrExtraRoll();
          });
        }
        return;
      }

      if (card.houseRepair) {
        let fee = 0;
        Object.values(state.ownership).forEach(own => {
          if (own.ownerId === player.id) {
            if (own.houses === 5) fee += card.houseRepair.hotel;
            else if (own.houses > 0) fee += own.houses * card.houseRepair.house;
          }
        });
        if (fee > 0) {
          chargePlayerObligation(player, fee, 'bank', `${card.title} (${formatMoney(fee)})`, () => {
            completeCurrentMoveOrExtraRoll();
          });
        } else {
          showToast(`${player.name} chưa có nhà/khách sạn nên không tốn phí bảo trì!`);
          completeCurrentMoveOrExtraRoll();
        }
        return;
      }

      if (typeof card.collectFromEachOther === 'number') {
        const amt = card.collectFromEachOther;
        state.players.forEach(other => {
          if (other.id !== player.id && !other.bankrupt) {
            const paid = Math.min(other.money, amt);
            other.money -= paid;
            player.money += paid;
          }
        });
        sfxCash();
        updateHUD();
        completeCurrentMoveOrExtraRoll();
        return;
      }

      if (typeof card.payEachOther === 'number') {
        const aliveOthers = state.players.filter(o => o.id !== player.id && !o.bankrupt);
        const totalNeed = aliveOthers.length * card.payEachOther;
        chargePlayerObligation(player, totalNeed, 'bank', card.title, () => {
          if (!player.bankrupt) {
            aliveOthers.forEach(o => { o.money += card.payEachOther; });
          }
          updateHUD();
          completeCurrentMoveOrExtraRoll();
        });
        return;
      }

      completeCurrentMoveOrExtraRoll();
    }

    function buyProperty(player, tile) {
      if (player.money < tile.price) return;
      player.money -= tile.price;
      state.ownership[tile.id] = { ownerId: player.id, houses: 0, mortgaged: false };
      rebuildTileBuildings(tile.id, true);
      sfxCash();
      if (typeof triggerBuyPropertyMusicBoost === 'function') triggerBuyPropertyMusicBoost(); // Bật Bài 3 khi mua đất!
      const isMono = tile.colorGroup && hasFullColorGroup(player.id, tile.colorGroup, false);
      showToast(`🎉 ${player.name} đã mua ${tile.name} [Đạt LV.1] (${formatMoney(tile.price)})${isMono ? ' — ĐỦ BỘ CÙNG MÀU!' : '!'}`);
      addLog(`${player.name} mua bằng khoán ${tile.name} với giá ${formatMoney(tile.price)}.`);
      updateHUD();
    }

    function upgradePropertyEvenly(player, tile) {
      const check = canBuildOnTile(player, tile);
      if (!check.ok) {
        showToast(`⚠️ Không thể xây: ${check.reason}`);
        return false;
      }
      const own = state.ownership[tile.id];
      player.money -= tile.houseCost;
      if (own.houses < 4) {
        own.houses++;
        state.bankHouses--;
        addLog(`🏠 ${player.name} xây căn nhà thứ ${own.houses} tại ${tile.name} (-${formatMoney(tile.houseCost)}). Kho NH còn ${state.bankHouses} nhà.`);
        showToast(`⬆️ Đã nâng cấp ${tile.name} lên LV.${own.houses + 1}!`);
      } else {
        own.houses = 5;
        state.bankHouses += 4;
        state.bankHotels--;
        addLog(`🏨 ${player.name} nâng cấp KHÁCH SẠN tại ${tile.name} (-${formatMoney(tile.houseCost)}).`);
        showToast(`🏆 Đã nâng cấp ${tile.name} lên LV.6 (Tối đa)!`);
      }
      rebuildTileBuildings(tile.id, true);
      sfxBuild();
      updateHUD();
      return true;
    }

    function sellHouseEvenly(player, tile) {
      const check = canSellHouseOnTile(player, tile);
      if (!check.ok) {
        showToast(`⚠️ ${check.reason}`);
        return false;
      }
      const own = state.ownership[tile.id];
      const refund = Math.floor(tile.houseCost / 2);
      player.money += refund;
      if (own.houses === 5) {
        own.houses = 4;
        state.bankHotels++;
        state.bankHouses -= 4;
        addLog(`${player.name} bán Khách Sạn tại ${tile.name} cho Ngân hàng thu về ${formatMoney(refund)}.`);
      } else {
        own.houses--;
        state.bankHouses++;
        addLog(`${player.name} bán 1 căn nhà tại ${tile.name} cho Ngân hàng thu về ${formatMoney(refund)}.`);
      }
      rebuildTileBuildings(tile.id);
      sfxCash();
      updateHUD();
      return true;
    }

    function mortgageTile(player, tile) {
      if (!canMortgageOrSellTile(player, tile)) {
        showToast('⚠️ Đất đã xây nhà trong nhóm màu phải bán hết nhà mới được thế chấp!');
        return false;
      }
      const own = state.ownership[tile.id];
      if (!own || own.mortgaged) return false;
      const loan = tile.mortgage || Math.floor(tile.price / 2);
      own.mortgaged = true;
      player.money += loan;
      rebuildTileBuildings(tile.id);
      sfxCash();
      addLog(`🏦 ${player.name} thế chấp ${tile.name} cho Ngân hàng, nhận ${formatMoney(loan)}.`);
      showToast(`🏦 Đã thế chấp ${tile.name} nhận ${formatMoney(loan)}.`);
      updateHUD();
      return true;
    }

    function unmortgageTile(player, tile) {
      const own = state.ownership[tile.id];
      if (!own || own.ownerId !== player.id || !own.mortgaged) return false;
      const payoff = tile.mortgage || Math.floor(tile.price / 2);
      if (player.money < payoff) {
        showToast(`⚠️ Cần ${formatMoney(payoff)} để chuộc lại ${tile.name}!`);
        return false;
      }
      player.money -= payoff;
      own.mortgaged = false;
      rebuildTileBuildings(tile.id);
      sfxCash();
      addLog(`🔓 ${player.name} trả ${formatMoney(payoff)} cho Ngân hàng để lấy lại bằng khoán ${tile.name}.`);
      showToast(`🔓 Đã chuộc lại ${tile.name}!`);
      updateHUD();
      return true;
    }

    function sellPropertyToBank(player, tile) {
      if (!canMortgageOrSellTile(player, tile)) {
        showToast('⚠️ Phải bán hết nhà trong nhóm màu trước khi bán đất cho Ngân hàng!');
        return false;
      }
      const own = state.ownership[tile.id];
      if (!own || own.ownerId !== player.id) return false;
      const refund = own.mortgaged ? 0 : Math.floor(tile.price / 2);
      player.money += refund;
      delete state.ownership[tile.id];
      rebuildTileBuildings(tile.id);
      sfxCash();
      addLog(`💵 ${player.name} bán đứt ${tile.name} cho Ngân hàng thu về ${formatMoney(refund)}.`);
      showToast(`💵 Đã bán ${tile.name} cho Ngân hàng (+${formatMoney(refund)}).`);
      updateHUD();
      return true;
    }

    function findCreditorPlayer(creditorId) {
      if (creditorId === 'bank' || creditorId === null || creditorId === undefined) return null;
      const cid = Number(creditorId);
      return state.players.find(p => Number(p.id) === cid) || state.players[cid] || null;
    }

    function chargePlayerObligation(player, amount, creditorId, reason, onResolved) {
      const payAmount = Math.max(0, Number(amount) || 0);
      const cred = findCreditorPlayer(creditorId);

      // Trường hợp 1: Đủ tiền mặt trả ngay
      if (player.money >= payAmount) {
        player.money -= payAmount;
        if (cred && !cred.bankrupt) {
          cred.money = (Number(cred.money) || 0) + payAmount;
          sfxCash();
          addLog(`💵 ${player.name} đã trả ${formatMoney(payAmount)} (${reason}) ➔ ${cred.name} nhận +${formatMoney(payAmount)}.`);
          showToast(`💸 ${player.name} -${formatMoney(payAmount)}  ➔  💰 ${cred.name} +${formatMoney(payAmount)}!`);
        } else {
          sfxPay();
          addLog(`💸 ${player.name} đã nộp ${formatMoney(payAmount)} (${reason}) cho Ngân hàng.`);
        }
        updateHUD();
        onResolved();
        return;
      }

      // Trường hợp 2: NGƯỜI CHƠI CHÍNH không đủ tiền -> Mở hộp thoại yêu cầu Thế chấp / Bán nhà
      if (!player.isAI) {
        openDebtMortgageModal(player, payAmount, creditorId, reason, onResolved);
        return;
      }

      // Trường hợp 3: MÁY (AI) không đủ tiền -> Tự động bán nhà / thế chấp để gom tiền
      autoRaiseCashForDebt(player, payAmount);

      if (player.money >= payAmount) {
        player.money -= payAmount;
        if (cred && !cred.bankrupt) {
          cred.money = (Number(cred.money) || 0) + payAmount;
          sfxCash();
          addLog(`🏦 ${player.name} (Máy) đã thế chấp/bán tài sản để trả đủ ${formatMoney(payAmount)} (${reason}) cho ${cred.name}.`);
          showToast(`🏦 ${player.name} phải thế chấp tài sản để trả ${formatMoney(payAmount)} cho ${cred.name}!`);
        } else {
          addLog(`🏦 ${player.name} (Máy) đã thế chấp/bán tài sản để nộp đủ ${formatMoney(payAmount)} (${reason}) cho Ngân hàng.`);
          showToast(`🏦 ${player.name} phải thế chấp tài sản để trả nợ Ngân hàng (${formatMoney(payAmount)})!`);
        }
        updateHUD();
        onResolved();
      } else {
        if (cred && !cred.bankrupt && player.money > 0) {
          const remainingCash = player.money;
          cred.money = (Number(cred.money) || 0) + remainingCash;
          player.money = 0;
          addLog(`💵 ${cred.name} thu toàn bộ ${formatMoney(remainingCash)} tiền mặt còn lại của ${player.name}.`);
        }
        declareBankruptcy(player, creditorId, reason);
        if (!state.gameOver) {
          onResolved();
        }
      }
    }

    function openDebtMortgageModal(player, payAmount, creditorId, reason, onResolved) {
      state.modalOpen = true;
      updateHUD();

      const modal = document.getElementById('action-modal');
      const cred = findCreditorPlayer(creditorId);
      const credName = cred ? cred.name : 'Ngân hàng';
      const missing = Math.max(0, payAmount - player.money);

      // Tìm tất cả tài sản còn có thể bán nhà hoặc thế chấp
      const liquidatableIds = Object.keys(state.ownership)
        .map(Number)
        .filter(tid => {
          const own = state.ownership[tid];
          if (own.ownerId !== player.id) return false;
          return own.houses > 0 || !own.mortgaged;
        });

      document.getElementById('modal-color-bar').style.background = '#D9232A';
      document.getElementById('modal-title').textContent = '🏦 THÔNG BÁO THẾ CHẤP TRẢ NỢ';
      document.getElementById('modal-badge').textContent = missing > 0 ? `Thiếu ${formatMoney(missing)}` : 'Đã đủ tiền!';
      document.getElementById('modal-desc').textContent =
        missing > 0
          ? `Bạn cần thanh toán ${formatMoney(payAmount)} (${reason}) cho ${credName} nhưng không đủ tiền mặt. Hãy bán nhà hoặc thế chấp khế đất bên dưới để gom đủ tiền!`
          : `Bạn đã huy động đủ ${formatMoney(payAmount)} để thanh toán cho ${credName}. Nhấn Thanh Toán Ngay để tiếp tục ván chơi!`;

      const statsEl = document.getElementById('modal-stats');
      statsEl.innerHTML = `
        <div class="grid grid-cols-3 gap-2 text-center mb-2">
          <div class="p-2 rounded-xl bg-rose-50 border border-rose-200">
            <div class="text-[10px] font-bold text-rose-600 uppercase">Phải trả</div>
            <div class="text-sm font-black text-rose-700">${formatMoney(payAmount)}</div>
          </div>
          <div class="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-[10px] font-bold text-emerald-700 uppercase">Tiền hiện có</div>
            <div class="text-sm font-black text-emerald-600">${formatMoney(player.money)}</div>
          </div>
          <div class="p-2 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-[10px] font-bold text-amber-700 uppercase">Còn thiếu</div>
            <div class="text-sm font-black text-amber-600">${formatMoney(missing)}</div>
          </div>
        </div>

        <div class="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          ${liquidatableIds.length === 0
            ? `<div class="text-xs text-rose-600 font-bold text-center py-3 bg-rose-50 rounded-xl border border-dashed border-rose-300">
                 Bạn không còn nhà hoặc khế đất nào có thể thế chấp thêm.
               </div>`
            : liquidatableIds.map(tid => {
                const t = BOARD_TILES[tid];
                const own = state.ownership[tid];
                const sellCheck = canSellHouseOnTile(player, t);
                const canMort = !own.mortgaged && canMortgageOrSellTile(player, t);
                const mortVal = t.mortgage || Math.floor(t.price / 2);
                const houseRefund = t.houseCost ? Math.floor(t.houseCost / 2) : 0;

                return `
                  <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-slate-200">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2.5 h-7 rounded-full shrink-0" style="background:${t.color}"></span>
                      <div class="truncate">
                        <div class="text-xs font-extrabold text-slate-900 truncate">${t.name}</div>
                        <div class="text-[10px] text-slate-500 font-semibold">
                          ${own.houses > 0 ? `Đang ở LV.${own.houses + 1}` : 'Đất trống (LV.1)'}
                        </div>
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${own.houses > 0 ? `
                        <button type="button" data-debt-sell="${t.id}" ${sellCheck.ok ? '' : 'disabled'}
                          class="btn-debt-sell px-2.5 py-1.5 rounded-lg text-[11px] font-black ${sellCheck.ok ? 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}">
                          🔨 Bán nhà (+${formatMoney(houseRefund)})
                        </button>
                      ` : ''}
                      ${canMort ? `
                        <button type="button" data-debt-mort="${t.id}"
                          class="btn-debt-mort px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-[#0052A5] hover:bg-blue-700 text-white cursor-pointer">
                          🏦 Thế chấp (+${formatMoney(mortVal)})
                        </button>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')
          }
        </div>
      `;

      statsEl.querySelectorAll('.btn-debt-sell').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-debt-sell'));
          if (sellHouseEvenly(player, BOARD_TILES[tid])) {
            openDebtMortgageModal(player, payAmount, creditorId, reason, onResolved);
          }
        });
      });

      statsEl.querySelectorAll('.btn-debt-mort').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-debt-mort'));
          if (mortgageTile(player, BOARD_TILES[tid])) {
            openDebtMortgageModal(player, payAmount, creditorId, reason, onResolved);
          }
        });
      });

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';

      if (player.money >= payAmount) {
        const payBtn = document.createElement('button');
        payBtn.className = 'w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm cursor-pointer';
        payBtn.textContent = `💵 Thanh Toán Ngay (${formatMoney(payAmount)})`;
        payBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          state.modalOpen = false;
          player.money -= payAmount;
          if (cred && !cred.bankrupt) {
            cred.money = (Number(cred.money) || 0) + payAmount;
            sfxCash();
            addLog(`💵 ${player.name} đã trả đủ ${formatMoney(payAmount)} (${reason}) cho ${cred.name}.`);
            showToast(`💸 ${player.name} -${formatMoney(payAmount)}  ➔  💰 ${cred.name} +${formatMoney(payAmount)}!`);
          } else {
            sfxPay();
            addLog(`💵 ${player.name} đã nộp đủ ${formatMoney(payAmount)} (${reason}) cho Ngân hàng.`);
            showToast(`✅ Đã thanh toán đủ ${formatMoney(payAmount)} cho Ngân hàng!`);
          }
          updateHUD();
          onResolved();
        });
        actions.appendChild(payBtn);
      } else {
        const bankruptBtn = document.createElement('button');
        bankruptBtn.className = 'w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm cursor-pointer';
        bankruptBtn.textContent = liquidatableIds.length === 0
          ? '💥 Không Đủ Tài Sản — Tuyên Bố Phá Sản'
          : '💥 Từ Bỏ & Tuyên Bố Phá Sản';
        bankruptBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          state.modalOpen = false;
          if (cred && !cred.bankrupt && player.money > 0) {
            const remainingCash = player.money;
            cred.money = (Number(cred.money) || 0) + remainingCash;
            player.money = 0;
          }
          declareBankruptcy(player, creditorId, reason);
          if (!state.gameOver) {
            onResolved();
          }
        });
        actions.appendChild(bankruptBtn);
      }

      modal.classList.remove('hidden');
    }

    function autoRaiseCashForDebt(player, neededAmount) {
      let safety = 0;
      while (player.money < neededAmount && safety < 60) {
        safety++;
        const myHouseTiles = Object.keys(state.ownership)
          .map(Number)
          .filter(tid => state.ownership[tid].ownerId === player.id && state.ownership[tid].houses > 0)
          .sort((a, b) => state.ownership[b].houses - state.ownership[a].houses);
        if (myHouseTiles.length === 0) break;
        let soldAny = false;
        for (const tid of myHouseTiles) {
          const t = BOARD_TILES[tid];
          if (canSellHouseOnTile(player, t).ok) {
            sellHouseEvenly(player, t);
            soldAny = true;
            break;
          }
        }
        if (!soldAny) break;
      }

      const myUnmortgaged = Object.keys(state.ownership)
        .map(Number)
        .filter(tid => state.ownership[tid].ownerId === player.id && !state.ownership[tid].mortgaged);
      for (const tid of myUnmortgaged) {
        if (player.money >= neededAmount) break;
        mortgageTile(player, BOARD_TILES[tid]);
      }
    }

    function createBankruptcy3DShapeTexture(playerName) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 192;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 512, 192);

      // Octagonal Hazard Shield Shape
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(44, 16);
      ctx.lineTo(468, 16);
      ctx.lineTo(496, 54);
      ctx.lineTo(496, 118);
      ctx.lineTo(468, 152);
      ctx.lineTo(286, 152);
      ctx.lineTo(256, 184);
      ctx.lineTo(226, 152);
      ctx.lineTo(44, 152);
      ctx.lineTo(16, 118);
      ctx.lineTo(16, 54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '900 32px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💥 PHÁ SẢN 💥', 256, 62);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px Inter, sans-serif';
      ctx.fillText(playerName.toUpperCase(), 256, 118);

      return new THREE.CanvasTexture(c);
    }

    function triggerBankruptcyRoomAnnouncement(player, reason, transferMsg, isGameEnding, onAfterBanner) {
      sfxBankrupt();

      // 1. Screen shake on the 3D canvas
      const container = document.getElementById('canvas-container');
      if (container) {
        container.classList.remove('bankrupt-screen-shake');
        void container.offsetWidth;
        container.classList.add('bankrupt-screen-shake');
      }

      // 2. 3D Board Bankruptcy Explosion + Floating 3D Bankruptcy Hazard Shape at the player's tile
      const pos = getTilePosition(player.position);
      const fxGroup = new THREE.Group();
      fxGroup.position.set(pos.x, 0.42, pos.z);
      boardGroup.add(fxGroup);

      const shockRing = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 1.15, 32),
        new THREE.MeshBasicMaterial({ color: 0xe11d48, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
      );
      shockRing.rotation.x = -Math.PI / 2;
      fxGroup.add(shockRing);

      const signSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createBankruptcy3DShapeTexture(player.name),
          transparent: true,
          depthTest: false
        })
      );
      signSprite.position.set(0, 2.6, 0);
      signSprite.scale.set(4.2, 1.58, 1);
      signSprite.renderOrder = 1000;
      fxGroup.add(signSprite);

      const shards = [];
      const shardColors = [0xe11d48, 0xfacc15, 0xf97316, 0x334155];
      for (let s = 0; s < 16; s++) {
        const ang = (s / 16) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.24, 0.12),
          new THREE.MeshBasicMaterial({ color: shardColors[s % shardColors.length] })
        );
        shard.position.set(0, 0.6, 0);
        fxGroup.add(shard);
        shards.push({
          mesh: shard,
          vx: Math.cos(ang) * (1.8 + Math.random() * 1.4),
          vy: 2.6 + Math.random() * 1.8,
          vz: Math.sin(ang) * (1.8 + Math.random() * 1.4)
        });
      }

      const fxStart = performance.now();
      const fxDur = 2100;
      function animBankrupt3D(now) {
        const p = Math.min(1, (now - fxStart) / fxDur);
        const dt = 0.016;
        const ringScale = 1 + p * 3.6;
        shockRing.scale.set(ringScale, ringScale, 1);
        shockRing.material.opacity = Math.max(0, 1 - p * 1.1);
        signSprite.position.y = 2.6 + Math.sin(p * Math.PI * 3) * 0.35 + p * 0.6;
        shards.forEach(sh => {
          sh.mesh.position.x += sh.vx * dt;
          sh.mesh.position.y += sh.vy * dt;
          sh.mesh.position.z += sh.vz * dt;
          sh.vy -= 5.8 * dt;
          sh.mesh.rotation.x += 0.18;
          sh.mesh.rotation.y += 0.22;
        });
        if (p < 1) {
          requestAnimationFrame(animBankrupt3D);
        } else {
          boardGroup.remove(fxGroup);
        }
      }
      requestAnimationFrame(animBankrupt3D);

      // 3. Full-Room Bankruptcy Shape Banner Overlay (#bankruptcy-room-overlay)
      const overlay = document.getElementById('bankruptcy-room-overlay');
      const pBox = document.getElementById('bankruptcy-particles-box');
      const ch = getCharById(player.charId);
      document.getElementById('bankrupt-banner-avatar').src = ch.img;
      document.getElementById('bankrupt-banner-title').textContent = `💥 ${player.name.toUpperCase()} ĐÃ PHÁ SẢN!`;
      document.getElementById('bankrupt-banner-reason').textContent = `Không đủ khả năng thanh toán: ${reason}`;
      document.getElementById('bankrupt-banner-transfer').textContent = transferMsg;

      if (pBox) {
        pBox.innerHTML = '';
        const icons = ['💸', '💥', '⚡', '🏚️', '🪙'];
        for (let i = 0; i < 20; i++) {
          const sp = document.createElement('div');
          sp.className = 'bankrupt-particle text-xl sm:text-2xl';
          sp.textContent = icons[i % icons.length];
          sp.style.left = `${8 + Math.random() * 84}%`;
          sp.style.top = `${10 + Math.random() * 45}%`;
          sp.style.animationDelay = `${Math.random() * 0.45}s`;
          pBox.appendChild(sp);
        }
      }

      overlay.classList.remove('hidden');

      setTimeout(() => {
        overlay.classList.add('hidden');
        if (typeof onAfterBanner === 'function') {
          onAfterBanner();
        }
      }, isGameEnding ? 2100 : 2300);
    }

    function declareBankruptcy(player, creditorId, reason) {
      const ownedTileIds = Object.keys(state.ownership)
        .map(Number)
        .filter(tid => Number(state.ownership[tid].ownerId) === Number(player.id));

      let transferMsg = '';
      const creditor = findCreditorPlayer(creditorId);
      if (creditor && !creditor.bankrupt) {
        const leftoverCash = Math.max(0, Number(player.money) || 0);
        creditor.money = (Number(creditor.money) || 0) + leftoverCash;
        ownedTileIds.forEach(tid => {
          state.ownership[tid].ownerId = creditor.id;
          rebuildTileBuildings(tid);
        });
        if (player.freeCards && player.freeCards.length > 0) {
          creditor.freeCards.push(...player.freeCards);
          player.freeCards = [];
        }
        transferMsg = `Toàn bộ tài sản được chuyển giao cho ${creditor.name}.`;
        addLog(`💥 ${player.name} PHÁ SẢN vì không trả nổi ${reason}! ${transferMsg}`);
        showToast(`💥 ${player.name} phá sản! ${transferMsg}`);
      } else {
        ownedTileIds.forEach(tid => {
          const own = state.ownership[tid];
          if (own.houses === 5) state.bankHotels++;
          else if (own.houses > 0) state.bankHouses += own.houses;
          delete state.ownership[tid];
          rebuildTileBuildings(tid);
        });
        if (player.freeCards && player.freeCards.length > 0) {
          player.freeCards.forEach(c => {
            if (c.deck === 'chance') state.chanceDeck.push(c);
            else state.chestDeck.push(c);
          });
          player.freeCards = [];
        }
        transferMsg = 'Toàn bộ tài sản đã bị Ngân hàng tịch thu.';
        addLog(`💥 ${player.name} PHÁ SẢN do nợ Ngân hàng (${reason})! ${transferMsg}`);
        showToast(`💥 ${player.name} phá sản do nợ Ngân hàng!`);
      }

      player.money = 0;
      player.bankrupt = true;
      player.inJail = false;
      syncTokenPositions();
      updateHUD();

      const isHumanBankrupt = (!player.isAI || player.id === 0);
      const aliveCount = state.players.filter(p => !p.bankrupt).length;
      const willEndGame = isHumanBankrupt || aliveCount <= 1;

      if (willEndGame) {
        state.gameOver = true;
      }

      // Show the dramatic Bankruptcy Shape Banner & 3D effect for ALL bankruptcies (both AI and Human)
      triggerBankruptcyRoomAnnouncement(player, reason, transferMsg, willEndGame, () => {
        if (isHumanBankrupt) {
          openWinnerModal(null, true, reason);
        } else if (aliveCount <= 1) {
          const winner = state.players.find(p => !p.bankrupt) || state.players[0];
          openWinnerModal(winner, false, '');
        }
      });
    }

    function completeCurrentMoveOrExtraRoll() {
      if (state.gameOver) return;
      updateHUD();
      if (state.players[0] && state.players[0].bankrupt) {
        state.gameOver = true;
        openWinnerModal(null, true, 'Phá sản');
        return;
      }
      const alive = state.players.filter(p => !p.bankrupt);
      if (alive.length <= 1) {
        state.gameOver = true;
        const winner = alive[0] || state.players[0];
        openWinnerModal(winner, false, '');
        return;
      }

      const cur = state.players[state.currentPlayerIndex];
      if (cur && !cur.bankrupt && !cur.inJail && state.lastMoveWasDouble) {
        state.lastMoveWasDouble = false;
        showToast(`🎲 ${cur.name} vừa đổ Số Đôi nên được đổ tiếp 1 lượt nữa!`);
        updateHUD();
        if (cur.isAI) {
          setTimeout(() => {
            triggerTurnAction();
          }, state.fastMode ? 350 : 750);
        }
        return;
      }

      advanceToNextPlayerTurn();
    }

    function advanceToNextPlayerTurn() {
      if (state.gameOver) return;
      state.doublesStreak = 0;
      state.lastMoveWasDouble = false;
      updateHUD();

      if (state.players[0] && state.players[0].bankrupt) {
        state.gameOver = true;
        openWinnerModal(null, true, 'Phá sản');
        return;
      }

      const alive = state.players.filter(p => !p.bankrupt);
      if (alive.length <= 1) {
        state.gameOver = true;
        const winner = alive[0] || state.players[0];
        openWinnerModal(winner, false, '');
        return;
      }

      setTimeout(() => {
        let guard = 0;
        while (guard < state.players.length * 3) {
          guard++;
          state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
          const cand = state.players[state.currentPlayerIndex];
          if (cand.bankrupt) continue;
          if (cand.skipTurns > 0) {
            cand.skipTurns--;
            addLog(`⏸️ ${cand.name} bị nghỉ lượt này (còn ${cand.skipTurns} lượt nghỉ).`);
            showToast(`⏸️ ${cand.name} mất lượt này!`);
            continue;
          }
          break;
        }

        updateHUD();
        if (state.cameraMode === 2) applyCameraPreset(2);

        const nextP = state.players[state.currentPlayerIndex];
        const charModal = document.getElementById('char-select-modal');
        const charModalVisible = charModal && !charModal.classList.contains('hidden');
        // Nhắc người chơi chính nếu đang có đất thế chấp và đã đủ tiền chuộc lại
     if (!nextP.isAI && !nextP.bankrupt && !charModalVisible) {
       const redeemable = Object.keys(state.ownership)
         .map(Number)
         .filter(tid => {
           const own = state.ownership[tid];
           if (own.ownerId !== nextP.id || !own.mortgaged) return false;
           const t = BOARD_TILES[tid];
           const payoff = t.mortgage || Math.floor(t.price / 2);
           return nextP.money >= payoff;
         });
       if (redeemable.length > 0) {
         showToast(`🔓 Bạn đang đủ tiền chuộc lại ${redeemable.length} ô đất đã thế chấp! Bấm vào Avatar hoặc tab Xây dựng để chuộc.`);
       }
     }
        if (nextP.isAI && !charModalVisible) {
          setTimeout(() => {
            const runAiTurn = () => {
              if (!state.gameOver && state.players[state.currentPlayerIndex] === nextP && !nextP.bankrupt) {
                triggerTurnAction();
              }
            };
            if (typeof window.tryAutonomousAITrade === 'function') {
              window.tryAutonomousAITrade(nextP, runAiTurn);
            } else {
              runAiTurn();
            }
          }, state.fastMode ? 350 : 750);
        }
      }, state.fastMode ? 260 : 520);
    }
    

    /********************************************************************
     * 10. MODALS & INTERACTIVE DRAWERS
     ********************************************************************/
    function openBuyPropertyModal(player, tile) {
      state.modalOpen = true;
      updateHUD();
      const modal = document.getElementById('action-modal');
      document.getElementById('modal-color-bar').style.background = tile.color;
      document.getElementById('modal-title').textContent = `Mua Khế Đất: ${tile.name}`;
      document.getElementById('modal-badge').textContent = tile.group;
      document.getElementById('modal-desc').textContent = `Ô đất chưa có chủ! Bạn có muốn mua theo giá niêm yết trả cho Ngân hàng để nhận Bằng khoán không?`;

      document.getElementById('modal-stats').innerHTML = renderDeedStatsHTML(tile) + `
        <div class="flex justify-between pt-1.5 border-t border-white/15"><span>Số dư hiện tại của bạn:</span><strong class="text-emerald-400">${formatMoney(player.money)}</strong></div>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';

      const canAfford = player.money >= tile.price;
      const buyBtn = document.createElement('button');
      buyBtn.className = `px-4 py-2 rounded-xl font-extrabold text-sm ${canAfford ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}`;
      buyBtn.textContent = canAfford ? `💵 Mua Khế Đất (${formatMoney(tile.price)})` : 'Không đủ tiền';
      if (canAfford) {
        buyBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          state.modalOpen = false;
          buyProperty(player, tile);
          completeCurrentMoveOrExtraRoll();
        });
      }

      const skipBtn = document.createElement('button');
      skipBtn.className = 'px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm';
      skipBtn.textContent = 'Bỏ qua';
      skipBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        completeCurrentMoveOrExtraRoll();
      });

      actions.appendChild(skipBtn);
      actions.appendChild(buyBtn);
      modal.classList.remove('hidden');
    }

    function openUpgradePropertyModal(player, tile) {
      state.modalOpen = true;
      updateHUD();
      const own = state.ownership[tile.id];
      const modal = document.getElementById('action-modal');
      modal.classList.remove('real-card-mode');
      document.getElementById('modal-color-bar').style.background = tile.color;
      const curLv = (own.houses || 0) + 1;
      const nextLv = curLv + 1;
      const nextLabel = `LV.${nextLv}`;
      document.getElementById('modal-title').textContent = `⬆️ Nâng Cấp ${tile.name} lên ${nextLabel}`;
      document.getElementById('modal-badge').textContent = `LV.${curLv} ➔ ${nextLabel}`;
      document.getElementById('modal-desc').textContent = `Bạn đã quay trở lại công trình ${tile.name} của mình! Bạn có muốn nâng cấp lên ${nextLabel} để tăng tiền thuê ngay không?`;

      document.getElementById('modal-stats').innerHTML = `
        <div class="flex justify-between"><span>Cấp độ công trình:</span><strong class="text-amber-300">LV.${curLv} ➔ ${nextLabel}${nextLv === 6 ? ' (Tối đa)' : ''}</strong></div>
        <div class="flex justify-between"><span>Chi phí nâng cấp:</span><strong class="text-amber-300">${formatMoney(tile.houseCost)}</strong></div>
        <div class="flex justify-between"><span>Tiền thuê hiện tại (LV.${curLv}):</span><span>${formatMoney(calculateExactRent(tile))}</span></div>
        <div class="flex justify-between"><span>Tiền thuê mới (${nextLabel}):</span><strong class="text-emerald-400">${formatMoney(tile.rent[own.houses + 1])}</strong></div>
        <div class="flex justify-between"><span>Số dư hiện có:</span><strong>${formatMoney(player.money)}</strong></div>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';

      const upBtn = document.createElement('button');
      upBtn.className = 'px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm';
      upBtn.textContent = `⬆️ Nâng lên ${nextLabel} (${formatMoney(tile.houseCost)})`;
      upBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        upgradePropertyEvenly(player, tile);
        completeCurrentMoveOrExtraRoll();
      });

      const skipBtn = document.createElement('button');
      skipBtn.className = 'px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm';
      skipBtn.textContent = 'Để sau';
      skipBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        completeCurrentMoveOrExtraRoll();
      });

      actions.appendChild(skipBtn);
      actions.appendChild(upBtn);
      modal.classList.remove('hidden');
    }

    function openCardModal(player, card, activeDeck, deckType) {
      state.modalOpen = true;
      updateHUD();
      const modal = document.getElementById('action-modal');
      const isChance = deckType === 'chance';
      document.getElementById('modal-color-bar').style.background = isChance ? '#2563eb' : '#16a34a';
      document.getElementById('modal-title').textContent = isChance ? '❓ THẺ CƠ HỘI' : '🎁 THẺ KHÍ VẬN';
      document.getElementById('modal-badge').textContent = 'Rút thẻ trên cùng';
      document.getElementById('modal-desc').textContent = card.desc;
      document.getElementById('modal-stats').innerHTML = `<div class="text-amber-300 font-black text-center text-sm py-1">${card.title}</div>`;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';
      const okBtn = document.createElement('button');
      okBtn.className = 'w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm';
      okBtn.textContent = 'Chấp Nhận & Thực Hiện';
      okBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        executeCardEffect(player, card, activeDeck);
      });
      actions.appendChild(okBtn);
      modal.classList.remove('hidden');
    }

    function openWinnerModal(winner, humanBankrupt = false, bankruptReason = '') {
      state.modalOpen = true;
      state.gameOver = true;
      updateHUD();

      // Build ranked leaderboard sorted by total net worth (descending), with non-bankrupt players ranked above bankrupt players on tie
      const ranked = state.players
        .map(p => {
          const deedCount = Object.values(state.ownership).filter(o => o.ownerId === p.id).length;
          const netWorth = p.bankrupt ? 0 : calculateNetWorth(p);
          return { player: p, deedCount, netWorth };
        })
        .sort((a, b) => {
          if (a.player.bankrupt !== b.player.bankrupt) return a.player.bankrupt ? 1 : -1;
          return b.netWorth - a.netWorth;
        });

      const topWinner = winner || ranked[0].player;
      const modal = document.getElementById('action-modal');
      document.getElementById('modal-color-bar').style.background = humanBankrupt ? '#e11d48' : topWinner.color;
      document.getElementById('modal-title').textContent = humanBankrupt
        ? `💥 KẾT THÚC TRÒ CHƠI — BẠN ĐÃ PHÁ SẢN!`
        : `🏆 TỶ PHÚ THẮNG CUỘC: ${topWinner.name}!`;
      document.getElementById('modal-badge').textContent = 'Bảng Xếp Hạng';
      document.getElementById('modal-desc').textContent = humanBankrupt
        ? `${state.players[0].name} đã phá sản${bankruptReason ? ' (' + bankruptReason + ')' : ''}. Trò chơi kết thúc! Dưới đây là bảng xếp hạng người chơi dựa trên tổng tài sản:`
        : `Chúc mừng ${topWinner.name} đã chiến thắng ván Cờ Tỷ Phú VKU! Dưới đây là bảng xếp hạng chung cuộc dựa trên tổng tài sản:`;

      const rankMedals = ['🥇 Hạng 1', '🥈 Hạng 2', '🥉 Hạng 3', '🏅 Hạng 4'];
      document.getElementById('modal-stats').innerHTML = `
        <div class="space-y-2">
          ${ranked.map((entry, idx) => {
            const p = entry.player;
            const isHuman = !p.isAI || p.id === 0;
            return `
              <div class="flex items-center justify-between p-2.5 rounded-xl border ${idx === 0 && !p.bankrupt ? 'bg-amber-400/15 border-amber-400/60' : 'bg-slate-900/90 border-white/10'}">
                <div class="flex items-center gap-2.5">
                  <span class="text-xs font-black px-2 py-1 rounded-lg ${idx === 0 && !p.bankrupt ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'}">${rankMedals[idx] || ('#' + (idx + 1))}</span>
                  <img src="${p.avatar}" alt="${p.name}" class="w-9 h-9 rounded-lg bg-white p-0.5 object-contain border border-white/40 max-w-full h-auto" />
                  <div>
                    <div class="font-extrabold text-xs sm:text-sm text-white flex items-center gap-1.5">
                      <span style="color:${p.color}">${p.name}</span>
                      ${isHuman ? '<span class="text-[10px] bg-rose-500 text-white px-1.5 py-0.5 rounded font-black">BẠN</span>' : ''}
                      ${p.bankrupt ? '<span class="text-[10px] bg-slate-700 text-rose-300 px-1.5 py-0.5 rounded font-bold">PHÁ SẢN</span>' : ''}
                    </div>
                    <div class="text-[11px] text-slate-300">Tiền mặt: <strong>${formatMoney(p.money)}</strong> • ${entry.deedCount} khế đất</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-[10px] text-slate-400 uppercase font-bold">Tổng Tài Sản</div>
                  <div class="text-sm font-black ${p.bankrupt ? 'text-rose-400' : 'text-emerald-400'}">${formatMoney(entry.netWorth)}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';
      const restartBtn = document.createElement('button');
      restartBtn.className = 'w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm';
      restartBtn.textContent = '🔄 Chơi Ván Mới';
      restartBtn.addEventListener('click', () => {
        if (typeof window.stopVictoryCelebration === 'function') {
          window.stopVictoryCelebration();
        }
        modal.classList.add('hidden');
        initNewGame(true);
      });
      actions.appendChild(restartBtn);
      modal.classList.remove('hidden');

      if (!humanBankrupt && typeof window.startVictoryCelebration === 'function') {
        window.startVictoryCelebration();
      }
    }

    function openLeaveGameModal() {
      state.modalOpen = true;
      updateHUD();
      const modal = document.getElementById('action-modal');
      document.getElementById('modal-color-bar').style.background = '#e11d48';
      document.getElementById('modal-title').textContent = '🚪 Rời Khỏi Trò Chơi?';
      document.getElementById('modal-badge').textContent = 'Thoát Phòng';
      document.getElementById('modal-desc').textContent =
        'Bạn muốn kết thúc ván chơi hiện tại để xem bảng xếp hạng tài sản chung cuộc, hay thoát về màn hình sảnh chọn nhân vật?';

      const ranked = state.players
        .map(p => ({
          player: p,
          netWorth: p.bankrupt ? 0 : calculateNetWorth(p)
        }))
        .sort((a, b) => b.netWorth - a.netWorth);

      document.getElementById('modal-stats').innerHTML = `
        <div class="text-xs font-extrabold text-amber-300 mb-1">📊 Tài sản hiện tại trong phòng:</div>
        <div class="space-y-1.5">
          ${ranked.map((entry, idx) => `
            <div class="flex items-center justify-between text-xs bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-white/10">
              <span><strong>#${idx + 1}</strong> <span style="color:${entry.player.color}" class="font-bold">${entry.player.name}</span></span>
              <strong class="text-emerald-400">${formatMoney(entry.netWorth)}</strong>
            </div>
          `).join('')}
        </div>
      `;

      const actions = document.getElementById('modal-actions');
      actions.innerHTML = '';

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs';
      cancelBtn.textContent = '↩️ Tiếp Tục Chơi';
      cancelBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        state.modalOpen = false;
        updateHUD();
        const cur = state.players[state.currentPlayerIndex];
        if (cur && cur.isAI && !state.isRolling && !state.isMoving && !state.gameOver) {
          triggerTurnAction();
        }
      });

      const endRankBtn = document.createElement('button');
      endRankBtn.className = 'px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs';
      endRankBtn.textContent = '🏆 Kết Thúc & Xem Xếp Hạng';
      endRankBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        openWinnerModal(null, false, '');
      });

      const lobbyBtn = document.createElement('button');
      lobbyBtn.className = 'px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs';
      lobbyBtn.textContent = '🏠 Về Sảnh Chính';
      lobbyBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        const goBackToLobby = () => {
          state.modalOpen = false;
          closePlayerAssetPanel();
          initNewGame(true);
          openCharSelectModal();
          showToast('🏠 Đã rời bàn chơi và quay về Sảnh Chọn Nhân Vật.');
        };

        if (typeof window.playCloudClosingTransition === 'function') {
          window.playCloudClosingTransition(goBackToLobby);
        } else {
          goBackToLobby();
        }
      });

      actions.appendChild(cancelBtn);
      actions.appendChild(endRankBtn);
      actions.appendChild(lobbyBtn);
      modal.classList.remove('hidden');
    }

    function openDrawer(type) {
      const drawer = document.getElementById('drawer-modal');
      const title = document.getElementById('drawer-title');
      const body = document.getElementById('drawer-body');
      body.innerHTML = '';

      if (type === 'props') {
        title.innerHTML = '📋 Bộ Khế Đất (28 Ô Tài Sản Trường VKU)';
        const buyables = BOARD_TILES.filter(t => t.price);
        body.innerHTML = `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${buyables.map(t => {
              const own = state.ownership[t.id];
              const owner = own ? state.players[own.ownerId] : null;
              const levelText = own
                ? (own.mortgaged ? 'Đang Thế Chấp' : `LV.${(own.houses || 0) + 1}`)
                : 'Chưa có chủ';
              return `
                <div data-inspect-tile="${t.id}" class="inspect-deed-row cursor-pointer flex items-center justify-between p-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-white/10">
                  <div class="flex items-center gap-2.5">
                    <span class="w-3.5 h-9 rounded" style="background:${t.color}"></span>
                    <div>
                      <div class="font-bold text-white text-sm">${t.name} <span class="text-[11px] text-slate-400">(#${t.id})</span></div>
                      <div class="text-[11px] text-slate-300">Giá: <strong>${formatMoney(t.price)}</strong> • Cầm: ${formatMoney(t.mortgage || t.price / 2)}</div>
                    </div>
                  </div>
                  <div class="text-right">
                    ${owner
                      ? `<span class="px-2 py-0.5 rounded text-[11px] font-bold text-white block" style="background:${owner.color}">${owner.name}</span>
                         <span class="text-[10px] text-amber-300 font-semibold">${levelText}</span>`
                      : `<span class="text-xs text-slate-400">Ngân hàng</span>`
                    }
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else if (type === 'build') {
        const cur = state.players[state.currentPlayerIndex];
        title.innerHTML = `🔨 Quản Lý Xây Nhà Đồng Loạt, Bán Nhà & Thế Chấp (${cur.name})`;
        const myTileIds = Object.keys(state.ownership)
          .map(Number)
          .filter(id => state.ownership[id].ownerId === cur.id);

        if (myTileIds.length === 0) {
          body.innerHTML = `<p class="text-slate-300 text-center py-6">${cur.name} hiện chưa sở hữu bằng khoán nào. Hãy đổ xúc xắc và mua đất trước nhé!</p>`;
        } else {
          body.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-800/90 p-3 rounded-xl border border-white/10 text-xs">
              <div>🏦 <strong>Kho Ngân hàng:</strong> Còn <strong class="text-emerald-300">${state.bankHouses}/32 Nhà</strong> • <strong class="text-rose-300">${state.bankHotels}/12 Khách Sạn</strong></div>
              <div class="text-amber-300 font-semibold">Vốn của ${cur.name}: ${formatMoney(cur.money)}</div>
            </div>
            <div class="space-y-2.5">
              ${myTileIds.map(id => {
                const t = BOARD_TILES[id];
                const own = state.ownership[id];
                const buildStatus = canBuildOnTile(cur, t);
                const sellHouseStatus = canSellHouseOnTile(cur, t);
                const canMort = canMortgageOrSellTile(cur, t);
                const mortVal = t.mortgage || Math.floor(t.price / 2);
                const houseLabel = `LV.${(own.houses || 0) + 1}/6`;

                return `
                  <div class="p-3 rounded-xl bg-slate-800 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="w-3 h-3 rounded-full" style="background:${t.color}"></span>
                        <span class="font-bold text-white">${t.name}</span>
                        <span class="text-xs px-2 py-0.5 rounded bg-white/10 text-amber-300 font-bold">${own.mortgaged ? 'ĐANG THẾ CHẤP' : houseLabel}</span>
                      </div>
                      <div class="text-[11px] text-slate-300 mt-1">
                        Thuê hiện tại: <strong class="text-emerald-400">${formatMoney(calculateExactRent(t))}</strong>
                        ${!buildStatus.ok && t.type === 'property' ? ` • <span class="text-slate-400">${buildStatus.reason}</span>` : ''}
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      ${t.type === 'property' ? `
                        <button data-up="${t.id}" class="btn-drawer-upgrade px-2.5 py-1.5 rounded-lg font-bold text-xs ${buildStatus.ok ? 'bg-amber-400 text-slate-950 hover:bg-amber-300' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}">
                          ${(own.houses || 0) >= 5 ? '🏆 Đã đạt LV.6 (Tối đa)' : `⬆️ Nâng lên LV.${(own.houses || 0) + 2} (${formatMoney(t.houseCost)})`}
                        </button>
                        ${own.houses > 0 ? `
                          <button data-sell-house="${t.id}" class="btn-drawer-sell-house px-2.5 py-1.5 rounded-lg font-bold text-xs ${sellHouseStatus.ok ? 'bg-orange-500 text-white hover:bg-orange-400' : 'bg-slate-700 text-slate-400 cursor-not-allowed'}">
                            -Bán Nhà (+${formatMoney(t.houseCost / 2)})
                          </button>
                        ` : ''}
                      ` : ''}

                      ${!own.mortgaged && canMort ? `
                        <button data-mortgage="${t.id}" class="btn-drawer-mortgage px-2.5 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/40 text-sky-200 hover:bg-sky-500/40 font-bold text-xs">
                          Thế chấp (+${formatMoney(mortVal)})
                        </button>
                      ` : ''}

                      ${own.mortgaged ? `
                        <button data-unmortgage="${t.id}" class="btn-drawer-unmortgage px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-bold text-xs">
                          Chuộc đất (-${formatMoney(mortVal)})
                        </button>
                      ` : ''}

                      ${canMort ? `
                        <button data-sell-bank="${t.id}" class="btn-drawer-sell-bank px-2.5 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 hover:bg-rose-500/40 font-bold text-xs">
                          Bán NH (+${formatMoney(own.mortgaged ? 0 : Math.floor(t.price / 2))})
                        </button>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
      } else if (type === 'log') {
        const totalBuyable = BOARD_TILES.filter(t => t.price).length;
        const ownedCount = Object.keys(state.ownership).length;
        const rankMedals = ['🥇 #1', '🥈 #2', '🥉 #3', '🏅 #4'];

        const rankedPlayers = state.players
          .map((p) => {
            const deedCount = Object.values(state.ownership).filter(o => o.ownerId === p.id).length;
            const netWorth = p.bankrupt ? 0 : calculateNetWorth(p);
            return { player: p, deedCount, netWorth };
          })
          .sort((a, b) => {
            if (a.player.bankrupt !== b.player.bankrupt) return a.player.bankrupt ? 1 : -1;
            return b.netWorth - a.netWorth;
          });

        const maxNetWorth = Math.max(1, ...rankedPlayers.map(r => r.netWorth));

        title.innerHTML = `
          <span>📜 Bảng Xếp Hạng &amp; Nhật Ký Ván Đấu</span>
          <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0052A5] border border-blue-200">${ownedCount}/${totalBuyable} Khế Đất</span>
        `;

        const formatLogRowHTML = (rawLine, idx) => {
          const m = String(rawLine || '').match(/^\[([^\]]+)\]\s*(.*)$/);
          const timeStr = m ? m[1] : '';
          const msg = m ? m[2] : String(rawLine || '');

          let rowTint = 'hover:bg-slate-50';
          let timeClass = 'bg-slate-100 text-slate-500 border-slate-200';
          let dotColor = '#94a3b8';

          if (msg.includes('PHÁ SẢN') || msg.includes('💥') || msg.includes('Học lại') || msg.includes('🚔') || msg.includes('🔒')) {
            rowTint = 'bg-rose-50/55 hover:bg-rose-50';
            timeClass = 'bg-rose-100 text-rose-700 border-rose-200';
            dotColor = '#e11d48';
          } else if (msg.includes('+$') || msg.includes('🎉') || msg.includes('mua bằng khoán') || msg.includes('⬆️') || msg.includes('🏆')) {
            rowTint = 'bg-emerald-50/50 hover:bg-emerald-50';
            timeClass = 'bg-emerald-100 text-emerald-700 border-emerald-200';
            dotColor = '#10b981';
          } else if (msg.includes('💸') || msg.includes('nộp') || msg.includes('-$') || msg.includes('trả')) {
            rowTint = 'bg-amber-50/55 hover:bg-amber-50';
            timeClass = 'bg-amber-100 text-amber-800 border-amber-200';
            dotColor = '#f59e0b';
          } else if (msg.includes('🃏') || msg.includes('rút thẻ')) {
            rowTint = 'bg-blue-50/50 hover:bg-blue-50';
            timeClass = 'bg-blue-100 text-[#0052A5] border-blue-200';
            dotColor = '#0284c7';
          }

          return `
            <div class="flex items-start gap-2.5 px-3.5 py-2 transition ${rowTint} ${idx === 0 ? 'ring-1 ring-inset ring-blue-200/70' : ''}">
              <span class="w-2 h-2 rounded-full mt-1.5 shrink-0" style="background:${dotColor}"></span>
              ${timeStr ? `<span class="shrink-0 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${timeClass}">${timeStr}</span>` : ''}
              <span class="text-xs font-semibold text-slate-700 leading-relaxed flex-1">${msg}</span>
            </div>
          `;
        };

        body.innerHTML = `
          <div class="space-y-4">
            <!-- 1. Bảng Xếp Hạng Tài Sản 4 Người Chơi (Sắp xếp theo Tổng Tài Sản) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              ${rankedPlayers.map((entry, idx) => {
                const p = entry.player;
                const isLeader = (idx === 0 && !p.bankrupt);
                const isTurn = (p.id === state.currentPlayerIndex && !p.bankrupt);
                const barPct = p.bankrupt ? 0 : Math.max(8, Math.round((entry.netWorth / maxNetWorth) * 100));

                return `
                  <div data-log-focus-player="${p.id}"
                    class="log-rank-card cursor-pointer relative rounded-2xl overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md ${
                      p.bankrupt
                        ? 'bg-slate-100/90 border-2 border-slate-200 opacity-75'
                        : isLeader
                          ? 'bg-gradient-to-br from-amber-50/90 via-white to-yellow-50/60 border-2 border-amber-300 shadow-sm'
                          : 'bg-white border-2 border-slate-200/90 shadow-sm'
                    }">
                    <!-- Dải màu riêng của người chơi trên đỉnh thẻ -->
                    <div class="h-1.5 w-full" style="background:${p.color}"></div>

                    <div class="p-3 space-y-2.5">
                      <!-- Hạng + Avatar + Tên -->
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <img src="${p.avatar}" alt="${p.name}" class="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-amber-50 p-0.5 object-contain border-2 shrink-0" style="border-color:${p.color}" />
                          <div class="min-w-0">
                            <div class="font-black text-xs sm:text-[13px] truncate" style="color:${p.color}">${p.name}</div>
                            <div class="flex items-center gap-1 mt-0.5">
                              <span class="text-[9px] font-black px-1.5 py-0.5 rounded ${p.isAI ? 'bg-slate-100 text-slate-600 border border-slate-200' : 'bg-[#D9232A] text-white'}">${p.isAI ? 'MÁY' : 'BẠN'}</span>
                              <span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-[#0052A5] border border-blue-200">Vòng ${p.lapCount || 1}</span>
                              ${isTurn ? '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping" title="Đang tới lượt"></span>' : ''}
                            </div>
                          </div>
                        </div>
                        <span class="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-full ${
                          p.bankrupt
                            ? 'bg-rose-100 text-rose-700 border border-rose-200'
                            : isLeader
                              ? 'bg-amber-400 text-slate-950 shadow-sm'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }">
                          ${p.bankrupt ? '💥 Vỡ nợ' : (rankMedals[idx] || '#' + (idx + 1))}
                        </span>
                      </div>

                      <!-- Tổng tài sản & Tiền mặt -->
                      <div class="bg-slate-50/90 rounded-xl p-2 border border-slate-100 space-y-1">
                        <div class="flex items-baseline justify-between gap-1">
                          <span class="text-[10px] font-bold text-slate-500 uppercase">Tổng TS</span>
                          <span class="text-sm font-black ${p.bankrupt ? 'text-rose-500' : 'text-emerald-600'}">${formatMoney(entry.netWorth)}</span>
                        </div>
                        <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div class="h-full rounded-full transition-all" style="width:${barPct}%; background:${isLeader ? '#f59e0b' : p.color}"></div>
                        </div>
                        <div class="flex items-center justify-between text-[11px] pt-0.5">
                          <span class="text-slate-500 font-semibold">💵 Tiền mặt:</span>
                          <strong class="text-slate-800 font-extrabold">${formatMoney(p.money)}</strong>
                        </div>
                      </div>

                      <!-- Khế đất & Thẻ miễn học lại -->
                      <div class="flex items-center justify-between gap-1.5 text-[10px] font-bold text-slate-600">
                        <span class="px-2 py-0.5 rounded-lg bg-blue-50 text-[#0052A5] border border-blue-100">🏠 ${entry.deedCount} đất</span>
                        <span class="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">🎟️ ${p.freeCards.length} thẻ</span>
                        ${p.inJail ? '<span class="px-1.5 py-0.5 rounded-lg bg-rose-100 text-rose-700 font-black">📚 Học lại</span>' : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <!-- 2. Nhật Ký Diễn Biến Ván Đấu (Nền sáng dễ đọc, phân màu sự kiện) -->
            <div class="bg-white rounded-2xl border-2 border-blue-100 shadow-sm overflow-hidden">
              <div class="px-4 py-2.5 bg-gradient-to-r from-blue-50/90 via-white to-amber-50/60 border-b border-slate-100 flex items-center justify-between gap-2">
                <span class="text-xs font-black uppercase tracking-wider text-[#0052A5] flex items-center gap-1.5">
                  <span>🕒</span>
                  <span>Nhật Ký Diễn Biến Ván Đấu</span>
                </span>
                <span class="text-[11px] font-extrabold text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                  ${state.logs.length} sự kiện gần nhất
                </span>
              </div>
              <div class="max-h-64 overflow-y-auto divide-y divide-slate-100">
                ${state.logs.length === 0
                  ? '<div class="py-8 text-center text-xs font-semibold text-slate-400">Chưa có diễn biến nào trong ván đấu.</div>'
                  : state.logs.map((l, idx) => formatLogRowHTML(l, idx)).join('')
                }
              </div>
            </div>
          </div>
        `;
      } else if (type === 'cards' || type === 'cards_chance' || type === 'cards_chest') {
        const activeFilter = type === 'cards_chance' ? 'chance' : (type === 'cards_chest' ? 'chest' : 'all');
        const totalChance = INITIAL_CHANCE_CARDS.length;
        const totalChest = INITIAL_CHEST_CARDS.length;
        const totalAll = totalChance + totalChest;

        title.innerHTML = activeFilter === 'chance'
          ? `❓ Bộ ${totalChance} Thẻ Cơ Hội <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0052A5]">Còn ${state.chanceDeck.length}/${totalChance}</span>`
          : activeFilter === 'chest'
            ? `🎁 Bộ ${totalChest} Thẻ Khí Vận <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-[#D9232A]">Còn ${state.chestDeck.length}/${totalChest}</span>`
            : `🃏 Bộ Thẻ Cơ Hội &amp; Khí Vận <span class="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">${totalAll} Thẻ VKU</span>`;

        // Chọn icon minh họa & màu nền pastel riêng cho từng thẻ theo nội dung
        function getCardIllustration(c) {
          const t = (c.title || '').toUpperCase();
          if (c.isFreeJailCard) return { icon: '🎟️', bg: 'from-amber-100 to-yellow-50', ring: 'border-amber-300' };
          if (c.goToJail) return { icon: '🚨', bg: 'from-rose-100 to-red-50', ring: 'border-rose-300' };
          if (c.chooseAnyTile) return { icon: '✈️', bg: 'from-sky-100 to-indigo-50', ring: 'border-sky-300' };
          if (c.freeRentOnce) return { icon: '🛡️', bg: 'from-teal-100 to-emerald-50', ring: 'border-teal-300' };
          if (c.skipTurns) return { icon: t.includes('ỐM') ? '🤒' : '⏸️', bg: 'from-orange-100 to-rose-50', ring: 'border-orange-300' };
          if (c.houseRepair) return { icon: '🏗️', bg: 'from-amber-100 to-orange-50', ring: 'border-amber-300' };
          if (c.collectFromEachOther) return { icon: '🎂', bg: 'from-pink-100 to-amber-50', ring: 'border-pink-300' };
          if (c.payEachOther) return { icon: '🧋', bg: 'from-rose-100 to-amber-50', ring: 'border-rose-300' };
          if (t.includes('HỌC BỔNG') || t.includes('5 TỐT')) return { icon: '🎓', bg: 'from-emerald-100 to-teal-50', ring: 'border-emerald-300' };
          if (t.includes('WEB DESIGN') || t.includes('NGHIÊN CỨU') || t.includes('LẬP TRÌNH')) return { icon: '🏆', bg: 'from-yellow-100 to-amber-50', ring: 'border-yellow-400' };
          if (t.includes('GPT')) return { icon: '🤖', bg: 'from-rose-100 to-slate-100', ring: 'border-rose-300' };
          if (t.includes('ADOBE') || t.includes('LAPTOP')) return { icon: '💻', bg: 'from-rose-100 to-orange-50', ring: 'border-rose-300' };
          if (t.includes('LAB')) return { icon: '🔬', bg: 'from-rose-100 to-blue-50', ring: 'border-rose-300' };
          if (t.includes('CĂN TIN')) return { icon: '🍱', bg: 'from-amber-100 to-orange-50', ring: 'border-amber-300' };
          if (t.includes('THƯ VIỆN') || t.includes('GIÁO TRÌNH')) return { icon: '📚', bg: 'from-blue-100 to-sky-50', ring: 'border-blue-300' };
          if (t.includes('ĐÀI PHUN NƯỚC')) return { icon: '⛲', bg: 'from-cyan-100 to-blue-50', ring: 'border-cyan-300' };
          if (t.includes('NHÀ XE') || t.includes('ĐỖ XE')) return { icon: '🛵', bg: 'from-slate-100 to-blue-50', ring: 'border-slate-300' };
          if (t.includes('SINH VIÊN') || t.includes('HÀNH CHÍNH')) return { icon: '🏛️', bg: 'from-blue-100 to-indigo-50', ring: 'border-blue-300' };
          if (t.includes('KHÁM SỨC KHỎE')) return { icon: '🩺', bg: 'from-rose-100 to-pink-50', ring: 'border-rose-300' };
          if (t.includes('THI LẠI') || t.includes('BÁO CÁO')) return { icon: '📝', bg: 'from-rose-100 to-amber-50', ring: 'border-rose-300' };
          if (typeof c.stepBack === 'number') return { icon: '⏪', bg: 'from-orange-100 to-amber-50', ring: 'border-orange-300' };
          if (typeof c.stepForward === 'number' || typeof c.moveTarget === 'number') return { icon: '🚀', bg: 'from-sky-100 to-blue-50', ring: 'border-sky-300' };
          if (typeof c.moneyDelta === 'number') {
            return c.moneyDelta >= 0
              ? { icon: '💰', bg: 'from-emerald-100 to-green-50', ring: 'border-emerald-300' }
              : { icon: '💸', bg: 'from-rose-100 to-red-50', ring: 'border-rose-300' };
          }
          return { icon: '🃏', bg: 'from-blue-100 to-slate-50', ring: 'border-blue-200' };
        }

        function renderCardGridHTML(cardsArray, deckKind) {
          const isChance = deckKind === 'chance';
          const defaultBack = isChance ? 'Img/cards/chance_back.jpg' : 'Img/cards/chest_back.jpg';

          return `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              ${cardsArray.map((c, idx) => {
                let effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-[#0052A5] border border-sky-200 text-[10px] font-black">🚀 DI CHUYỂN</span>';
                if (c.isFreeJailCard) {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black">🎟️ GIỮ LẠI DÙNG</span>';
                } else if (c.goToJail) {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-[#D9232A] border border-rose-200 text-[10px] font-black">🔒 ĐI HỌC LẠI</span>';
                } else if (c.chooseAnyTile) {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-black">✈️ CHỌN Ô BẤT KỲ</span>';
                } else if (c.extraTurn && typeof c.moneyDelta !== 'number') {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black">🎲 +1 LẦN ĐỔ XÚC XẮC</span>';
                } else if (c.freeRentOnce) {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-700 border border-teal-200 text-[10px] font-black">🛡️ MIỄN PHÍ THUÊ</span>';
                } else if (typeof c.stepBack === 'number') {
                  effectBadge = `<span class="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 text-[10px] font-black">⏪ LÙI ${c.stepBack} Ô</span>`;
                } else if (c.skipTurns) {
                  effectBadge = `<span class="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 border border-orange-200 text-[10px] font-black">⏸️ NGHỈ ${c.skipTurns} LƯỢT</span>`;
                } else if (typeof c.moneyDelta === 'number') {
                  effectBadge = c.moneyDelta >= 0
                    ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black">💵 +${formatMoney(c.moneyDelta)}${c.extraTurn ? ' +1 LƯỢT' : ''}</span>`
                    : `<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-[#D9232A] border border-rose-200 text-[10px] font-black">💸 ${formatMoney(c.moneyDelta)}</span>`;
                } else if (c.houseRepair) {
                  effectBadge = '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black">🏗️ -$50 / MỖI NHÀ</span>';
                } else if (c.collectFromEachOther) {
                  effectBadge = `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black">🎓 +$${c.collectFromEachOther}/NGƯỜI</span>`;
                } else if (c.payEachOther) {
                  effectBadge = `<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-[#D9232A] border border-rose-200 text-[10px] font-black">🧋 -$${c.payEachOther}/NGƯỜI</span>`;
                }

                const frontImg = c.img || defaultBack;
                const backImg = c.backImg || defaultBack;

                return `
                  <div class="flex flex-col gap-2">
                    <div class="vku-drawer-flip-stage" title="Chạm vào thẻ để lật xem mặt sau chính thức">
                      <div class="vku-drawer-flip-inner">
                        <div class="vku-drawer-flip-face vku-drawer-flip-front">
                          <img src="${frontImg}" alt="${c.title}" loading="lazy" />
                          <div class="vku-real-card-gloss"></div>
                        </div>
                        <div class="vku-drawer-flip-face vku-drawer-flip-back">
                          <img src="${backImg}" alt="Mặt sau thẻ ${isChance ? 'Cơ Hội' : 'Khí Vận'}" loading="lazy" />
                          <div class="vku-real-card-gloss"></div>
                        </div>
                      </div>
                    </div>
                    <div class="flex items-center justify-between gap-2 px-1">
                      <span class="text-[11px] font-black text-slate-600 truncate">
                        #${idx + 1}/${cardsArray.length} • ${c.title}
                      </span>
                      <div class="shrink-0 flex items-center gap-1.5">
                        ${effectBadge}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }

        body.innerHTML = `
          <!-- Thanh chuyển đổi bộ thẻ sáng sủa theo bộ màu VKU -->
          <div class="flex flex-wrap items-center justify-between gap-2.5 bg-white p-3 rounded-2xl border-2 border-blue-100 shadow-sm">
            <div class="flex flex-wrap items-center gap-2">
              <button data-switch-deck="cards_chance" class="btn-switch-card-tab px-3.5 py-2 rounded-xl font-black text-xs transition cursor-pointer ${activeFilter === 'chance' ? 'bg-[#0052A5] text-white shadow-md ring-2 ring-blue-200' : 'bg-blue-50 text-[#0052A5] hover:bg-blue-100'}">
                ❓ ${totalChance} Thẻ Cơ Hội
              </button>
              <button data-switch-deck="cards_chest" class="btn-switch-card-tab px-3.5 py-2 rounded-xl font-black text-xs transition cursor-pointer ${activeFilter === 'chest' ? 'bg-[#D9232A] text-white shadow-md ring-2 ring-rose-200' : 'bg-rose-50 text-[#D9232A] hover:bg-rose-100'}">
                🎁 ${totalChest} Thẻ Khí Vận
              </button>
              <button data-switch-deck="cards" class="btn-switch-card-tab px-3.5 py-2 rounded-xl font-black text-xs transition cursor-pointer ${activeFilter === 'all' ? 'bg-gradient-to-r from-[#D9232A] via-[#f59e0b] to-[#0052A5] text-white shadow-md' : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'}">
                🃏 Xem Tất Cả (${totalAll} Thẻ)
              </button>
            </div>
            <div class="text-[11px] text-slate-600 font-bold bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              🔄 Chạm vào bất kỳ thẻ nào để lật xem mặt sau!
            </div>
          </div>

          ${activeFilter === 'chance' ? `
            <div class="space-y-2.5">
              ${renderCardGridHTML(INITIAL_CHANCE_CARDS, 'chance')}
            </div>
          ` : ''}

          ${activeFilter === 'chest' ? `
            <div class="space-y-2.5">
              ${renderCardGridHTML(INITIAL_CHEST_CARDS, 'chest')}
            </div>
          ` : ''}

          ${activeFilter === 'all' ? `
            <div class="space-y-6">
              <div>
                <div class="flex items-center gap-2 mb-3">
                  <span class="w-2.5 h-6 rounded-full bg-[#0052A5]"></span>
                  <h4 class="font-black text-sm uppercase text-[#0052A5]">
                    ❓ Bộ ${totalChance} Thẻ Cơ Hội <span class="text-slate-400 font-bold text-xs">(Còn ${state.chanceDeck.length} thẻ trong cọc)</span>
                  </h4>
                </div>
                ${renderCardGridHTML(INITIAL_CHANCE_CARDS, 'chance')}
              </div>
              <div class="pt-4 border-t-2 border-dashed border-slate-200">
                <div class="flex items-center gap-2 mb-3">
                  <span class="w-2.5 h-6 rounded-full bg-[#D9232A]"></span>
                  <h4 class="font-black text-sm uppercase text-[#D9232A]">
                    🎁 Bộ ${totalChest} Thẻ Khí Vận <span class="text-slate-400 font-bold text-xs">(Còn ${state.chestDeck.length} thẻ trong cọc)</span>
                  </h4>
                </div>
                ${renderCardGridHTML(INITIAL_CHEST_CARDS, 'chest')}
              </div>
            </div>
          ` : ''}
        `;

        body.querySelectorAll('.vku-drawer-flip-stage').forEach(stage => {
          stage.addEventListener('click', () => {
            const inner = stage.querySelector('.vku-drawer-flip-inner');
            if (inner) {
              inner.classList.toggle('is-flipped');
              if (typeof sfxCard === 'function') sfxCard();
            }
          });
        });
      } else if (type === 'trade') {
        if (typeof window.renderTradeDrawerContent === 'function') {
          window.renderTradeDrawerContent(title, body, drawer);
        }
      } else if (type === 'rules') {
        title.innerHTML = '📖 Hướng Dẫn Luật Chơi Cờ Tỷ Phú Chuẩn';
        body.innerHTML = `
          <div class="space-y-3 text-xs leading-relaxed text-slate-200">
            <div class="p-3 rounded-xl bg-slate-800 border border-white/10">
              <h4 class="font-black text-amber-300 text-sm mb-1">1. BÀN CỜ 40 Ô & KHỞI HÀNH</h4>
              <ul class="list-disc pl-4 space-y-1">
                <li><strong>Vốn khởi đầu:</strong> Ngân hàng cấp cho mỗi người chơi <strong>$200</strong> làm vốn. Mỗi lần đi qua ô <strong>Bắt đầu (#0)</strong> nhận <strong>+$200</strong>.</li>
                <li><strong>Quy tắc Số Đôi:</strong> Đổ được 2 xúc xắc giống nhau (Số Đôi) được quyền đổ tiếp 1 lượt nữa. Nếu <strong>đổ ra Số Đôi 3 lần liên tiếp</strong> sẽ đi thẳng vào ô <strong>Học lại (#10)</strong> và không được lĩnh $200.</li>
                <li><strong>Ô Học lại (#10):</strong> Để ra khỏi ô Học lại, bạn có thể đổ ra Số Đôi, dùng Thẻ Miễn Học Lại hoặc nộp phạt <strong>$500</strong>.</li>
              </ul>
            </div>
            <div class="p-3 rounded-xl bg-slate-800 border border-white/10">
              <h4 class="font-black text-amber-300 text-sm mb-1">2. MUA ĐẤT, TIỀN THUÊ & THẾ CHẤP</h4>
              <ul class="list-disc pl-4 space-y-1">
                <li><strong>Đủ bộ cùng màu:</strong> Sở hữu trọn bộ các ô đất cùng màu được <strong>nhân đôi tiền thuê đất trống</strong> và mở khóa quyền xây nhà.</li>
                <li><strong>Cụm Dịch vụ $200 (4 ô):</strong> Sở hữu 1 ô thu <strong>$25</strong>, 2 ô thu <strong>$50</strong>, 3 ô thu <strong>$100</strong>, 4 ô thu <strong>$200</strong>.</li>
                <li><strong>Thư viện & Viện eSTI ($200 - 2 ô):</strong> Sở hữu 1 ô thu <strong>4 × tổng nút xúc xắc</strong>, sở hữu cả 2 ô thu <strong>10 × tổng nút xúc xắc</strong>.</li>
                <li><strong>Thế chấp:</strong> Đất chưa xây nhà có thể thế chấp cho Ngân hàng nhận Giá cầm (1/2 giá mua). Đất đang thế chấp không được thu tiền thuê; chuộc lại bằng cách trả đúng số tiền đã vay.</li>
              </ul>
            </div>
            <div class="p-3 rounded-xl bg-slate-800 border border-white/10">
              <h4 class="font-black text-amber-300 text-sm mb-1">3. NÂNG CẤP LV CÔNG TRÌNH & PHÁ SẢN</h4>
              <ul class="list-disc pl-4 space-y-1">
                <li><strong>Nâng cấp LV khi quay lại nhà đã mua:</strong> Khi đi vào lại ô công trình thuộc sở hữu của bạn (hoặc sở hữu trọn bộ cùng màu), bạn có thể nâng cấp trực tiếp từ <strong>LV.1 ➔ LV.2 ➔ ... ➔ LV.6 (Tối đa)</strong> để tăng mạnh tiền thuê!</li>
                <li><strong>Hiển thị cấp độ:</strong> Công trình được nâng cấp sẽ hiện nhãn số <strong>LV</strong> nổi phía trên và cập nhật chỉ số tiền thuê mới trong bảng thông tin ô đất.</li>
                <li><strong>Giới hạn kho Ngân hàng:</strong> Tối đa <strong>32 Nhà xanh</strong> và <strong>12 Khách sạn đỏ</strong>.</li>
                <li><strong>Bán tài sản & Phá sản:</strong> Hạ cấp nhà hoặc bán đất cho Ngân hàng thu về <strong>1/2 giá mua</strong>. Nếu phá sản trên đất đối thủ, toàn bộ tài sản thuộc về chủ đất đó; nếu phá sản do nợ Ngân hàng, Ngân hàng tịch thu tài sản.</li>
              </ul>
            </div>
          </div>
        `;
      } else if (type === 'pause') {
        const myP = state.players[0];
        const chInfo = getCharById(myP.charId);
        const netWorth = myP.bankrupt ? 0 : calculateNetWorth(myP);
        const camNames = ['Cận Cảnh 40 Ô', 'Toàn Cảnh TP', 'Theo Nhân Vật', 'Nhìn Từ Trên'];
        const curCamName = camNames[state.cameraMode || 0] || camNames[0];

        title.innerHTML = `
          <span>⚙️ Cài Đặt Ván Chơi</span>
          <span class="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">Tạm Dừng</span>
        `;

        body.innerHTML = `
          <div class="space-y-4">
            <!-- 1. Thẻ Hồ Sơ Người Chơi (VKU Bright Card) -->
            <div class="bg-white rounded-2xl border-2 border-blue-100 shadow-sm overflow-hidden">
              <div class="px-4 py-2.5 bg-gradient-to-r from-blue-50 via-white to-amber-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
                <span class="text-xs font-black uppercase tracking-wider text-[#0052A5] flex items-center gap-1.5">
                  👤 Hồ Sơ Của Bạn
                </span>
                <div class="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">💵 ${formatMoney(myP.money)}</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0052A5] border border-blue-200">🏆 TS: ${formatMoney(netWorth)}</span>
                </div>
              </div>

              <div class="p-4 flex flex-col sm:flex-row items-center sm:items-start gap-4">
                <!-- Avatar + Nhãn nhân vật -->
                <div class="flex flex-col items-center shrink-0">
                  <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-50 via-white to-amber-50 border-2 border-blue-200 shadow-sm p-1.5 flex items-center justify-center relative">
                    <img src="${myP.avatar}" alt="${myP.name}" class="w-full h-full object-contain" />
                    <span class="absolute -bottom-2 px-2 py-0.5 rounded-full bg-[#D9232A] text-white text-[9px] font-black shadow">BẠN</span>
                  </div>
                  <span class="mt-3 text-[11px] font-extrabold text-slate-600">${chInfo ? chInfo.name : myP.tokenName}</span>
                </div>

                <!-- Form đổi tên + 2 nút thao tác nhân vật -->
                <div class="flex-1 w-full space-y-3">
                  <div>
                    <label for="input-pause-player-name" class="block text-xs font-extrabold text-slate-700 mb-1.5">
                      ✏️ Tên hiển thị trên bàn cờ
                    </label>
                    <div class="flex items-center gap-2">
                      <input id="input-pause-player-name" type="text" maxlength="22" value="${myP.name}" placeholder="Nhập tên của bạn..."
                        class="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border-2 border-slate-200 focus:border-[#0052A5] focus:bg-white focus:outline-none text-slate-900 font-extrabold text-sm transition" />
                      <button id="btn-save-pause-name" type="button"
                        class="px-4 py-2.5 rounded-xl bg-[#0052A5] hover:bg-blue-700 text-white font-black text-xs shadow-sm transition cursor-pointer shrink-0">
                        💾 Lưu Tên
                      </button>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                    <button id="btn-drawer-open-chars" type="button"
                      class="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-105 text-slate-900 font-black text-xs shadow-sm border border-amber-300 transition cursor-pointer">
                      <span>🎭</span>
                      <span>Đổi Nhân Vật 3D</span>
                    </button>
                    <button id="btn-drawer-roll-first" type="button"
                      class="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0052A5] font-black text-xs border-2 border-sky-200 transition cursor-pointer">
                      <span>🎲</span>
                      <span>Đổ Xúc Xắc Đi Đầu</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 2. Tùy Chỉnh Nhanh (Âm thanh • Tốc độ • Góc máy) -->
            <div class="bg-white rounded-2xl border-2 border-slate-200/80 shadow-sm p-4 space-y-2.5">
              <div class="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                🎛️ Tùy Chỉnh Trải Nghiệm
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <!-- Nút bật/tắt âm thanh -->
                <button id="btn-pause-toggle-sound" type="button"
                  class="flex items-center justify-between gap-2 p-3 rounded-xl border-2 transition cursor-pointer text-left ${state.soundEnabled ? 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-400' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${state.soundEnabled ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-200 text-slate-500'}">
                      ${state.soundEnabled ? '🔊' : '🔇'}
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-black text-slate-800 truncate">Âm Thanh</div>
                      <div class="text-[10px] font-bold ${state.soundEnabled ? 'text-emerald-700' : 'text-slate-500'}">
                        ${state.soundEnabled ? 'Đang bật' : 'Đang tắt'}
                      </div>
                    </div>
                  </div>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 ${state.soundEnabled ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
                </button>

                <!-- Nút bật/tắt tốc độ nhanh -->
                <button id="btn-pause-toggle-speed" type="button"
                  class="flex items-center justify-between gap-2 p-3 rounded-xl border-2 transition cursor-pointer text-left ${state.fastMode ? 'bg-amber-50/80 border-amber-300 hover:border-amber-400' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${state.fastMode ? 'bg-amber-400 text-slate-950 shadow-sm' : 'bg-slate-200 text-slate-600'}">
                      ⚡
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-black text-slate-800 truncate">Tốc Độ</div>
                      <div class="text-[10px] font-bold ${state.fastMode ? 'text-amber-700' : 'text-slate-500'}">
                        ${state.fastMode ? 'Nhanh (x2)' : 'Tiêu chuẩn'}
                      </div>
                    </div>
                  </div>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 ${state.fastMode ? 'bg-amber-500' : 'bg-slate-300'}"></span>
                </button>

                <!-- Nút đổi góc máy 3D -->
                <button id="btn-pause-cycle-camera" type="button"
                  class="flex items-center justify-between gap-2 p-3 rounded-xl border-2 bg-blue-50/60 border-blue-200 hover:border-[#0052A5] transition cursor-pointer text-left">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-9 h-9 rounded-xl bg-[#0052A5] text-white flex items-center justify-center text-lg shrink-0 shadow-sm">
                      🎥
                    </span>
                    <div class="min-w-0">
                      <div class="text-xs font-black text-slate-800 truncate">Góc Máy 3D</div>
                      <div class="text-[10px] font-bold text-[#0052A5] truncate">${curCamName}</div>
                    </div>
                  </div>
                  <span class="text-xs font-black text-blue-400">↻</span>
                </button>
              </div>
            </div>

            <!-- 3. Thanh Hành Động Ván Đấu -->
            <div class="bg-white rounded-2xl border-2 border-slate-200/80 shadow-sm p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <button id="btn-pause-resume" type="button"
                  class="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white font-black text-xs shadow-sm transition cursor-pointer">
                  ▶️ Tiếp Tục Chơi
                </button>
                <button id="btn-drawer-open-rules" type="button"
                  class="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0052A5] font-black text-xs border border-blue-200 transition cursor-pointer">
                  📖 Luật Chơi
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-2 sm:justify-end">
                <button id="btn-reset-game" type="button"
                  class="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-black text-xs border border-amber-300 transition cursor-pointer">
                  🔄 Ván Mới ($200)
                </button>
                <button id="btn-drawer-leave-game" type="button"
                  class="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-[#D9232A] hover:bg-rose-700 text-white font-black text-xs shadow-sm transition cursor-pointer">
                  🚪 Rời Trò Chơi
                </button>
              </div>
            </div>
          </div>
        `;
      }

      drawer.classList.remove('hidden');

      document.querySelectorAll('.btn-switch-card-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetTab = btn.getAttribute('data-switch-deck');
          sfxStep();
          openDrawer(targetTab);
        });
      });

      document.querySelectorAll('.inspect-deed-row').forEach(row => {
        row.addEventListener('click', () => {
          const tid = Number(row.getAttribute('data-inspect-tile'));
          drawer.classList.add('hidden');
          showTileTooltip(tid);
        });
      });

      document.querySelectorAll('.log-rank-card').forEach(cardEl => {
        cardEl.addEventListener('click', () => {
          const pid = Number(cardEl.getAttribute('data-log-focus-player'));
          drawer.classList.add('hidden');
          inspectAndFocusPlayer(pid);
        });
      });

      const savePauseNameBtn = document.getElementById('btn-save-pause-name');
      const pauseNameInput = document.getElementById('input-pause-player-name');
      if (savePauseNameBtn && pauseNameInput) {
        const doSavePauseName = () => {
          applyCustomHumanName(pauseNameInput.value);
          showToast(`✏️ Đã đổi tên người chơi thành: ${state.players[0].name}`);
          openDrawer('pause');
        };
        savePauseNameBtn.addEventListener('click', doSavePauseName);
        pauseNameInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            doSavePauseName();
          }
        });
      }

      const pauseResumeBtn = document.getElementById('btn-pause-resume');
      if (pauseResumeBtn) {
        pauseResumeBtn.addEventListener('click', () => {
          drawer.classList.add('hidden');
        });
      }

      const pauseSoundBtn = document.getElementById('btn-pause-toggle-sound');
      if (pauseSoundBtn) {
        pauseSoundBtn.addEventListener('click', () => {
          const mainSoundBtn = document.getElementById('btn-sound');
          if (mainSoundBtn) mainSoundBtn.click();
          openDrawer('pause');
        });
      }

      const pauseSpeedBtn = document.getElementById('btn-pause-toggle-speed');
      if (pauseSpeedBtn) {
        pauseSpeedBtn.addEventListener('click', () => {
          const mainSpeedBtn = document.getElementById('btn-speed');
          if (mainSpeedBtn) mainSpeedBtn.click();
          openDrawer('pause');
        });
      }

      const pauseCameraBtn = document.getElementById('btn-pause-cycle-camera');
      if (pauseCameraBtn) {
        pauseCameraBtn.addEventListener('click', () => {
          const mainCamBtn = document.getElementById('btn-camera');
          if (mainCamBtn) mainCamBtn.click();
          openDrawer('pause');
        });
      }

      const openCharsBtn = document.getElementById('btn-drawer-open-chars');
      if (openCharsBtn) {
        openCharsBtn.addEventListener('click', () => {
          if (pauseNameInput) applyCustomHumanName(pauseNameInput.value);
          drawer.classList.add('hidden');
          openCharSelectModal();
        });
      }

      const rollFirstBtn = document.getElementById('btn-drawer-roll-first');
      if (rollFirstBtn) {
        rollFirstBtn.addEventListener('click', () => {
          drawer.classList.add('hidden');
          rollForFirstPlayer();
        });
      }

      document.querySelectorAll('.btn-drawer-upgrade').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-up'));
          const cur = state.players[state.currentPlayerIndex];
          upgradePropertyEvenly(cur, BOARD_TILES[tid]);
          openDrawer('build');
        });
      });

      document.querySelectorAll('.btn-drawer-sell-house').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-sell-house'));
          const cur = state.players[state.currentPlayerIndex];
          sellHouseEvenly(cur, BOARD_TILES[tid]);
          openDrawer('build');
        });
      });

      document.querySelectorAll('.btn-drawer-mortgage').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-mortgage'));
          const cur = state.players[state.currentPlayerIndex];
          mortgageTile(cur, BOARD_TILES[tid]);
          openDrawer('build');
        });
      });

      document.querySelectorAll('.btn-drawer-unmortgage').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-unmortgage'));
          const cur = state.players[state.currentPlayerIndex];
          unmortgageTile(cur, BOARD_TILES[tid]);
          openDrawer('build');
        });
      });

      document.querySelectorAll('.btn-drawer-sell-bank').forEach(btn => {
        btn.addEventListener('click', () => {
          const tid = Number(btn.getAttribute('data-sell-bank'));
          const cur = state.players[state.currentPlayerIndex];
          sellPropertyToBank(cur, BOARD_TILES[tid]);
          openDrawer('build');
        });
      });

      if (type === 'trade' && typeof window.bindTradeDrawerEvents === 'function') {
        window.bindTradeDrawerEvents(drawer);
      }
const drawerRulesBtn = document.getElementById('btn-drawer-open-rules');
      if (drawerRulesBtn) {
        drawerRulesBtn.addEventListener('click', () => {
          openDrawer('rules');
        });
      }
      const drawerLeaveBtn = document.getElementById('btn-drawer-leave-game');
      if (drawerLeaveBtn) {
        drawerLeaveBtn.addEventListener('click', () => {
          drawer.classList.add('hidden');
          openLeaveGameModal();
        });
      }

      const resetBtn = document.getElementById('btn-reset-game');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          drawer.classList.add('hidden');
          initNewGame(true);
        });
      }
    }


    

    /********************************************************************
     * 11. ANIMATION LOOP & EVENT LISTENERS
     ********************************************************************/
    function animate() {
      requestAnimationFrame(animate);
      const t = performance.now() * 0.001;

      const inTrailer = document.body.classList.contains('trailer-mode-active');
      const isCamGliding = Boolean(window._isCameraGlidingActive);

      if (!isCamGliding) {
        if (window.dragonFireGroup) {
          const pulse = 0.85 + Math.sin(t * 8.5) * 0.28;
          window.dragonFireGroup.scale.set(pulse, 0.9 + Math.cos(t * 7.2) * 0.2, 0.9 + Math.sin(t * 6.4) * 0.2);
        }
        if (ferrisWheelGroup) {
          ferrisWheelGroup.rotation.z += 0.0035;
          if (window.sunWheelCabins) {
            window.sunWheelCabins.forEach(c => {
              c.rotation.z = -ferrisWheelGroup.rotation.z;
            });
          }
        }
      }

      // Đồng bộ cập nhật camera & diễn hoạt Trailer ngay trước khi render khung hình (1 vòng lặp rAF duy nhất -> không giật khung!)
      const frameNow = performance.now();
      if (typeof window.tickTrailerFrame === 'function') {
        window.tickTrailerFrame(frameNow);
      }
      if (!inTrailer && typeof window.tickSmoothCameraGlide === 'function') {
        window.tickSmoothCameraGlide(frameNow);
      }
      if (!inTrailer && typeof window.tick3DBoardCardFan === 'function') {
        window.tick3DBoardCardFan(frameNow);
      }

      if (balloonMesh && !isCamGliding) {
        balloonMesh.position.y = 9.2 + Math.sin(t * 1.6) * 0.45;
        balloonMesh.rotation.z = Math.sin(t * 1.1) * 0.06;
        if (window.sunFlameTongues && !inTrailer) {
          window.sunFlameTongues.forEach((item) => {
            const wave = Math.sin(t * item.speed + item.phase);
            const sway = Math.cos(t * (item.speed * 0.85) + item.phase);
            item.flame.scale.y = 1.0 + wave * item.amp;
            item.flame.scale.x = 1.0 - wave * 0.10;
            item.flame.rotation.z = sway * 0.16;
            item.pivot.rotation.z = item.baseAng + Math.sin(t * 1.8 + item.phase) * 0.04;
          });
        }
      }

      // Hiệu ứng gật gù đọc sách & nhảy nhàn rỗi chỉ chạy ngoài chế độ Trailer (tránh xung đột vị trí nhân vật với Trailer)
      if (!inTrailer) {
        tokenGroups.forEach((tk, idx) => {
          if (tk && tk.visible && tk.userData && tk.userData.isStudying) {
            tk.position.y = tk.userData.studyBaseY || 0.68;
            tk.rotation.x = 0.12 + Math.sin(t * 3.0 + idx * 1.4) * 0.065;
            tk.rotation.z = Math.sin(t * 1.5 + idx) * 0.03;
          }
        });

        if (!state.isMoving && tokenGroups[state.currentPlayerIndex]) {
          const curTok = tokenGroups[state.currentPlayerIndex];
          const curP = state.players[state.currentPlayerIndex];
          if (curTok.userData && curTok.userData.isStudying) {
            // Nếu đến lượt người đang ngồi học bài -> gật gù rõ hơn một chút thay vì nhảy xuyên bàn
            curTok.position.y = (curTok.userData.studyBaseY || 0.68) + Math.abs(Math.sin(t * 4.5)) * 0.06;
          } else {
            const baseStandY = (curP && curP.position === 10) ? 0.58 : 0.35;
            curTok.position.y = baseStandY + Math.abs(Math.sin(t * 4.2)) * 0.22;
          }
        }
      }
      // Giữ bóng tròn tiếp xúc siêu nhẹ luôn áp sát mặt bàn cờ & thu nhỏ tự nhiên khi nhân vật bật nhảy
      tokenGroups.forEach((tk, idx) => {
        const cs = tk && tk.userData ? tk.userData.contactShadow : null;
        if (!cs) return;
        if (tk.userData.isStudying) {
          cs.visible = false;
          return;
        }
        cs.visible = true;
        const p = state.players[idx];
        const floorY = (p && p.position === 10 && !p.inJail) ? 0.58 : 0.35;
        const lift = Math.max(0, tk.position.y - floorY);
        const sy = Math.max(0.2, tk.scale.y || 0.82);
        cs.position.y = (0.04 - lift) / sy;
        const sc = Math.max(0.45, 1.0 - lift * 0.22);
        cs.scale.set(sc, sc, 1);
      });

      if (typeof state.focusedPlayerIndex === 'number' && tokenGroups[state.focusedPlayerIndex]) {
        const fTok = tokenGroups[state.focusedPlayerIndex];
        if (fTok.userData.nameSprite && fTok.userData.nameSprite.visible) {
          fTok.userData.nameSprite.position.y = 3.35 + Math.sin(t * 5.0) * 0.18;
        }
        if (fTok.userData.focusRing && fTok.userData.focusRing.visible) {
          const sRing = 1.0 + Math.sin(t * 6.0) * 0.14;
          fTok.userData.focusRing.scale.set(sRing, sRing, 1);
        }
      }

      // CHỈ render previewRenderer khi màn hình Chọn Nhân Vật thực sự đang mở (tránh lãng phí 1 WebGL context chạy ngầm 60fps!)
      const charSelectEl = document.getElementById('char-select-modal');
      const isCharModalShowing = charSelectEl && !charSelectEl.classList.contains('hidden');
      if (isCharModalShowing && previewRenderer && previewScene && previewCamera && previewModelGroup) {
        if (!isDraggingPreview) {
          previewModelGroup.rotation.y += 0.012;
        }
        if (state.previewPoseMode === 1) {
          previewModelGroup.position.y = Math.abs(Math.sin(t * 5.5)) * 0.28;
        } else {
          previewModelGroup.position.y = Math.sin(t * 2.5) * 0.05;
        }
        previewRenderer.render(previewScene, previewCamera);
      }

      if (renderer && scene && camera) {
        renderer.render(scene, camera);
      }
    }

    window.addEventListener('load', () => {
      initThreeScene();
      initNewGame(false);
      renderCharSelectModal();
      animate();

      // Làm ấm sẵn WebGLRenderer & cache mô hình 3D thẻ Cơ Hội / Khí Vận ngay sau khi tải trang (giãn nhịp để không lag lúc mở game)
      setTimeout(() => {
        if (typeof window.prewarmCard3DRenderer === 'function') {
          window.prewarmCard3DRenderer();
        }
      }, 900);

      document.getElementById('btn-go').addEventListener('click', () => {
        triggerTurnAction();
      });

      // Left / Right Carousel buttons in Character Selection Modal
      document.getElementById('btn-prev-char').addEventListener('click', () => {
        stepCharacterCarousel(-1);
      });
      document.getElementById('btn-next-char').addEventListener('click', () => {
        stepCharacterCarousel(1);
      });

      window.addEventListener('keydown', (e) => {
        const charModal = document.getElementById('char-select-modal');
        const charModalVisible = charModal && !charModal.classList.contains('hidden');
        if (charModalVisible) {
          if (document.activeElement && document.activeElement.id === 'input-human-player-name') {
            if (e.code === 'Enter') {
              e.preventDefault();
              closeCharSelectModal();
            }
            return;
          }
          if (e.code === 'ArrowLeft') {
            e.preventDefault();
            stepCharacterCarousel(-1);
          } else if (e.code === 'ArrowRight') {
            e.preventDefault();
            stepCharacterCarousel(1);
          } else if (e.code === 'Enter') {
            e.preventDefault();
            closeCharSelectModal();
          }
          return;
        }
        if (e.code === 'Space' && !state.modalOpen) {
          e.preventDefault();
          triggerTurnAction();
        }
      });

      for (let i = 0; i < 4; i++) {
        document.getElementById(`player-card-${i}`).addEventListener('click', () => {
          inspectAndFocusPlayer(i);
        });
      }

      document.getElementById('btn-close-player-panel').addEventListener('click', () => {
        closePlayerAssetPanel();
        smoothResetBoardCamera();
      });
      document.getElementById('btn-refocus-player').addEventListener('click', () => {
        if (typeof state.focusedPlayerIndex === 'number') {
          focusCameraOnPlayerToken(state.focusedPlayerIndex);
        }
      });
      document.getElementById('btn-reset-board-cam').addEventListener('click', () => {
        smoothResetBoardCamera();
      });
      
const closeCharBtn = document.getElementById('btn-close-char-select');
      if (closeCharBtn) {
        closeCharBtn.addEventListener('click', () => {
          closeCharSelectModal();
        });
      }

      const humanNameInput = document.getElementById('input-human-player-name');
      if (humanNameInput) {
        humanNameInput.addEventListener('input', (e) => {
          applyCustomHumanName(e.target.value);
        });
      }

      function playCloudWhooshSFX() {
        if (!state.soundEnabled) return;
        const ctx = typeof ensureAudio === 'function' ? ensureAudio() : null;
        if (!ctx) return;
        try {
          const dur = 0.95;
          const len = Math.floor(ctx.sampleRate * dur);
          const buf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            const t = i / len;
            const env = Math.sin(t * Math.PI) * (1 - t * 0.4);
            data[i] = (Math.random() * 2 - 1) * env;
          }
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const flt = ctx.createBiquadFilter();
          flt.type = 'bandpass';
          flt.frequency.setValueAtTime(320, ctx.currentTime);
          flt.frequency.exponentialRampToValueAtTime(1100, ctx.currentTime + 0.35);
          flt.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + dur);
          flt.Q.value = 1.4;
          const g = ctx.createGain();
          g.gain.value = 0.18;
          src.connect(flt);
          flt.connect(g);
          g.connect(ctx.destination);
          src.start();
        } catch (e) {}
      }

      function playCloudPartingTransition(onMidpoint, skipCamGlide = false) {
        const overlay = document.getElementById('cloud-transition-overlay');
        const charModal = document.getElementById('char-select-modal');
        if (!overlay) {
          if (typeof onMidpoint === 'function') onMidpoint();
          return;
        }
        clearTimeout(window._cloudMidTimer);
        clearTimeout(window._cloudPartTimer);
        clearTimeout(window._cloudEndTimer);

        // 1. Hiện lớp mây phủ kín ở phía sau bảng chọn nhân vật (z-48 < z-50)
        overlay.classList.remove('hidden', 'parting', 'closing', 'no-trans', 'visible');
        void overlay.offsetWidth;
        overlay.classList.add('visible');

        const isCharModalOpen = charModal && !charModal.classList.contains('hidden');

        // 2. Cho bảng chọn nhân vật mờ dần vào lớp mây (600ms)
        if (isCharModalOpen) {
          requestAnimationFrame(() => {
            charModal.classList.add('fading-out');
          });
        }

        // 3. Chờ bảng chọn nhân vật mờ hẳn (620ms) -> ẩn hoàn toàn div chọn nhân vật
        const fadeWait = isCharModalOpen ? 620 : 380;
        window._cloudMidTimer = setTimeout(() => {
          if (typeof onMidpoint === 'function') onMidpoint();
          if (charModal) charModal.classList.remove('fading-out');

          // 4. Sau khi div chọn nhân vật đã biến mất hoàn toàn -> đám mây mới bắt đầu tách ra
          window._cloudPartTimer = setTimeout(() => {
            if (!skipCamGlide) {
              const startR = 62, endR = 45;
              const startP = 0.52, endP = 0.72;
              const startT = Math.PI * 0.14, endT = Math.PI * 0.22;
              camTarget.set(0, 1.0, 0);
              state.zoomFactor = 1.0;
              const camStart = performance.now();
              const camDur = 2800;

              function glideBoardCam(now) {
                const p = Math.min(1, (now - camStart) / camDur);
                const ease = 1 - Math.pow(1 - p, 4);
                camRadius = startR + (endR - startR) * ease;
                camPhi = startP + (endP - startP) * ease;
                camTheta = startT + (endT - startT) * ease;
                if (typeof updateCameraTransform === 'function') updateCameraTransform();
                if (p < 1) requestAnimationFrame(glideBoardCam);
              }
              requestAnimationFrame(glideBoardCam);
            }

            playCloudWhooshSFX();
            requestAnimationFrame(() => {
              overlay.classList.add('parting');
            });

            window._cloudEndTimer = setTimeout(() => {
              overlay.classList.add('hidden');
              overlay.classList.remove('visible', 'parting');
            }, 3300);
          }, 120); // Nghỉ 120ms sau khi modal biến mất rồi mới tách mây
        }, fadeWait);
      }
      window.playCloudPartingTransition = playCloudPartingTransition;
function playCloudClosingTransition(onClosed) {
        const overlay = document.getElementById('cloud-transition-overlay');
        const charModal = document.getElementById('char-select-modal');
        if (!overlay) {
          if (typeof onClosed === 'function') onClosed();
          return;
        }
        clearTimeout(window._cloudMidTimer);
        clearTimeout(window._cloudPartTimer);
        clearTimeout(window._cloudEndTimer);

        // 1. Đặt mây ở vị trí mở sẵn 2 bên mép (không chạy transition)
        overlay.classList.remove('hidden', 'closing');
        overlay.classList.add('no-trans', 'visible', 'parting');
        void overlay.offsetWidth;

        // 2. Bật transition khép mây từ 2 bên vào giữa (800ms)
        overlay.classList.remove('no-trans');
        overlay.classList.add('closing');
        playCloudWhooshSFX();

        requestAnimationFrame(() => {
          overlay.classList.remove('parting');
        });

        // 3. Đợi mây đóng kín hoàn toàn (850ms) -> mới cho hiện dần bảng chọn nhân vật
        window._cloudMidTimer = setTimeout(() => {
          if (charModal) charModal.classList.add('fading-out');
          if (typeof onClosed === 'function') onClosed();

          if (charModal && !charModal.classList.contains('hidden')) {
            void charModal.offsetWidth; // Ép trình duyệt nhận opacity: 0 trước khi hiện dần
            requestAnimationFrame(() => {
              charModal.classList.remove('fading-out');
            });

            // 4. Đợi bảng chọn nhân vật hiện rõ hẳn (620ms) rồi mới ẩn lớp mây phía sau
            window._cloudEndTimer = setTimeout(() => {
              overlay.classList.add('hidden');
              overlay.classList.remove('closing', 'parting', 'visible');
            }, 620);
          } else {
            overlay.classList.remove('visible');
            window._cloudEndTimer = setTimeout(() => {
              overlay.classList.add('hidden');
              overlay.classList.remove('closing', 'parting', 'visible');
            }, 400);
          }
        }, 850);
      }
      window.playCloudClosingTransition = playCloudClosingTransition;
      document.getElementById('btn-apply-and-play').addEventListener('click', () => {
        const inputEl = document.getElementById('input-human-player-name');
        const typedName = inputEl ? inputEl.value.trim() : '';
        if (!typedName) {
          if (inputEl) inputEl.focus();
          showToast('⚠️ Vui lòng nhập tên của bạn trước khi vào chơi!');
          return;
        }
        applyCustomHumanName(typedName);
        playCloudPartingTransition(() => {
          closeCharSelectModal();
          showToast(`🎭 Xin chào ${state.players[0].name}! Nhấn GO để đổ xúc xắc.`);
        });
      });
      // Hỗ trợ vuốt ngang nhanh (swipe) trên điện thoại để đổi nhân vật ngay trên sân khấu 3D
      const previewStageEl = document.getElementById('char-preview-stage');
      if (previewStageEl) {
        let swipeStartX = 0;
        let swipeStartY = 0;
        let swipeStartTime = 0;
        previewStageEl.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          swipeStartX = e.touches[0].clientX;
          swipeStartY = e.touches[0].clientY;
          swipeStartTime = performance.now();
        }, { passive: true });
        previewStageEl.addEventListener('touchend', (e) => {
          if (!swipeStartTime || !e.changedTouches || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - swipeStartX;
          const dy = e.changedTouches[0].clientY - swipeStartY;
          const dt = performance.now() - swipeStartTime;
          swipeStartTime = 0;
          // Vuốt ngang nhanh & dứt khoát -> chuyển nhân vật; kéo chậm vẫn xoay 360° bình thường
          if (dt < 280 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            stepCharacterCarousel(dx < 0 ? 1 : -1);
          }
        }, { passive: true });
      }

      document.getElementById('btn-speed').addEventListener('click', (e) => {
        state.fastMode = !state.fastMode;
        e.currentTarget.classList.toggle('active-toggle', state.fastMode);
        showToast(state.fastMode ? '⚡ Đã bật chế độ Tốc Độ Nhanh!' : 'Đã chuyển về tốc độ tiêu chuẩn.');
      });

      document.getElementById('btn-camera').addEventListener('click', () => {
        const nextMode = (state.cameraMode + 1) % 4;
        applyCameraPreset(nextMode);
        const names = [
          '🎥 Góc máy: Cận Cảnh Bàn Cờ 40 Ô',
          '🎥 Góc máy: Toàn Cảnh Thành Phố',
          '🎥 Góc máy: Theo Chân Nhân Vật 3D',
          '🎥 Góc máy: Nhìn Từ Trên Cao'
        ];
        showToast(names[nextMode]);
      });

      document.getElementById('btn-sound').addEventListener('click', (e) => {
        state.soundEnabled = !state.soundEnabled;
        document.getElementById('sound-icon').textContent = state.soundEnabled ? '🔊' : '🔇';
        e.currentTarget.classList.toggle('active-toggle', !state.soundEnabled);
        if (state.soundEnabled) {
          ensureAudio();
          startBackgroundMusic();
          sfxCash();
          showToast('🔊 Đã bật Nhạc nền & Âm thanh hiệu ứng!');
        } else {
          stopBackgroundMusic();
          showToast('🔇 Đã tắt Nhạc nền & Âm thanh.');
        }
      });

      // Tự động phát tiếng click nhẹ nhàng khi người chơi bấm vào bất kỳ nút nào trên giao diện
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('button, .player-card, .side-circle-btn');
        if (btn && btn.id !== 'btn-sound' && typeof sfxClick === 'function') {
          sfxClick();
        }
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        openDrawer('pause');
      });

      document.getElementById('btn-zoom').addEventListener('click', () => {
        state.zoomFactor = state.zoomFactor > 0.85 ? 0.68 : 1.0;
        updateCameraTransform();
        showToast(state.zoomFactor < 0.85 ? '🔍 Đã phóng to bàn cờ & nhân vật 3D.' : '🔍 Đã thu nhỏ về khung nhìn chuẩn.');
      });

      document.getElementById('btn-tab-props').addEventListener('click', () => openDrawer('props'));
      document.getElementById('btn-tab-build').addEventListener('click', () => openDrawer('build'));
      document.getElementById('btn-tab-log').addEventListener('click', () => openDrawer('log'));
      document.getElementById('btn-tab-cards').addEventListener('click', () => openDrawer('cards'));
      document.getElementById('btn-tab-trade').addEventListener('click', () => openDrawer('trade'));

      document.getElementById('btn-close-drawer').addEventListener('click', () => {
        document.getElementById('drawer-modal').classList.add('hidden');
      });
      document.getElementById('btn-close-tooltip').addEventListener('click', () => {
        document.getElementById('tile-tooltip').classList.add('hidden');
        if (window.stepHighlightMesh) window.stepHighlightMesh.visible = false;
        smoothResetBoardCamera(); // Bay lùi mượt mà về góc nhìn tổng thể bàn cờ
      });
    });
    

    /********************************************************************
     * BỘ ĐIỀU KHIỂN LƯỚT CAMERA 60FPS ĐỒNG BỘ 1 VÒNG LẶP DUY NHẤT
     * (Đường cong S-Curve Ease-In-Out + nâng vòm nhẹ khi đổi hàng + chống nhảy khung)
     ********************************************************************/
    let _activeCamGlide = null;
    window._isCameraGlidingActive = false;

    window.cancelSmoothCameraGlide = function() {
      _activeCamGlide = null;
      window._isCameraGlidingActive = false;
    };

    window.startSmoothCameraGlide = function(opts) {
      if (!opts || typeof camTarget === 'undefined') return;
      const startTheta = camTheta;
      const deltaTheta = ((opts.theta - startTheta + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const absAngle = Math.abs(deltaTheta);
      const travelDist = Math.hypot(opts.targetX - camTarget.x, opts.targetZ - camTarget.z);

      // Tự điều chỉnh thời lượng theo góc xoay & khoảng cách:
      // - Cùng hàng: ~540ms (nhanh gọn)
      // - Đổi sang hàng kế (90°): ~860ms | Đối diện (180°): ~1080ms (vận tốc góc thấp -> mượt như lụa!)
      const autoDuration = Math.round(Math.min(1150, Math.max(520, 460 + absAngle * 195 + travelDist * 7.5)));
      const duration = opts.autoDuration === false && opts.duration ? opts.duration : autoDuration;

      // Khi chuyển sang hàng khác (góc xoay lớn), nâng nhẹ vòm camera lướt qua mặt bàn cờ thay vì cắt sát các tòa nhà
      const angleFactor = Math.min(1, Math.max(0, (absAngle - 0.35) / (Math.PI - 0.35)));
      const arcRadiusLift = opts.noArc ? 0 : angleFactor * 11.5;
      const arcPhiDip = opts.noArc ? 0 : angleFactor * 0.22;

      _activeCamGlide = {
        started: false,
        lastNow: 0,
        elapsed: 0,
        duration,
        arcRadiusLift,
        arcPhiDip,
        sx: camTarget.x, sy: camTarget.y, sz: camTarget.z,
        ex: opts.targetX, ey: opts.targetY, ez: opts.targetZ,
        sRadius: camRadius, eRadius: opts.radius,
        sZoom: state.zoomFactor, eZoom: typeof opts.zoom === 'number' ? opts.zoom : 1.0,
        sPhi: camPhi, ePhi: opts.phi,
        sTheta: startTheta, eTheta: startTheta + deltaTheta
      };
      window._isCameraGlidingActive = true;
    };

    window.tickSmoothCameraGlide = function(now) {
      if (!_activeCamGlide) {
        window._isCameraGlidingActive = false;
        return;
      }
      const g = _activeCamGlide;
      // Khởi động đồng hồ ở đúng frame đầu tiên & kẹp dt <= 28ms để tuyệt đối không nhảy cóc khung hình
      if (!g.started) {
        g.started = true;
        g.lastNow = now;
        return;
      }
      const dt = Math.min(28, Math.max(0, now - g.lastNow));
      g.lastNow = now;
      g.elapsed += dt;

      const rawT = Math.min(1, g.elapsed / g.duration);
      // S-Curve Ease-In-Out Cubic: khởi hành từ vận tốc 0°/frame -> tăng tốc êm -> hãm phanh mịn (không giật góc quay!)
      const ease = rawT < 0.5
        ? 4 * rawT * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      // Nhịp vòm hình sin mượt (0 ở đầu và cuối, đỉnh ở giữa hành trình khi đổi hàng)
      const arc = Math.sin(ease * Math.PI);

      camTarget.set(
        g.sx + (g.ex - g.sx) * ease,
        g.sy + (g.ey - g.sy) * ease,
        g.sz + (g.ez - g.sz) * ease
      );
      camRadius = g.sRadius + (g.eRadius - g.sRadius) * ease + g.arcRadiusLift * arc;
      state.zoomFactor = g.sZoom + (g.eZoom - g.sZoom) * ease;
      camPhi = Math.max(0.32, g.sPhi + (g.ePhi - g.sPhi) * ease - g.arcPhiDip * arc);
      camTheta = g.sTheta + (g.eTheta - g.sTheta) * ease;
      updateCameraTransform();

      if (rawT >= 1) {
        _activeCamGlide = null;
        window._isCameraGlidingActive = false;
      }
    };

    /********************************************************************
     * AUTO FOCUS CAMERA CHÍNH DIỆN VÀO ĐỊA ĐIỂM KHI CLICK TRÊN BÀN CỜ
     ********************************************************************/
    function focusCameraOnTile(tileId) {
      const tile = BOARD_TILES[tileId];
      if (!tile) return;

      const pos = getTilePosition(tileId);
      const isCorner = (tileId % 10 === 0);

      // Tính góc nhìn chính diện vuông góc với từng cạnh bàn cờ (hoặc nhìn chéo 45 độ nếu là 4 ô góc)
      let desiredTheta = 0;
      if (isCorner) {
        desiredTheta = Math.atan2(pos.x, pos.z);
      } else if (pos.side === 0) {
        desiredTheta = Math.PI / 2;   // Cạnh phải (Ô #1 -> #9): Nhìn thẳng từ hướng +X vào
      } else if (pos.side === 1) {
        desiredTheta = 0;             // Cạnh dưới (Ô #11 -> #19): Nhìn thẳng từ hướng +Z vào
      } else if (pos.side === 2) {
        desiredTheta = -Math.PI / 2;  // Cạnh trái (Ô #21 -> #29): Nhìn thẳng từ hướng -X vào
      } else {
        desiredTheta = Math.PI;       // Cạnh trên (Ô #31 -> #39): Nhìn thẳng từ hướng -Z vào
      }

      // Nếu là ô có mô hình tòa nhà 3D, dịch tâm ngắm vào đúng vị trí mô hình và nâng tầm mắt lên chính giữa mặt tiền
      const has3DBuilding = PREPLACED_MODEL_TILE_IDS.includes(tileId);
      const inwardOffset = has3DBuilding ? 0.55 : 0;
      const targetX = pos.x - Math.sin(desiredTheta) * inwardOffset;
      const targetZ = pos.z - Math.cos(desiredTheta) * inwardOffset;
      const targetY = has3DBuilding ? 1.45 : 0.65;

      // Bật vòng sáng vàng đánh dấu tại ô đang được chọn
      if (window.stepHighlightMesh) {
        window.stepHighlightMesh.visible = true;
        window.stepHighlightMesh.position.set(pos.x, 0.48, pos.z);
      }

      window.startSmoothCameraGlide({
        targetX,
        targetY,
        targetZ,
        radius: has3DBuilding ? 12.8 : 14.5,
        zoom: 1.0,
        phi: has3DBuilding ? 1.06 : 0.88,
        theta: desiredTheta,
        duration: 640
      });
    }

    // Tự động kích hoạt xoay & zoom chính diện mỗi khi người chơi click vào ô đất hoặc công trình 3D trên bàn cờ
    if (typeof showTileTooltip === 'function' && !window._patchedTileFocusCam) {
      const _origShowTileTooltip = showTileTooltip;
      showTileTooltip = function(tileId) {
        // Khởi chạy lướt camera ngay lập tức trước, cập nhật DOM tooltip ở khung tiếp theo để tránh khựng frame đầu
        focusCameraOnTile(tileId);
        _origShowTileTooltip(tileId);
      };
      window._patchedTileFocusCam = true;
    }

    // Bộ đệm hộp bao Box3 siêu nhẹ (< 0.05ms) cho 28 công trình 3D — thay cho raycast đệ quy hàng nghìn khối gây khựng lúc click!
    let _cachedBuildingHitBoxes = null;
    const _hitPointScratch = new THREE.Vector3();

    function getBuildingHitBoxes() {
      if (_cachedBuildingHitBoxes || !window.preplacedBuildingsByTile) {
        return _cachedBuildingHitBoxes || [];
      }
      _cachedBuildingHitBoxes = [];
      Object.entries(window.preplacedBuildingsByTile).forEach(([tid, holder]) => {
        if (!holder) return;
        holder.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(holder);
        if (!box.isEmpty()) {
          _cachedBuildingHitBoxes.push({ tileId: Number(tid), box });
        }
      });
      return _cachedBuildingHitBoxes;
    }

    // Hỗ trợ click trực tiếp vào cả khối mô hình 3D của tòa nhà siêu nhanh bằng Box3 (không lag main thread)
    if (typeof handleCanvasClick === 'function' && !window._patchedBuildingClick) {
      const _origHandleCanvasClick = handleCanvasClick;
      handleCanvasClick = function(e) {
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);

        // Kiểm tra siêu nhanh (28 phép toán Ray-Box3 thay vì duyệt đệ quy hàng nghìn mesh con)
        const hitBoxes = getBuildingHitBoxes();
        let bestTileId = null;
        let bestDistSq = Infinity;
        const rayOrigin = raycaster.ray.origin;
        for (let i = 0; i < hitBoxes.length; i++) {
          const hitPt = raycaster.ray.intersectBox(hitBoxes[i].box, _hitPointScratch);
          if (hitPt) {
            const dSq = rayOrigin.distanceToSquared(hitPt);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestTileId = hitBoxes[i].tileId;
            }
          }
        }
        if (bestTileId !== null) {
          sfxStep();
          showTileTooltip(bestTileId);
          return;
        }

        _origHandleCanvasClick(e);
      };
      window._patchedBuildingClick = true;
    }

    // Hàm đưa camera di chuyển mượt mà về lại góc nhìn bàn cờ tổng thể
    function smoothResetBoardCamera() {
      state.cameraMode = 0;
      window.startSmoothCameraGlide({
        targetX: 0,
        targetY: 1.0,
        targetZ: 0,
        radius: 45,
        zoom: 1.0,
        phi: 0.72,
        theta: Math.PI * 0.22,
        noArc: true
      });
    }
    /********************************************************************
     * 12. RESPONSIVE 3D CAMERA & TOUCH PINCH-TO-ZOOM SUPPORT
     ********************************************************************/
    // Hệ số nhân khoảng cách camera tự động theo tỷ lệ khung hình (điện thoại dọc tự lùi camera ra để thấy trọn 40 ô)
    function getResponsiveRadiusMultiplier() {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      if (aspect < 0.65) return 1.52; // Điện thoại cầm dọc hẹp
      if (aspect < 0.85) return 1.32; // Điện thoại / Tablet cầm dọc
      if (aspect < 1.15) return 1.14; // Màn hình vuông / Ipad
      return 1.0;                     // PC / Laptop / Điện thoại nằm ngang
    }

    // Ghi đè nhẹ updateCameraTransform để tự động áp dụng tỷ lệ màn hình
    const _baseUpdateCameraTransform = updateCameraTransform;
    updateCameraTransform = function() {
      if (!camera) return;
      const responsiveMult = getResponsiveRadiusMultiplier();
      const r = camRadius * state.zoomFactor * responsiveMult;
      const x = camTarget.x + r * Math.sin(camPhi) * Math.sin(camTheta);
      const y = camTarget.y + r * Math.cos(camPhi);
      const z = camTarget.z + r * Math.sin(camPhi) * Math.cos(camTheta);
      camera.position.set(x, y, z);
      camera.lookAt(camTarget);
    };

    // Hỗ trợ chụm 2 ngón tay (Pinch-to-Zoom) trên màn hình cảm ứng Điện thoại & Tablet
    window.addEventListener('load', () => {
      updateCameraTransform();
      const dom = renderer ? renderer.domElement : document.getElementById('canvas-container');
      if (!dom) return;

      let initialPinchDist = null;
      let initialZoomFactor = 1.0;

      dom.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
          isDraggingCamera = false; // Tắt xoay 1 ngón khi đang dùng 2 ngón để zoom
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          initialPinchDist = Math.hypot(dx, dy);
          initialZoomFactor = state.zoomFactor;
        }
      }, { passive: true });

      dom.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2 && initialPinchDist) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const scale = initialPinchDist / Math.max(20, dist);
          state.zoomFactor = Math.max(0.55, Math.min(1.65, initialZoomFactor * scale));
          updateCameraTransform();
        }
      }, { passive: true });

      dom.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
          initialPinchDist = null;
        }
      }, { passive: true });
    });

/********************************************************************
 * 13. AUTO ATTRACT / CINEMATIC TRAILER + LIVE GAMEPLAY DEMO (15 GIÂY IDLE)
 ********************************************************************/
(function initVKUCinematicTrailerMode() {
  const IDLE_TIMEOUT_MS = 15000;       // 15 giây không thao tác sẽ bật Trailer
  const TRANSITION_DURATION_MS = 1500; // Thời gian camera bay & xoay bàn cờ sang điểm mới (1.5 giây)

  let lastInteractionTime = performance.now();
  let isTrailerActive = false;
  let currentShotIndex = 0;
  let shotStartTime = 0;
  let isTransitioning = false;
  let transitionStartTime = 0;

  // Lưu tọa độ thực tế của camera để nối mượt giữa mọi cảnh
  let liveCamPose = {
    targetX: 0, targetY: 1.2, targetZ: 0,
    radius: 45, phi: 0.72, theta: 0
  };
  let transitionFromPose = null;

  // Lưu trạng thái ván chơi thật để khôi phục nguyên vẹn 100% khi thoát Trailer
  let savedCameraState = null;
  let wasCharModalOpen = false;
  let wasDrawerOpen = false;
  let wasActionModalOpen = false;

  function getShortestAngle(fromAngle, toAngle) {
    const delta = ((toAngle - fromAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return fromAngle + delta;
  }

  // Helper lấy góc nhìn chính diện của từng ô đất trên bàn cờ
  function getTileCameraAngle(tileId) {
    const pos = typeof getTilePosition === 'function' ? getTilePosition(tileId) : { x: 0, z: 0, side: 0 };
    const isCorner = (tileId % 10 === 0);
    if (isCorner) return Math.atan2(pos.x, pos.z);
    if (pos.side === 0) return Math.PI / 2;
    if (pos.side === 1) return 0;
    if (pos.side === 2) return -Math.PI / 2;
    return Math.PI;
  }

  function getTileCinematicShot(tileId, title, subtitle, badge, duration = 5200) {
    const pos = typeof getTilePosition === 'function' ? getTilePosition(tileId) : { x: 0, z: 0, side: 0 };
    const baseTheta = getTileCameraAngle(tileId);
    const inwardOffset = 0.55;
    const tx = pos.x - Math.sin(baseTheta) * inwardOffset;
    const tz = pos.z - Math.cos(baseTheta) * inwardOffset;

    return {
      type: 'landmark',
      tileId,
      title,
      subtitle,
      badge,
      duration,
      startTarget: { x: tx, y: 1.38, z: tz },
      endTarget:   { x: tx, y: 1.52, z: tz },
      startRadius: 14.8,
      endRadius:   11.8,
      startPhi:    1.00,
      endPhi:      1.07,
      startTheta:  baseTheta - 0.24,
      endTheta:    baseTheta + 0.24
    };
  }

  // Xây dựng kịch bản kết hợp: Ngoại cảnh + Kiến trúc VKU + 5 Cảnh Gameplay Thực Tế
  // Nếu chạy Trailer từ sảnh chọn nhân vật (fromCharLobby = true) -> Cảnh đầu tiên là 28 mô hình ngôi nhà lần lượt xuất hiện, ngay sau đó tới cảnh Đổ xúc xắc!
  function buildTrailerShots(fromCharLobby = false) {
    const posDice = { x: 2.1, y: 1.0, z: 1.0 };
    const posTile0 = typeof getTilePosition === 'function' ? getTilePosition(0) : { x: 15.75, z: -15.75 };
    const posTile8 = typeof getTilePosition === 'function' ? getTilePosition(8) : { x: 15.75, z: 9.45 };
    const posChance7 = typeof getTilePosition === 'function' ? getTilePosition(7) : { x: 15.75, z: -6.3 };
    const posChest17 = typeof getTilePosition === 'function' ? getTilePosition(17) : { x: -6.3, z: 15.75 };
    const posJail10 = typeof getTilePosition === 'function' ? getTilePosition(10) : { x: 15.75, z: 15.75 };
    const posGoToJail30 = typeof getTilePosition === 'function' ? getTilePosition(30) : { x: -15.75, z: -15.75 };
    const posAdmin39 = typeof getTilePosition === 'function' ? getTilePosition(39) : { x: 12.6, z: -15.75 };

    const row1Ids = [1, 3, 5, 6, 8, 9];
    const row2Ids = [11, 12, 13, 14, 15, 16, 18, 19];
    const row3Ids = [21, 23, 24, 25, 26, 27, 28, 29];
    const row4Ids = [31, 32, 34, 35, 37, 39];

    const openingShots = fromCharLobby
      ? [
          // DÃY 1 (Cạnh phải #1 -> #9): Chờ mây tản xong rồi cam góc thấp lướt cận cảnh theo từng tòa nhà mọc lên (Khu A -> Phòng trưng bày -> Sân vận động -> Khu C)
          {
            type: 'buildings_reveal_row',
            rowIds: row1Ids,
            revealedBeforeIds: [],
            hiddenAfterIds: [...row2Ids, ...row3Ids, ...row4Ids],
            leadInT: 0.22,
            tileId: null,
            title: 'DÃY 1 • GIẢNG ĐƯỜNG & SÂN VẬN ĐỘNG',
            subtitle: 'Khu A, Khu B, Phòng trưng bày mỹ thuật, Sân vận động, Trung tâm sinh viên & Khu C lần lượt hiện ra sống động!',
            badge: '🏛️ DỰNG BÀN CỜ • DÃY 1/4',
            actionTag: '✨ Chuẩn bị dựng Dãy 1 (Ô #1 ➔ Ô #9)...',
            finalActionTag: '🏛️ Hoàn tất Dãy 1 • Chuyển sang Dãy 2!',
            duration: 4900,
            startTarget: { x: 14.8, y: 1.05, z: -12.6 },
            endTarget:   { x: 14.8, y: 1.15, z: 11.8 },
            startRadius: 15.2,
            endRadius:   13.6,
            startPhi:    1.04,
            endPhi:      0.96,
            startTheta:  Math.PI * 0.34,
            endTheta:    Math.PI * 0.64
          },
          // DÃY 2 (Cạnh trước #11 -> #19): Góc máy điện ảnh lướt sát mặt tiền Khu D -> Thư viện -> Căn tin -> Cổng trường
          {
            type: 'buildings_reveal_row',
            rowIds: row2Ids,
            revealedBeforeIds: [...row1Ids],
            hiddenAfterIds: [...row3Ids, ...row4Ids],
            leadInT: 0.04,
            tileId: null,
            title: 'DÃY 2 • THƯ VIỆN, CĂN TIN & CỔNG TRƯỜNG',
            subtitle: 'Khu D, Thư viện, Khu E, Sân bóng rổ, Căn tin, Phòng bảo vệ, Đài phun nước & Cổng trường VKU lần lượt xuất hiện!',
            badge: '🏛️ DỰNG BÀN CỜ • DÃY 2/4',
            actionTag: '✨ Đang dựng Dãy 2 (Ô #11 ➔ Ô #19)...',
            finalActionTag: '🏛️ Hoàn tất Dãy 2 • Chuyển sang Dãy 3!',
            duration: 4600,
            startTarget: { x: 12.6, y: 1.05, z: 14.8 },
            endTarget:   { x: -12.4, y: 1.15, z: 14.8 },
            startRadius: 14.8,
            endRadius:   13.6,
            startPhi:    1.02,
            endPhi:      0.96,
            startTheta:  0.30,
            endTheta:    -0.30
          },
          // DÃY 3 (Cạnh trái #21 -> #29): Lướt góc thấp qua Sân Pickleball -> Khu V -> Hội trường tròn -> Viện eSTI -> Sân bóng chuyền
          {
            type: 'buildings_reveal_row',
            rowIds: row3Ids,
            revealedBeforeIds: [...row1Ids, ...row2Ids],
            hiddenAfterIds: [...row4Ids],
            leadInT: 0.04,
            tileId: null,
            title: 'DÃY 3 • KHU V, HỘI TRƯỜNG & THỂ THAO',
            subtitle: 'Sân pickleball, Sân cầu lông, Khu V, Quán cà phê, Hội trường tròn, Văn phòng Đoàn, Viện eSTI & Sân bóng chuyền!',
            badge: '🏛️ DỰNG BÀN CỜ • DÃY 3/4',
            actionTag: '✨ Đang dựng Dãy 3 (Ô #21 ➔ Ô #29)...',
            finalActionTag: '🏛️ Hoàn tất Dãy 3 • Chuyển sang Dãy 4!',
            duration: 4600,
            startTarget: { x: -14.8, y: 1.05, z: 12.6 },
            endTarget:   { x: -14.8, y: 1.15, z: -12.4 },
            startRadius: 14.8,
            endRadius:   13.6,
            startPhi:    1.02,
            endPhi:      0.96,
            startTheta:  -Math.PI * 0.34,
            endTheta:    -Math.PI * 0.66
          },
          // DÃY 4 (Cạnh sau #31 -> #39): Cận cảnh điện ảnh kết màn ở Tòa nhà Hành chính VKU rồi chuyển thẳng vào cảnh Đổ xúc xắc!
          {
            type: 'buildings_reveal_row',
            rowIds: row4Ids,
            revealedBeforeIds: [...row1Ids, ...row2Ids, ...row3Ids],
            hiddenAfterIds: [],
            leadInT: 0.04,
            tileId: null,
            title: 'DÃY 4 • PHÒNG LAB, KÝ TÚC XÁ & HÀNH CHÍNH',
            subtitle: 'Phòng Lab vi mạch, Ký túc xá, Phòng Lab máy tính, Mini Mắc, Nhà xe và Tòa nhà Hành chính hoàn thiện bàn cờ VKU 3D!',
            badge: '🏛️ DỰNG BÀN CỜ • DÃY 4/4',
            actionTag: '✨ Đang dựng Dãy 4 (Ô #31 ➔ Ô #39)...',
            finalActionTag: '🏛️ Hoàn thiện cả 4 dãy công trình VKU — Sẵn sàng tung xúc xắc!',
            duration: 4300,
            startTarget: { x: -12.6, y: 1.05, z: -14.8 },
            endTarget:   { x: 12.6, y: 1.30, z: -14.8 },
            startRadius: 14.8,
            endRadius:   13.4,
            startPhi:    1.02,
            endPhi:      0.94,
            startTheta:  Math.PI + 0.30,
            endTheta:    Math.PI - 0.28
          }
        ]
      : [
          {
            type: 'overview',
            tileId: null,
            title: 'CỜ TỶ PHÚ VKU & ĐÀ NẴNG 3D',
            subtitle: 'Đồ án thiết kế đồ họa & lập trình tương tác Web 3D Three.js — Tái hiện toàn cảnh khuôn viên trường ĐH CNTT & Truyền thông Việt - Hàn.',
            badge: '🌟 GIỚI THIỆU ĐỒ ÁN',
            duration: 6000,
            startTarget: { x: 0, y: 1.5, z: 0 },
            endTarget:   { x: 0, y: 1.2, z: 0 },
            startRadius: 52,
            endRadius:   38,
            startPhi:    0.76,
            endPhi:      0.66,
            startTheta:  Math.PI * 0.15,
            endTheta:    Math.PI * 0.55
          }
        ];

    return [
      // 1. Cảnh mở đầu (Từ sảnh chọn nhân vật: 4 cảnh quay cận cảnh điện ảnh dựng lần lượt cả 4 dãy nhà -> kế tiếp là cảnh Đổ xúc xắc!)
      ...openingShots,

      // 2. Cảnh Đổ Xúc Xắc 3D (gameplay_dice)
      {
        type: 'gameplay_dice',
        tileId: null,
        title: 'ĐỔ XÚC XẮC 3D TRỰC QUAN',
        subtitle: 'Hệ thống vật lý xúc xắc 3D nảy xoay giữa bàn cờ — Đổ ra Số Đôi được quyền đi thêm lượt!',
        badge: '🎲 GAMEPLAY • ĐỔ XÚC XẮC',
        actionTag: '🎲 Đang đổ xúc xắc...',
        finalActionTag: '🎲 Kết quả: 4 + 4 = 8 (SỐ ĐÔI!)',
        duration: 4800,
        startTarget: { x: 1.8, y: 1.3, z: 1.0 },
        endTarget:   { x: 2.1, y: 0.95, z: 1.0 },
        startRadius: 15.5,
        endRadius:   11.2,
        startPhi:    0.82,
        endPhi:      0.64,
        startTheta:  Math.PI * 0.18,
        endTheta:    Math.PI * 0.36
      },

      // 3. GAMEPLAY 2: CAMERA BÁM THEO NHÂN VẬT DI CHUYỂN TỪNG Ô (ĐÚNG 8 BƯỚC THEO XÚC XẮC 4+4=8)
      {
        type: 'gameplay_move',
        playerIdx: 0,
        pathTiles: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        tileId: 8,
        title: 'DI CHUYỂN NHÂN VẬT TRÊN BÀN CỜ',
        subtitle: 'Nhân vật Chibi 3D bước nhảy nhẹ nhàng, uyển chuyển đủ 8 nút xúc xắc từ Ô Bắt Đầu (#0) tới Trung Tâm Sinh Viên (#8).',
        badge: '🏃 GAMEPLAY • DI CHUYỂN',
        actionTag: '📍 Lê Văn Cườm di chuyển đủ 8 bước: Ô #0 ➔ Ô #8 (Trung tâm sinh viên)',
        duration: 5200,
        startTarget: { x: posTile0.x * 0.85, y: 1.25, z: posTile0.z * 0.85 },
        endTarget:   { x: posTile8.x * 0.85, y: 1.25, z: posTile8.z * 0.85 },
        startRadius: 18.5,
        endRadius:   15.0,
        startPhi:    0.84,
        endPhi:      0.92,
        startTheta:  Math.PI * 0.38,
        endTheta:    Math.PI * 0.58
      },

      // 4. GAMEPLAY 3: MUA KHẾ ĐẤT & NÂNG CẤP CÔNG TRÌNH
      {
        type: 'gameplay_buy',
        tileId: 39,
        playerIdx: 0,
        title: 'MUA KHẾ ĐẤT & XÂY DỰNG CÔNG TRÌNH',
        subtitle: 'Sở hữu trọn bộ các cụm công trình VKU để nhân đôi tiền thuê và nâng cấp từ LV.1 lên LV.6 (Khách sạn).',
        badge: '🏠 GAMEPLAY • MUA ĐẤT & XÂY NHÀ',
        actionTag: '💵 Mua Tòa Nhà Hành Chính (-$400) ➔ Nâng Cấp LV.2!',
        duration: 5500,
        startTarget: { x: posAdmin39.x, y: 1.35, z: posAdmin39.z + 0.55 },
        endTarget:   { x: posAdmin39.x, y: 1.55, z: posAdmin39.z + 0.55 },
        startRadius: 15.5,
        endRadius:   11.8,
        startPhi:    0.98,
        endPhi:      1.06,
        startTheta:  Math.PI - 0.25,
        endTheta:    Math.PI + 0.25
      },

      // 5A. GAMEPLAY 4A: VÀO Ô CƠ HỘI (#7) & HIỆU ỨNG THẺ VẬT LÝ 2 MẶT CHÍNH THỨC
      {
        type: 'gameplay_chance',
        deckType: 'chance',
        cardId: 'ch2',
        tileId: 7,
        playerIdx: 1,
        title: 'RÚT THẺ CƠ HỘI • THIẾT KẾ CHÍNH THỨC',
        subtitle: 'Vào ô Cơ Hội lật ngay thẻ vật lý 2 mặt thiết kế độc quyền VKU — Đạt giải Best Web Design nhận +$1000!',
        badge: '❓ GAMEPLAY • THẺ CƠ HỘI',
        actionTag: '❓ Thẻ Cơ Hội: "ĐẠT GIẢI BEST WEB DESIGN +$1000"',
        duration: 6200,
        startTarget: { x: posChance7.x, y: 1.0, z: posChance7.z },
        endTarget:   { x: 6.5, y: 0.9, z: 6.5 },
        startRadius: 16.0,
        endRadius:   13.0,
        startPhi:    0.85,
        endPhi:      0.78,
        startTheta:  Math.PI * 0.42,
        endTheta:    Math.PI * 0.25
      },

      // 5B. GAMEPLAY 4B: VÀO Ô KHÍ VẬN (#17) & HIỆU ỨNG THẺ VẬT LÝ 2 MẶT CHÍNH THỨC (Nhân vật thứ 3)
      {
        type: 'gameplay_chest',
        deckType: 'chest',
        cardId: 'kv2',
        tileId: 17,
        playerIdx: 2,
        title: 'RÚT THẺ KHÍ VẬN • THIẾT KẾ CHÍNH THỨC',
        subtitle: 'Vào ô Khí Vận lật thẻ vật lý 2 mặt với loạt tình huống sinh viên VKU đầy bất ngờ!',
        badge: '🎁 GAMEPLAY • THẺ KHÍ VẬN',
        actionTag: '🎁 Thẻ Khí Vận: "TỐT NGHIỆP — MỖI NGƯỜI CHUNG $100"',
        duration: 6000,
        startTarget: { x: posChest17.x, y: 1.0, z: posChest17.z },
        endTarget:   { x: -6.5, y: 0.9, z: -6.5 },
        startRadius: 16.0,
        endRadius:   13.2,
        startPhi:    0.85,
        endPhi:      0.78,
        startTheta:  -Math.PI * 0.12,
        endTheta:    -Math.PI * 0.30
      },

      // 6. GAMEPLAY 5: RỚT MÔN - BỊ PHẠT VÀO Ô HỌC LẠI (#10) (Nhân vật thứ 4)
      {
        type: 'gameplay_jail',
        tileId: 10,
        playerIdx: 3,
        fromTileId: 30,
        toTileId: 10,
        title: 'RỚT MÔN • NGỒI HỌC BÀI TẠI Ô HỌC LẠI (#10)',
        subtitle: 'Đi vào ô Rớt Môn (#30) hoặc đổ Số Đôi 3 lần liên tiếp sẽ phải vào phòng học ô Học Lại (#10) ngồi ôn bài trước bảng xanh!',
        badge: '📚 GAMEPLAY • PHÒNG HỌC LẠI',
        actionTag: '📚 RỚT MÔN! Vào bàn học tại Ô #10 ôn bài (Nộp $500 hoặc Đổ Số Đôi)',
        duration: 5800,
        startTarget: { x: posGoToJail30.x, y: 1.1, z: posGoToJail30.z },
        endTarget:   { x: posJail10.x, y: 1.1, z: posJail10.z },
        startRadius: 16.5,
        endRadius:   13.2,
        startPhi:    0.86,
        endPhi:      0.95,
        startTheta:  -Math.PI * 0.75,
        endTheta:    Math.PI * 0.25
      },

      // 7 -> 14: Tham quan các địa danh Đà Nẵng & Kiến trúc Campus VKU
      getTileCinematicShot(
        1,
        'Ô #1 & #3 • GIẢNG ĐƯỜNG KHU A & KHU B',
        'Tổ hợp giảng đường học tập hiện đại với kiến trúc phối màu Đỏ - Vàng - Xanh đặc trưng của VKU.',
        '📚 KHU GIẢNG ĐƯỜNG'
      ),
      getTileCinematicShot(
        12,
        'Ô #12 • THƯ VIỆN VKU',
        'Không gian nội thất 3D chi tiết với trụ tháp sách tròn 4 tầng biểu tượng ở trung tâm.',
        '📖 KHÔNG GIAN HỌC TẬP'
      ),
      getTileCinematicShot(
        15,
        'Ô #15 • CĂN TIN "CƠM ĐẤM" VKU',
        'Mô hình nội thất quầy Cơm Đấm trứ danh với tủ kính trưng bày, bàn inox và dĩa cơm sườn 3D.',
        '🍱 ĐẶC SẢN SINH VIÊN'
      ),
      getTileCinematicShot(
        19,
        'Ô #19 • CỔNG TRƯỜNG ĐẠI HỌC VKU',
        'Biểu tượng cột đá granite VKU với quốc kỳ Việt - Hàn chào đón tân sinh viên.',
        '🏛️ KIẾN TRÚC VKU'
      ),
      {
        type: 'landmark',
        tileId: null,
        title: 'BIỂU TƯỢNG CẦU RỒNG ĐÀ NẴNG',
        subtitle: 'Mô hình 3D Cầu Rồng điêu khắc nổi trên ngoại cảnh thành phố với 4 nhịp vòm vàng rực rỡ.',
        badge: '🐉 DANH THẮNG ĐÀ NẴNG',
        duration: 5200,
        startTarget: { x: -28.5, y: 2.2, z: 10.0 },
        endTarget:   { x: -28.5, y: 2.8, z: 2.5 },
        startRadius: 22,
        endRadius:   17,
        startPhi:    0.96,
        endPhi:      1.04,
        startTheta:  -Math.PI * 0.35,
        endTheta:    -Math.PI * 0.60
      },
      getTileCinematicShot(
        26,
        'Ô #26 • HỘI TRƯỜNG TRÒN "BÉT WEB DESIGN"',
        'Sân khấu sự kiện lớn của sinh viên VKU với màn hình LED rực rỡ và dãy ghế nệm đỏ.',
        '🎤 SỰ KIỆN & ĐỒ ÁN'
      ),
      getTileCinematicShot(
        31,
        'Ô #31 & #34 • HỆ THỐNG PHÒNG LAB CE & IT',
        'Phòng thực hành Vi mạch bán dẫn, hệ thống đèn giao thông thông minh và dàn máy iMac hiện đại.',
        '🔬 CÔNG NGHỆ CAO'
      )
    ];
  }

  let trailerShots = [];

  // Khởi tạo giao diện Overlay Điện ảnh (Không có badge góc trên, tích hợp thêm pill trạng thái Gameplay)
  function injectTrailerOverlayDOM() {
    if (document.getElementById('vku-trailer-overlay')) return;

    const style = document.createElement('style');
    style.textContent = `
      #vku-trailer-overlay {
        position: fixed;
        inset: 0;
        z-index: 45;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        opacity: 0;
        transition: opacity 0.6s ease;
      }
      #vku-trailer-overlay.active {
        opacity: 1;
      }
      .trailer-letterbox-bottom {
        width: 100%;
        padding: 18px 24px 22px;
        background: linear-gradient(0deg, rgba(2, 6, 23, 0.94) 0%, rgba(2, 6, 23, 0.68) 70%, transparent 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .trailer-info-card {
        max-width: 680px;
        width: 100%;
        background: rgba(15, 23, 42, 0.94);
        border: 2px solid rgba(250, 204, 21, 0.78);
        border-radius: 20px;
        padding: 13px 18px;
        box-shadow: 0 15px 35px rgba(0, 0, 0, 0.55);
        display: flex;
        align-items: center;
        gap: 16px;
        will-change: opacity, transform;
        transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .trailer-info-card.switching {
        opacity: 0.55;
        transform: translateY(6px) scale(0.985);
      }
      /* Khung minh họa Thẻ Cơ Hội / Khí Vận nổi trong Trailer — bỏ fade/scale tách rời để khớp pixel 1:1 với lá bài 3D trên bàn cờ */
      #trailer-card-popup {
        position: fixed;
        inset: 0;
        z-index: 46;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px 16px 96px;
        pointer-events: none;
        opacity: 1;
        transform: none;
      }
      #trailer-card-popup.visible {
        opacity: 1;
        transform: none;
      }
      #trailer-card-popup .vku-action-card {
        max-width: 44rem;
        width: 100%;
        box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45), 0 0 0 2px rgba(255, 255, 255, 0.6);
      }
      @media (max-width: 640px) {
        .trailer-info-card {
          padding: 10px 14px;
          gap: 10px;
        }
        #trailer-shot-thumb {
          width: 54px !important;
          height: 54px !important;
        }
      }
    `;
    document.head.appendChild(style);

    const overlay = document.createElement('div');
    overlay.id = 'vku-trailer-overlay';
    overlay.innerHTML = `
      <!-- Khung nổi hiển thị hiệu ứng thẻ Cơ Hội / Khí Vận 3D trong Trailer -->
      <div id="trailer-card-popup" class="hidden"></div>
      <div class="trailer-letterbox-bottom">
        <!-- Pill nổi hiển thị hành động Gameplay (Kết quả xúc xắc / Mua nhà / Thẻ Cơ Hội / Học lại) -->
        <div id="trailer-action-pill" class="hidden px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-xs sm:text-sm border-2 border-amber-300 shadow-2xl animate-bounce">
          🎲 Kết quả: 4 + 4 = 8
        </div>
        <div id="trailer-hint-text" class="bg-amber-400/20 border border-amber-300/60 text-amber-200 px-4 py-1 rounded-full text-xs sm:text-sm font-extrabold tracking-wide animate-pulse shadow-lg">
          ✨ Chạm chuột hoặc nhấn phím bất kỳ để Bắt Đầu Chơi Ngay
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    function updateTrailerHintText() {
      const hintEl = document.getElementById('trailer-hint-text');
      if (!hintEl) return;
      const isTouchOrTablet =
        window.innerWidth <= 1180 ||
        window.matchMedia('(pointer: coarse)').matches ||
        ('ontouchstart' in window) ||
        (navigator.maxTouchPoints > 0);

      hintEl.textContent = isTouchOrTablet
        ? '✨ Chạm vào màn hình để Bắt Đầu Chơi Ngay'
        : '✨ Chạm chuột hoặc nhấn phím bất kỳ để Bắt Đầu Chơi Ngay';
    }
    updateTrailerHintText();
    window.addEventListener('resize', updateTrailerHintText);
  }

  function updateTrailerHUD(shot) {
    const cardBox = document.getElementById('trailer-card-box');
    const badgeEl = document.getElementById('trailer-shot-badge');
    const titleEl = document.getElementById('trailer-shot-title');
    const descEl = document.getElementById('trailer-shot-desc');
    const thumbEl = document.getElementById('trailer-shot-thumb');
    const actionPill = document.getElementById('trailer-action-pill');

    if (cardBox) {
      cardBox.classList.add('switching');
      setTimeout(() => cardBox.classList.remove('switching'), 260);
    }

    if (badgeEl) badgeEl.textContent = shot.badge || '🎬 SHOWCASE';
    if (titleEl) titleEl.textContent = shot.title || '';
    if (descEl) descEl.textContent = shot.subtitle || '';

    if (actionPill) {
      if (shot.actionTag) {
        actionPill.textContent = shot.actionTag;
        actionPill.classList.remove('hidden');
        if (shot.type === 'gameplay_jail') {
          actionPill.className = 'px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-600 to-red-700 text-amber-200 font-black text-xs sm:text-sm border-2 border-amber-300 shadow-2xl animate-bounce';
        } else if (shot.type === 'gameplay_chance') {
          actionPill.className = 'px-4 py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-700 text-amber-200 font-black text-xs sm:text-sm border-2 border-amber-300 shadow-2xl animate-bounce';
        } else {
          actionPill.className = 'px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-xs sm:text-sm border-2 border-amber-300 shadow-2xl animate-bounce';
        }
      } else {
        actionPill.classList.add('hidden');
      }
    }

    if (thumbEl) {
      if (shot.tileId && typeof BUILDING_IMAGES !== 'undefined' && BUILDING_IMAGES[shot.tileId]) {
        thumbEl.src = BUILDING_IMAGES[shot.tileId];
        thumbEl.classList.remove('hidden');
      } else {
        thumbEl.classList.add('hidden');
      }
    }

    if (window.stepHighlightMesh) {
      if (shot.type !== 'gameplay_move' && typeof shot.tileId === 'number' && typeof getTilePosition === 'function') {
        const pos = getTilePosition(shot.tileId);
        window.stepHighlightMesh.visible = true;
        window.stepHighlightMesh.position.set(pos.x, 0.48, pos.z);
      } else {
        window.stepHighlightMesh.visible = false;
      }
    }
  }

  // Khôi phục lại vị trí quân cờ, mặt xúc xắc và tỉ lệ tòa nhà sau mỗi cảnh diễn hoạt
  function resetDemoPropsToCleanState(preserveDice = false, skipBuildingsReset = false) {
    if (typeof window.clearStepCounterSprite === 'function') {
      window.clearStepCounterSprite();
    }
    if (typeof syncTokenPositions === 'function') {
      syncTokenPositions();
    }
    if (!preserveDice && typeof diceMeshes !== 'undefined' && Array.isArray(diceMeshes)) {
      diceMeshes.forEach((die, idx) => {
        die.userData._trailerDiceState = 'idle';
        die.position.set(0.95 + idx * 2.4, 1.19, 1.55 - idx * 1.0);
        die.rotation.set(0, 0, 0);
        const singleMap = (window.diceSingleFaceMatsByDie && window.diceSingleFaceMatsByDie[idx]) || window.diceSingleFaceMat;
        if (singleMap && singleMap[6]) {
          die.material = Array(6).fill(singleMap[6]);
        }
      });
    }
    if (typeof window.hideTrailerCardShowcase === 'function') {
      window.hideTrailerCardShowcase();
    }
    if (typeof window.hide3DBoardCardFan === 'function') {
      window.hide3DBoardCardFan();
    }
    if (window.deck3DMeshes && Array.isArray(window.deck3DMeshes)) {
      window.deck3DMeshes[0].position.set(8.95, 0.425, 8.95);
      window.deck3DMeshes[0].scale.set(1, 1, 1);
      window.deck3DMeshes[0].rotation.set(0, Math.PI / 4, 0);
      window.deck3DMeshes[1].position.set(-8.59, 0.425, -8.57);
      window.deck3DMeshes[1].scale.set(1, 1, 1);
      window.deck3DMeshes[1].rotation.set(0, Math.PI / 4, 0);
    }
    if (!skipBuildingsReset && window.preplacedBuildingsByTile) {
      Object.entries(window.preplacedBuildingsByTile).forEach(([tid, holder]) => {
        if (holder && holder.userData && holder.userData.campusModel) {
          const cm = holder.userData.campusModel;
          const own = state && state.ownership ? state.ownership[Number(tid)] : null;
          cm.visible = true;
          cm.position.y = 0.06;
          if (own) {
            const targetS = 1.22 + (own.houses || 0) * 0.10;
            cm.scale.set(targetS, targetS * 1.10, targetS);
          } else {
            cm.scale.set(1.50, 1.56, 1.50);
          }
        }
      });
    }
  }

  // Diễn hoạt trực tiếp các vật thể 3D trên bàn cờ ứng với từng cảnh Gameplay
  function animateGameplayChoreography(shot, rawT) {
    // 0. Cảnh Mở Đầu Điện Ảnh Từ Sảnh Chọn Nhân Vật: Camera focus cận cảnh từng dãy, các mô hình nhà mọc lên ngay trước ống kính!
    if (shot.type === 'buildings_reveal_row' && window.preplacedBuildingsByTile) {
      const rowIds = Array.isArray(shot.rowIds) ? shot.rowIds : [];
      const total = rowIds.length;
      const leadIn = typeof shot.leadInT === 'number' ? shot.leadInT : 0.04;
      const popDur = 0.22;
      const spreadEnd = 0.78;
      let revealedInRow = 0;
      let latestTileId = null;

      for (let i = 0; i < total; i++) {
        const tid = rowIds[i];
        const holder = window.preplacedBuildingsByTile[tid];
        if (!holder || !holder.userData || !holder.userData.campusModel) continue;
        const cm = holder.userData.campusModel;

        const startAt = leadIn + (i / Math.max(1, total - 1)) * (spreadEnd - leadIn);
        const localT = (rawT - startAt) / popDur;

        if (localT <= 0) {
          cm.visible = false;
          cm.scale.set(0.001, 0.001, 0.001);
          cm.position.y = 0.06;
        } else if (localT < 1) {
          revealedInRow++;
          latestTileId = tid;
          cm.visible = true;
          // Hiệu ứng nảy đàn hồi điện ảnh (Ease-Out Back) + nâng bồng nhẹ khi tòa nhà mọc lên trước ống kính
          const c1 = 2.25;
          const c3 = c1 + 1;
          const p = localT - 1;
          const back = Math.max(0.01, 1 + c3 * p * p * p + c1 * p * p);
          cm.scale.set(1.50 * back, 1.56 * back, 1.50 * back);
          cm.position.y = 0.06 + Math.sin(localT * Math.PI) * 0.34;
        } else {
          revealedInRow++;
          cm.visible = true;
          cm.scale.set(1.50, 1.56, 1.50);
          cm.position.y = 0.06;
        }
      }

      const actionPill = document.getElementById('trailer-action-pill');
      if (actionPill) {
        if (rawT >= spreadEnd + popDur * 0.85 && shot.finalActionTag) {
          if (actionPill.textContent !== shot.finalActionTag) {
            actionPill.textContent = shot.finalActionTag;
          }
        } else if (latestTileId !== null && typeof BOARD_TILES !== 'undefined' && BOARD_TILES[latestTileId]) {
          const prevCount = Array.isArray(shot.revealedBeforeIds) ? shot.revealedBeforeIds.length : 0;
          const nextTxt = `🏛️ Xuất hiện (${prevCount + revealedInRow}/28): Ô #${latestTileId} • ${BOARD_TILES[latestTileId].name}`;
          if (actionPill.textContent !== nextTxt) actionPill.textContent = nextTxt;
        }
      }
      return;
    }
    // 1. Cảnh Đổ Xúc Xắc 3D (Lăn 6 mặt thật và đáp chuẩn xác mặt 4 ngửa lên trên, không nhảy mặt)
    if (shot.type === 'gameplay_dice' && typeof diceMeshes !== 'undefined' && diceMeshes.length >= 2) {
      const actionPill = document.getElementById('trailer-action-pill');
      // Trong diceTumbleMaterials: mặt số 4 nằm ở hướng -Z (index 5) -> xoay X = +PI/2 đưa mặt 4 lên đỉnh (+Y)
      const targetRotX = Math.PI / 2;

      if (rawT < 0.62) {
        const rollT = rawT / 0.62;
        const easeOut = 1 - Math.pow(1 - rollT, 3); // Xoay nhanh lúc đầu, chậm dần khi sắp dừng
        // Dùng bội số nguyên (3 * Math.PI) để khi rollT = 1 thì sin = 0 (chạm đất êm, không bị giật)
        const bounce = Math.abs(Math.sin(rollT * Math.PI * 3)) * Math.pow(1 - rollT, 1.35);

        diceMeshes.forEach((die, idx) => {
          // Chỉ gán vật liệu 6 mặt thật (viên 0 Đỏ, viên 1 Xanh) 1 lần duy nhất khi bắt đầu lăn
          if (die.userData._trailerDiceState !== 'rolling') {
            const tumbleMats = (window.diceTumbleMaterialsByDie && window.diceTumbleMaterialsByDie[idx]) || window.diceTumbleMaterials;
            if (tumbleMats) die.material = tumbleMats;
            die.userData._trailerDiceState = 'rolling';
          }
          die.position.y = 1.19 + bounce * 3.8;
          // Kết thúc đúng tại (bội 2*PI + PI/2, bội 2*PI, bội 2*PI) để mặt 4 hướng thẳng lên trên
          const spinsX = (idx === 0 ? 4 : 3) * Math.PI * 2;
          die.rotation.set(
            easeOut * (spinsX + targetRotX),
            easeOut * Math.PI * 2 * (idx === 0 ? 2 : -2),
            easeOut * Math.PI * 2 * (idx === 0 ? 3 : -3)
          );
        });
      } else {
        diceMeshes.forEach((die, idx) => {
          die.position.y = 1.19;
          die.rotation.set(targetRotX, 0, 0);
          // Giữ nguyên bộ vật liệu 6 mặt thật (mặt 4 đã ngửa sẵn trên đỉnh) để tuyệt đối không bị giật đổi số
          if (die.userData._trailerDiceState !== 'landed') {
            const tumbleMats = (window.diceTumbleMaterialsByDie && window.diceTumbleMaterialsByDie[idx]) || window.diceTumbleMaterials;
            if (tumbleMats) die.material = tumbleMats;
            die.userData._trailerDiceState = 'landed';
          }
        });
        if (actionPill && shot.finalActionTag && actionPill.textContent !== shot.finalActionTag) {
          actionPill.textContent = shot.finalActionTag;
        }
      }
    }

    // 2. Cảnh Nhân Vật Nhảy Từng Bước Qua Các Ô (Nhẹ nhàng, uyển chuyển, đậm chất hoạt hình — đồng bộ 100% lúc chơi thật)
    if (shot.type === 'gameplay_move' && typeof tokenGroups !== 'undefined' && tokenGroups[shot.playerIdx]) {
      const token = tokenGroups[shot.playerIdx];
      const tiles = shot.pathTiles || [0, 1, 2, 3, 4, 5, 6, 7, 8];
      const totalSegments = tiles.length - 1;
      const demoP = (state && state.players && state.players[shot.playerIdx])
        || (typeof INITIAL_PLAYERS !== 'undefined' && INITIAL_PLAYERS[shot.playerIdx])
        || { hex: 0xe11d48, color: '#e11d48' };
      const pHex = demoP.hex || 0xe11d48;
      const baseScale = 0.82;
      const movePhaseEnd = 0.84;

      if (window.stepHighlightMesh) {
        window.stepHighlightMesh.visible = false;
      }

      token.visible = true;
      if (token.userData) token.userData.isStudying = false;

      if (rawT < movePhaseEnd) {
        const moveT = rawT / movePhaseEnd;
        const scaledProgress = moveT * totalSegments;
        const segIdx = Math.min(totalSegments - 1, Math.floor(scaledProgress));
        const segFrac = Math.min(1, scaledProgress - segIdx);
        const stepNum = segIdx + 1;
        const isFinalStep = (segIdx === totalSegments - 1);

        const fromTile = tiles[segIdx];
        const toTile = tiles[segIdx + 1];
        const p1 = getTilePosition(fromTile);
        const p2 = getTilePosition(toTile);
        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;

        // Trượt ngang đều liền mạch giữa các ô (bước cuối hãm êm), không khựng giật
        const glideXZ = isFinalStep ? (1 - Math.pow(1 - segFrac, 1.6)) : segFrac;
        const curX = p1.x + dx * glideXZ;
        const curZ = p1.z + dz * glideXZ;
        const peakH = isFinalStep ? 0.85 : 0.65;
        const hopY = 0.35 + Math.sin(segFrac * Math.PI) * peakH;
        const moveHeading = (Math.hypot(dx, dz) > 0.05) ? Math.atan2(dx, dz) : (p2.rotY - Math.PI / 2);
        const swayDir = (stepNum % 2 === 0) ? 1 : -1;

        token.position.set(curX, hopY, curZ);
        token.rotation.y = moveHeading;
        token.rotation.x = Math.sin(segFrac * Math.PI) * 0.095;
        token.rotation.z = Math.sin(segFrac * Math.PI) * 0.085 * swayDir;

        // Nén - Duỗi tinh tế kiểu hoạt hình chibi thanh thoát
        let sx = baseScale, sy = baseScale, sz = baseScale;
        if (segFrac < 0.25) {
          const k = Math.sin((segFrac / 0.25) * Math.PI);
          sy = baseScale * (1 + 0.08 * k);
          sx = sz = baseScale * (1 - 0.04 * k);
        } else if (segFrac > 0.78) {
          const k = Math.sin(((segFrac - 0.78) / 0.22) * Math.PI);
          sy = baseScale * (1 - 0.09 * k);
          sx = sz = baseScale * (1 + 0.05 * k);
        }
        token.scale.set(sx, sy, sz);

        // Vòng chạm đất mảnh nhẹ & bụi nhỏ ngay lúc đáp từng ô
        if (segFrac >= 0.90 && shot._lastLandedSeg < segIdx) {
          shot._lastLandedSeg = segIdx;
          if (typeof window.spawnStepLandingFX === 'function') {
            window.spawnStepLandingFX(p2.x, 0.35, p2.z, pHex, isFinalStep, false);
          }
        }

        liveCamPose.targetX = curX * 0.85;
        liveCamPose.targetY = 1.25;
        liveCamPose.targetZ = curZ * 0.85;
      } else {
        // Nhún nhẹ dễ thương khi dừng tại ô đích (#8 Trung tâm sinh viên)
        const pEnd = getTilePosition(tiles[tiles.length - 1]);
        const finalSegIdx = totalSegments - 1;
        if (shot._lastLandedSeg < finalSegIdx) {
          shot._lastLandedSeg = finalSegIdx;
          if (typeof window.spawnStepLandingFX === 'function') {
            window.spawnStepLandingFX(pEnd.x, 0.35, pEnd.z, pHex, true, false);
          }
        }
        const settleT = (rawT - movePhaseEnd) / (1 - movePhaseEnd);
        const softBob = Math.sin(settleT * Math.PI * 2) * (1 - settleT) * 0.08;
        token.position.set(pEnd.x, 0.35 + Math.max(0, softBob), pEnd.z);
        token.scale.set(baseScale, baseScale, baseScale);
        token.rotation.set(0, pEnd.rotY - Math.PI / 2, 0);

        liveCamPose.targetX = pEnd.x * 0.85;
        liveCamPose.targetY = 1.25;
        liveCamPose.targetZ = pEnd.z * 0.85;
      }
    }

    // 3. Cảnh Mua Khế Đất & Nâng Cấp Tòa Nhà
    // [KHÔNG ĐƯỢC XÓA] Đồng thời cho nhân vật áo đen (tokenGroups[1]) nhảy lần lượt từ Ô #0 -> #7 (Cơ Hội) để nối logic mượt sang cảnh Cơ Hội kế tiếp!
    if (shot.type === 'gameplay_buy') {
      const pos = getTilePosition(shot.tileId);
      if (typeof tokenGroups !== 'undefined' && tokenGroups[shot.playerIdx]) {
        const token = tokenGroups[shot.playerIdx];
        token.visible = true;
        token.position.set(pos.x, 0.35 + Math.abs(Math.sin(rawT * Math.PI * 6)) * 0.45, pos.z);
      }
      // Hiệu ứng công trình phóng to nhịp nhàng khi nâng cấp
      if (window.preplacedBuildingsByTile && window.preplacedBuildingsByTile[shot.tileId]) {
        const holder = window.preplacedBuildingsByTile[shot.tileId];
        if (holder.userData && holder.userData.campusModel) {
          const pulse = 1 + Math.sin(rawT * Math.PI * 4) * 0.12;
          holder.userData.campusModel.scale.set(1.50 * pulse, 1.56 * pulse, 1.50 * pulse);
        }
      }

      // Nhân vật áo đen (playerIdx = 1) di chuyển lần lượt từng bước nhẹ nhàng từ Ô #0 -> Ô #7 (Cơ Hội) ngay trong lúc cảnh mua nhà đang diễn ra
      if (typeof tokenGroups !== 'undefined' && tokenGroups[1]) {
        const blackTok = tokenGroups[1];
        const pathToChance = [0, 1, 2, 3, 4, 5, 6, 7];
        const totalSegs = pathToChance.length - 1;
        const baseScale = 0.82;
        const moveStart = 0.06;
        const moveEnd = 0.88;
        blackTok.visible = true;

        if (rawT <= moveStart) {
          const p0 = getTilePosition(0);
          blackTok.position.set(p0.x, 0.35, p0.z);
          blackTok.scale.set(baseScale, baseScale, baseScale);
          blackTok.rotation.set(0, p0.rotY - Math.PI / 2, 0);
        } else if (rawT < moveEnd) {
          const moveFrac = (rawT - moveStart) / (moveEnd - moveStart);
          const exactIdx = moveFrac * totalSegs;
          const segIdx = Math.min(totalSegs - 1, Math.floor(exactIdx));
          const segFrac = exactIdx - segIdx;
          const p1 = getTilePosition(pathToChance[segIdx]);
          const p2 = getTilePosition(pathToChance[segIdx + 1]);
          const smoothStep = segFrac * segFrac * (3 - 2 * segFrac);
          const curX = p1.x + (p2.x - p1.x) * smoothStep;
          const curZ = p1.z + (p2.z - p1.z) * smoothStep;
          const hopArc = Math.sin(segFrac * Math.PI);
          const curY = 0.35 + hopArc * 0.72;

          blackTok.position.set(curX, curY, curZ);
          const yaw = Math.atan2(p2.x - p1.x, p2.z - p1.z);
          blackTok.rotation.set(hopArc * 0.14, yaw, 0);
          const stretch = 1 + (hopArc - 0.35) * 0.12;
          blackTok.scale.set(baseScale / Math.sqrt(stretch), baseScale * stretch, baseScale / Math.sqrt(stretch));

          if (segFrac >= 0.90 && (shot._lastBlackLandedSeg === undefined || shot._lastBlackLandedSeg < segIdx)) {
            shot._lastBlackLandedSeg = segIdx;
            if (typeof window.spawnStepLandingFX === 'function') {
              const bHex = (state && state.players && state.players[1] && state.players[1].hex) || 0x2d6fd6;
              window.spawnStepLandingFX(p2.x, 0.35, p2.z, bHex, segIdx === totalSegs - 1, false);
            }
          }
        } else {
          // Đã tới Ô #7 (Cơ Hội): nhún nhẹ đứng chờ sẵn để nối liền mạch sang cảnh Cơ Hội kế tiếp
          const pChance = getTilePosition(7);
          const settleT = (rawT - moveEnd) / (1 - moveEnd);
          const softBob = Math.sin(settleT * Math.PI * 2) * (1 - settleT) * 0.08;
          blackTok.position.set(pChance.x, 0.35 + Math.max(0, softBob), pChance.z);
          blackTok.scale.set(baseScale, baseScale, baseScale);
          blackTok.rotation.set(0, pChance.rotY - Math.PI / 2, 0);
        }
      }

      // Nhân vật thứ 3 (playerIdx = 2) đồng thời nhảy lần lượt lên Ô #17 (Khí Vận) trong lúc nhân vật chính mua Tòa nhà hành chính (#39)
      if (typeof tokenGroups !== 'undefined' && tokenGroups[2]) {
        const thirdTok = tokenGroups[2];
        const pathToChest = [9, 10, 11, 12, 13, 14, 15, 16, 17];
        const totalSegs3 = pathToChest.length - 1;
        const baseScale3 = 0.82;
        const moveStart3 = 0.08;
        const moveEnd3 = 0.90;
        thirdTok.visible = true;

        if (rawT <= moveStart3) {
          const pStart3 = getTilePosition(pathToChest[0]);
          thirdTok.position.set(pStart3.x, 0.35, pStart3.z);
          thirdTok.scale.set(baseScale3, baseScale3, baseScale3);
          thirdTok.rotation.set(0, pStart3.rotY - Math.PI / 2, 0);
        } else if (rawT < moveEnd3) {
          const moveFrac3 = (rawT - moveStart3) / (moveEnd3 - moveStart3);
          const exactIdx3 = moveFrac3 * totalSegs3;
          const segIdx3 = Math.min(totalSegs3 - 1, Math.floor(exactIdx3));
          const segFrac3 = exactIdx3 - segIdx3;
          const p1 = getTilePosition(pathToChest[segIdx3]);
          const p2 = getTilePosition(pathToChest[segIdx3 + 1]);
          const smoothStep3 = segFrac3 * segFrac3 * (3 - 2 * segFrac3);
          const curX3 = p1.x + (p2.x - p1.x) * smoothStep3;
          const curZ3 = p1.z + (p2.z - p1.z) * smoothStep3;
          const hopArc3 = Math.sin(segFrac3 * Math.PI);
          const curY3 = 0.35 + hopArc3 * 0.72;

          thirdTok.position.set(curX3, curY3, curZ3);
          const yaw3 = Math.atan2(p2.x - p1.x, p2.z - p1.z);
          thirdTok.rotation.set(hopArc3 * 0.14, yaw3, 0);
          const stretch3 = 1 + (hopArc3 - 0.35) * 0.12;
          thirdTok.scale.set(baseScale3 / Math.sqrt(stretch3), baseScale3 * stretch3, baseScale3 / Math.sqrt(stretch3));

          if (segFrac3 >= 0.90 && (shot._lastThirdLandedSeg === undefined || shot._lastThirdLandedSeg < segIdx3)) {
            shot._lastThirdLandedSeg = segIdx3;
            if (typeof window.spawnStepLandingFX === 'function') {
              const tHex = (state && state.players && state.players[2] && state.players[2].hex) || 0xf5b800;
              window.spawnStepLandingFX(p2.x, 0.35, p2.z, tHex, segIdx3 === totalSegs3 - 1, false);
            }
          }
        } else {
          // Đã tới Ô #17 (Khí Vận): nhún nhẹ đứng chờ sẵn cho cảnh Khí Vận
          const pChest = getTilePosition(17);
          const settleT3 = (rawT - moveEnd3) / (1 - moveEnd3);
          const softBob3 = Math.sin(settleT3 * Math.PI * 2) * (1 - settleT3) * 0.08;
          thirdTok.position.set(pChest.x, 0.35 + Math.max(0, softBob3), pChest.z);
          thirdTok.scale.set(baseScale3, baseScale3, baseScale3);
          thirdTok.rotation.set(0, pChest.rotY - Math.PI / 2, 0);
        }
      }
    }

    // 4. Cảnh Vào Ô Cơ Hội (#7) & Ô Khí Vận (#17) — Xìa 5 lá 3D ngay tại ô đặt thẻ -> Rút 1 lá 3D -> Bay liền mạch từ đúng tọa độ 3D ra giữa màn hình & lật 180°!
    if (shot.type === 'gameplay_chance' || shot.type === 'gameplay_chest') {
      const isChance = (shot.deckType || (shot.type === 'gameplay_chance' ? 'chance' : 'chest')) === 'chance';
      const deckTypeStr = isChance ? 'chance' : 'chest';
      const pickIdx = isChance ? 2 : 3;
      const pos = getTilePosition(shot.tileId);
      if (typeof tokenGroups !== 'undefined' && tokenGroups[shot.playerIdx]) {
        const token = tokenGroups[shot.playerIdx];
        token.visible = true;
        token.position.set(pos.x, 0.35 + Math.abs(Math.sin(rawT * Math.PI * 5)) * 0.36, pos.z);
      }

      // [KHÔNG ĐƯỢC XÓA] Nhịp đồng bộ 3 giai đoạn trong Trailer (khớp 0 độ trễ giữa bay về và chui gầm!):
      // 1) rawT 0.00->0.32: Xìa 5 lá 3D ngay tại cọc -> rút 1 lá nhấc lên
      // 2) rawT 0.32->0.72: Bay liền mạch ra giữa màn hình & lật 180° hiện mặt trước
      // 3) rawT 0.72->0.79 (~420ms khớp đúng CSS 0.42s): Lật úp bay về mép cọc + cọc 3D NHẤC SẴN LÊN mở khe đáy
      // 4) rawT 0.79->0.96: Lá bài 3D trượt ngang chui gọn xuống DƯỚI CÙNG cọc bài -> cọc hạ êm xuống đè lên!
      if (rawT < 0.32) {
        if (typeof window.update3DBoardCardFan === 'function') {
          window.update3DBoardCardFan(deckTypeStr, rawT / 0.32, pickIdx);
        }
      } else if (rawT < 0.72) {
        if (!shot._cardPopupShown) {
          shot._cardPopupShown = true;
          if (typeof window.update3DBoardCardFan === 'function') {
            window.update3DBoardCardFan(deckTypeStr, 1.0, pickIdx);
          }
          const originPose = (typeof window.getPulled3DCardScreenPose === 'function')
            ? window.getPulled3DCardScreenPose(deckTypeStr, pickIdx)
            : null;
          if (typeof window.hide3DBoardCardFan === 'function') {
            window.hide3DBoardCardFan();
          }
          if (typeof window.showTrailerCardShowcase === 'function') {
            const demoPlayer = (state && state.players && state.players[shot.playerIdx])
              || (typeof INITIAL_PLAYERS !== 'undefined' && INITIAL_PLAYERS[shot.playerIdx])
              || { id: 0, name: 'Sinh viên VKU', color: '#0284c7', hex: 0x0284c7, charId: 'vku', money: 500, isAI: false };
            const sourceDeck = isChance
              ? (typeof INITIAL_CHANCE_CARDS !== 'undefined' ? INITIAL_CHANCE_CARDS : [])
              : (typeof INITIAL_CHEST_CARDS !== 'undefined' ? INITIAL_CHEST_CARDS : []);
            const demoCard = sourceDeck.find(c => c.id === shot.cardId) || sourceDeck[0] || {
              deck: isChance ? 'chance' : 'chest',
              title: isChance ? 'HỌC BỔNG XUẤT SẮC +$350' : 'THẺ MIỄN HỌC LẠI',
              desc: isChance ? 'Nhà trường trao học bổng $350 cho bạn.' : 'Giữ thẻ này để miễn học lại khi rớt môn.',
              moneyDelta: isChance ? 350 : undefined,
              isFreeJailCard: !isChance
            };
            window.showTrailerCardShowcase(demoPlayer, demoCard, deckTypeStr, originPose);
          }
        }
      } else if (rawT < 0.79) {
        if (!shot._cardReturning) {
          shot._cardReturning = true;
          if (typeof window.returnTrailerCardToDeck === 'function') {
            window.returnTrailerCardToDeck(deckTypeStr);
          }
        }
        // Nhấc sẵn cọc bài 3D lên mở khe đáy trong lúc lá bài đang bay tới
        if (typeof window.update3DBoardDeckPreLift === 'function') {
          window.update3DBoardDeckPreLift(deckTypeStr, (rawT - 0.72) / 0.07);
        }
      } else {
        if (!shot._cardTuckedInDeck) {
          shot._cardTuckedInDeck = true;
          shot._cardPopupHidden = true;
          if (typeof window.hideTrailerCardShowcase === 'function') {
            window.hideTrailerCardShowcase();
          }
        }
        if (typeof window.update3DBoardCardReturnBottom === 'function') {
          window.update3DBoardCardReturnBottom(deckTypeStr, Math.min(1, (rawT - 0.79) / 0.17));
        }
      }
    }

    // 5. Cảnh Rớt Môn (#30) -> Bay Vào Lồng Sắt Ô Học Lại (#10)
    if (shot.type === 'gameplay_jail' && typeof tokenGroups !== 'undefined' && tokenGroups[shot.playerIdx]) {
      const token = tokenGroups[shot.playerIdx];
      const pFrom = getTilePosition(shot.fromTileId || 30);
      const pTo = getTilePosition(shot.toTileId || 10);
      token.visible = true;

      if (rawT < 0.25) {
        // Đứng ở ô Rớt Môn (#30)
        token.position.set(pFrom.x, 0.35 + Math.abs(Math.sin(rawT * Math.PI * 8)) * 0.4, pFrom.z);
        if (window.stepHighlightMesh) {
          window.stepHighlightMesh.visible = true;
          window.stepHighlightMesh.position.set(pFrom.x, 0.48, pFrom.z);
        }
      } else if (rawT < 0.65) {
        // Bay vồng qua bàn cờ về ô Học Lại (#10)
        const flyT = (rawT - 0.25) / 0.40;
        const easeFly = 0.5 - 0.5 * Math.cos(flyT * Math.PI);
        const curX = pFrom.x + (pTo.x - pFrom.x) * easeFly;
        const curZ = pFrom.z + (pTo.z - pFrom.z) * easeFly;
        const arcY = 0.35 + Math.sin(flyT * Math.PI) * 5.5;
        token.position.set(curX, arcY, curZ);
        token.rotation.y += 0.25;
      } else {
        // Đã ngồi ngay ngắn vào bàn học đầu tiên trong phòng Học Lại (#10) ôn bài
        const demoSeat = (window.STUDY_ROOM_SEATS && window.STUDY_ROOM_SEATS[0]) || { dx: -0.28, dz: -0.14 };
        token.scale.set(0.56, 0.56, 0.56);
        token.position.set(pTo.x + demoSeat.dx, 0.68, pTo.z + demoSeat.dz);
        token.rotation.set(0.12 + Math.sin(rawT * Math.PI * 10) * 0.06, Math.PI, 0);
        if (window.stepHighlightMesh) {
          window.stepHighlightMesh.visible = true;
          window.stepHighlightMesh.position.set(pTo.x, 0.62, pTo.z);
        }
      }
    }
  }

  function beginSmoothTransitionToShot(shotIndex, now, instantSnap = false) {
    const nextShot = trailerShots[shotIndex];
    if (!nextShot) return;

    // Giữ nguyên mặt xúc xắc (4 + 4) khi camera rời khỏi cảnh đổ xúc xắc để không bị giật sang đôi 6
    const shouldPreserveDice = (nextShot.type !== 'gameplay_dice');
    const isRevealRow = (nextShot.type === 'buildings_reveal_row');
    resetDemoPropsToCleanState(shouldPreserveDice, isRevealRow);
    // [KHÔNG ĐƯỢC XÓA] Reset đầy đủ cờ trạng thái cảnh thẻ bài để Trailer lặp vô hạn không bị kẹt
    nextShot._cardPopupShown = false;
    nextShot._cardPopupHidden = false;
    nextShot._cardReturning = false;
    nextShot._cardTuckedInDeck = false;
    nextShot._cardFlyTriggered = false;
    nextShot._lastCounterStep = 0;
    nextShot._lastLandedSeg = -1;
    nextShot._lastBlackLandedSeg = -1;
    nextShot._lastThirdLandedSeg = -1;

    // Giữ nguyên vị trí cả 3 nhân vật (chính ở #39, áo đen ở #7, nhân vật thứ 3 ở #17) xuyên suốt chuỗi Mua Nhà -> Cơ Hội -> Khí Vận để không ai bị dịch chuyển tức thời!
    if ((nextShot.type === 'gameplay_chance' || nextShot.type === 'gameplay_chest') && typeof tokenGroups !== 'undefined') {
      if (tokenGroups[0]) {
        const p39 = getTilePosition(39);
        tokenGroups[0].visible = true;
        tokenGroups[0].position.set(p39.x, 0.35, p39.z);
        tokenGroups[0].scale.set(0.82, 0.82, 0.82);
      }
      if (tokenGroups[1]) {
        const p7 = getTilePosition(7);
        tokenGroups[1].visible = true;
        tokenGroups[1].position.set(p7.x, 0.35, p7.z);
        tokenGroups[1].scale.set(0.82, 0.82, 0.82);
        tokenGroups[1].rotation.set(0, p7.rotY - Math.PI / 2, 0);
      }
      if (tokenGroups[2]) {
        const p17 = getTilePosition(17);
        tokenGroups[2].visible = true;
        tokenGroups[2].position.set(p17.x, 0.35, p17.z);
        tokenGroups[2].scale.set(0.82, 0.82, 0.82);
        tokenGroups[2].rotation.set(0, p17.rotY - Math.PI / 2, 0);
      }
    }

    // Giữ nguyên các dãy trước đã dựng, đồng thời ẩn sạch dãy hiện tại & các dãy kế tiếp để mọc lên lần lượt trước ống kính
    if (isRevealRow && window.preplacedBuildingsByTile) {
      const shownSet = new Set(nextShot.revealedBeforeIds || []);
      Object.entries(window.preplacedBuildingsByTile).forEach(([tid, holder]) => {
        if (!holder || !holder.userData || !holder.userData.campusModel) return;
        const cm = holder.userData.campusModel;
        if (shownSet.has(Number(tid))) {
          cm.visible = true;
          cm.scale.set(1.50, 1.56, 1.50);
          cm.position.y = 0.06;
        } else {
          cm.visible = false;
          cm.scale.set(0.001, 0.001, 0.001);
          cm.position.y = 0.06;
        }
      });
    }

    if (nextShot.type === 'gameplay_dice' && typeof diceMeshes !== 'undefined' && Array.isArray(diceMeshes)) {
      diceMeshes.forEach((die) => {
        die.userData._trailerDiceState = 'idle';
      });
    }

    const spanTheta = nextShot.endTheta - nextShot.startTheta;
    const alignedStartTheta = instantSnap ? nextShot.startTheta : getShortestAngle(liveCamPose.theta, nextShot.startTheta);
    nextShot.startTheta = alignedStartTheta;
    nextShot.endTheta = alignedStartTheta + spanTheta;

    if (instantSnap) {
      liveCamPose.targetX = nextShot.startTarget.x;
      liveCamPose.targetY = nextShot.startTarget.y;
      liveCamPose.targetZ = nextShot.startTarget.z;
      liveCamPose.radius  = nextShot.startRadius;
      liveCamPose.phi     = nextShot.startPhi;
      liveCamPose.theta   = nextShot.startTheta;
      isTransitioning = false;
      shotStartTime = now;
    } else {
      transitionFromPose = { ...liveCamPose };
      isTransitioning = true;
      transitionStartTime = now;
    }
    updateTrailerHUD(nextShot);
    if (typeof renderer !== 'undefined' && renderer) {
      renderer.shadowMap.needsUpdate = true;
    }
  }

  function startCinematicTrailer() {
    if (isTrailerActive) return;
    if (typeof camera === 'undefined' || !camera || typeof state === 'undefined') return;
    if (state.isRolling || state.isMoving) {
      lastInteractionTime = performance.now();
      return;
    }

    injectTrailerOverlayDOM();
    isTrailerActive = true;
    trailerShots = []; // Giữ rỗng trong 380ms chờ mây phủ kín để vòng lặp không chạy sớm
    currentShotIndex = 0;

    // Làm ấm trước WebGLRenderer + shader sân khấu thẻ 3D ngay lúc mây che kín (120ms) để cảnh mở đầu không bị khựng
    setTimeout(() => {
      if (isTrailerActive && typeof window.prewarmCard3DRenderer === 'function') {
        window.prewarmCard3DRenderer();
      }
    }, 120);

    savedCameraState = {
      targetX: camTarget.x,
      targetY: camTarget.y,
      targetZ: camTarget.z,
      radius: camRadius,
      phi: camPhi,
      theta: camTheta,
      zoomFactor: state.zoomFactor,
      cameraMode: state.cameraMode,
    };

    liveCamPose = {
      targetX: camTarget.x,
      targetY: camTarget.y,
      targetZ: camTarget.z,
      radius: camRadius * state.zoomFactor,
      phi: camPhi,
      theta: camTheta
    };

    const charModal = document.getElementById('char-select-modal');
    const drawerModal = document.getElementById('drawer-modal');
    const actionModal = document.getElementById('action-modal');
    const tooltip = document.getElementById('tile-tooltip');
    const playerPanel = document.getElementById('player-asset-panel');

    wasCharModalOpen = charModal && !charModal.classList.contains('hidden');
    wasDrawerOpen = drawerModal && !drawerModal.classList.contains('hidden');
    wasActionModalOpen = actionModal && !actionModal.classList.contains('hidden');

    const launchTrailerNow = () => {
      if (!isTrailerActive) return; // Người dùng đã chạm thoát trong lúc mây đang phủ
      document.body.classList.add('trailer-mode-active'); // Ẩn toàn bộ HUD chơi game
      if (wasCharModalOpen) charModal.classList.add('hidden');
      if (wasDrawerOpen) drawerModal.classList.add('hidden');
      if (wasActionModalOpen) actionModal.classList.add('hidden');
      if (tooltip) tooltip.classList.add('hidden');
      if (playerPanel) playerPanel.classList.add('hidden');

      // Tối ưu hiệu năng GPU trong chế độ Trailer: hạ nhẹ pixelRatio và chỉ cập nhật bóng đổ khi cần
      if (typeof renderer !== 'undefined' && renderer) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
      }

      trailerShots = buildTrailerShots(Boolean(wasCharModalOpen));
      const overlay = document.getElementById('vku-trailer-overlay');
      if (overlay) overlay.classList.add('active');

      beginSmoothTransitionToShot(0, performance.now(), Boolean(wasCharModalOpen));
    };

    // Nếu mở từ màn hình chọn nhân vật -> chạy hiệu ứng tản đám mây trước khi vào trailer
    if (wasCharModalOpen && typeof window.playCloudPartingTransition === 'function') {
      window.playCloudPartingTransition(launchTrailerNow, true);
    } else {
      launchTrailerNow();
    }
  }

  let isClosingTrailerCloud = false;

  function stopCinematicTrailer() {
    if (!isTrailerActive || isClosingTrailerCloud) return;

    const finishStop = () => {
      document.body.classList.remove('trailer-mode-active'); // Hiện lại HUD chơi game
      isTrailerActive = false;
      isTransitioning = false;
      isClosingTrailerCloud = false;
      trailerShots = [];

      // Khôi phục lại pixelRatio & autoUpdate bóng đổ khi quay về chơi game bình thường
      window._pauseMainBoardForCard3D = false;
      if (typeof renderer !== 'undefined' && renderer) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.shadowMap.autoUpdate = true;
        renderer.shadowMap.needsUpdate = true;
      }

      resetDemoPropsToCleanState();

      const overlay = document.getElementById('vku-trailer-overlay');
      if (overlay) overlay.classList.remove('active');

      if (window.stepHighlightMesh) {
        window.stepHighlightMesh.visible = false;
      }

      const charModal = document.getElementById('char-select-modal');
      const drawerModal = document.getElementById('drawer-modal');
      const actionModal = document.getElementById('action-modal');

      if (wasCharModalOpen && charModal) {
        charModal.classList.remove('hidden');
        if (typeof resizePreviewTurntable === 'function') {
          setTimeout(resizePreviewTurntable, 40);
        }
      }
      if (wasDrawerOpen && drawerModal) drawerModal.classList.remove('hidden');
      if (wasActionModalOpen && actionModal) actionModal.classList.remove('hidden');

      if (savedCameraState) {
        state.showGlobe = savedCameraState.showGlobe;
        if (typeof globeMesh !== 'undefined' && globeMesh) {
          globeMesh.visible = state.showGlobe;
        }

        camTarget.set(savedCameraState.targetX, savedCameraState.targetY, savedCameraState.targetZ);
        camRadius = savedCameraState.radius;
        camPhi = savedCameraState.phi;
        camTheta = savedCameraState.theta;
        state.zoomFactor = savedCameraState.zoomFactor;
        state.cameraMode = savedCameraState.cameraMode;
        if (typeof updateCameraTransform === 'function') {
          updateCameraTransform();
        }
      }

      if (typeof showToast === 'function') {
        showToast('🎮 Đã thoát chế độ Trình chiếu — Chào mừng bạn quay lại bàn cờ VKU 3D!');
      }
    };

    // Nếu Trailer được bật từ màn hình Chọn Nhân Vật -> khép đám mây lại trước khi hiện bảng chọn nhân vật
    if (wasCharModalOpen && typeof window.playCloudClosingTransition === 'function') {
      isClosingTrailerCloud = true;
      window.playCloudClosingTransition(finishStop);
    } else {
      // Nếu thoát từ trong bàn cờ đang chơi -> hủy mây (nếu có) và thoát ngay lập tức
      clearTimeout(window._cloudMidTimer);
      clearTimeout(window._cloudEndTimer);
      const cloudOverlay = document.getElementById('cloud-transition-overlay');
      if (cloudOverlay) {
        cloudOverlay.classList.add('hidden');
        cloudOverlay.classList.remove('visible', 'parting', 'closing', 'no-trans');
      }
      finishStop();
    }
  }
  function onUserActivity() {
    lastInteractionTime = performance.now();
    if (isTrailerActive) {
      stopCinematicTrailer();
    }
  }

  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart', 'touchmove'].forEach(evt => {
    window.addEventListener(evt, onUserActivity, { passive: true });
  });

  let trailerShadowFrameCounter = 0;

  // Được gọi đồng bộ trực tiếp bên trong vòng lặp animate() chính ngay trước renderer.render() -> tuyệt đối không lệch nhịp khung hình!
  window.tickTrailerFrame = function(now) {
    if (!isTrailerActive) {
      if (now - lastInteractionTime >= IDLE_TIMEOUT_MS) {
        startCinematicTrailer();
      }
      return;
    }

    if (!trailerShots.length) return;
    const shot = trailerShots[currentShotIndex];

    if (typeof globeMesh !== 'undefined' && globeMesh) {
      globeMesh.visible = (shot.type === 'overview');
    }

    // PHA 1: Bay chuyển cảnh & xoay bàn cờ mượt mà từ điểm cũ tới điểm mới
    if (isTransitioning && transitionFromPose) {
      const transElapsed = now - transitionStartTime;
      const rawT = Math.min(1, Math.max(0, transElapsed / TRANSITION_DURATION_MS));
      const easeT = rawT < 0.5
        ? 4 * rawT * rawT * rawT
        : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const distBetweenTargets = Math.hypot(
        shot.startTarget.x - transitionFromPose.targetX,
        shot.startTarget.z - transitionFromPose.targetZ
      );
      const arcBoostRadius = Math.sin(rawT * Math.PI) * Math.min(8.5, distBetweenTargets * 0.22);
      const arcLiftPhi = Math.sin(rawT * Math.PI) * Math.min(0.16, distBetweenTargets * 0.005);

      liveCamPose.targetX = transitionFromPose.targetX + (shot.startTarget.x - transitionFromPose.targetX) * easeT;
      liveCamPose.targetY = transitionFromPose.targetY + (shot.startTarget.y - transitionFromPose.targetY) * easeT;
      liveCamPose.targetZ = transitionFromPose.targetZ + (shot.startTarget.z - transitionFromPose.targetZ) * easeT;
      liveCamPose.radius  = transitionFromPose.radius  + (shot.startRadius  - transitionFromPose.radius)  * easeT + arcBoostRadius;
      liveCamPose.phi     = Math.max(0.45, transitionFromPose.phi + (shot.startPhi - transitionFromPose.phi) * easeT - arcLiftPhi);
      liveCamPose.theta   = transitionFromPose.theta   + (shot.startTheta   - transitionFromPose.theta)   * easeT;

      if (rawT >= 1) {
        isTransitioning = false;
        shotStartTime = now;
        if (typeof renderer !== 'undefined' && renderer) {
          renderer.shadowMap.needsUpdate = true;
        }
      }
    } else {
      // PHA 2: Diễn hoạt cảnh quay hiện tại (Lia máy + Diễn hoạt Gameplay 3D)
      const elapsed = now - shotStartTime;
      if (elapsed >= shot.duration) {
        currentShotIndex = (currentShotIndex + 1) % trailerShots.length;
        beginSmoothTransitionToShot(currentShotIndex, now);
        return;
      }

      const rawT = Math.min(1, Math.max(0, elapsed / shot.duration));
      const camRawT = (typeof shot.leadInT === 'number' && shot.leadInT > 0)
        ? Math.min(1, Math.max(0, (rawT - shot.leadInT) / Math.max(0.05, 1 - shot.leadInT)))
        : rawT;
      const smoothT = 0.5 - 0.5 * Math.cos(camRawT * Math.PI);

      liveCamPose.targetX = shot.startTarget.x + (shot.endTarget.x - shot.startTarget.x) * smoothT;
      liveCamPose.targetY = shot.startTarget.y + (shot.endTarget.y - shot.startTarget.y) * smoothT;
      liveCamPose.targetZ = shot.startTarget.z + (shot.endTarget.z - shot.startTarget.z) * smoothT;
      liveCamPose.radius  = shot.startRadius  + (shot.endRadius  - shot.startRadius)  * smoothT;
      liveCamPose.phi     = shot.startPhi     + (shot.endPhi     - shot.startPhi)     * smoothT;
      liveCamPose.theta   = shot.startTheta   + (shot.endTheta   - shot.startTheta)   * smoothT;

      // Chạy diễn hoạt xúc xắc, nhân vật nhảy bước, mua nhà, thẻ cơ hội, phạt tù
      animateGameplayChoreography(shot, rawT);

      // Chỉ cập nhật lại shadowMap 1 lần mỗi 4 khung hình ở các cảnh có vật thể động (tạm dừng hẳn lúc đang hiện thẻ Cơ Hội / Khí Vận)
      const isCardPopupShowing = Boolean(shot._cardPopupShown && !shot._cardPopupHidden);
      const isDynamicShot = !isCardPopupShowing && shot.type && shot.type.startsWith('gameplay_');
      if (isDynamicShot && typeof renderer !== 'undefined' && renderer) {
        trailerShadowFrameCounter++;
        if (trailerShadowFrameCounter % 4 === 0) {
          renderer.shadowMap.needsUpdate = true;
        }
      }
    }

    camTarget.set(liveCamPose.targetX, liveCamPose.targetY, liveCamPose.targetZ);
    camRadius = liveCamPose.radius;
    camPhi = liveCamPose.phi;
    camTheta = liveCamPose.theta;
    state.zoomFactor = 1.0;

    if (typeof updateCameraTransform === 'function') {
      updateCameraTransform();
    }
  };

  window.addEventListener('load', () => {
    lastInteractionTime = performance.now();
  });
})();
/********************************************************************
 * 14. FULLSCREEN MODE KIỂU TRÌNH PHÁT PHIM (PC / ANDROID / IPAD / IPHONE)
 *     - Android / PC / iPad Safari: Fullscreen gốc + tự xoay ngang landscape trên mobile
 *     - iPhone / Chrome iOS (iOS khóa Fullscreen API cho HTML): Bật ngay chế độ Mở rộng 1 chạm
 *       (không bật popup chặn màn hình) + thanh gợi ý nhỏ gọn để ẩn 100% thanh tên miền
 ********************************************************************/
(function initFullscreenFeature() {
  const HIDE_GUIDE_KEY = 'vku_hide_mobile_fs_guide_v1';
  let compactHudActive = false;
  let hasShownIosTipThisSession = false;

  const SVG_EXPAND = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';
  const SVG_COMPRESS = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>';

  const ua = navigator.userAgent || '';
  const isIPhone = /iPhone|iPod/i.test(ua);
  const isIPad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIOS = isIPhone || isIPad;
  const isTouchMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const isChromeIOS = /CriOS/i.test(ua);
  const isFirefoxIOS = /FxiOS/i.test(ua);
  const isEdgeIOS = /EdgiOS/i.test(ua);
  const isSafariIOS = isIOS && !isChromeIOS && !isFirefoxIOS && !isEdgeIOS && /Safari/i.test(ua);

  function isStandalonePWA() {
    return Boolean(
      window.navigator.standalone === true ||
      (window.matchMedia && (
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches
      ))
    );
  }

  function isNativeFullscreenNow() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function getFullscreenRequestTarget() {
    const candidates = [document.documentElement, document.body];
    for (const el of candidates) {
      if (!el) continue;
      const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (typeof fn === 'function') return { el, fn };
    }
    return null;
  }

  function canUseNativeFullscreen() {
    if (isIPhone) return false; // Apple chỉ cho phép <video> bật native fullscreen trên iPhone
    const target = getFullscreenRequestTarget();
    const enabled = (
      document.fullscreenEnabled !== false &&
      document.webkitFullscreenEnabled !== false &&
      document.mozFullScreenEnabled !== false
    );
    return Boolean(target && enabled);
  }

  function lockLandscapeLikeMoviePlayer() {
    if (!isTouchMobile) return;
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        const p = screen.orientation.lock('landscape');
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (_) {}
  }

  function unlockOrientationSafe() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === 'function') {
        screen.orientation.unlock();
      }
    } catch (_) {}
  }

  function refresh3DViewport() {
    const run = () => {
      try { window.scrollTo(0, 1); } catch (_) {}
      if (typeof window.handleSceneViewportResize === 'function') {
        window.handleSceneViewportResize();
      } else {
        window.dispatchEvent(new Event('resize'));
        if (typeof updateCameraTransform === 'function') updateCameraTransform();
        if (typeof resizePreviewTurntable === 'function') resizePreviewTurntable();
      }
    };
    setTimeout(run, 80);
    setTimeout(run, 320);
  }

  function getHideGuidePref() {
    try {
      return localStorage.getItem(HIDE_GUIDE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  let iosTipBannerTimer = null;
  function showNonBlockingIosFullscreenTip() {
    if (hasShownIosTipThisSession || getHideGuidePref() || isStandalonePWA()) return;
    hasShownIosTipThisSession = true;

    const old = document.getElementById('ios-fs-mini-tip');
    if (old) old.remove();

    const tip = document.createElement('div');
    tip.id = 'ios-fs-mini-tip';
    tip.className = 'fixed top-2 left-1/2 -translate-x-1/2 z-[58] flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/95 text-white border border-amber-400/70 shadow-2xl text-[11px] font-bold max-w-[94vw]';
    tip.innerHTML = `
      <span class="truncate">📱 iOS chặn ẩn thanh tên miền trên trình duyệt</span>
      <button id="btn-open-ios-fs-guide" type="button" class="shrink-0 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer">Cách ẩn 100%</button>
      <button id="btn-dismiss-ios-fs-tip" type="button" class="shrink-0 text-slate-300 hover:text-white font-black px-1 cursor-pointer">✕</button>
    `;
    document.body.appendChild(tip);

    const openBtn = document.getElementById('btn-open-ios-fs-guide');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        tip.remove();
        openMobileFullscreenGuide();
      });
    }
    const dismissBtn = document.getElementById('btn-dismiss-ios-fs-tip');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => tip.remove());
    }

    clearTimeout(iosTipBannerTimer);
    iosTipBannerTimer = setTimeout(() => {
      if (tip.parentNode) tip.remove();
    }, 6500);
  }

  function setCompactHudMode(enable, silent = false) {
    compactHudActive = Boolean(enable);
    document.body.classList.toggle('compact-hud-mode', compactHudActive);
    syncFullscreenButtonUI(true);
    refresh3DViewport();
    if (!silent && typeof showToast === 'function') {
      showToast(
        compactHudActive
          ? '🖥️ Đã bật Toàn màn hình mở rộng (thu gọn HUD)!'
          : '🖥️ Đã thoát Toàn màn hình mở rộng.'
      );
    }
  }

  function openMobileFullscreenGuide() {
    const modal = document.getElementById('mobile-fullscreen-modal');
    const bodyEl = document.getElementById('mobile-fs-guide-body');
    const compactBtn = document.getElementById('btn-mobile-fs-compact');
    const chk = document.getElementById('chk-hide-mobile-fs-guide');
    if (!modal || !bodyEl) return;

    if (chk) chk.checked = getHideGuidePref();
    if (compactBtn) compactBtn.textContent = '✅ Đã Hiểu — Quay Lại Bàn Cờ';

    if (isIOS && !isSafariIOS) {
      bodyEl.innerHTML = `
        <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
          ⚠️ Trên iPhone, Apple chỉ cho trình phát <strong>Video</strong> ẩn thanh địa chỉ bằng nút bấm web; còn với <strong>Game web 3D</strong>, Chrome iOS bị hệ điều hành khóa không ẩn được thanh tên miền.
        </div>
        <div class="p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-1.5">
          <div class="font-black text-[#0052A5]">✅ Cách chơi Full 100% không còn thanh tên miền (như App thật):</div>
          <ol class="list-decimal pl-4 space-y-1 font-medium">
            <li>Bấm <strong>Sao Chép Link</strong> bên dưới rồi dán mở bằng <strong>Safari</strong>.</li>
            <li>Trong Safari, bấm <strong>Chia sẻ (⬆️)</strong> → chọn <strong>Thêm vào Màn hình chính (➕)</strong>.</li>
            <li>Mở biểu tượng <strong>Cờ Tỷ Phú VKU</strong> trên màn hình chính — thanh địa chỉ sẽ biến mất 100%!</li>
          </ol>
        </div>
      `;
    } else if (isIOS && isSafariIOS) {
      bodyEl.innerHTML = `
        <div class="p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-1.5">
          <div class="font-black text-[#0052A5]">🌟 Cách 1: Full 100% như App (Khuyên dùng)</div>
          <ol class="list-decimal pl-4 space-y-1 font-medium">
            <li>Bấm nút <strong>Chia sẻ (⬆️)</strong> trên thanh công cụ Safari.</li>
            <li>Chọn <strong>Thêm vào Màn hình chính (➕)</strong> → bấm <strong>Thêm</strong>.</li>
            <li>Mở game từ biểu tượng ngoài màn hình chính để mất hoàn toàn thanh tên miền!</li>
          </ol>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-medium">
          <strong>⚡ Cách 2 (nhanh ngay trên Safari):</strong> Bấm biểu tượng góc trái thanh địa chỉ → chọn <strong>Ẩn thanh công cụ</strong>.
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-1.5">
          <div class="font-black text-[#0052A5]">📱 Mẹo chơi Toàn màn hình 100%:</div>
          <p class="font-medium">
            Bấm menu trình duyệt (<strong>⋮</strong>) → chọn <strong>Thêm vào màn hình chính / Cài đặt ứng dụng</strong> để mở game full màn hình không thanh địa chỉ.
          </p>
        </div>
      `;
    }

    modal.classList.remove('hidden');
  }

  function closeMobileFullscreenGuide() {
    const modal = document.getElementById('mobile-fullscreen-modal');
    if (modal) modal.classList.add('hidden');
  }

  function toggleFullscreen() {
    // 1. Đang mở từ Màn hình chính (PWA Fullscreen 100%) -> bấm nút để thu gọn/mở rộng HUD
    if (isStandalonePWA()) {
      setCompactHudMode(!compactHudActive);
      return;
    }

    // 2. Nếu đang ở Native Fullscreen -> thoát mượt mà + mở khóa xoay màn hình
    if (isNativeFullscreenNow()) {
      unlockOrientationSafe();
      const exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
      if (exit) {
        try {
          const res = exit.call(document);
          if (res && typeof res.catch === 'function') res.catch(() => {});
        } catch (_) {}
      }
      if (compactHudActive) setCompactHudMode(false, true);
      return;
    }

    // 3. PC / Android / iPad Safari: Bật Native Fullscreen + tự xoay ngang giống trình phát phim!
    if (canUseNativeFullscreen()) {
      const target = getFullscreenRequestTarget();
      const handleNativeFail = () => {
        if (compactHudActive) {
          setCompactHudMode(false);
        } else {
          setCompactHudMode(true);
          showNonBlockingIosFullscreenTip();
        }
      };

      if (target) {
        try {
          let res;
          if (target.fn === target.el.requestFullscreen) {
            try {
              res = target.fn.call(target.el, { navigationUI: 'hide' });
            } catch (_) {
              res = target.fn.call(target.el);
            }
          } else {
            res = target.fn.call(target.el);
          }

          if (res && typeof res.then === 'function') {
            res.then(() => {
              lockLandscapeLikeMoviePlayer();
              refresh3DViewport();
            }).catch(handleNativeFail);
          } else {
            setTimeout(() => {
              if (!isNativeFullscreenNow()) {
                handleNativeFail();
              } else {
                lockLandscapeLikeMoviePlayer();
                refresh3DViewport();
              }
            }, 240);
          }
          return;
        } catch (_) {
          handleNativeFail();
          return;
        }
      }
    }

    // 4. iPhone / Chrome iOS: 1 chạm bật/tắt ngay Chế độ Mở rộng (không mở popup chặn màn hình)
    if (compactHudActive) {
      setCompactHudMode(false);
    } else {
      setCompactHudMode(true);
      showNonBlockingIosFullscreenTip();
    }
  }

  function syncFullscreenButtonUI(suppressToast = false) {
    const nativeActive = isNativeFullscreenNow();
    const active = nativeActive || compactHudActive;

    // 1. Đồng bộ nút tròn bên phải bàn cờ (icon SVG chuẩn kiểu trình phát video)
    const btn = document.getElementById('btn-fullscreen');
    const icon = document.getElementById('fullscreen-icon');
    if (btn) btn.classList.toggle('active-toggle', active);
    if (icon) icon.innerHTML = active ? SVG_COMPRESS : SVG_EXPAND;

    // 2. Đồng bộ nút trong bảng Chọn Nhân Vật
    const modalBtn = document.getElementById('btn-modal-fullscreen');
    const modalIcon = document.getElementById('modal-fullscreen-icon');
    const modalText = document.getElementById('modal-fullscreen-text');
    if (modalBtn) {
      modalBtn.classList.toggle('bg-amber-100', active);
      modalBtn.classList.toggle('border-amber-400', active);
      modalBtn.classList.toggle('bg-slate-100', !active);
      modalBtn.classList.toggle('border-slate-200', !active);
    }
    if (modalIcon) modalIcon.innerHTML = active ? SVG_COMPRESS : SVG_EXPAND;
    if (modalText) modalText.textContent = active ? 'Thu nhỏ' : 'Toàn màn hình';

    if (!nativeActive) unlockOrientationSafe();

    if (!suppressToast && typeof showToast === 'function') {
      showToast(nativeActive ? '🖥️ Đã bật chế độ Toàn màn hình!' : '🖥️ Đã thoát chế độ Toàn màn hình.');
    }

    refresh3DViewport();
  }

  window.addEventListener('load', () => {
    const fsBtn = document.getElementById('btn-fullscreen');
    const modalFsBtn = document.getElementById('btn-modal-fullscreen');
    if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
    if (modalFsBtn) modalFsBtn.addEventListener('click', toggleFullscreen);

    const closeBtn = document.getElementById('btn-close-mobile-fs');
    if (closeBtn) closeBtn.addEventListener('click', closeMobileFullscreenGuide);

    const compactBtn = document.getElementById('btn-mobile-fs-compact');
    if (compactBtn) {
      compactBtn.addEventListener('click', () => {
        closeMobileFullscreenGuide();
      });
    }

    const copyBtn = document.getElementById('btn-mobile-fs-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const url = window.location.href;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => {
            if (typeof showToast === 'function') showToast('📋 Đã sao chép link! Hãy dán vào Safari để mở toàn màn hình.');
          }).catch(() => {});
        } else {
          const tmp = document.createElement('input');
          tmp.value = url;
          document.body.appendChild(tmp);
          tmp.select();
          try { document.execCommand('copy'); } catch (_) {}
          tmp.remove();
          if (typeof showToast === 'function') showToast('📋 Đã sao chép link! Hãy dán vào Safari để mở toàn màn hình.');
        }
      });
    }

    const chk = document.getElementById('chk-hide-mobile-fs-guide');
    if (chk) {
      chk.addEventListener('change', () => {
        try {
          localStorage.setItem(HIDE_GUIDE_KEY, chk.checked ? '1' : '0');
        } catch (_) {}
      });
    }

    const overlay = document.getElementById('mobile-fullscreen-modal');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeMobileFullscreenGuide();
      });
    }
  });

  document.addEventListener('fullscreenchange', () => syncFullscreenButtonUI(false));
  document.addEventListener('webkitfullscreenchange', () => syncFullscreenButtonUI(false));
  document.addEventListener('mozfullscreenchange', () => syncFullscreenButtonUI(false));
  document.addEventListener('MSFullscreenChange', () => syncFullscreenButtonUI(false));

  // Phím tắt F để bật/tắt nhanh (bỏ qua khi đang gõ tên)
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    }
  });
})();
/********************************************************************
 * 15. CHẾ ĐỘ XEM 2D / 3D MÔ HÌNH ĐỊA ĐIỂM TRONG BẢNG MUA KHẾ ĐẤT
 ********************************************************************/
(function initDeed2D3DViewer() {
  let deedRenderer = null;
  let deedScene = null;
  let deedCamera = null;
  let deedModelPivot = null;
  let deedAnimId = null;
  let deedDragging = false;
  let deedPrevX = 0;
  let deedPrevY = 0;

  window.addEventListener('pointermove', (e) => {
    if (!deedDragging || !deedModelPivot) return;
    const dx = e.clientX - deedPrevX;
    const dy = e.clientY - deedPrevY;
    deedPrevX = e.clientX;
    deedPrevY = e.clientY;
    deedModelPivot.rotation.y += dx * 0.015;
    deedModelPivot.rotation.x = Math.max(-0.35, Math.min(0.45, deedModelPivot.rotation.x + dy * 0.008));
  });
  window.addEventListener('pointerup', () => {
    deedDragging = false;
  });

  function stopDeed3DLoop() {
    if (deedAnimId) {
      cancelAnimationFrame(deedAnimId);
      deedAnimId = null;
    }
  }

  function mountDeed3DModel(container, tile) {
    stopDeed3DLoop();
    if (!container || typeof THREE === 'undefined' || typeof buildVKUCampus3DModel !== 'function') return;

    const w = container.clientWidth || 380;
    const h = container.clientHeight || 214;

    if (!deedRenderer) {
      deedRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      deedRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }
    deedRenderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(deedRenderer.domElement);

    deedScene = new THREE.Scene();
    deedCamera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    deedCamera.position.set(0, 1.45, 3.1);
    deedCamera.lookAt(0, 0.45, 0);

    // Ánh sáng cân bằng giúp công trình tường trắng (như Khu C) không bị lóa
    const amb = new THREE.AmbientLight(0xffffff, 0.62);
    const key = new THREE.DirectionalLight(0xfffbeb, 0.72);
    key.position.set(4, 7, 5);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.30);
    fill.position.set(-4, 3, -3);
    deedScene.add(amb, key, fill);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.14, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 })
    );
    pedestal.position.y = -0.04;
    deedScene.add(pedestal);

    deedModelPivot = new THREE.Group();
    const rawModel = buildVKUCampus3DModel(tile);
    const box = new THREE.Box3().setFromObject(rawModel);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const fitScale = 1.65 / maxDim;
    rawModel.scale.setScalar(fitScale);
    rawModel.position.set(-center.x * fitScale, -box.min.y * fitScale, -center.z * fitScale);

    deedModelPivot.add(rawModel);
    deedModelPivot.rotation.y = 0.45;
    deedScene.add(deedModelPivot);

    container.onpointerdown = (e) => {
      deedDragging = true;
      deedPrevX = e.clientX;
      deedPrevY = e.clientY;
    };

    function renderDeedLoop() {
      const modal = document.getElementById('action-modal');
      if (!modal || modal.classList.contains('hidden')) {
        stopDeed3DLoop();
        return;
      }
      deedAnimId = requestAnimationFrame(renderDeedLoop);
      if (deedModelPivot && !deedDragging) {
        deedModelPivot.rotation.y += 0.008;
      }
      deedRenderer.render(deedScene, deedCamera);
    }
    renderDeedLoop();
  }

  function enhanceDeedModalWith2D3D(tile) {
    const statsEl = document.getElementById('modal-stats');
    if (!statsEl || !tile) return;

    const imgEl = statsEl.querySelector('img');
    if (!imgEl) return;

    // Cột bọc ngoài gồm 3 phần tách biệt: [Nút 2D/3D] -> [Khung ảnh/3D sạch sẽ] -> [Dòng gợi ý xoay]
    const colWrap = document.createElement('div');
    colWrap.className = 'deed-media-col';

    const switchBar = document.createElement('div');
    switchBar.className = 'deed-mode-switch';
    switchBar.innerHTML = `
      <button type="button" class="deed-mode-btn active" data-deed-mode="2d">🖼️ 2D</button>
      <button type="button" class="deed-mode-btn" data-deed-mode="3d">🧊 3D</button>
    `;

    const stage = document.createElement('div');
    stage.className = 'deed-media-stage';

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'deed-3d-canvas-wrap hidden';
    canvasWrap.style.display = 'none';

    const hintEl = document.createElement('div');
    hintEl.className = 'deed-3d-hint is-invisible';
    hintEl.textContent = '💡 Kéo chuột hoặc vuốt để xoay mô hình 360°';

    imgEl.parentNode.insertBefore(colWrap, imgEl);
    stage.appendChild(imgEl);
    stage.appendChild(canvasWrap);

    colWrap.appendChild(switchBar);
    colWrap.appendChild(stage);
    colWrap.appendChild(hintEl);

    const btn2D = switchBar.querySelector('[data-deed-mode="2d"]');
    const btn3D = switchBar.querySelector('[data-deed-mode="3d"]');

    // Chế độ 2D: hiện ảnh 2D, ẩn hẳn 3D & ẩn dòng hướng dẫn (giữ nguyên khoảng trống chống giật khung)
    btn2D.addEventListener('click', () => {
      btn2D.classList.add('active');
      btn3D.classList.remove('active');
      imgEl.classList.remove('hidden');
      imgEl.style.display = 'block';
      canvasWrap.classList.add('hidden');
      canvasWrap.style.display = 'none';
      hintEl.classList.add('is-invisible');
      stopDeed3DLoop();
    });

    // Chế độ 3D: ẩn hẳn ảnh 2D, hiện mô hình 3D & hiện dòng hướng dẫn bên dưới khung ảnh
    btn3D.addEventListener('click', () => {
      btn3D.classList.add('active');
      btn2D.classList.remove('active');
      imgEl.classList.add('hidden');
      imgEl.style.display = 'none';
      canvasWrap.classList.remove('hidden');
      canvasWrap.style.display = 'block';
      hintEl.classList.remove('is-invisible');
      requestAnimationFrame(() => mountDeed3DModel(canvasWrap, tile));
    });
  }

  if (typeof openBuyPropertyModal === 'function' && !window._patchedDeed2D3D) {
    const _origOpenBuy = openBuyPropertyModal;
    openBuyPropertyModal = function(player, tile) {
      stopDeed3DLoop();
      _origOpenBuy(player, tile);
      enhanceDeedModalWith2D3D(tile);
    };
    window._patchedDeed2D3D = true;
  }
})();
/********************************************************************
 * 16. MINH HỌA SINH ĐỘNG THẺ CƠ HỘI & KHÍ VẬN CÙNG NHÂN VẬT 3D
 *     (Áp dụng cho CẢ NGƯỜI CHƠI CHÍNH & CÁC NGƯỜI CHƠI KHÁC)
 ********************************************************************/
(function initInteractiveCardShowcase() {
  let cardRenderer = null;
  let cardScene = null;
  let cardCamera = null;
  let cardAnimId = null;
  let aiAutoTimer = null;
  let aiCountdownInterval = null;
  let activePropsGroup = null;
  let sharedCoinGeo = null;
  let sharedCoinMat = null;
  const cachedCardChars = {};

  function ensureCardRenderer() {
    if (!cardRenderer && typeof THREE !== 'undefined') {
      cardRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      cardRenderer.setPixelRatio(1);
    }
    return cardRenderer;
  }

  function getCachedCardChar(charId, hexColor) {
    const key = `${charId || 'vku'}_${hexColor || 0xfacc15}`;
    if (!cachedCardChars[key]) {
      cachedCardChars[key] = buildCartoon3DCharacter(charId, hexColor || 0xfacc15);
    }
    const model = cachedCardChars[key];
    if (model.parent) model.parent.remove(model);
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    return model;
  }

  function disposeActivePropsGroup() {
    if (!activePropsGroup) return;
    activePropsGroup.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry && obj.geometry !== sharedCoinGeo) obj.geometry.dispose();
        if (obj.material && obj.material !== sharedCoinMat) {
          if (Array.isArray(obj.material)) obj.material.forEach(m => m && m.dispose());
          else obj.material.dispose();
        }
      }
    });
    if (activePropsGroup.parent) activePropsGroup.parent.remove(activePropsGroup);
    activePropsGroup = null;
  }

  window.prewarmCard3DRenderer = function() {
    if (typeof THREE === 'undefined' || typeof buildCartoon3DCharacter !== 'function') return;
    const r = ensureCardRenderer();
    if (!r) return;
    if (r._lastW !== 235 || r._lastH !== 235) {
      r.setSize(235, 235, false);
      r.domElement.style.width = '100%';
      r.domElement.style.height = '100%';
      r._lastW = 235;
      r._lastH = 235;
    }
    if (!sharedCoinGeo) {
      sharedCoinGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.036, 10);
    }
    if (!sharedCoinMat) {
      sharedCoinMat = new THREE.MeshLambertMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.28
      });
    }
    // Biên dịch sẵn shader & cache tuần tự cả 4 nhân vật đang chơi để lần đầu vào ô Cơ Hội / Khí Vận mượt tức thì
    const warmScene = new THREE.Scene();
    const warmCam = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
    warmCam.position.set(0, 1.55, 4.75);
    warmCam.lookAt(0, 1.12, 0);
    warmScene.add(new THREE.AmbientLight(0xffffff, 0.82), new THREE.DirectionalLight(0xfffbeb, 0.85));
    const list = (state && state.players && state.players.length > 0)
      ? state.players
      : (typeof INITIAL_PLAYERS !== 'undefined' ? INITIAL_PLAYERS : [{ charId: 'vku', hex: 0xe11d48 }]);
    const firstP = list[0];
    warmScene.add(getCachedCardChar(firstP.charId, firstP.hex));
    warmScene.add(new THREE.Mesh(sharedCoinGeo, sharedCoinMat));
    r.render(warmScene, warmCam);

    // Cache tiếp 3 nhân vật còn lại cách nhau 180ms để không gây giật
    list.slice(1).forEach((pl, idx) => {
      setTimeout(() => {
        if (pl) getCachedCardChar(pl.charId, pl.hex);
      }, (idx + 1) * 180);
    });
  };

  let cardSequenceTimers = [];

  function clearCardSequenceTimers() {
    while (cardSequenceTimers.length > 0) {
      clearTimeout(cardSequenceTimers.pop());
    }
  }

  function scheduleCardTimer(fn, ms) {
    const id = setTimeout(fn, ms);
    cardSequenceTimers.push(id);
    return id;
  }

  function stopCard3DLoop() {
    window._pauseMainBoardForCard3D = false;
    clearCardSequenceTimers();
    if (cardAnimId) {
      cancelAnimationFrame(cardAnimId);
      cardAnimId = null;
    }
    if (aiAutoTimer) {
      clearTimeout(aiAutoTimer);
      aiAutoTimer = null;
    }
    if (aiCountdownInterval) {
      clearInterval(aiCountdownInterval);
      aiCountdownInterval = null;
    }
  }

  // Phân loại cảm xúc, câu thoại meme & nút bấm khớp với từng thẻ Cơ Hội / Khí Vận
  function analyzeCardMood(card) {
    const titleUp = (card.title || '').toUpperCase();

    if (card.isFreeJailCard || card.freeRentOnce) {
      return {
        mood: 'vip',
        tag: '🛡️ THẺ ĐẶC QUYỀN',
        bubble: card.isFreeJailCard ? 'Bùa hộ mệnh đây rồi! ✨' : 'Đi chơi miễn phí thôi! 😎',
        btnText: '🎟️ Cất Ngay Vào Túi!',
        btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950'
      };
    }

    if (card.extraTurn && typeof card.moneyDelta !== 'number') {
      return {
        mood: 'good',
        tag: '🎲 THÊM LƯỢT ĐỔ XÚC XẮC',
        bubble: 'Quên mất vừa đổ rồi, đổ thêm phát nữa! 🎲',
        btnText: '🎲 Đổ Thêm 1 Lần Xúc Xắc!',
        btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950'
      };
    }

    if (card.goToJail || card.skipTurns) {
      return {
        mood: 'jail',
        tag: card.goToJail ? '🚨 BÁO ĐỘNG HỌC LẠI' : '⏸️ MẤT LƯỢT',
        bubble: card.goToJail ? 'Ơ kìa sao lại Rớt môn?! 😭' : 'Thôi xong, nghỉ xả hơi vậy... 🤒',
        btnText: card.goToJail ? '🔒 Chấp Nhận Đi Học Lại' : '😮‍💨 Chấp Nhận Nghỉ Lượt',
        btnClass: 'bg-rose-600 hover:bg-rose-500 text-white'
      };
    }

    if (
      (typeof card.moneyDelta === 'number' && card.moneyDelta < 0) ||
      card.houseRepair ||
      card.payEachOther
    ) {
      let bubble = 'Á đau cái ví quá trời! 💸';
      if (titleUp.includes('LAB')) bubble = 'Lỡ tay làm hỏng đồ Lab rồi... 😅';
      else if (titleUp.includes('GPT')) bubble = 'Gia hạn GPT Pro đau ví ghê! 🤖';
      else if (titleUp.includes('ADOBE')) bubble = 'Toang! Adobe quét bản quyền! 💻';
      else if (titleUp.includes('LAPTOP')) bubble = 'Đừng sập nguồn trước deadline mà! 😱';
      else if (titleUp.includes('KHAO')) bubble = 'Bao cả lớp luôn, chơi tới bến! 🧋';
      else if (titleUp.includes('THI LẠI')) bubble = 'Tốn tiền thi lại môn nữa rồi! 📝';

      return {
        mood: 'bad',
        tag: '💸 CẢNH BÁO ĐAU VÍ',
        bubble,
        btnText: '😭 Ngậm Ngùi Nộp Tiền',
        btnClass: 'bg-rose-600 hover:bg-rose-500 text-white'
      };
    }

    if (
      (typeof card.moneyDelta === 'number' && card.moneyDelta > 0) ||
      card.collectFromEachOther
    ) {
      let bubble = 'Lụm lúa! Giàu to rồi! 🤑';
      if (titleUp.includes('HỌC BỔNG')) bubble = 'Học bổng về tay! Quá đỉnh! 🎓';
      else if (titleUp.includes('WEB DESIGN')) bubble = 'Best Web Design gọi tên tôi! 🏆';
      else if (titleUp.includes('SINH NHẬT')) bubble = 'Cảm ơn mọi người mừng tuổi nhé! 🎂';
      else if (titleUp.includes('TRỢ GIẢNG')) bubble = 'Lương trợ giảng ting ting! 💰';

      return {
        mood: 'good',
        tag: '🎉 VẬN MAY BÙNG NỔ',
        bubble,
        btnText: '🤑 Nhận Thưởng Ngay!',
        btnClass: 'bg-emerald-500 hover:bg-emerald-400 text-white'
      };
    }

    const isBack = typeof card.stepBack === 'number';
    return {
      mood: 'move',
      tag: isBack ? '⏪ LÙI BƯỚC' : '🚀 DI CHUYỂN NHANH',
      bubble: isBack ? 'Ối quên nộp bài, quay xe gấp! 🏃' : 'Lên đường thẳng tiến thôi! 🚀',
      btnText: isBack ? '↩️ Quay Xe Ngay' : '🚀 Di Chuyển Ngay',
      btnClass: 'bg-sky-500 hover:bg-sky-400 text-white'
    };
  }

  // Dựng sân khấu 3D cho chính nhân vật của người vừa rút thẻ cùng đạo cụ & diễn hoạt
  function mountCardCharacter3D(container, player, mood, isStepBack, isTrailerMode = false) {
    if (cardAnimId) {
      cancelAnimationFrame(cardAnimId);
      cardAnimId = null;
    }
    if (!container || typeof THREE === 'undefined' || typeof buildCartoon3DCharacter !== 'function') return;

    disposeActivePropsGroup();

    const w = 235;
    const h = 235;

    ensureCardRenderer();
    if (cardRenderer._lastW !== w || cardRenderer._lastH !== h) {
      cardRenderer.setSize(w, h, false);
      cardRenderer.domElement.style.width = '100%';
      cardRenderer.domElement.style.height = '100%';
      cardRenderer._lastW = w;
      cardRenderer._lastH = h;
    }
    container.innerHTML = '';
    container.appendChild(cardRenderer.domElement);

    cardScene = new THREE.Scene();
    cardCamera = new THREE.PerspectiveCamera(35, w / h, 0.1, 40);
    cardCamera.position.set(0, 1.55, 4.75);
    cardCamera.lookAt(0, 1.12, 0);

    const amb = new THREE.AmbientLight(0xffffff, 0.78);
    const key = new THREE.DirectionalLight(0xfffbeb, 0.85);
    key.position.set(3.5, 6, 5);
    const rim = new THREE.DirectionalLight(0x93c5fd, 0.40);
    rim.position.set(-4, 3, -3);
    cardScene.add(amb, key, rim);

    const charPivot = new THREE.Group();
    const charModel = getCachedCardChar(player.charId, player.hex || 0xfacc15);
    charPivot.add(charModel);
    cardScene.add(charPivot);

    const propsGroup = new THREE.Group();
    activePropsGroup = propsGroup;
    cardScene.add(propsGroup);
    const animatedProps = [];

    if (mood === 'good') {
      if (!sharedCoinGeo) {
        sharedCoinGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.036, 10);
      }
      if (!sharedCoinMat) {
        sharedCoinMat = new THREE.MeshLambertMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 0.28
        });
      }
      // Dùng chung 1 Geometry & Material nhẹ cho 11 đồng xu vàng 3D để render cực mượt
      const coinCount = isTrailerMode ? 10 : 12;
      for (let i = 0; i < coinCount; i++) {
        const coin = new THREE.Mesh(sharedCoinGeo, sharedCoinMat);
        const s = 0.85 + (i % 3) * 0.18;
        coin.scale.setScalar(s);
        propsGroup.add(coin);
        animatedProps.push({
          mesh: coin,
          x: (Math.random() - 0.5) * 2.5,
          z: (Math.random() - 0.5) * 1.7,
          phase: (i / coinCount) + Math.random() * 0.08,
          speed: 0.52 + (i % 4) * 0.10,
          spinX: 3.2 + (i % 3) * 1.1,
          spinY: 2.4 + (i % 4) * 0.8,
          spinZ: 1.8 + (i % 3) * 0.7
        });
      }
    } else if (mood === 'bad') {
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });
      const cloud = new THREE.Group();
      [[-0.32, 0, 0, 0.28], [0, 0.12, 0, 0.36], [0.34, 0, 0, 0.26]].forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), cloudMat);
        puff.position.set(x, y, z);
        cloud.add(puff);
      });
      cloud.position.set(0, 2.65, 0);
      propsGroup.add(cloud);

      const dropMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2 });
      for (let i = 0; i < 6; i++) {
        const drop = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), dropMat);
        drop.rotation.x = Math.PI;
        propsGroup.add(drop);
        animatedProps.push({ mesh: drop, x: -0.35 + i * 0.14, phase: i * 0.55 });
      }
    } else if (mood === 'jail') {
      // Bàn học gỗ mini + sách mở + bảng xanh "HỌC LẠI!" rơi xuống trước mặt nhân vật khi rút thẻ rớt môn
      const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0xd49a5a, roughness: 0.48 });
      const deskFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
      const bookWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
      const bookRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
      const boardGreenMat = new THREE.MeshStandardMaterial({ color: 0x144a32, roughness: 0.7 });

      const studyProp = new THREE.Group();
      // Bàn học gỗ phía trước nhân vật
      const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.09, 0.55), deskWoodMat);
      dTop.position.set(0, 0.92, 0.78);
      studyProp.add(dTop);
      [-0.66, 0.66].forEach(lx => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), deskFrameMat);
        leg.position.set(lx, 0.46, 0.78);
        studyProp.add(leg);
      });
      // Quyển sách mở & chồng sách giáo trình trên bàn
      const openBookCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.36), bookRedMat);
      openBookCover.position.set(-0.18, 0.98, 0.78);
      const openBookPages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.32), bookWhiteMat);
      openBookPages.position.set(-0.18, 1.00, 0.78);
      const tallStack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), bookRedMat);
      tallStack.position.set(0.44, 1.05, 0.76);
      studyProp.add(openBookCover, openBookPages, tallStack);

      // Bảng xanh nhỏ phía sau lưng nhân vật
      const miniBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 0.08), deskWoodMat);
      miniBoardFrame.position.set(0, 1.75, -0.78);
      const miniBoardFace = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.90, 0.09), boardGreenMat);
      miniBoardFace.position.set(0, 1.75, -0.76);
      studyProp.add(miniBoardFrame, miniBoardFace);

      studyProp.position.y = 2.6;
      propsGroup.add(studyProp);
      animatedProps.push({ cage: studyProp });
    } else if (mood === 'vip') {
      const haloMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35 });
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.045, 12, 36), haloMat);
      ring1.position.y = 1.15;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 12, 36), haloMat);
      ring2.position.y = 1.15;
      propsGroup.add(ring1, ring2);
      animatedProps.push({ ring1, ring2 });
    } else if (mood === 'move') {
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
      const speedRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.02, 28), ringMat);
      speedRing.rotation.x = -Math.PI / 2;
      speedRing.position.y = 0.08;
      propsGroup.add(speedRing);
      animatedProps.push({ speedRing });
    }

    const startTime = performance.now();

    function renderCardLoop(now) {
      if (!container || !container.isConnected || container.closest('.hidden')) {
        if (cardAnimId) {
          cancelAnimationFrame(cardAnimId);
          cardAnimId = null;
        }
        return;
      }
      cardAnimId = requestAnimationFrame(renderCardLoop);
      const t = (now - startTime) * 0.001;

      if (mood === 'good') {
        // Nhân vật nhảy ăn mừng hứng mưa tiền
        charPivot.position.y = Math.abs(Math.sin(t * 5.8)) * 0.42;
        charPivot.rotation.y = Math.sin(t * 3.0) * 0.55;

        // Đồng xu rơi từ trên cao xuống liên tục kèm xoay lật 3D
        animatedProps.forEach((p) => {
          const progress = (t * p.speed + p.phase) % 1;
          const curY = 3.15 - progress * 3.35;
          const swayX = Math.sin(t * 3.2 + p.phase * 10) * 0.08;
          p.mesh.position.set(p.x + swayX, curY, p.z);
          p.mesh.rotation.set(t * p.spinX, t * p.spinY, t * p.spinZ);
        });
      } else if (mood === 'bad') {
        charPivot.rotation.x = 0.24;
        charPivot.rotation.z = Math.sin(t * 16) * 0.045;
        charPivot.rotation.y = Math.sin(t * 1.4) * 0.18;
        animatedProps.forEach((p) => {
          const fall = ((t * 2.2 + p.phase) % 1);
          p.mesh.position.set(p.x, 2.45 - fall * 2.2, 0.35);
        });
      } else if (mood === 'jail') {
        const dropT = Math.min(1, t / 0.45);
        const easeDrop = 1 - Math.pow(1 - dropT, 3);
        if (animatedProps[0] && animatedProps[0].cage) {
          animatedProps[0].cage.position.y = 2.6 * (1 - easeDrop);
        }
        charPivot.rotation.y = Math.sin(t * 3.5) * 0.35;
      } else if (mood === 'vip') {
        charPivot.position.y = 0.22 + Math.sin(t * 3.2) * 0.14;
        charPivot.rotation.y = t * 1.1;
        if (animatedProps[0]) {
          animatedProps[0].ring1.rotation.set(t * 1.4, t * 1.1, 0);
          animatedProps[0].ring2.rotation.set(-t * 1.1, t * 1.6, 0.6);
        }
      } else {
        charPivot.position.y = Math.abs(Math.sin(t * 9.5)) * 0.25;
        charPivot.rotation.x = isStepBack ? -0.18 : 0.22;
        charPivot.rotation.y = (isStepBack ? -0.45 : 0.45) + Math.sin(t * 4) * 0.15;
        if (animatedProps[0] && animatedProps[0].speedRing) {
          const s = 1 + ((t * 1.8) % 0.65);
          animatedProps[0].speedRing.scale.set(s, s, 1);
          animatedProps[0].speedRing.material.opacity = Math.max(0, 0.75 - ((t * 1.8) % 0.65));
        }
      }

      cardRenderer.render(cardScene, cardCamera);
    }

    cardRenderer.render(cardScene, cardCamera);
    cardAnimId = requestAnimationFrame(renderCardLoop);
  }

  function attachRealCardInteraction(cardEl) {
    if (!cardEl) return;
    // Bấm vào lá bài sau khi đã lật để lật qua lại xem mặt sau / mặt trước
    cardEl.addEventListener('click', () => {
      if (!cardEl.classList.contains('is-revealed')) return;
      cardEl.classList.remove('is-tilting');
      cardEl.classList.toggle('is-flipped-back');
      if (typeof sfxCard === 'function') sfxCard();
    });
    // Nghiêng nhẹ theo con trỏ chuột (GPU transform thuần, 60fps mượt mà)
    cardEl.addEventListener('pointermove', (ev) => {
      if (!cardEl.classList.contains('is-revealed')) return;
      const rect = cardEl.getBoundingClientRect();
      const nx = (ev.clientX - rect.left) / rect.width - 0.5;
      const ny = (ev.clientY - rect.top) / rect.height - 0.5;
      cardEl.classList.add('is-tilting');
      cardEl.style.setProperty('--tilt-x', `${(-ny * 10).toFixed(2)}deg`);
      cardEl.style.setProperty('--tilt-y', `${(nx * 12).toFixed(2)}deg`);
    });
    cardEl.addEventListener('pointerleave', () => {
      cardEl.classList.remove('is-tilting');
      cardEl.style.removeProperty('--tilt-x');
      cardEl.style.removeProperty('--tilt-y');
    });
  }

  function buildRealPhysicalCardHTML(player, card, deckType, elemId, showBalance = true) {
    const isChance = deckType === 'chance';
    const isOtherPlayer = Boolean(player.isAI);
    const frontSrc = card.img || (isChance ? 'Img/cards/chance_1.jpg' : 'Img/cards/chest_1.jpg');
    const backSrc = card.backImg || (isChance ? 'Img/cards/chance_back.jpg' : 'Img/cards/chest_back.jpg');
    const deckLabel = isChance ? 'THẺ CƠ HỘI' : 'THẺ KHÍ VẬN';

    return `
      <div class="vku-real-card-wrap">
        <div class="vku-real-card-topbar">
          <div class="vku-real-card-player-pill" style="background: ${player.color};">
            <span>${isOtherPlayer ? '🤖' : '👤'}</span>
            <span>${player.name} rút ${deckLabel}</span>
          </div>
          ${showBalance ? `
            <div class="vku-real-card-balance-pill">
              <span class="text-emerald-600">💵</span>
              <span>${formatMoney(player.money)}</span>
            </div>
          ` : ''}
        </div>

        <div class="vku-real-card-stage">
          <div id="${elemId}" class="vku-real-card-3d is-entering">
            <div class="vku-real-card-face vku-real-card-front">
              <img src="${frontSrc}" alt="${card.title}" />
              <div class="vku-real-card-gloss"></div>
            </div>
            <div class="vku-real-card-face vku-real-card-back">
              <img src="${backSrc}" alt="Mặt sau ${deckLabel}" />
              <div class="vku-real-card-gloss"></div>
            </div>
          </div>
        </div>

        <div class="vku-real-card-flip-hint">
          <span>🔄</span>
          <span>Chạm vào thẻ để lật xem mặt sau</span>
        </div>
      </div>
    `;
  }

  function launchCardFrom3DPose(cardEl, wrapEl, originPose) {
    if (!cardEl) return;
    if (originPose && typeof originPose.screenX === 'number') {
      // Đo đúng tâm đích của lá bài trên màn hình (trước khi dịch chuyển) để khởi hành chính xác từ đúng pixel lá 3D!
      cardEl.classList.remove('is-entering');
      const targetRect = cardEl.getBoundingClientRect();
      const targetCx = targetRect.left + targetRect.width * 0.5;
      const targetCy = targetRect.top + targetRect.height * 0.5;
      const dx = originPose.screenX - targetCx;
      const dy = originPose.screenY - targetCy;

      cardEl.style.setProperty('--from-x', `${dx.toFixed(1)}px`);
      cardEl.style.setProperty('--from-y', `${dy.toFixed(1)}px`);
      cardEl.style.setProperty('--from-scale', `${(originPose.scale || 0.42).toFixed(3)}`);
      cardEl.style.setProperty('--from-rot', `${(originPose.rotDeg || 0).toFixed(1)}deg`);
      cardEl.style.setProperty('--from-rx', '36deg');
      cardEl.classList.add('is-entering');
      // Ép trình duyệt chốt đúng frame khởi điểm tại vị trí lá 3D trước khi bay ra giữa màn hình & lật 180°
      void cardEl.offsetWidth;
    }
    requestAnimationFrame(() => {
      cardEl.classList.remove('is-entering');
      if (wrapEl) wrapEl.classList.remove('is-flying-in');
    });
  }

  // [KHÔNG ĐƯỢC XÓA] Bay lá bài lật úp từ giữa màn hình về đúng mép đáy cọc bài 3D trên bàn cờ
  function animateCardFlyBackToDeck(cardEl, wrapEl, deckType, onArrived) {
    if (!cardEl) {
      if (typeof onArrived === 'function') onArrived();
      return;
    }
    const destPose = (typeof window.getDeckBottomScreenPose === 'function')
      ? window.getDeckBottomScreenPose(deckType)
      : null;

    cardEl.classList.remove('is-tilting', 'is-flipped-back');
    const curRect = cardEl.getBoundingClientRect();
    const curCx = curRect.left + curRect.width * 0.5;
    const curCy = curRect.top + curRect.height * 0.5;
    const dx = destPose ? (destPose.screenX - curCx) : 0;
    const dy = destPose ? (destPose.screenY - curCy) : 90;

    cardEl.style.setProperty('--to-x', `${dx.toFixed(1)}px`);
    cardEl.style.setProperty('--to-y', `${dy.toFixed(1)}px`);
    cardEl.style.setProperty('--to-scale', `${(destPose ? destPose.scale : 0.36).toFixed(3)}`);
    cardEl.style.setProperty('--to-rot', `${(destPose ? destPose.rotDeg : -8).toFixed(1)}deg`);

    if (wrapEl) wrapEl.classList.add('is-flying-in');
    if (typeof sfxCard === 'function') sfxCard();
    void cardEl.offsetWidth;
    cardEl.classList.add('is-returning');

    if (typeof onArrived === 'function') {
      scheduleCardTimer(onArrived, 415);
    }
  }

  // [KHÔNG ĐƯỢC XÓA] Bộ điều khiển diễn hoạt 3D ngay trên cọc bài bàn cờ (mode: 'draw' | 'prelift' | 'return')
  let _activeBoardFanDraw = null;

  window.tick3DBoardCardFan = function(now) {
    if (!_activeBoardFanDraw) return;
    const f = _activeBoardFanDraw;
    if (!f.started) {
      f.started = true;
      f.startTime = now;
      if (f.mode === 'draw' && typeof sfxCard === 'function') sfxCard();
    }
    const t = Math.min(1, (now - f.startTime) / f.duration);

    if (f.mode === 'prelift') {
      if (typeof window.update3DBoardDeckPreLift === 'function') {
        window.update3DBoardDeckPreLift(f.deckType, t);
      }
      if (t >= 1) {
        _activeBoardFanDraw = null;
      }
      return;
    }

    if (f.mode === 'return') {
      if (typeof window.update3DBoardCardReturnBottom === 'function') {
        window.update3DBoardCardReturnBottom(f.deckType, t);
      }
      if (t >= 1) {
        const onDone = f.onDone;
        _activeBoardFanDraw = null;
        if (typeof window.hide3DBoardCardFan === 'function') {
          window.hide3DBoardCardFan();
        }
        if (typeof onDone === 'function') onDone();
      }
      return;
    }

    if (!f.pullSfxPlayed && t >= 0.48) {
      f.pullSfxPlayed = true;
      if (typeof sfxCard === 'function') sfxCard();
    }
    if (typeof window.update3DBoardCardFan === 'function') {
      window.update3DBoardCardFan(f.deckType, t, f.pickIdx);
    }
    if (t >= 1) {
      const originPose = (typeof window.getPulled3DCardScreenPose === 'function')
        ? window.getPulled3DCardScreenPose(f.deckType, f.pickIdx)
        : null;
      const onReveal = f.onReveal;
      _activeBoardFanDraw = null;
      if (typeof window.hide3DBoardCardFan === 'function') {
        window.hide3DBoardCardFan();
      }
      if (typeof onReveal === 'function') onReveal(originPose);
    }
  };

  function play3DBoardCardFanDraw(deckType, onReveal) {
    if (typeof window.update3DBoardCardFan !== 'function') {
      if (typeof onReveal === 'function') onReveal(null);
      return;
    }
    _activeBoardFanDraw = {
      mode: 'draw',
      deckType,
      pickIdx: 1 + Math.floor(Math.random() * 3),
      started: false,
      startTime: 0,
      duration: state.fastMode ? 580 : 1050,
      pullSfxPlayed: false,
      onReveal
    };
  }

  function play3DBoardDeckPreLift(deckType) {
    if (typeof window.update3DBoardDeckPreLift !== 'function') return;
    _activeBoardFanDraw = {
      mode: 'prelift',
      deckType,
      started: false,
      startTime: 0,
      duration: 390
    };
  }

  function play3DBoardCardReturnBottom(deckType, onDone) {
    if (typeof window.update3DBoardCardReturnBottom !== 'function') {
      if (typeof onDone === 'function') onDone();
      return;
    }
    _activeBoardFanDraw = {
      mode: 'return',
      deckType,
      started: false,
      startTime: 0,
      duration: state.fastMode ? 320 : 540,
      onDone
    };
  }

  // [KHÔNG ĐƯỢC XÓA] Ghi đè openCardModal: Bàn giao liền mạch từ lá 3D vừa rút -> lật 180° -> khi đóng lật úp bay về chui xuống DƯỚI CÙNG bộ bài!
  openCardModal = function(player, card, activeDeck, deckType, originPose = null) {
    stopCard3DLoop();
    state.modalOpen = true;
    updateHUD();
    if (typeof sfxCard === 'function') sfxCard();

    const modal = document.getElementById('action-modal');
    const info = analyzeCardMood(card);
    const isOtherPlayer = Boolean(player.isAI);

    modal.classList.add('real-card-mode');
    document.getElementById('modal-desc').textContent = '';
    document.getElementById('modal-stats').innerHTML = buildRealPhysicalCardHTML(
      player,
      card,
      deckType,
      'active-real-vku-card',
      true
    );

    const wrapEl = document.querySelector('#modal-stats .vku-real-card-wrap');
    if (wrapEl) wrapEl.classList.add('is-flying-in');

    const actions = document.getElementById('modal-actions');
    actions.innerHTML = '';
    actions.classList.add('is-waiting-pick');

    let resolved = false;
    function confirmAndRun() {
      if (resolved) return;
      resolved = true;
      stopCard3DLoop();
      actions.classList.add('is-waiting-pick');

      const activeCardEl = document.getElementById('active-real-vku-card');
      // 1. Nhấc sẵn cọc bài 3D mở khe đáy + lật úp lá bài bay thẳng về đúng mép trước cọc bài (z=+2.85)
      play3DBoardDeckPreLift(deckType);
      animateCardFlyBackToDeck(activeCardEl, wrapEl, deckType, () => {
        actions.classList.remove('is-waiting-pick');
        modal.classList.remove('real-card-mode');
        modal.classList.add('hidden');
        state.modalOpen = false;
        // 2. Lá bài 3D trượt ngang chui gọn xuống DƯỚI CÙNG cọc bài rồi cọc bài hạ xuống đè lên -> thực thi hiệu ứng thẻ
        play3DBoardCardReturnBottom(deckType, () => {
          executeCardEffect(player, card, activeDeck);
        });
      });
    }

    const okBtn = document.createElement('button');
    okBtn.className = `w-full max-w-[420px] py-3 px-5 rounded-2xl font-black text-sm shadow-2xl border-2 border-white/80 cursor-pointer transition active:scale-95 ${info.btnClass}`;

    if (isOtherPlayer) {
      const waitMs = state.fastMode ? 1500 : 2500;
      let secsLeft = Math.ceil(waitMs / 1000);
      okBtn.textContent = `🤖 ${player.name} đang thực hiện (${secsLeft}s) • Nhấn để qua nhanh`;
      okBtn.addEventListener('click', confirmAndRun);

      aiCountdownInterval = setInterval(() => {
        secsLeft = Math.max(1, secsLeft - 1);
        if (!resolved) {
          okBtn.textContent = `🤖 ${player.name} đang thực hiện (${secsLeft}s) • Nhấn để qua nhanh`;
        }
      }, 1000);

      aiAutoTimer = setTimeout(confirmAndRun, waitMs);
    } else {
      okBtn.textContent = info.btnText;
      okBtn.addEventListener('click', confirmAndRun);
    }

    actions.appendChild(okBtn);
    modal.classList.remove('hidden');

    const cardEl = document.getElementById('active-real-vku-card');
    if (cardEl) {
      cardEl.classList.add('is-revealed');
      attachRealCardInteraction(cardEl);
      launchCardFrom3DPose(cardEl, wrapEl, originPose);
      scheduleCardTimer(() => {
        actions.classList.remove('is-waiting-pick');
      }, 360);
    }
  };

  // [KHÔNG ĐƯỢC XÓA] Hiển thị lá bài bay liền mạch từ lá 3D vừa rút trong Trailer ra giữa màn hình & lật 180°
  window.showTrailerCardShowcase = function(player, card, deckType, originPose = null) {
    const popup = document.getElementById('trailer-card-popup');
    if (!popup || !player || !card) return;

    stopCard3DLoop();
    popup.innerHTML = buildRealPhysicalCardHTML(
      player,
      card,
      deckType,
      'trailer-real-vku-card',
      false
    );

    const wrapEl = popup.querySelector('.vku-real-card-wrap');
    if (wrapEl) wrapEl.classList.add('is-flying-in');
    const hintEl = popup.querySelector('.vku-real-card-flip-hint');
    if (hintEl) hintEl.style.display = 'none';

    popup.classList.remove('hidden');
    popup.classList.add('visible');

    const cardEl = document.getElementById('trailer-real-vku-card');
    if (cardEl) {
      launchCardFrom3DPose(cardEl, wrapEl, originPose);
    }
  };

  // [KHÔNG ĐƯỢC XÓA] Cho lá bài trong Trailer lật úp bay về mép đáy cọc bài 3D trước khi chui xuống dưới cùng
  window.returnTrailerCardToDeck = function(deckType) {
    const popup = document.getElementById('trailer-card-popup');
    if (!popup || popup.classList.contains('hidden')) return;
    const cardEl = document.getElementById('trailer-real-vku-card');
    const wrapEl = popup.querySelector('.vku-real-card-wrap');
    animateCardFlyBackToDeck(cardEl, wrapEl, deckType, null);
  };

  window.hideTrailerCardShowcase = function() {
    stopCard3DLoop();
    const popup = document.getElementById('trailer-card-popup');
    if (!popup) return;
    popup.classList.remove('visible');
    popup.classList.add('hidden');
    popup.innerHTML = '';
  };

  // Ghi đè drawAndExecuteCard: Xìa 5 lá 3D ngay tại ô Cơ Hội / Khí Vận trên bàn cờ -> Rút 1 lá -> Bay liền mạch ra giữa màn hình & lật 180°!
  drawAndExecuteCard = function(player, deckType) {
    const deck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
    if (deck.length === 0) {
      if (deckType === 'chance') state.chanceDeck = shuffleArray(INITIAL_CHANCE_CARDS);
      else state.chestDeck = shuffleArray(INITIAL_CHEST_CARDS);
    }
    const activeDeck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
    const card = activeDeck.shift();

    state.modalOpen = true;
    updateHUD();

    play3DBoardCardFanDraw(deckType, (originPose) => {
      openCardModal(player, card, activeDeck, deckType, originPose);
    });
  };
})();

/********************************************************************
 * 17. HIỆU ỨNG TIỀN BAY NỔI (+$200 / -$150) TRÊN HUD & NHÂN VẬT 3D
 ********************************************************************/
(function initFloatingMoneyDeltaFX() {
  const recentSpawnsByPlayer = {};

  function ensureMoneyFXStyles() {
    if (document.getElementById('vku-money-fx-styles')) return;
    const style = document.createElement('style');
    style.id = 'vku-money-fx-styles';
    style.textContent = `
      .vku-money-float {
        position: fixed;
        z-index: 60;
        pointer-events: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 12px;
        border-radius: 9999px;
        font-family: 'Inter', sans-serif;
        font-weight: 900;
        font-size: 0.92rem;
        letter-spacing: 0.02em;
        white-space: nowrap;
        border: 2px solid #ffffff;
        will-change: transform, opacity;
      }
      .vku-money-float.is-gain {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        color: #ffffff;
        box-shadow: 0 8px 22px rgba(16, 185, 129, 0.55), 0 0 0 2px rgba(250, 204, 21, 0.5);
      }
      .vku-money-float.is-loss {
        background: linear-gradient(135deg, #f43f5e 0%, #be123c 100%);
        color: #ffffff;
        box-shadow: 0 8px 22px rgba(225, 29, 72, 0.52);
      }
      @keyframes vkuFloatUp {
        0%   { opacity: 0; transform: translate3d(0, 12px, 0) scale(0.62); }
        18%  { opacity: 1; transform: translate3d(0, -10px, 0) scale(1.12); }
        34%  { opacity: 1; transform: translate3d(0, -18px, 0) scale(1.0); }
        78%  { opacity: 1; transform: translate3d(0, -46px, 0) scale(1.0); }
        100% { opacity: 0; transform: translate3d(0, -68px, 0) scale(0.92); }
      }
      @keyframes vkuFloatDown {
        0%   { opacity: 0; transform: translate3d(0, -10px, 0) scale(0.62); }
        18%  { opacity: 1; transform: translate3d(0, 10px, 0) scale(1.12); }
        34%  { opacity: 1; transform: translate3d(0, 18px, 0) scale(1.0); }
        78%  { opacity: 1; transform: translate3d(0, 44px, 0) scale(1.0); }
        100% { opacity: 0; transform: translate3d(0, 64px, 0) scale(0.92); }
      }
      @keyframes vkuMoneyPillGain {
        0%   { transform: scale(1); background: #ffffff; }
        35%  { transform: scale(1.14); background: #d1fae5; box-shadow: 0 0 14px rgba(16, 185, 129, 0.75); }
        100% { transform: scale(1); background: #ffffff; }
      }
      @keyframes vkuMoneyPillLoss {
        0%, 100% { transform: translateX(0); background: #ffffff; }
        20%  { transform: translateX(-4px); background: #ffe4e6; }
        45%  { transform: translateX(4px); background: #ffe4e6; }
        70%  { transform: translateX(-2px); background: #fff1f2; }
      }
      .money-pill-gain-fx { animation: vkuMoneyPillGain 0.55s ease-out; }
      .money-pill-loss-fx { animation: vkuMoneyPillLoss 0.48s ease-out; }
    `;
    document.head.appendChild(style);
  }

  // Tạo nhãn tiền 3D bay lên ngay trên đầu quân cờ 3D trên bàn cờ
  function spawn3DTokenMoneySprite(playerIdx, delta) {
    if (typeof THREE === 'undefined' || typeof boardGroup === 'undefined' || !boardGroup) return;
    if (typeof tokenGroups === 'undefined' || !tokenGroups[playerIdx] || !tokenGroups[playerIdx].visible) return;

    const isGain = delta > 0;
    const labelText = (isGain ? '+' : '-') + formatMoney(Math.abs(delta));
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 96);

    ctx.fillStyle = isGain ? '#059669' : '#e11d48';
    ctx.strokeStyle = isGain ? '#fde047' : '#ffffff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 68, 34);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 128, 50);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 1 });
    const sprite = new THREE.Sprite(mat);

    const tok = tokenGroups[playerIdx];
    const startX = tok.position.x;
    const startY = tok.position.y + 2.35;
    const startZ = tok.position.z;
    sprite.position.set(startX, startY, startZ);
    sprite.scale.set(2.5, 0.94, 1);
    sprite.renderOrder = 998;
    boardGroup.add(sprite);

    const t0 = performance.now();
    const dur = 1250;
    function stepSprite(now) {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      sprite.position.set(startX, startY + ease * 1.95, startZ);
      mat.opacity = p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
      if (p < 1) {
        requestAnimationFrame(stepSprite);
      } else {
        boardGroup.remove(sprite);
        tex.dispose();
        mat.dispose();
      }
    }
    requestAnimationFrame(stepSprite);
  }

  window.spawnFloatingMoneyDelta = function(playerIdx, delta) {
    if (!delta || document.body.classList.contains('trailer-mode-active')) return;
    ensureMoneyFXStyles();

    const card = document.getElementById(`player-card-${playerIdx}`);
    const isGain = delta > 0;

    // 1. Nháy màu / rung nhẹ thanh tiền trong thẻ người chơi
    if (card) {
      const pill = card.querySelector('.money-pill');
      if (pill) {
        pill.classList.remove('money-pill-gain-fx', 'money-pill-loss-fx');
        void pill.offsetWidth;
        pill.classList.add(isGain ? 'money-pill-gain-fx' : 'money-pill-loss-fx');
      }

      // Chống chồng lấn khi 1 người chơi nhận/trừ nhiều khoản sát nhau
      const now = performance.now();
      const slotInfo = recentSpawnsByPlayer[playerIdx] || { time: 0, count: 0 };
      if (now - slotInfo.time < 750) {
        slotInfo.count = (slotInfo.count + 1) % 3;
      } else {
        slotInfo.count = 0;
      }
      slotInfo.time = now;
      recentSpawnsByPlayer[playerIdx] = slotInfo;

      const rect = card.getBoundingClientRect();
      const isTopCard = (playerIdx === 0 || playerIdx === 1);
      const isRightCard = (playerIdx === 1 || playerIdx === 3);

      const badge = document.createElement('div');
      badge.className = `vku-money-float ${isGain ? 'is-gain' : 'is-loss'}`;
      badge.innerHTML = `<span>${isGain ? '💰' : '💸'}</span><span>${isGain ? '+' : '-'}${formatMoney(Math.abs(delta))}</span>`;

      const stackOffsetY = slotInfo.count * 26;
      const topPos = isTopCard
        ? (rect.bottom + 6 + stackOffsetY)
        : (rect.top - 38 - stackOffsetY);
      badge.style.top = `${Math.max(10, Math.min(window.innerHeight - 48, topPos))}px`;

      if (isRightCard) {
        badge.style.right = `${Math.max(12, window.innerWidth - rect.right + 4)}px`;
      } else {
        badge.style.left = `${Math.max(12, rect.left + 4)}px`;
      }

      badge.style.animation = `${isTopCard ? 'vkuFloatDown' : 'vkuFloatUp'} 1.45s cubic-bezier(0.22, 1, 0.36, 1) forwards`;
      document.body.appendChild(badge);

      setTimeout(() => {
        badge.remove();
      }, 1500);
    }

    // 2. Hiệu ứng nhãn tiền 3D bay lên ngay trên đầu nhân vật trên bàn cờ
    spawn3DTokenMoneySprite(playerIdx, delta);
  };
})();

/********************************************************************
 * 18. HIỆU ỨNG PHÁO HOA & CONFETTI ĂN MỪNG CHIẾN THẮNG CHUNG CUỘC
 ********************************************************************/
(function initVictoryFireworksFX() {
  let canvas = null;
  let ctx = null;
  let animId = null;
  let launchTimer = null;
  let rockets = [];
  let sparks = [];
  let confetti = [];
  let isRunning = false;

  const FESTIVE_COLORS = [
    '#ef4444', // Đỏ VKU
    '#facc15', // Vàng VKU
    '#2563eb', // Xanh VKU
    '#10b981', // Xanh ngọc
    '#f472b6', // Hồng neon
    '#38bdf8', // Xanh trời
    '#fb923c', // Cam rực rỡ
    '#ffffff'  // Trắng sáng
  ];

  function playVictoryFanfareSFX() {
    if (typeof playTone !== 'function' || (typeof state !== 'undefined' && !state.soundEnabled)) return;
    // Hợp âm kèn chiến thắng C-Major rộn ràng
    const notes = [
      [523.25, 'triangle', 0.14, 0.15, 0.00], // C5
      [659.25, 'triangle', 0.14, 0.15, 0.11], // E5
      [783.99, 'triangle', 0.16, 0.16, 0.22], // G5
      [1046.5, 'triangle', 0.42, 0.18, 0.35], // C6
      [783.99, 'sine',     0.14, 0.12, 0.56], // G5
      [1046.5, 'triangle', 0.55, 0.19, 0.68], // C6 chốt
      [1318.5, 'sine',     0.45, 0.12, 0.72]  // E6 lung linh
    ];
    notes.forEach(([f, type, dur, vol, delay]) => playTone(f, type, dur, vol, delay));
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnConfettiBatch(count = 115) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < count; i++) {
      confetti.push({
        x: Math.random() * w,
        y: -20 - Math.random() * h * 0.75,
        w: 7 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        color: FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)],
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.6 + Math.random() * 2.4,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.16,
        spin: Math.random() * Math.PI * 2,
        spinSpeed: 0.08 + Math.random() * 0.12,
        swayPhase: Math.random() * Math.PI * 2
      });
    }
  }

  function launchRocket(forceX = null) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Bắn từ hai bên rìa & phần trên để pháo hoa nở rực quanh bảng xếp hạng
    const startX = forceX !== null ? forceX : (w * (0.10 + Math.random() * 0.80));
    const targetY = h * (0.10 + Math.random() * 0.34);
    const color = FESTIVE_COLORS[Math.floor(Math.random() * (FESTIVE_COLORS.length - 1))];
    rockets.push({
      x: startX,
      y: h + 10,
      vx: (Math.random() - 0.5) * 1.8,
      vy: -(9.5 + Math.random() * 4.2),
      targetY,
      color,
      trail: []
    });
  }

  function explodeFirework(x, y, baseColor) {
    const secondaryColor = FESTIVE_COLORS[Math.floor(Math.random() * FESTIVE_COLORS.length)];
    const outerCount = 42;
    for (let i = 0; i < outerCount; i++) {
      const ang = (i / outerCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = 2.6 + Math.random() * 4.4;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 4 === 0 ? '#ffffff' : baseColor,
        radius: 2.2 + Math.random() * 1.8,
        alpha: 1,
        decay: 0.013 + Math.random() * 0.011,
        twinkle: Math.random() * Math.PI * 2
      });
    }
    // Vòng tia nhỏ bên trong phối màu tương phản
    const innerCount = 18;
    for (let i = 0; i < innerCount; i++) {
      const ang = (i / innerCount) * Math.PI * 2;
      const spd = 1.2 + Math.random() * 1.6;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: secondaryColor,
        radius: 1.8 + Math.random() * 1.2,
        alpha: 1,
        decay: 0.018 + Math.random() * 0.01,
        twinkle: Math.random() * Math.PI * 2
      });
    }
  }

  function tick() {
    if (!isRunning || !ctx || !canvas) return;
    const modal = document.getElementById('action-modal');
    if (!modal || modal.classList.contains('hidden')) {
      window.stopVictoryCelebration();
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // 1. Vẽ & cập nhật tên lửa pháo hoa đang bay lên
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.12;

      // Vẽ đuôi sáng
      for (let ti = 0; ti < r.trail.length; ti++) {
        const pt = r.trail[ti];
        const frac = (ti + 1) / r.trail.length;
        ctx.fillStyle = `rgba(254, 240, 138, ${frac * 0.85})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.5 + frac * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (r.y <= r.targetY || r.vy >= -1.2) {
        explodeFirework(r.x, r.y, r.color);
        rockets.splice(i, 1);
      }
    }

    // 2. Vẽ & cập nhật các tia pháo hoa bung nở lấp lánh
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.968;
      s.vy = s.vy * 0.968 + 0.075;
      s.alpha -= s.decay;
      s.twinkle += 0.35;

      if (s.alpha <= 0.02) {
        sparks.splice(i, 1);
        continue;
      }
      const shimmer = 0.72 + 0.28 * Math.sin(s.twinkle);
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.alpha * shimmer);
      ctx.fillStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Vẽ & cập nhật giấy Confetti bay lượn 3D
    for (let i = 0; i < confetti.length; i++) {
      const cf = confetti[i];
      cf.swayPhase += 0.045;
      cf.x += cf.vx + Math.sin(cf.swayPhase) * 0.95;
      cf.y += cf.vy;
      cf.rot += cf.rotSpeed;
      cf.spin += cf.spinSpeed;

      if (cf.y > h + 24) {
        cf.y = -18;
        cf.x = Math.random() * w;
      }

      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.scale(1, Math.max(0.18, Math.abs(Math.cos(cf.spin))));
      ctx.fillStyle = cf.color;
      ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
      ctx.restore();
    }

    animId = requestAnimationFrame(tick);
  }

  window.startVictoryCelebration = function() {
    window.stopVictoryCelebration();
    isRunning = true;
    rockets = [];
    sparks = [];
    confetti = [];

    canvas = document.createElement('canvas');
    canvas.id = 'victory-fireworks-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;z-index:55;pointer-events:none;';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    playVictoryFanfareSFX();
    spawnConfettiBatch(115);

    // Bắn loạt 3 quả pháo hoa mở màn ở 2 bên & trên đỉnh
    const w = window.innerWidth;
    launchRocket(w * 0.20);
    setTimeout(() => isRunning && launchRocket(w * 0.80), 220);
    setTimeout(() => isRunning && launchRocket(w * 0.50), 460);

    // Tiếp tục bắn pháo hoa định kỳ trong lúc đang xem bảng xếp hạng chiến thắng
    launchTimer = setInterval(() => {
      if (!isRunning) return;
      launchRocket();
      if (Math.random() > 0.45) {
        setTimeout(() => isRunning && launchRocket(), 240);
      }
    }, 950);

    animId = requestAnimationFrame(tick);
  };

  window.stopVictoryCelebration = function() {
    isRunning = false;
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (launchTimer) {
      clearInterval(launchTimer);
      launchTimer = null;
    }
    window.removeEventListener('resize', resizeCanvas);
    if (canvas && canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
    canvas = null;
    ctx = null;
    rockets = [];
    sparks = [];
    confetti = [];
  };
})();

/********************************************************************
 * 19. HIỆU ỨNG ĐẶC BIỆT KHI ĐI VÀO Ô RỚT MÔN (#30) & ĐI HỌC LẠI (#10)
 *     - Âm thanh cảnh báo Rớt Môn + Tiếng đóng dấu đỏ "F"
 *     - Sóng đỏ + Mưa điểm F / 0Đ / Sách vở văng 3D trên bàn cờ
 *     - Hộp thoại Sân Khấu 3D nhân vật bị rớt môn (đóng dấu F + mưa bài thi)
 *     - Quỹ đạo bay parabol 3D đưa nhân vật đáp thẳng xuống ghế Phòng Học Lại (#10)
 ********************************************************************/
(function initFailSubjectFX() {
  let failRenderer = null;
  let failScene = null;
  let failCamera = null;
  let failAnimId = null;
  let failAiTimer = null;
  let failAiInterval = null;
  let flightAnimId = null;

  function stopFailModalLoop() {
    if (failAnimId) {
      cancelAnimationFrame(failAnimId);
      failAnimId = null;
    }
    if (failAiTimer) {
      clearTimeout(failAiTimer);
      failAiTimer = null;
    }
    if (failAiInterval) {
      clearInterval(failAiInterval);
      failAiInterval = null;
    }
  }

  window.stopFailSubjectFX = function() {
    stopFailModalLoop();
    if (flightAnimId) {
      cancelAnimationFrame(flightAnimId);
      flightAnimId = null;
    }
    const oldVig = document.getElementById('rot-mon-vignette');
    if (oldVig) oldVig.remove();
  };

  // 1. Âm thanh Rớt Môn đặc trưng: Chuông báo động + Kèn "Wah-Wah-Waaaah" + Đóng dấu "BÙM"
  window.playFailSubjectSFX = function() {
    if (typeof state === 'undefined' || !state.soundEnabled) return;
    if (typeof playTone !== 'function') return;
    try {
      // Tiếng chuông báo động rớt môn 2 nhịp
      playTone(622.25, 'square', 0.09, 0.085, 0.00);   // D#5
      playTone(440.00, 'square', 0.11, 0.085, 0.10);   // A4
      // Tiếng đóng dấu đỏ "F" trầm mạnh
      playTone(130.81, 'triangle', 0.14, 0.16, 0.22);  // C3
      // Giai điệu buồn kinh điển "Wah - Wah - Waaaah"
      playTone(311.13, 'sawtooth', 0.18, 0.085, 0.30); // D#4
      playTone(293.66, 'sawtooth', 0.18, 0.085, 0.49); // D4
      playTone(277.18, 'sawtooth', 0.20, 0.085, 0.68); // C#4
      playTone(261.63, 'sawtooth', 0.46, 0.100, 0.89); // C4 kéo dài
    } catch (_) {}
  };

  function playStudyLandThudSFX() {
    if (typeof state === 'undefined' || !state.soundEnabled) return;
    if (typeof playTone !== 'function') return;
    try {
      playTone(185.00, 'triangle', 0.11, 0.14, 0.00);
      playTone(123.47, 'sine', 0.18, 0.13, 0.06);
    } catch (_) {}
  }

  // Tạo texture chữ/biểu tượng 3D sắc nét cho hạt văng trên bàn cờ (F, 0Đ, ❌, 📚)
  function createFailParticleTexture(label, bgColor, textColor, borderColor) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(14, 14, 100, 100, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // Tạo texture tờ bài kiểm tra điểm F đỏ 3D cho sân khấu hộp thoại
  function createExamPaperTexture() {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 200;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 160, 200);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 154, 194);

    // Các dòng chữ đề thi giả lập
    ctx.fillStyle = '#94a3b8';
    for (let y = 26; y <= 165; y += 22) {
      ctx.fillRect(18, y, y === 26 ? 78 : 124, 6);
    }

    // Chữ F đỏ khoanh tròn to ở giữa bài thi
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(104, 86, 40, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.font = '900 58px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', 104, 88);

    // Gạch chéo 0 điểm
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText('0.0 Đ', 54, 152);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  // 2. Hiệu ứng viền đỏ toàn màn hình + Sóng đỏ cảnh báo & điểm F văng tung tóe tại ô trên bàn cờ 3D
  window.spawnFailSubjectBoardFX = function(tileId) {
    // 2A. Viền đỏ cảnh báo nhấp nháy trên màn hình
    const existingVig = document.getElementById('rot-mon-vignette');
    if (existingVig) existingVig.remove();
    const vig = document.createElement('div');
    vig.id = 'rot-mon-vignette';
    document.body.appendChild(vig);
    setTimeout(() => {
      if (vig.parentNode) vig.remove();
    }, 1150);

    // 2B. Hiệu ứng 3D trên mặt ô Rớt Môn (#30 hoặc ô hiện tại)
    if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof getTilePosition !== 'function') return;

    const pos = getTilePosition(typeof tileId === 'number' ? tileId : 30);
    const fxGroup = new THREE.Group();
    fxGroup.position.set(pos.x, 0.52, pos.z);
    scene.add(fxGroup);

    // 2 vòng sóng đỏ lan tỏa đồng tâm
    const ringGeo1 = new THREE.RingGeometry(0.45, 0.72, 36);
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = -Math.PI / 2;
    fxGroup.add(ring1);

    const ringGeo2 = new THREE.RingGeometry(0.28, 0.48, 36);
    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.03;
    fxGroup.add(ring2);

    // Cột sáng đỏ dựng đứng lên trời khi kích hoạt bẫy Rớt Môn
    const beamGeo = new THREE.CylinderGeometry(1.15, 1.35, 5.5, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 2.75;
    fxGroup.add(beam);

    // 10 hạt chữ 3D ("F", "0Đ", "❌", "📚") văng lên không trung rồi rơi xuống
    const badgeSpecs = [
      ['F', '#fef2f2', '#dc2626', '#dc2626'],
      ['0Đ', '#fff1f2', '#be123c', '#f43f5e'],
      ['F', '#dc2626', '#ffffff', '#fde047'],
      ['❌', '#fef2f2', '#dc2626', '#ef4444'],
      ['📚', '#fffbeb', '#b45309', '#f59e0b']
    ];
    const sharedTextures = badgeSpecs.map(sp => createFailParticleTexture(sp[0], sp[1], sp[2], sp[3]));
    const sprites = [];
    for (let i = 0; i < 10; i++) {
      const tex = sharedTextures[i % sharedTextures.length];
      const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false });
      const sp = new THREE.Sprite(spMat);
      const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 1.15 + Math.random() * 1.1;
      sp.position.set(0, 0.7, 0);
      sp.scale.set(0.75, 0.75, 1);
      fxGroup.add(sp);
      sprites.push({
        mesh: sp,
        mat: spMat,
        vx: Math.cos(angle) * spd,
        vy: 3.4 + Math.random() * 2.0,
        vz: Math.sin(angle) * spd,
        baseScale: 0.68 + Math.random() * 0.28
      });
    }

    const startTime = performance.now();
    const duration = 1250;

    function tickBoardFX(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const dt = 0.016;

      // Mở rộng 2 vòng sóng
      const s1 = 1 + t * 4.2;
      ring1.scale.set(s1, s1, 1);
      ringMat1.opacity = Math.max(0, 0.92 * (1 - t));

      const t2 = Math.max(0, Math.min(1, (t - 0.14) / 0.86));
      const s2 = 1 + t2 * 3.6;
      ring2.scale.set(s2, s2, 1);
      ringMat2.opacity = Math.max(0, 0.85 * (1 - t2));

      // Thu gọn cột sáng đỏ
      const beamScale = Math.max(0.05, 1 - t * 0.7);
      beam.scale.set(beamScale, 1 + t * 0.45, beamScale);
      beamMat.opacity = Math.max(0, 0.34 * (1 - t));

      // Cập nhật 10 mảnh điểm F bay tung tóe
      sprites.forEach(p => {
        p.vy -= 7.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.25, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        const sc = p.baseScale * (1 - t * 0.35);
        p.mesh.scale.set(sc, sc, 1);
        p.mat.opacity = t < 0.65 ? 1 : Math.max(0, (1 - t) / 0.35);
      });

      if (t < 1) {
        requestAnimationFrame(tickBoardFX);
      } else {
        scene.remove(fxGroup);
        ringGeo1.dispose(); ringMat1.dispose();
        ringGeo2.dispose(); ringMat2.dispose();
        beamGeo.dispose(); beamMat.dispose();
        sprites.forEach(p => p.mat.dispose());
        sharedTextures.forEach(tx => tx.dispose());
      }
    }
    requestAnimationFrame(tickBoardFX);
  };

  // 3. Dựng Sân Khấu 3D Rớt Môn (Bàn học + Bảng xanh + Mưa bài kiểm tra điểm F đỏ + Mây sấm sét)
  function mountFailSubject3D(container, player) {
    stopFailModalLoop();
    if (!container || typeof THREE === 'undefined' || typeof buildCartoon3DCharacter !== 'function') return;

    const w = container.clientWidth || 235;
    const h = container.clientHeight || 235;

    if (!failRenderer) {
      failRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      failRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }
    failRenderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(failRenderer.domElement);

    failScene = new THREE.Scene();
    failCamera = new THREE.PerspectiveCamera(35, w / h, 0.1, 40);
    failCamera.position.set(0, 1.58, 4.85);
    failCamera.lookAt(0, 1.15, 0);

    const amb = new THREE.AmbientLight(0xffffff, 0.74);
    const key = new THREE.DirectionalLight(0xfff1f2, 0.90);
    key.position.set(3.5, 6, 5);
    const redRim = new THREE.DirectionalLight(0xef4444, 0.55);
    redRim.position.set(-4, 3.5, -2.5);
    failScene.add(amb, key, redRim);

    // Nhân vật 3D của chính người chơi
    const charPivot = new THREE.Group();
    const charModel = buildCartoon3DCharacter(player.charId, player.hex || 0xfacc15);
    charPivot.add(charModel);
    failScene.add(charPivot);

    // Bộ đạo cụ lớp Học Lại rơi từ trên xuống (Bàn gỗ + Sách + Bảng xanh)
    const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0xd49a5a, roughness: 0.48 });
    const deskFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
    const bookWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const bookRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const boardGreenMat = new THREE.MeshStandardMaterial({ color: 0x144a32, roughness: 0.7 });

    const studyProp = new THREE.Group();
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.09, 0.56), deskWoodMat);
    dTop.position.set(0, 0.90, 0.78);
    studyProp.add(dTop);
    [-0.68, 0.68].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.90, 0.08), deskFrameMat);
      leg.position.set(lx, 0.45, 0.78);
      studyProp.add(leg);
    });
    const openCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.36), bookRedMat);
    openCover.position.set(-0.18, 0.96, 0.78);
    const openPages = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.32), bookWhiteMat);
    openPages.position.set(-0.18, 0.98, 0.78);
    const bookStack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), bookRedMat);
    bookStack.position.set(0.45, 1.05, 0.76);
    studyProp.add(openCover, openPages, bookStack);

    // Bảng xanh "LỚP HỌC LẠI" sau lưng nhân vật
    const miniBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.08, 0.08), deskWoodMat);
    miniBoardFrame.position.set(0, 1.76, -0.78);
    const miniBoardFace = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.92, 0.09), boardGreenMat);
    miniBoardFace.position.set(0, 1.76, -0.76);
    studyProp.add(miniBoardFrame, miniBoardFace);

    studyProp.position.y = 2.8;
    failScene.add(studyProp);

    // Mây đen mini + Tia sét vàng chớp trên đầu nhân vật
    const stormGroup = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
    [[-0.30, 0, 0, 0.24], [0, 0.10, 0, 0.32], [0.30, 0, 0, 0.23]].forEach(([cx, cy, cz, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
      puff.position.set(cx, cy, cz);
      stormGroup.add(puff);
    });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.75 });
    const bolt1 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), boltMat);
    bolt1.position.set(0.02, -0.24, 0.12);
    bolt1.rotation.z = Math.PI + 0.22;
    stormGroup.add(bolt1);
    stormGroup.position.set(0, 2.72, 0.08);
    failScene.add(stormGroup);

    // 10 tờ bài kiểm tra điểm F đỏ 3D rơi lả tả xung quanh
    const examTex = createExamPaperTexture();
    const examMat = new THREE.MeshStandardMaterial({ map: examTex, side: THREE.DoubleSide, roughness: 0.45 });
    const examGeo = new THREE.PlaneGeometry(0.32, 0.40);
    const papers = [];
    for (let i = 0; i < 10; i++) {
      const sheet = new THREE.Mesh(examGeo, examMat);
      failScene.add(sheet);
      papers.push({
        mesh: sheet,
        x: (Math.random() - 0.5) * 2.5,
        z: (Math.random() - 0.5) * 1.4 + 0.1,
        phase: Math.random(),
        speed: 0.38 + Math.random() * 0.28,
        spinX: 1.8 + Math.random() * 2.4,
        spinY: 1.5 + Math.random() * 2.2,
        swayAmp: 0.16 + Math.random() * 0.14
      });
    }

    const startTime = performance.now();

    function renderLoop(now) {
      if (!container || !container.isConnected || container.closest('.hidden')) {
        stopFailModalLoop();
        return;
      }
      failAnimId = requestAnimationFrame(renderLoop);
      const t = (now - startTime) * 0.001;

      // Bàn học & bảng xanh rơi "bịch" xuống trong 0.46s
      const dropT = Math.min(1, t / 0.46);
      const easeDrop = 1 - Math.pow(1 - dropT, 3);
      studyProp.position.y = 2.8 * (1 - easeDrop);

      // Nhân vật cúi đầu thất thần + lắc nhẹ
      charPivot.rotation.x = 0.18 + Math.sin(t * 2.6) * 0.06;
      charPivot.rotation.y = Math.sin(t * 3.8) * 0.36;
      charPivot.rotation.z = Math.sin(t * 14) * (t < 0.65 ? 0.06 : 0.02);

      // Mây đen nhấp nhô & tia sét chớp nháy
      stormGroup.position.y = 2.68 + Math.sin(t * 3.2) * 0.06;
      bolt1.visible = (Math.sin(t * 13) > -0.15);

      // Mưa bài kiểm tra điểm F đỏ xoay lượn rơi xuống
      papers.forEach(p => {
        const prog = (t * p.speed + p.phase) % 1;
        const curY = 3.1 - prog * 3.3;
        const curX = p.x + Math.sin(t * 2.8 + p.phase * 12) * p.swayAmp;
        p.mesh.position.set(curX, curY, p.z);
        p.mesh.rotation.set(t * p.spinX, t * p.spinY, Math.sin(t * 2 + p.phase * 6) * 0.6);
      });

      failRenderer.render(failScene, failCamera);
    }
    failAnimId = requestAnimationFrame(renderLoop);
  }

  // 4. Hộp thoại Sân Khấu 3D "🚨 RỚT MÔN - ĐI HỌC LẠI"
  window.openFailSubjectModal = function(player, reasonMsg, onConfirm) {
    stopFailModalLoop();
    state.modalOpen = true;
    updateHUD();

    const modal = document.getElementById('action-modal');
    if (!modal) {
      state.modalOpen = false;
      if (typeof onConfirm === 'function') onConfirm();
      return;
    }

    const isOtherPlayer = Boolean(player.isAI);
    const isTripleDouble = /số đôi/i.test(reasonMsg || '');
    const bubbleText = isTripleDouble
      ? 'Chạy nhanh quá 3 số đôi, đi học lại rồi! 😱📚'
      : 'Ôi không! 0 điểm rồi, phải đi học lại sao?! 😭📝';

    const colorBar = document.getElementById('modal-color-bar');
    if (colorBar) colorBar.style.background = 'linear-gradient(90deg, #dc2626 0%, #f59e0b 55%, #b91c1c 100%)';

    const titleEl = document.getElementById('modal-title');
    if (titleEl) titleEl.textContent = '🚨 RỚT MÔN • ĐI HỌC LẠI!';

    const badgeEl = document.getElementById('modal-badge');
    if (badgeEl) {
      badgeEl.textContent = isOtherPlayer ? `🤖 ${player.name} (MÁY)` : `👤 ${player.name} (BẠN)`;
      badgeEl.style.background = '#dc2626';
      badgeEl.style.color = '#ffffff';
      badgeEl.style.borderColor = '#dc2626';
    }

    const descEl = document.getElementById('modal-desc');
    if (descEl) descEl.textContent = '';

    const statsEl = document.getElementById('modal-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="card-scene-layout">
          <div class="card-3d-stage mood-jail" style="position:relative;overflow:hidden;">
            <div class="card-speech-bubble">${bubbleText}</div>
            <div class="rot-mon-stamp">F • RỚT MÔN</div>
            <div id="fail-char-3d-wrap" class="card-3d-canvas"></div>
            <div class="card-player-tag" style="border: 1.5px solid ${player.color};">
              ${isOtherPlayer ? '🤖 ' : ''}${player.name}
            </div>
          </div>

          <div class="flex flex-col justify-center">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="card-effect-pill mood-bad">🚨 CẢNH BÁO HỌC VỤ</span>
              <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300">GPA: 0.0 (Điểm F)</span>
            </div>
            <div class="card-title-highlight text-rose-700">${reasonMsg || 'Đi vào ô Rớt môn (#30)'}</div>
            <div class="card-desc-box">
              <div>• Di chuyển thẳng vào <strong>Phòng Học Lại (Ô #10)</strong>, không qua trạm Bắt đầu và không nhận <strong>$200</strong>.</div>
              <div class="mt-1">• <strong>Cách qua môn:</strong> Đổ ra <em>Số Đôi</em>, dùng <em>Thẻ Miễn Học Lại</em> hoặc nộp <em>$500</em> học phí.</div>
            </div>
            <div class="mt-2.5 flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Thẻ Miễn Học Lại đang giữ:</span>
              <strong class="text-amber-600 text-sm">🎟️ ${(player.freeCards && player.freeCards.length) || 0} thẻ</strong>
            </div>
          </div>
        </div>
      `;
    }

    // Hiệu ứng rung nhẹ hộp thoại lúc đóng dấu F
    const modalCard = modal.querySelector('.vku-action-card') || modal.firstElementChild;
    if (modalCard) {
      modalCard.classList.remove('rot-mon-shake');
      void modalCard.offsetWidth;
      modalCard.classList.add('rot-mon-shake');
    }

    const actions = document.getElementById('modal-actions');
    actions.innerHTML = '';

    let resolved = false;
    function confirmFail() {
      if (resolved) return;
      resolved = true;
      stopFailModalLoop();
      if (badgeEl) {
        badgeEl.style.background = '';
        badgeEl.style.color = '';
        badgeEl.style.borderColor = '';
      }
      if (modalCard) modalCard.classList.remove('rot-mon-shake');
      modal.classList.add('hidden');
      state.modalOpen = false;
      if (typeof onConfirm === 'function') onConfirm();
    }

    const okBtn = document.createElement('button');
    okBtn.className = 'w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-extrabold text-sm shadow-lg cursor-pointer transition';

    if (isOtherPlayer) {
      const waitMs = state.fastMode ? 1500 : 2500;
      let secsLeft = Math.ceil(waitMs / 1000);
      okBtn.textContent = `🤖 ${player.name} đang về phòng Học Lại (${secsLeft}s) • Nhấn để qua nhanh`;
      okBtn.addEventListener('click', confirmFail);

      failAiInterval = setInterval(() => {
        secsLeft = Math.max(1, secsLeft - 1);
        if (!resolved) {
          okBtn.textContent = `🤖 ${player.name} đang về phòng Học Lại (${secsLeft}s) • Nhấn để qua nhanh`;
        }
      }, 1000);
      failAiTimer = setTimeout(confirmFail, waitMs);
    } else {
      okBtn.textContent = '📚 Chấp Nhận Đi Học Lại (Ô #10)';
      okBtn.addEventListener('click', confirmFail);
    }

    actions.appendChild(okBtn);
    modal.classList.remove('hidden');

    requestAnimationFrame(() => {
      const wrap = document.getElementById('fail-char-3d-wrap');
      if (wrap) mountFailSubject3D(wrap, player);
    });
  };

  // 5. Hiệu ứng bay parabol 3D đưa nhân vật từ Ô #30 thẳng tới bàn học ở Ô #10
  window.animateTokenToStudyRoom = function(player, fromTileId, onComplete) {
    const token = (typeof tokenGroups !== 'undefined') ? tokenGroups[player.id] : null;
    if (!token || typeof THREE === 'undefined' || typeof getTilePosition !== 'function') {
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    if (flightAnimId) {
      cancelAnimationFrame(flightAnimId);
      flightAnimId = null;
    }

    state.isMoving = true;
    updateHUD();

    const startX = token.position.x;
    const startY = token.position.y;
    const startZ = token.position.z;
    const startScale = token.scale.x || 0.72;
    const startRotY = token.rotation.y || 0;

    // Tính đúng vị trí ghế ngồi trong Phòng Học Lại (Ô #10) khớp với STUDY_ROOM_SEATS ({ dx, dz })
    const jailCenter = getTilePosition(10);
    const seats = (Array.isArray(window.STUDY_ROOM_SEATS) && window.STUDY_ROOM_SEATS.length >= 4)
      ? window.STUDY_ROOM_SEATS
      : [{ dx: -0.28, dz: -0.14 }, { dx: 0.78, dz: -0.14 }, { dx: -0.28, dz: 0.78 }, { dx: 0.78, dz: 0.78 }];
    const jailedBefore = (state.players || []).filter(p => p && !p.bankrupt && p.inJail && p.id !== player.id).length;
    const seat = seats[jailedBefore % seats.length];
    const seatDx = (typeof seat.dx === 'number') ? seat.dx : (seat.x || 0);
    const seatDz = (typeof seat.dz === 'number') ? seat.dz : (seat.z || 0);
    const endX = jailCenter.x + seatDx;
    const endY = 0.72;
    const endZ = jailCenter.z + seatDz;
    const endScale = 0.56;

    // Tạo dải hạt vệt bay màu đỏ - vàng theo sau nhân vật trên không trung
    const trailPuffs = [];
    const trailGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const duration = state.fastMode ? 520 : 940;
    const peakHeight = 6.2;
    const startTime = performance.now();
    let lastTrailTime = 0;

    function spawnLandingRing() {
      if (typeof scene === 'undefined') return;
      const lGeo = new THREE.RingGeometry(0.25, 0.52, 28);
      const lMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
      const lRing = new THREE.Mesh(lGeo, lMat);
      lRing.rotation.x = -Math.PI / 2;
      lRing.position.set(endX, 0.66, endZ);
      scene.add(lRing);

      const t0 = performance.now();
      function animRing(now) {
        const p = Math.min(1, (now - t0) / 480);
        const s = 1 + p * 2.8;
        lRing.scale.set(s, s, 1);
        lMat.opacity = Math.max(0, 0.9 * (1 - p));
        if (p < 1) {
          requestAnimationFrame(animRing);
        } else {
          scene.remove(lRing);
          lGeo.dispose();
          lMat.dispose();
        }
      }
      requestAnimationFrame(animRing);
    }

    function stepFlight(now) {
      const t = Math.min(1, (now - startTime) / duration);
      // Ease-in-out mượt
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      const curX = startX + (endX - startX) * ease;
      const curZ = startZ + (endZ - startZ) * ease;
      const curY = startY + (endY - startY) * ease + Math.sin(t * Math.PI) * peakHeight;
      const curS = startScale + (endScale - startScale) * ease;

      token.position.set(curX, curY, curZ);
      token.scale.set(curS, curS, curS);
      // Xoay 2 vòng vui nhộn trên không rồi quay mặt về phía bảng xanh (-Z => Math.PI)
      token.rotation.y = startRotY + (Math.PI * 4 + (Math.PI - startRotY)) * ease;
      token.rotation.z = Math.sin(t * Math.PI * 3) * 0.25 * (1 - t);

      // Thả hạt vệt bay định kỳ
      if (typeof scene !== 'undefined' && now - lastTrailTime > 42 && t < 0.94) {
        lastTrailTime = now;
        const pMat = new THREE.MeshBasicMaterial({
          color: (trailPuffs.length % 2 === 0) ? 0xef4444 : 0xfacc15,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        });
        const puff = new THREE.Mesh(trailGeo, pMat);
        puff.position.set(curX, curY + 0.3, curZ);
        scene.add(puff);
        trailPuffs.push({ mesh: puff, mat: pMat, born: now });
      }

      // Mờ dần các hạt vệt bay
      for (let i = trailPuffs.length - 1; i >= 0; i--) {
        const tp = trailPuffs[i];
        const age = (now - tp.born) / 360;
        if (age >= 1) {
          scene.remove(tp.mesh);
          tp.mat.dispose();
          trailPuffs.splice(i, 1);
        } else {
          const ps = 1 - age * 0.75;
          tp.mesh.scale.set(ps, ps, ps);
          tp.mat.opacity = 0.78 * (1 - age);
        }
      }

      if (t < 1) {
        flightAnimId = requestAnimationFrame(stepFlight);
      } else {
        flightAnimId = null;
        token.rotation.z = 0;
        // Dọn sạch các hạt vệt bay còn sót lại
        trailPuffs.forEach(tp => {
          scene.remove(tp.mesh);
          tp.mat.dispose();
        });
        trailGeo.dispose();

        playStudyLandThudSFX();
        spawnLandingRing();

        if (typeof onComplete === 'function') onComplete();
      }
    }

    flightAnimId = requestAnimationFrame(stepFlight);
  };
})();

/********************************************************************
 * 20. HỆ THỐNG GIAO DỊCH ĐƠN GIẢN CÓ BƯỚC CHẤP NHẬN & MÁY TỰ GIAO DỊCH
 *     - Người chơi chính luôn là người đề nghị (không điều khiển hộ Máy)
 *     - Giữ mức phí đơn giản như bản cũ: đất (mặc định 1.2x giá gốc), Thẻ Miễn Học Lại ($400)
 *     - Thêm bước Chấp nhận / Từ chối cho cả 2 chiều: Người chơi -> Máy & Máy -> Người chơi
 *     - Máy có thể tự chủ động giao dịch với Người chơi hoặc với Máy khác
 ********************************************************************/
(function initSimpleAutonomousTradeSystem() {
  let globalAiTurnSeq = 0;
  let lastTradeAttemptByAi = {};
  let rejectedOfferCooldown = {};

  window.resetAITradeState = function() {
    globalAiTurnSeq = 0;
    lastTradeAttemptByAi = {};
    rejectedOfferCooldown = {};
  };

  function resumeAITurnIfPending() {
    const cur = state.players[state.currentPlayerIndex];
    if (cur && cur.isAI && !cur.bankrupt && !state.isRolling && !state.isMoving && !state.modalOpen && !state.gameOver) {
      setTimeout(() => {
        if (!state.modalOpen && !state.isRolling && !state.isMoving && !state.gameOver && state.players[state.currentPlayerIndex] === cur) {
          triggerTurnAction();
        }
      }, 250);
    }
  }

  function executeSimpleTileTrade(buyer, seller, tile, price) {
    const info = state.ownership[tile.id];
    if (!info || Number(info.ownerId) !== Number(seller.id) || !canMortgageOrSellTile(seller, tile)) {
      showToast(`⚠️ Ô ${tile.name} không còn hợp lệ để giao dịch.`);
      return false;
    }
    if (buyer.money < price) {
      showToast(`⚠️ ${buyer.name} không đủ ${formatMoney(price)} để mua ${tile.name}!`);
      return false;
    }
    buyer.money -= price;
    seller.money += price;
    info.ownerId = buyer.id;
    rebuildTileBuildings(tile.id);
    sfxCash();
    showToast(`🤝 ${buyer.name} đã mua ${tile.name} từ ${seller.name} với giá ${formatMoney(price)}!`);
    addLog(`🤝 ${buyer.name} giao dịch mua ${tile.name} từ ${seller.name} với giá ${formatMoney(price)}.`);
    updateHUD();
    return true;
  }

  function executeSimpleCardTrade(buyer, seller, price = 400) {
    if (!seller || seller.bankrupt || !seller.freeCards || seller.freeCards.length <= 0) {
      showToast(`⚠️ ${seller ? seller.name : 'Đối thủ'} không còn Thẻ Miễn Học Lại.`);
      return false;
    }
    if (buyer.money < price) {
      showToast(`⚠️ ${buyer.name} không đủ ${formatMoney(price)} để mua Thẻ!`);
      return false;
    }
    buyer.money -= price;
    seller.money += price;
    const card = seller.freeCards.shift();
    buyer.freeCards.push(card);
    sfxCash();
    showToast(`🎟️ ${buyer.name} đã mua 1 Thẻ Miễn Học Lại từ ${seller.name} (${formatMoney(price)})!`);
    addLog(`🎟️ ${buyer.name} mua lại 1 Thẻ Miễn Học Lại từ ${seller.name} (${formatMoney(price)}).`);
    updateHUD();
    return true;
  }

  // Đánh giá đơn giản cho Máy khi được hỏi mua ô đất hoặc Thẻ Miễn Học Lại
  function aiDecideSellTile(sellerAI, tile, offerPrice) {
    if (offerPrice < tile.price) {
      return {
        accepted: false,
        reason: `Mức giá ${formatMoney(offerPrice)} thấp hơn giá gốc (${formatMoney(tile.price)}), mình không bán đâu!`
      };
    }
    const hasFullSet = tile.type === 'property' && tile.colorGroup && hasFullColorGroup(sellerAI.id, tile.colorGroup, true);
    if (hasFullSet && offerPrice < Math.round(tile.price * 1.5)) {
      const minFull = Math.round(tile.price * 1.5);
      return {
        accepted: false,
        reason: `Mình đang có đủ bộ cùng màu ở cụm này rồi! Phải từ ${formatMoney(minFull)} trở lên mình mới bán.`
      };
    }
    return {
      accepted: true,
      reason: `Giá ${formatMoney(offerPrice)} hợp lý đấy! Mình đồng ý bán ${tile.name} cho bạn 🤝`
    };
  }

  function aiDecideSellCard(sellerAI, price = 400) {
    if (sellerAI.inJail) {
      return {
        accepted: false,
        reason: 'Mình đang bị kẹt ở ô Học lại nên cần giữ Thẻ Miễn Học Lại này để dùng!'
      };
    }
    return {
      accepted: true,
      reason: `Đồng ý! Mình nhượng lại 1 Thẻ Miễn Học Lại cho bạn với giá ${formatMoney(price)} nhé 🎟️`
    };
  }

  // =========================================================================
  // 1. GIAO DIỆN NGĂN KÉO GIAO DỊCH ĐƠN GIẢN (CHỈ NGƯỜI CHƠI CHÍNH ĐỀ NGHỊ)
  // =========================================================================
  window.renderTradeDrawerContent = function(titleEl, bodyEl) {
    const human = state.players[0];
    titleEl.innerHTML = `🤝 Giao Dịch Mua Bán Khế Đất &amp; Thẻ (${human.name})`;

    if (!human || human.bankrupt) {
      bodyEl.innerHTML = `<p class="text-rose-600 font-bold text-center py-5">Bạn đã phá sản nên không thể giao dịch.</p>`;
      return;
    }

    const tradableEntries = Object.entries(state.ownership).filter(([tid, info]) => {
      const t = BOARD_TILES[Number(tid)];
      const owner = state.players[info.ownerId];
      return owner && !owner.bankrupt && Number(info.ownerId) !== Number(human.id) && canMortgageOrSellTile(owner, t);
    });
    const otherPlayersWithCards = state.players.filter(p => p.id !== human.id && !p.bankrupt && p.freeCards.length > 0);

    bodyEl.innerHTML = `
      <div class="space-y-3 text-slate-800">
        <div class="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-bold text-[#0052A5]">👤 Bên mua: <strong>${human.name}</strong> • Số dư: <strong class="text-emerald-600">${formatMoney(human.money)}</strong></span>
          <span class="text-[11px] font-semibold text-slate-500">Mọi giao dịch đều cần đối phương chấp nhận</span>
        </div>

        ${otherPlayersWithCards.length > 0 ? `
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
            <div class="font-extrabold text-xs text-amber-800">🎟️ Đề nghị mua Thẻ Miễn Học Lại từ đối thủ ($400):</div>
            <div class="flex flex-wrap gap-2">
              ${otherPlayersWithCards.map(op => `
                <button type="button" data-buy-card-from="${op.id}" class="btn-buy-free-card px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-sm cursor-pointer transition">
                  Đề nghị mua 1 Thẻ từ ${op.name} ($400)
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${tradableEntries.length === 0 ? `
          <div class="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 text-slate-500 text-sm font-semibold">
            Hiện chưa có khế đất chưa xây nhà nào của đối thủ để giao dịch.
          </div>
        ` : `
          <div class="space-y-2">
            ${tradableEntries.map(([tid, info]) => {
              const tile = BOARD_TILES[Number(tid)];
              const owner = state.players[info.ownerId];
              const defaultOffer = Math.round(tile.price * 1.2);
              return `
                <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200 shadow-sm">
                  <div class="flex items-center gap-2.5">
                    <span class="w-3 h-7 rounded-full shrink-0" style="background:${tile.color}"></span>
                    <div>
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-extrabold text-slate-900 text-sm">${tile.name}</span>
                        <span class="text-[11px] px-2 py-0.5 rounded-full text-white font-bold" style="background:${owner.color}">${owner.name}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 font-semibold">
                        Giá gốc: ${formatMoney(tile.price)} • Đề xuất: ${formatMoney(defaultOffer)}${info.mortgaged ? ' • <span class="text-rose-600 font-bold">Đang thế chấp</span>' : ''}
                      </div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <input type="number" id="offer-price-${tile.id}" value="${defaultOffer}" min="20" step="10"
                      class="w-24 px-2.5 py-1.5 rounded-lg bg-slate-50 border-2 border-slate-200 focus:border-[#0052A5] focus:outline-none text-slate-900 font-black text-xs" />
                    <button type="button" data-trade-tile="${tile.id}"
                      class="btn-execute-trade px-3.5 py-1.5 rounded-lg bg-[#0052A5] hover:bg-blue-700 text-white font-extrabold text-xs shadow-sm cursor-pointer transition">
                      Đề nghị mua
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  };

  window.bindTradeDrawerEvents = function(drawer) {
    const human = state.players[0];

    document.querySelectorAll('.btn-buy-free-card').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.gameOver) return;
        if (state.isRolling || state.isMoving || state.modalOpen) {
          showToast('⏳ Vui lòng chờ lượt di chuyển hiện tại kết thúc rồi giao dịch!');
          return;
        }
        const sellerId = Number(btn.getAttribute('data-buy-card-from'));
        const seller = state.players[sellerId];
        const price = 400;
        if (!seller || seller.bankrupt || seller.freeCards.length <= 0) return;
        if (human.money < price) {
          showToast(`⚠️ Bạn không đủ ${formatMoney(price)} để mua Thẻ!`);
          return;
        }
        drawer.classList.add('hidden');
        openHumanOfferResponseModal({ kind: 'card', buyer: human, seller, price });
      });
    });

    document.querySelectorAll('.btn-execute-trade').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.gameOver) return;
        if (state.isRolling || state.isMoving || state.modalOpen) {
          showToast('⏳ Vui lòng chờ lượt di chuyển hiện tại kết thúc rồi giao dịch!');
          return;
        }
        const tid = Number(btn.getAttribute('data-trade-tile'));
        const info = state.ownership[tid];
        if (!info) return;
        const tile = BOARD_TILES[tid];
        const seller = state.players[info.ownerId];
        const inputEl = document.getElementById(`offer-price-${tid}`);
        const offerPrice = Math.max(20, Number(inputEl ? inputEl.value : tile.price) || tile.price);
        if (human.money < offerPrice) {
          showToast(`⚠️ Bạn không đủ ${formatMoney(offerPrice)} để giao dịch!`);
          return;
        }
        drawer.classList.add('hidden');
        openHumanOfferResponseModal({ kind: 'tile', buyer: human, seller, tile, price: offerPrice });
      });
    });
  };

  // =========================================================================
  // 2. BƯỚC CHẤP NHẬN / TỪ CHỐI KHI NGƯỜI CHƠI ĐỀ NGHỊ MUA CỦA MÁY
  // =========================================================================
  function openHumanOfferResponseModal(req) {
    const { kind, buyer, seller, tile, price } = req;
    state.modalOpen = true;
    updateHUD();

    const modal = document.getElementById('action-modal');
    const colorBar = document.getElementById('modal-color-bar');
    const titleEl = document.getElementById('modal-title');
    const badgeEl = document.getElementById('modal-badge');
    const descEl = document.getElementById('modal-desc');
    const statsEl = document.getElementById('modal-stats');
    const actionsEl = document.getElementById('modal-actions');

    const itemLabel = kind === 'card' ? '1 Thẻ Miễn Học Lại' : `ô ${tile.name}`;
    if (colorBar) colorBar.style.background = seller.color;
    if (titleEl) titleEl.textContent = `🤝 Phản Hồi Từ ${seller.name}`;
    if (badgeEl) {
      badgeEl.textContent = `🤖 ${seller.name} (MÁY)`;
      badgeEl.style.background = seller.color;
      badgeEl.style.color = '#ffffff';
      badgeEl.style.borderColor = seller.color;
    }
    if (descEl) descEl.textContent = '';

    statsEl.innerHTML = `
      <div class="flex flex-col items-center justify-center py-4 gap-2.5 text-center">
        <div class="w-14 h-14 rounded-2xl bg-blue-50 border-2 p-1 animate-bounce" style="border-color:${seller.color}">
          <img src="${seller.avatar}" alt="${seller.name}" class="w-full h-full object-contain" />
        </div>
        <div class="text-sm font-black text-slate-800">🤖 ${seller.name} đang xem xét đề nghị mua ${itemLabel} (${formatMoney(price)})...</div>
      </div>
    `;
    actionsEl.innerHTML = '';
    modal.classList.remove('hidden');

    function closeModal() {
      if (badgeEl) {
        badgeEl.style.background = '';
        badgeEl.style.color = '';
        badgeEl.style.borderColor = '';
      }
      modal.classList.add('hidden');
      state.modalOpen = false;
      updateHUD();
      resumeAITurnIfPending();
    }

    setTimeout(() => {
      if (modal.classList.contains('hidden')) return;
      const verdict = kind === 'card' ? aiDecideSellCard(seller, price) : aiDecideSellTile(seller, tile, price);
      if (verdict.accepted) sfxCard();
      else sfxPay();

      statsEl.innerHTML = `
        <div class="space-y-3 text-slate-800">
          <div class="flex items-start gap-3 p-3 rounded-2xl border-2 ${verdict.accepted ? 'bg-emerald-50 border-emerald-300' : 'bg-rose-50 border-rose-300'}">
            <div class="w-12 h-12 rounded-xl bg-white border-2 p-1 shrink-0" style="border-color:${seller.color}">
              <img src="${seller.avatar}" alt="${seller.name}" class="w-full h-full object-contain" />
            </div>
            <div class="min-w-0 flex-1">
              <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-black text-white ${verdict.accepted ? 'bg-emerald-600' : 'bg-rose-600'}">
                ${verdict.accepted ? '✅ CHẤP NHẬN BÁN' : '❌ TỪ CHỐI BÁN'}
              </span>
              <p class="mt-1.5 text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">"${verdict.reason}"</p>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div class="flex justify-between"><span class="text-slate-500 font-semibold">Tài sản giao dịch:</span><strong class="text-slate-900">${itemLabel}</strong></div>
            ${kind === 'tile' ? `<div class="flex justify-between"><span class="text-slate-500 font-semibold">Giá gốc:</span><strong class="text-slate-700">${formatMoney(tile.price)}</strong></div>` : ''}
            <div class="flex justify-between"><span class="text-slate-500 font-semibold">Giá thỏa thuận:</span><strong class="text-emerald-600 text-sm">${formatMoney(price)}</strong></div>
          </div>
        </div>
      `;

      actionsEl.innerHTML = '';
      if (verdict.accepted) {
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs cursor-pointer transition';
        cancelBtn.textContent = '❌ Hủy';
        cancelBtn.addEventListener('click', closeModal);

        const okBtn = document.createElement('button');
        okBtn.className = 'flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer transition';
        okBtn.textContent = `✅ Xác Nhận Mua (${formatMoney(price)})`;
        okBtn.addEventListener('click', () => {
          closeModal();
          if (kind === 'card') executeSimpleCardTrade(buyer, seller, price);
          else executeSimpleTileTrade(buyer, seller, tile, price);
        });

        actionsEl.appendChild(cancelBtn);
        actionsEl.appendChild(okBtn);
      } else {
        const closeBtn = document.createElement('button');
        closeBtn.className = 'px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs cursor-pointer transition';
        closeBtn.textContent = 'Đóng';
        closeBtn.addEventListener('click', closeModal);

        const retryBtn = document.createElement('button');
        retryBtn.className = 'flex-1 px-4 py-2.5 rounded-xl bg-[#0052A5] hover:bg-blue-700 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer transition';
        retryBtn.textContent = '✏️ Đổi Giá Khác';
        retryBtn.addEventListener('click', () => {
          closeModal();
          openDrawer('trade');
        });

        actionsEl.appendChild(closeBtn);
        actionsEl.appendChild(retryBtn);
      }
    }, state.fastMode ? 260 : 480);
  }

  // =========================================================================
  // 3. BƯỚC CHẤP NHẬN / TỪ CHỐI KHI MÁY TỰ ĐỀ NGHỊ MUA TỪ NGƯỜI CHƠI CHÍNH
  // =========================================================================
  function openIncomingAITradeModal(req, onDone) {
    const { kind, buyer: aiPlayer, seller: human, tile, price, cooldownKey } = req;
    const drawer = document.getElementById('drawer-modal');
    if (drawer) drawer.classList.add('hidden');

    state.modalOpen = true;
    updateHUD();
    sfxCard();

    const modal = document.getElementById('action-modal');
    const colorBar = document.getElementById('modal-color-bar');
    const titleEl = document.getElementById('modal-title');
    const badgeEl = document.getElementById('modal-badge');
    const descEl = document.getElementById('modal-desc');
    const statsEl = document.getElementById('modal-stats');
    const actionsEl = document.getElementById('modal-actions');

    const itemLabel = kind === 'card' ? '1 Thẻ Miễn Học Lại' : tile.name;
    if (colorBar) colorBar.style.background = aiPlayer.color;
    if (titleEl) titleEl.textContent = `📨 ${aiPlayer.name} Muốn Mua Tài Sản Của Bạn`;
    if (badgeEl) {
      badgeEl.textContent = `🤖 ${aiPlayer.name} ĐỀ NGHỊ`;
      badgeEl.style.background = aiPlayer.color;
      badgeEl.style.color = '#ffffff';
      badgeEl.style.borderColor = aiPlayer.color;
    }
    if (descEl) descEl.textContent = '';

    statsEl.innerHTML = `
      <div class="space-y-3 text-slate-800">
        <div class="flex items-start gap-3 p-3 rounded-2xl bg-blue-50 border-2 border-blue-200">
          <div class="w-12 h-12 rounded-xl bg-white border-2 p-1 shrink-0" style="border-color:${aiPlayer.color}">
            <img src="${aiPlayer.avatar}" alt="${aiPlayer.name}" class="w-full h-full object-contain" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-xs font-black" style="color:${aiPlayer.color}">${aiPlayer.name} (MÁY)</div>
            <p class="mt-1 text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
              "Chào ${human.name}! Mình muốn mua lại <strong>${itemLabel}</strong> của bạn với giá <strong class="text-emerald-600">${formatMoney(price)}</strong>, bạn có đồng ý bán không? 🤝"
            </p>
          </div>
        </div>

        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
          ${kind === 'tile' ? `
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-semibold">Khế đất muốn mua:</span>
              <span class="inline-flex items-center gap-1.5 font-black text-slate-900">
                <span class="w-2.5 h-4 rounded-full" style="background:${tile.color}"></span>
                ${tile.name}
              </span>
            </div>
            <div class="flex justify-between"><span class="text-slate-500 font-semibold">Giá gốc:</span><strong class="text-slate-700">${formatMoney(tile.price)}</strong></div>
          ` : `
            <div class="flex justify-between"><span class="text-slate-500 font-semibold">Vật phẩm muốn mua:</span><strong class="text-amber-700">🎟️ 1 Thẻ Miễn Học Lại</strong></div>
          `}
          <div class="flex justify-between pt-1 border-t border-slate-200">
            <span class="text-slate-600 font-bold">Số tiền bạn nhận được:</span>
            <strong class="text-emerald-600 text-sm font-black">+${formatMoney(price)}</strong>
          </div>
        </div>
      </div>
    `;

    function finishModal() {
      if (badgeEl) {
        badgeEl.style.background = '';
        badgeEl.style.color = '';
        badgeEl.style.borderColor = '';
      }
      modal.classList.add('hidden');
      state.modalOpen = false;
      updateHUD();
      setTimeout(() => {
        if (typeof onDone === 'function') onDone();
      }, state.fastMode ? 240 : 460);
    }

    actionsEl.innerHTML = '';

    const rejectBtn = document.createElement('button');
    rejectBtn.className = 'flex-1 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border-2 border-rose-200 font-black text-xs sm:text-sm cursor-pointer transition';
    rejectBtn.textContent = '❌ Từ Chối';
    rejectBtn.addEventListener('click', () => {
      if (cooldownKey) rejectedOfferCooldown[cooldownKey] = globalAiTurnSeq + 8;
      addLog(`🙅 ${human.name} từ chối bán ${itemLabel} cho ${aiPlayer.name}.`);
      showToast(`🤖 ${aiPlayer.name}: Tiếc quá, để dịp khác vậy!`);
      finishModal();
    });

    const acceptBtn = document.createElement('button');
    acceptBtn.className = 'flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer transition';
    acceptBtn.textContent = `✅ Chấp Nhận Bán (+${formatMoney(price)})`;
    acceptBtn.addEventListener('click', () => {
      if (kind === 'card') executeSimpleCardTrade(aiPlayer, human, price);
      else executeSimpleTileTrade(aiPlayer, human, tile, price);
      finishModal();
    });

    actionsEl.appendChild(rejectBtn);
    actionsEl.appendChild(acceptBtn);
    modal.classList.remove('hidden');
  }

  // =========================================================================
  // 4. MÁY TỰ CHỦ ĐỘNG GIAO DỊCH (MÁY -> NGƯỜI CHƠI & MÁY -> MÁY)
  // =========================================================================
  function pickSimpleAITradeOffer(aiPlayer) {
    // 1. Nếu Máy đang ở ô Học lại và đủ tiền -> thử mua Thẻ Miễn Học Lại ($400)
    if (aiPlayer.inJail && aiPlayer.freeCards.length === 0 && aiPlayer.money >= 480) {
      const cardSellers = state.players.filter(p => p.id !== aiPlayer.id && !p.bankrupt && p.freeCards.length > 0);
      for (const seller of cardSellers) {
        const cKey = `card-${aiPlayer.id}-${seller.id}`;
        if ((rejectedOfferCooldown[cKey] || 0) > globalAiTurnSeq) continue;
        return { kind: 'card', buyer: aiPlayer, seller, price: 400, cooldownKey: cKey, priority: 90 };
      }
    }

    // 2. Tìm ô đất chưa xây nhà của đối thủ với mức phí chuẩn 1.2x giá gốc như bản cũ
    const candidates = [];
    Object.entries(state.ownership).forEach(([tid, info]) => {
      const seller = state.players[info.ownerId];
      const tile = BOARD_TILES[Number(tid)];
      if (!seller || seller.bankrupt || Number(seller.id) === Number(aiPlayer.id)) return;
      if (!tile || !canMortgageOrSellTile(seller, tile)) return;

      const cKey = `tile-${aiPlayer.id}-${seller.id}-${tile.id}`;
      if ((rejectedOfferCooldown[cKey] || 0) > globalAiTurnSeq) return;

      const offerPrice = Math.round(tile.price * 1.2);
      if (aiPlayer.money < offerPrice + 120) return;

      // Ưu tiên ô cùng nhóm màu mà Máy đã sở hữu ít nhất 1 ô
      let priority = 40;
      if (tile.type === 'property' && tile.colorGroup) {
        const grp = getGroupTiles(tile.colorGroup);
        const aiOwnedInGrp = grp.filter(gt => state.ownership[gt.id] && Number(state.ownership[gt.id].ownerId) === Number(aiPlayer.id)).length;
        if (aiOwnedInGrp > 0) priority = (aiOwnedInGrp + 1 >= grp.length) ? 100 : 75;
      }
      candidates.push({ kind: 'tile', buyer: aiPlayer, seller, tile, price: offerPrice, cooldownKey: cKey, priority });
    });

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.priority - a.priority);
    const pool = candidates.slice(0, Math.min(3, candidates.length));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  window.tryAutonomousAITrade = function(aiPlayer, onDone) {
    globalAiTurnSeq++;
    const finish = () => {
      if (typeof onDone === 'function') onDone();
    };

    if (
      !aiPlayer || !aiPlayer.isAI || aiPlayer.bankrupt ||
      state.gameOver || state.modalOpen || state.isRolling || state.isMoving ||
      document.body.classList.contains('trailer-mode-active')
    ) {
      finish();
      return;
    }

    const ownedCount = Object.keys(state.ownership).length;
    const lastTurn = lastTradeAttemptByAi[aiPlayer.id] || -99;
    if (ownedCount < 2 || globalAiTurnSeq < 3 || (globalAiTurnSeq - lastTurn) < 3) {
      finish();
      return;
    }

    const offer = pickSimpleAITradeOffer(aiPlayer);
    if (!offer) {
      finish();
      return;
    }

    const chance = offer.priority >= 90 ? 0.65 : 0.35;
    if (Math.random() > chance) {
      finish();
      return;
    }

    lastTradeAttemptByAi[aiPlayer.id] = globalAiTurnSeq;

    // Máy đề nghị mua từ NGƯỜI CHƠI CHÍNH -> Mở bảng Chấp nhận / Từ chối
    if (!offer.seller.isAI) {
      openIncomingAITradeModal(offer, finish);
      return;
    }

    // Máy đề nghị mua từ MÁY KHÁC -> Máy bán tự xét Chấp nhận / Từ chối
    const verdict = offer.kind === 'card'
      ? aiDecideSellCard(offer.seller, offer.price)
      : aiDecideSellTile(offer.seller, offer.tile, offer.price);

    if (verdict.accepted) {
      if (offer.kind === 'card') executeSimpleCardTrade(offer.buyer, offer.seller, offer.price);
      else executeSimpleTileTrade(offer.buyer, offer.seller, offer.tile, offer.price);
      setTimeout(finish, state.fastMode ? 420 : 850);
    } else {
      if (offer.cooldownKey) rejectedOfferCooldown[offer.cooldownKey] = globalAiTurnSeq + 6;
      const itemLabel = offer.kind === 'card' ? 'Thẻ Miễn Học Lại' : offer.tile.name;
      addLog(`🤖 ${offer.buyer.name} đề nghị mua ${itemLabel} (${formatMoney(offer.price)}) nhưng ${offer.seller.name} từ chối.`);
      finish();
    }
  };
})();

/********************************************************************
 * 21. NÂNG CẤP HOẠT ẢNH DI CHUYỂN NHÂN VẬT 3D QUA TỪNG Ô CỰC HÚT MẮT
 *     - Quỹ đạo nhảy parabol mượt mà + Quay hướng theo chiều bước đi
 *     - Hiệu ứng hoạt hình Nén-Duỗi (Squash & Stretch) + Xoay 360° cú đáp đích
 *     - Vòng sóng màu nhân vật + Hạt bụi & tia sao lấp lánh dưới chân mỗi bước
 *     - Bong bóng đếm bước 3D nổi trên đầu (1, 2, 3... ★)
 *     - Âm thanh bước nhảy ngũ cung tăng dần êm tai + Mưa xu vàng khi qua Ô Bắt Đầu (#0)
 ********************************************************************/
(function initSmoothCharacterMovementFX() {
  let activeMoveTokenId = 0;
  let activeHopRaf = null;
  let activeCounterSprite = null;

  function clearStepCounterSprite() {
    if (activeCounterSprite) {
      if (activeCounterSprite.parent) activeCounterSprite.parent.remove(activeCounterSprite);
      if (activeCounterSprite.material) {
        if (activeCounterSprite.material.map) activeCounterSprite.material.map.dispose();
        activeCounterSprite.material.dispose();
      }
      activeCounterSprite = null;
    }
  }

  window.stopStepMovementFX = function() {
    activeMoveTokenId++;
    if (activeHopRaf) {
      cancelAnimationFrame(activeHopRaf);
      activeHopRaf = null;
    }
    clearStepCounterSprite();
  };

  // Âm thanh bước nhảy theo âm giai ngũ cung tăng dần nhẹ nhàng, bước cuối vang sáng hơn
  const PENTATONIC_STEPS = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
  function playMusicalStepSFX(stepNum, totalSteps, isFinal) {
    if (typeof state === 'undefined' || !state.soundEnabled) return;
    if (typeof playTone !== 'function') return;
    try {
      const idx = (stepNum - 1) % PENTATONIC_STEPS.length;
      const baseFreq = PENTATONIC_STEPS[idx];
      if (isFinal) {
        playTone(baseFreq, 'sine', 0.11, 0.085, 0);
        playTone(baseFreq * 1.25, 'triangle', 0.16, 0.075, 0.045);
      } else {
        playTone(baseFreq, 'sine', 0.075, 0.065, 0);
        playTone(baseFreq * 1.5, 'triangle', 0.055, 0.032, 0.02);
      }
    } catch (_) {}
  }

  // Tính góc quay ngắn nhất từ a -> b
  function shortestAngleDelta(fromAng, toAng) {
    let diff = ((toAng - fromAng + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  // Tính đúng tọa độ đáp của nhân vật tại 1 ô (khớp 100% với syncTokenPositions)
  function getDestinationCoordsForTile(player, tileId) {
    const pos = getTilePosition(tileId);
    const offsets = [
      { dx: -0.68, dz: -0.68 },
      { dx:  0.68, dz: -0.68 },
      { dx: -0.68, dz:  0.68 },
      { dx:  0.68, dz:  0.68 }
    ];
    const visitorOffsets = [
      { dx: -1.16, dz: -0.70 },
      { dx: -1.16, dz:  0.25 },
      { dx: -1.16, dz:  1.16 },
      { dx:  0.10, dz:  1.22 }
    ];

    if (tileId === 10 && !player.inJail) {
      const visitors = state.players.filter(pl => !pl.bankrupt && pl.position === 10 && !pl.inJail);
      const vIdx = Math.max(0, visitors.findIndex(vp => vp.id === player.id)) % visitorOffsets.length;
      const vOff = visitorOffsets[vIdx];
      return { x: pos.x + vOff.dx, y: 0.58, z: pos.z + vOff.dz, rotY: pos.rotY - Math.PI / 2 };
    }

    const othersOnTile = state.players.filter(other => !other.bankrupt && other.id !== player.id && other.position === tileId);
    const off = othersOnTile.length > 0 ? offsets[player.id % offsets.length] : { dx: 0, dz: 0 };
    return { x: pos.x + off.dx, y: 0.35, z: pos.z + off.dz, rotY: pos.rotY - Math.PI / 2 };
  }

  // Tạo texture bong bóng đếm bước 3D sắc nét trên đầu nhân vật
  function createStepCounterTexture(labelText, bgHex, isFinal) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');

    // Đổ bóng mềm
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;

    // Vòng tròn huy hiệu nổi
    ctx.fillStyle = isFinal ? '#f59e0b' : bgHex;
    ctx.beginPath();
    ctx.arc(80, 76, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Tam giác nhỏ trỏ xuống đầu nhân vật
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(68, 130);
    ctx.lineTo(92, 130);
    ctx.lineTo(80, 148);
    ctx.closePath();
    ctx.fill();

    // Chữ số bước đậm nét
    ctx.fillStyle = isFinal ? '#0f172a' : '#ffffff';
    ctx.font = `900 ${labelText.length > 2 ? 42 : 58}px "Segoe UI", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 80, 78);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function updateStepCounterAboveToken(token, labelText, colorCss, isFinal) {
    if (!token || typeof THREE === 'undefined') return;
    const tex = createStepCounterTexture(labelText, colorCss, isFinal);
    if (!activeCounterSprite) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      activeCounterSprite = new THREE.Sprite(mat);
      activeCounterSprite.renderOrder = 950;
      activeCounterSprite.scale.set(1.35, 1.35, 1);
      activeCounterSprite.position.set(0, 3.25, 0);
      token.add(activeCounterSprite);
    } else {
      if (activeCounterSprite.parent !== token) {
        if (activeCounterSprite.parent) activeCounterSprite.parent.remove(activeCounterSprite);
        token.add(activeCounterSprite);
      }
      if (activeCounterSprite.material.map) activeCounterSprite.material.map.dispose();
      activeCounterSprite.material.map = tex;
      activeCounterSprite.material.needsUpdate = true;
    }
    const baseS = isFinal ? 1.55 : 1.32;
    activeCounterSprite.scale.set(baseS, baseS, 1);
  }

  // Hiệu ứng vòng chạm đất mảnh nhẹ & hạt bụi nhỏ xíu kiểu hoạt hình (thanh thoát, không rối mắt)
  function spawnStepLandingFX(x, y, z, colorHex, isFinalStep, isGoCelebration = false) {
    if (typeof THREE === 'undefined' || typeof scene === 'undefined') return;

    const fxGroup = new THREE.Group();
    fxGroup.position.set(x, y + 0.05, z);
    scene.add(fxGroup);

    // 1 vòng sóng mảnh thanh thoát
    const ringGeo = new THREE.RingGeometry(0.30, 0.40, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isGoCelebration ? 0xfacc15 : colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isGoCelebration ? 0.72 : (isFinalStep ? 0.62 : 0.42),
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    fxGroup.add(ring);

    // Chấm bụi tròn trắng nhỏ xíu (hoặc hạt lấp lánh nhẹ ở ô đích / qua Ô Bắt Đầu)
    const puffCount = isGoCelebration ? 7 : (isFinalStep ? 5 : 2);
    const puffGeo = new THREE.SphereGeometry(isFinalStep || isGoCelebration ? 0.065 : 0.052, 8, 8);
    const puffs = [];

    for (let i = 0; i < puffCount; i++) {
      const pColor = isGoCelebration
        ? (i % 2 === 0 ? 0xfacc15 : 0x4ade80)
        : (isFinalStep ? (i % 2 === 0 ? colorHex : 0xfef08a) : 0xffffff);
      const pMat = new THREE.MeshBasicMaterial({ color: pColor, transparent: true, opacity: 0.72, depthWrite: false });
      const mesh = new THREE.Mesh(puffGeo, pMat);
      const ang = (i / puffCount) * Math.PI * 2 + Math.random() * 0.5;
      const spd = (isFinalStep || isGoCelebration ? 1.15 : 0.68) + Math.random() * 0.35;
      mesh.position.set(0, 0.06, 0);
      fxGroup.add(mesh);
      puffs.push({
        mesh,
        mat: pMat,
        vx: Math.cos(ang) * spd,
        vy: (isFinalStep || isGoCelebration ? 1.45 : 0.78) + Math.random() * 0.4,
        vz: Math.sin(ang) * spd
      });
    }

    const startTime = performance.now();
    const dur = isGoCelebration ? 520 : (isFinalStep ? 380 : 240);
    const baseOp = isGoCelebration ? 0.72 : (isFinalStep ? 0.62 : 0.42);

    function animFX(now) {
      const t = Math.min(1, (now - startTime) / dur);
      const dt = 0.016;

      const s1 = 1 + t * (isGoCelebration ? 2.4 : (isFinalStep ? 2.0 : 1.45));
      ring.scale.set(s1, s1, 1);
      ringMat.opacity = Math.max(0, baseOp * (1 - t));

      puffs.forEach(p => {
        p.vy -= 4.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        const ps = Math.max(0.08, 1 - t * 0.85);
        p.mesh.scale.set(ps, ps, ps);
        p.mat.opacity = Math.max(0, 0.72 * (1 - t));
      });

      if (t < 1) {
        requestAnimationFrame(animFX);
      } else {
        scene.remove(fxGroup);
        ringGeo.dispose();
        ringMat.dispose();
        puffGeo.dispose();
        puffs.forEach(p => p.mat.dispose());
      }
    }
    requestAnimationFrame(animFX);
  }

  window.clearStepCounterSprite = clearStepCounterSprite;
  window.updateStepCounterAboveToken = updateStepCounterAboveToken;
  window.spawnStepLandingFX = spawnStepLandingFX;

  // Hàm chính: Di chuyển nhân vật 3D nhẹ nhàng, liền mạch, thanh thoát & giữ trọn chất hoạt hình
  window.animateSmoothPlayerSteps = function(player, stepsRemaining, collectGoSalary = true) {
    const myRunId = ++activeMoveTokenId;
    if (activeHopRaf) {
      cancelAnimationFrame(activeHopRaf);
      activeHopRaf = null;
    }
    clearStepCounterSprite();

    state.isMoving = true;
    const totalSteps = Math.abs(stepsRemaining);
    let remaining = stepsRemaining;
    let currentStepCount = 0;
    const startTileIndex = player.position;
    const token = tokenGroups[player.id];
    if (token && token.userData) token.userData.isStudying = false;
    const baseScale = 0.82;
    const pHex = player.hex || 0xfacc15;
    updateHUD();

    function finishAllSteps() {
      if (myRunId !== activeMoveTokenId) return;
      if (token) {
        token.scale.set(baseScale, baseScale, baseScale);
        token.rotation.x = 0;
        token.rotation.z = 0;
      }
      syncTokenPositions();
      state.isMoving = false;
      if (state.cameraMode === 2) applyCameraPreset(2);

      const landedTile = BOARD_TILES[player.position];
      addLog(`📍 ${player.name} đi từ ô #${startTileIndex} đủ ${totalSteps} ô ➔ dừng tại ô #${player.position} (${landedTile.name}).`);
      handleTileLanding(player);
    }

    function doNextHop() {
      if (myRunId !== activeMoveTokenId) return;
      if (remaining === 0) {
        finishAllSteps();
        return;
      }

      const goingForward = remaining > 0;
      remaining += goingForward ? -1 : 1;
      currentStepCount++;
      const isFinalStep = (remaining === 0);
      const prevPos = player.position;
      const nextTileId = (player.position + (goingForward ? 1 : -1) + NUM_TILES) % NUM_TILES;
      player.position = nextTileId;

      if (window.stepHighlightMesh) {
        window.stepHighlightMesh.visible = false;
      }

      const steppedTile = BOARD_TILES[nextTileId];
      const turnTextEl = document.getElementById('turn-text');
      if (turnTextEl) {
        turnTextEl.textContent = `${player.name}: Bước ${currentStepCount}/${totalSteps} ➔ Ô #${nextTileId} (${steppedTile.name})`;
      }

      const startX = token ? token.position.x : getTilePosition(prevPos).x;
      const startY = token ? token.position.y : (prevPos === 10 ? 0.58 : 0.35);
      const startZ = token ? token.position.z : getTilePosition(prevPos).z;
      const startRotY = token ? token.rotation.y : 0;

      const dest = getDestinationCoordsForTile(player, nextTileId);
      const dx = dest.x - startX;
      const dz = dest.z - startZ;
      const moveHeading = (Math.hypot(dx, dz) > 0.05) ? Math.atan2(dx, dz) : dest.rotY;
      const rotDelta = shortestAngleDelta(startRotY, moveHeading);

      // Nhịp nhảy nhanh nhẹn, thanh thoát, không bị khựng nặng giữa các ô
      const hopDur = state.fastMode ? (isFinalStep ? 120 : 102) : (isFinalStep ? 225 : 185);
      const peakH = isFinalStep ? 0.85 : 0.65;
      const swayDir = (currentStepCount % 2 === 0) ? 1 : -1;

      const hopStart = performance.now();

      function tickHop(now) {
        if (myRunId !== activeMoveTokenId) return;
        const t = Math.min(1, (now - hopStart) / hopDur);

        // Chuyển động ngang đều liên tục giữa các ô, chỉ hãm êm ở bước đích
        const glideXZ = isFinalStep ? (1 - Math.pow(1 - t, 1.6)) : t;
        const curX = startX + dx * glideXZ;
        const curZ = startZ + dz * glideXZ;
        const arc = Math.sin(t * Math.PI);
        const curY = startY + (dest.y - startY) * glideXZ + arc * peakH;

        if (token) {
          token.position.set(curX, curY, curZ);

          // Xoay hướng bước đi mềm mượt
          token.rotation.y = startRotY + rotDelta * Math.min(1, t * 2.6);

          // Nghiêng người nhẹ + lắc lư dễ thương theo nhịp bước chân hoạt hình
          token.rotation.x = arc * (goingForward ? 0.095 : -0.09);
          token.rotation.z = arc * 0.085 * swayDir;

          // Nén - Duỗi tinh tế vừa đủ tạo cảm giác đồ chơi chibi đàn hồi nhẹ
          let sx = baseScale, sy = baseScale, sz = baseScale;
          if (t < 0.25) {
            const k = Math.sin((t / 0.25) * Math.PI);
            sy = baseScale * (1 + 0.08 * k);
            sx = sz = baseScale * (1 - 0.04 * k);
          } else if (t > 0.78) {
            const k = Math.sin(((t - 0.78) / 0.22) * Math.PI);
            sy = baseScale * (1 - 0.09 * k);
            sx = sz = baseScale * (1 + 0.05 * k);
          }
          token.scale.set(sx, sy, sz);
        }

        // Camera chế độ Theo Nhân Vật (mode 2) trượt bám êm ái
        if (state.cameraMode === 2 && typeof camTarget !== 'undefined' && typeof updateCameraTransform === 'function') {
          camTarget.x += (curX * 0.65 - camTarget.x) * 0.14;
          camTarget.z += (curZ * 0.65 - camTarget.z) * 0.14;
          updateCameraTransform();
        }

        if (t < 1) {
          activeHopRaf = requestAnimationFrame(tickHop);
        } else {
          activeHopRaf = null;
          if (token) {
            token.position.set(dest.x, dest.y, dest.z);
            token.scale.set(baseScale, baseScale, baseScale);
            token.rotation.x = 0;
            token.rotation.z = 0;
            if (isFinalStep) token.rotation.y = dest.rotY;
          }

          const passedGo = goingForward && collectGoSalary && nextTileId === 0 && prevPos !== 0;
          if (passedGo) {
            player.lapCount = (player.lapCount || 1) + 1;
            player.money += 200;
            sfxCash();
            showToast(`🎉 ${player.name} qua ô Bắt đầu (Bước sang Vòng ${player.lapCount}), nhận +$200!`);
            addLog(`${player.name} đi qua trạm Bắt đầu (Vòng ${player.lapCount}), nhận +$200.`);
            updateHUD();
          }

          playMusicalStepSFX(currentStepCount, totalSteps, isFinalStep);
          spawnStepLandingFX(dest.x, dest.y, dest.z, pHex, isFinalStep, passedGo);

          // Nối ngay sang bước kế tiếp không khựng (chỉ nghỉ nhẹ ở ô cuối)
          if (isFinalStep) {
            setTimeout(doNextHop, state.fastMode ? 45 : 95);
          } else {
            doNextHop();
          }
        }
      }

      activeHopRaf = requestAnimationFrame(tickHop);
    }

    doNextHop();
  };
})();