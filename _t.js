
    const D = window.CURRENT_LAYOUT_DATA;
    const TILE = "var(--tile)";
    const CORNER_COL = "var(--corner-col)";
    const CORNER_ROW = "var(--corner-row)";
    const LS_KEY = "rustys-h1-user-placements";
    const LS_ZERO = "rustys-h1-zero-mode";
    const LS_PLACE = "rustys-h1-place-mode";
    const LS_SAVES = "rustys-h1-layout-saves";
    const MAP_PAD_X = 30;

    const TYPES = {
      rusty: { c: "var(--rusty)", s: "R", label: "?ъ뒪??吏?6횞8" },
      rusty_in: { c: "var(--rusty-in)", s: "쨌", label: "吏??대?" },
      farm4: { c: "var(--farm4)", s: "4", label: "4횞4 諛? },
      farm3: { c: "var(--farm3)", s: "3", label: "3횞3 諛? },
      farm2: { c: "var(--farm2)", s: "2", label: "2횞2 諛? },
      pot: { c: "var(--pot)", s: "p", label: "?붾텇" },
      water: { c: "var(--water)", s: "W", label: "湲됱닔遊? },
      harvest: { c: "var(--harvest)", s: "v", label: "?섑솗遊? },
      bio: { c: "var(--bio)", s: "B", label: "諛붿씠?ㅻ큸" },
      converter: { c: "var(--converter)", s: "C", label: "?꾪솚湲? },
      well: { c: "var(--well)", s: "??, label: "?곕Ъ" },
      storage: { c: "var(--storage)", s: "S", label: "??μ쑀?? },
      haiku: { c: "var(--haiku)", s: "K", label: "?섏씠荑?吏? },
      bench: { c: "var(--bench)", s: "b", label: "踰ㅼ튂" },
      overlap: { c: "var(--overlap)", s: "!", label: "寃뱀묠" },
      path: { c: "var(--path)", s: "_", label: "?듬줈" },
      empty: { c: "var(--empty)", s: "", label: "鍮덉뭏" },
      river: { c: "var(--river)", s: "~", label: "媛? },
    };

    const RUSTY_DEF = { key: "rusty", label: "?ъ뒪??吏?6횞8", w: 6, h: 8 };
    const RIVER_DEF = { key: "river", label: "媛?(1移?", w: 1, h: 1, terrain: true };
    const ERASE_DEF = { key: "_erase", label: "吏?곌컻", erase: true };
    const CATALOG = [
      { key: "harvest", label: "?섑솗遊?, w: 2, h: 1 },
      { key: "farm4", label: "4횞4 諛?, w: 4, h: 4 },
      { key: "farm3", label: "3횞3 諛?, w: 3, h: 3 },
      { key: "farm2", label: "2횞2 諛?, w: 2, h: 2 },
      { key: "water", label: "湲됱닔遊?, w: 1, h: 2 },
      { key: "storage", label: "??μ쑀??, w: 2, h: 2 },
      { key: "well", label: "?곕Ъ", w: 2, h: 2 },
      { key: "converter", label: "?꾪솚湲?, w: 3, h: 3 },
      { key: "bio", label: "諛붿씠?ㅼ뿰猷뚮큸", w: 2, h: 1 },
      { key: "haiku", label: "?섏씠荑?吏?, w: 4, h: 4 },
      { key: "bench", label: "踰ㅼ튂", w: 2, h: 1 },
      { key: "pot", label: "?붾텇", w: 1, h: 1 },
    ];

    const state = {
      selected: null,
      recommendations: [],
      highlightAnchor: null,
      userPlacements: JSON.parse(localStorage.getItem(LS_KEY) || "[]"),
      zeroMode: localStorage.getItem(LS_ZERO) !== "false",
      placementMode: localStorage.getItem(LS_PLACE) || "free",
      drag: null,
      dragPreview: null,
      hoverPreview: null,
      fullLayoutPreview: null,
      fullLayoutWarnings: [],
    };

    function isRecommendMode() {
      return state.placementMode === "recommend";
    }

    function isFreePlaceMode() {
      return state.placementMode === "free";
    }

    const cellMap = {};
    D.cells.forEach((c) => { cellMap[`${c.x},${c.y}`] = c.state; });

    const saveRusty = D.rusty || D.fixed.find((p) => p.key === "rusty");

    function getMapBounds() {
      return {
        xMin: D.xMin - MAP_PAD_X,
        xMax: D.xMax + MAP_PAD_X,
        yMin: D.yMin,
        yMax: D.yMax,
      };
    }

    function cellState(x, y) {
      return cellMap[`${x},${y}`] || "empty";
    }

    function isInPadZone(x) {
      return x < D.xMin || x > D.xMax;
    }

    function isSaveRiver(x, y) {
      if (state.zeroMode) return false;
      return cellState(x, y) === "river";
    }

    function isUserRiver(x, y) {
      return state.userPlacements.some((p) => p.key === "river" && p.x === x && p.y === y);
    }

    function isRiverAt(x, y) {
      return isSaveRiver(x, y) || isUserRiver(x, y);
    }

    function getSaveRiverTiles() {
      if (D.rivers?.length) return D.rivers;
      const out = [];
      for (let y = D.yMin; y <= D.yMax; y++) {
        for (let x = D.xMin; x <= D.xMax; x++) {
          if (cellMap[`${x},${y}`] === "river") out.push({ x, y });
        }
      }
      return out;
    }

    function getRiverTiles() {
      const save = getSaveRiverTiles();
      const user = state.userPlacements
        .filter((p) => p.key === "river")
        .map((p) => ({ x: p.x, y: p.y }));
      return [...save, ...user];
    }

    function getCatalog() {
      const base = state.zeroMode ? [RUSTY_DEF, ...CATALOG] : CATALOG;
      const tools = isFreePlaceMode() ? [ERASE_DEF] : [];
      return [...tools, ...base, RIVER_DEF];
    }

    function findUserPlacementAt(x, y) {
      for (let i = state.userPlacements.length - 1; i >= 0; i--) {
        const p = state.userPlacements[i];
        if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return i;
      }
      return -1;
    }

    function removeUserPlacementAt(x, y) {
      const idx = findUserPlacementAt(x, y);
      if (idx < 0) return false;
      state.userPlacements.splice(idx, 1);
      saveUser();
      return true;
    }

    function getUserRusty() {
      return state.userPlacements.find((p) => p.key === "rusty");
    }

    /** ?쒕줈: ?쒕?????吏? ?몄씠釉?紐⑤뱶: ?몄씠釉?吏? 異붿쿇???좊졊 吏? (65,1). */
    function getHouseBounds() {
      const u = getUserRusty();
      if (u) return { x: u.x, y: u.y, w: u.w, h: u.h, L: u.x, R: u.x + u.w - 1, T: u.y, B: u.y + u.h - 1 };
      if (!state.zeroMode && saveRusty) {
        return {
          x: saveRusty.x, y: saveRusty.y, w: saveRusty.w, h: saveRusty.h,
          L: saveRusty.x, R: saveRusty.x + saveRusty.w - 1,
          T: saveRusty.y, B: saveRusty.y + saveRusty.h - 1,
        };
      }
      if (state.zeroMode) return null;
      return {
        x: 65, y: 0, w: 6, h: 8, L: 65, R: 70, T: 0, B: 7,
      };
    }

    function getGhostHouse() {
      return { x: 65, y: 0, w: 6, h: 8, L: 65, R: 70, T: 0, B: 7 };
    }

    function houseForRules() {
      return getHouseBounds() || (state.zeroMode ? null : getGhostHouse());
    }

    function isRiver(x, y) {
      return isRiverAt(x, y);
    }

    function isBuildable(x, y) {
      if (isRiverAt(x, y)) return false;
      const st = cellState(x, y);
      if (state.zeroMode) return st !== "building" && st !== "house_tile";
      if (isInPadZone(x)) return st === "empty";
      return st === "empty";
    }

    function canPlaceRiverAt(blocked, x, y) {
      if (isFreePlaceMode()) return canPlaceFree(blocked, x, y, 1, 1);
      const { xMin, xMax, yMin, yMax } = getMapBounds();
      if (x < xMin || x > xMax || y < yMin || y > yMax) return false;
      if (blocked.has(`${x},${y}`)) return false;
      if (isRiverAt(x, y)) return false;
      const st = cellState(x, y);
      if (st === "building" || st === "house_tile") return false;
      if (!state.zeroMode && !isInPadZone(x) && st !== "empty") return false;
      return true;
    }

    function placeRiverAt(x, y) {
      if (!canPlaceRiverAt(buildBlocked(), x, y)) return;
      state.userPlacements.push({
        key: "river", label: "媛?, w: 1, h: 1, x, y, source: "user", terrain: true,
      });
      state.hoverPreview = null;
      saveUser();
      renderAll();
    }

    function existingKeys() {
      const s = new Set();
      if (!state.zeroMode) D.fixed.forEach((p) => s.add(p.key));
      state.userPlacements.forEach((p) => s.add(p.key));
      return s;
    }

    function buildBlocked(excludeUserIdx = -1) {
      const blocked = new Map();
      const stamp = (p, src) => {
        for (let dy = 0; dy < p.h; dy++) {
          for (let dx = 0; dx < p.w; dx++) {
            blocked.set(`${p.x + dx},${p.y + dy}`, { key: p.key, src, anchor: p });
          }
        }
      };
      if (!state.zeroMode) D.fixed.forEach((p) => stamp(p, "fixed"));
      state.userPlacements.forEach((p, i) => {
        if (i === excludeUserIdx) return;
        stamp(p, "user");
      });
      return blocked;
    }

    function validatePlacement(x, y, w, h, blocked) {
      const { xMin, xMax, yMin, yMax } = getMapBounds();
      let outOfBounds = false;
      let overlap = false;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const px = x + dx, py = y + dy;
          if (px < xMin || px > xMax || py < yMin || py > yMax) {
            outOfBounds = true;
            continue;
          }
          if (blocked.has(`${px},${py}`)) overlap = true;
        }
      }
      return { valid: !outOfBounds && !overlap, outOfBounds, overlap };
    }

    function canPlaceFree(blocked, x, y, w, h) {
      return validatePlacement(x, y, w, h, blocked).valid;
    }

    function moveUserPlacement(idx, newX, newY) {
      const p = state.userPlacements[idx];
      if (!p) return false;
      const blocked = buildBlocked(idx);
      const ok = isFreePlaceMode()
        ? canPlaceFree(blocked, newX, newY, p.w, p.h)
        : canPlaceAt(blocked, newX, newY, p.w, p.h);
      if (!ok) return false;
      p.x = newX;
      p.y = newY;
      saveUser();
      return true;
    }

    function getAnchorFromPointerCell(wx, wy, p, grabDx, grabDy) {
      return { x: wx - grabDx, y: wy - grabDy };
    }

    function startDrag(e, userIdx, wx, wy) {
      if (!isFreePlaceMode()) return;
      const p = state.userPlacements[userIdx];
      if (!p) return;
      e.preventDefault();
      const grabDx = wx - p.x;
      const grabDy = wy - p.y;
      state.hoverPreview = null;
      state.drag = {
        idx: userIdx,
        grabDx,
        grabDy,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
      };
      state.dragPreview = { x: p.x, y: p.y, valid: true };
      if (e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId);
      renderMap();
    }

    function updateDragPreview(clientX, clientY) {
      if (!state.drag) return;
      const el = document.elementFromPoint(clientX, clientY);
      const cell = el?.closest?.("[data-wx]") || (el?.dataset?.wx ? el : null);
      if (!cell?.dataset?.wx) return;
      const wx = +cell.dataset.wx;
      const wy = +cell.dataset.wy;
      const p = state.userPlacements[state.drag.idx];
      const anchor = getAnchorFromPointerCell(wx, wy, p, state.drag.grabDx, state.drag.grabDy);
      const blocked = buildBlocked(state.drag.idx);
      const valid = canPlaceFree(blocked, anchor.x, anchor.y, p.w, p.h);
      const prev = state.dragPreview;
      if (prev && prev.x === anchor.x && prev.y === anchor.y && prev.valid === valid) return;
      state.drag.moved = state.drag.moved || Math.hypot(clientX - state.drag.startX, clientY - state.drag.startY) > 4;
      state.dragPreview = { x: anchor.x, y: anchor.y, valid };
      renderMap();
    }

    function endDrag(e) {
      if (!state.drag) return;
      try {
        if (e?.target?.releasePointerCapture && e.pointerId != null) {
          e.target.releasePointerCapture(e.pointerId);
        }
      } catch (_) { /* ignore */ }
      if (state.drag.moved && state.dragPreview?.valid) {
        moveUserPlacement(state.drag.idx, state.dragPreview.x, state.dragPreview.y);
      }
      state.drag = null;
      state.dragPreview = null;
      renderAll();
    }

    function canPlaceAt(blocked, x, y, w, h) {
      const { xMin, xMax, yMin, yMax } = getMapBounds();
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const px = x + dx, py = y + dy;
          if (px < xMin || px > xMax || py < yMin || py > yMax) return false;
          if (blocked.has(`${px},${py}`)) return false;
          if (!isBuildable(px, py)) return false;
        }
      }
      return true;
    }

    function overlapsHouse(x, y, w, h) {
      const hse = houseForRules() || (state.zeroMode ? getGhostHouse() : null);
      if (!hse) return false;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const px = x + dx, py = y + dy;
          if (px >= hse.L && px <= hse.R && py >= hse.T && py <= hse.B) return true;
        }
      }
      return false;
    }

    const BIOME = window.PLACEMENT_RULES.detectBiome(D);

    function getHouseForRules() {
      return houseForRules() || getGhostHouse();
    }

    function getRecommendations(building) {
      const blocked = buildBlocked();
      return window.PLACEMENT_RULES.rankCandidates(
        building,
        blocked,
        getHouseForRules(),
        BIOME,
        (bl, x, y, w, h) => canPlaceAt(bl, x, y, w, h),
        D.xMin,
        D.xMax,
        D.yMin,
        D.yMax
      );
    }

    function buildBaseGrid() {
      const { xMin, xMax, yMin, yMax } = getMapBounds();
      const { fixed } = D;
      const gw = xMax - xMin + 1, gh = yMax - yMin + 1;
      const grid = Array.from({ length: gh }, () =>
        Array.from({ length: gw }, () => ({ key: "empty", tip: "", anchor: false, visual: false, rank: 0, rec: false }))
      );

      function stampUser(p, tag, userIdx) {
        const moving = tag.includes("?대룞");
        const tip = `${p.label} ${p.w}횞${p.h} @(${p.x},${p.y}) [${tag}]${isFreePlaceMode() && !moving ? " 쨌 ?쒕옒洹몃줈 ?대룞" : ""}`;
        for (let dy = 0; dy < p.h; dy++) {
          for (let dx = 0; dx < p.w; dx++) {
            const x = p.x + dx, y = p.y + dy;
            const gx = x - xMin, gy = y - yMin;
            if (!grid[gy]?.[gx]) continue;
            grid[gy][gx] = {
              key: p.key, tip, anchor: dx === 0 && dy === 0,
              visual: false, rank: 0, rec: false,
              userIdx, userSim: true,
            };
          }
        }
      }

      if (!state.zeroMode) {
        const order = [...fixed].sort((a, b) => {
          const rank = { rusty: 0, converter: 1, well: 1, farm4: 2, water: 3 };
          return (rank[a.key] ?? 9) - (rank[b.key] ?? 9);
        });
        const farm = fixed.find((p) => p.key === "farm4");
        const rustyFix = fixed.find((p) => p.key === "rusty");
        order.forEach((p) => {
          const tag = p.source === "save" ? "?몄씠釉? : p.source === "visual" ? "怨좎젙" : "怨좎젙";
          for (let dy = 0; dy < p.h; dy++) {
            for (let dx = 0; dx < p.w; dx++) {
              const x = p.x + dx, y = p.y + dy;
              const gx = x - xMin, gy = y - yMin;
              if (!grid[gy]?.[gx]) continue;
              let key = p.key;
              if (farm && rustyFix && p.key === "farm4") {
                const inF = x >= farm.x && x < farm.x + farm.w && y >= farm.y && y < farm.y + farm.h;
                const inR = x >= rustyFix.x && x < rustyFix.x + rustyFix.w && y >= rustyFix.y && y < rustyFix.y + rustyFix.h;
                if (inF && inR) key = "overlap";
              }
              grid[gy][gx] = {
                key, tip: `${p.label} @(${p.x},${p.y}) [${tag}]`,
                anchor: dx === 0 && dy === 0, visual: p.source === "visual", rank: 0, rec: false,
              };
            }
          }
        });
        if (rustyFix) {
          for (let dy = 0; dy < rustyFix.h; dy++) {
            for (let dx = 0; dx < rustyFix.w; dx++) {
              const x = rustyFix.x + dx, y = rustyFix.y + dy;
              const gx = x - xMin, gy = y - yMin;
              const g = grid[gy][gx];
              if (g.key === "empty") {
                const st = cellMap[`${x},${y}`];
                grid[gy][gx] = {
                  key: st === "house_tile" ? "rusty_in" : "path",
                  tip: `吏??곸뿭 (${x},${y})`, anchor: false, visual: false, rank: 0, rec: false,
                };
              }
            }
          }
        }
      }

      state.userPlacements.forEach((p, i) => {
        if (state.drag?.idx === i && state.dragPreview) {
          stampUser({ ...p, x: state.dragPreview.x, y: state.dragPreview.y }, "?쒕?쨌?대룞以?, i);
        } else {
          stampUser(p, "?쒕?", i);
        }
      });

      if (state.dragPreview) {
        const dp = state.dragPreview;
        const p = state.userPlacements[state.drag.idx];
        if (p) {
          for (let dy = 0; dy < p.h; dy++) {
            for (let dx = 0; dx < p.w; dx++) {
              const x = dp.x + dx, y = dp.y + dy;
              const gx = x - xMin, gy = y - yMin;
              const g = grid[gy]?.[gx];
              if (!g) continue;
              g.dragGhost = dp.valid ? "ok" : "bad";
            }
          }
        }
      }

      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          const g = grid[gy][gx];
          if (g.key !== "empty") continue;
          const x = gx + xMin, y = gy + yMin;
          if (isRiver(x, y)) {
            grid[gy][gx] = { key: "river", tip: `媛?(${x},${y})`, anchor: false, visual: false, rank: 0, rec: false };
          } else {
            const pad = isInPadZone(x);
            grid[gy][gx] = {
              key: "empty",
              tip: pad ? `?뺤옣 援ъ뿭 (${x},${y})` : `鍮?移?(${x},${y})`,
              anchor: false, visual: false, rank: 0, rec: false, padZone: pad,
            };
          }
        }
      }

      return { grid, gw, gh, xMin, yMin };
    }

    function findRecAt(x, y) {
      return state.recommendations.find(
        (r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
      );
    }

    let mapRenderPending = false;

    function scheduleMapRender() {
      if (mapRenderPending) return;
      mapRenderPending = true;
      requestAnimationFrame(() => {
        mapRenderPending = false;
        renderMap();
      });
    }

    function clearHoverPreview() {
      if (!state.hoverPreview) return;
      state.hoverPreview = null;
      scheduleMapRender();
    }

    function setHoverFromCell(wx, wy) {
      if (!isFreePlaceMode() || !state.selected || state.selected.erase || state.drag) return;
      const b = state.selected;
      const w = b.terrain || b.key === "river" ? 1 : (b.w || 1);
      const h = b.terrain || b.key === "river" ? 1 : (b.h || 1);
      const blocked = buildBlocked();
      const v = validatePlacement(wx, wy, w, h, blocked);
      const prev = state.hoverPreview;
      if (prev && prev.x === wx && prev.y === wy && prev.valid === v.valid) return;
      state.hoverPreview = { x: wx, y: wy, w, h, valid: v.valid, key: b.key };
      scheduleMapRender();
    }

    function applyHoverPreview(grid, xMin, yMin) {
      const hp = state.hoverPreview;
      if (!hp) return;
      for (let dy = 0; dy < hp.h; dy++) {
        for (let dx = 0; dx < hp.w; dx++) {
          const x = hp.x + dx, y = hp.y + dy;
          const gx = x - xMin, gy = y - yMin;
          const g = grid[gy]?.[gx];
          if (!g) continue;
          g.placePreview = hp.valid ? "ok" : "bad";
        }
      }
    }

    function applyFreeValidCells(grid, xMin, yMin, building) {
      if (!building) return;
      const blocked = buildBlocked();
      if (building.key === "river") {
        for (let gy = 0; gy < grid.length; gy++) {
          for (let gx = 0; gx < grid[gy].length; gx++) {
            const g = grid[gy][gx];
            if (g.key !== "empty") continue;
            const x = gx + xMin, y = gy + yMin;
            if (canPlaceRiverAt(blocked, x, y)) {
              g.riverValid = true;
              g.tip = `媛?諛곗튂 (${x},${y}) ???대┃`;
            }
          }
        }
        return;
      }
      if (building.terrain) return;
      for (let gy = 0; gy < grid.length; gy++) {
        for (let gx = 0; gx < grid[gy].length; gx++) {
          const g = grid[gy][gx];
          if (g.key !== "empty") continue;
          const x = gx + xMin, y = gy + yMin;
          if (canPlaceAt(blocked, x, y, building.w, building.h)) {
            g.freeValid = true;
            g.tip = `諛곗튂 媛???듭빱 (${x},${y}) ???대┃`;
          }
        }
      }
    }

    function applyRecommendations(grid, xMin, yMin) {
      for (const r of state.recommendations) {
        for (let dy = 0; dy < r.h; dy++) {
          for (let dx = 0; dx < r.w; dx++) {
            const gx = r.x + dx - xMin, gy = r.y + dy - yMin;
            const g = grid[gy]?.[gx];
            if (!g || g.key !== "empty") continue;
            g.rec = true;
            g.rank = r.rank;
            g.key = "rec";
            g.recKey = r.key;
            g.recAnchor = dx === 0 && dy === 0;
            g.tip = `#${r.rank} ${r.label} @(${r.x},${r.y}) ??${r.reasons.join(", ")}`;
          }
        }
      }
    }

    function renderMap() {
      const base = buildBaseGrid();
      let { grid, gw, gh, xMin, yMin } = base;
      if (state.fullLayoutPreview?.length) applyFullLayoutPreview(grid, xMin, yMin);
      if (state.selected?.terrain && !isFreePlaceMode()) { /* 媛??꾩튂留??쒖떆 */ }
      else if (state.selected && isRecommendMode()) applyRecommendations(grid, xMin, yMin);
      else if (state.selected && isFreePlaceMode() && !state.selected.erase) {
        applyHoverPreview(grid, xMin, yMin);
      }

      const mapBox = document.getElementById("map-box");
      if (mapBox) {
        mapBox.classList.toggle(
          "place-active",
          !!(isFreePlaceMode() && state.selected && !state.selected.erase && !state.drag)
        );
      }

      const root = document.getElementById("map-root");
      root.innerHTML = "";
      const map = document.createElement("div");
      map.className = "map";
      map.style.gridTemplateColumns = `${CORNER_COL} repeat(${gw}, ${TILE})`;
      map.style.gridTemplateRows = `${CORNER_ROW} repeat(${gh}, ${TILE})`;

      const c0 = document.createElement("div");
      c0.className = "corner";
      c0.style.width = CORNER_COL;
      c0.style.height = CORNER_ROW;
      map.appendChild(c0);

      for (let gx = 0; gx < gw; gx++) {
        const h = document.createElement("div");
        h.className = "corner";
        h.style.width = TILE;
        h.style.height = CORNER_ROW;
        h.textContent = gx + xMin;
        map.appendChild(h);
      }

      for (let gy = 0; gy < gh; gy++) {
        const yl = document.createElement("div");
        yl.className = "corner";
        yl.style.width = CORNER_COL;
        yl.style.height = TILE;
        yl.textContent = "y" + (gy + yMin);
        map.appendChild(yl);

        for (let gx = 0; gx < gw; gx++) {
          const g = grid[gy][gx];
          const isRecCell = g.rec && g.rank;
          const isRecAnchor = isRecCell && g.recAnchor;
          const isUserSim = g.userSim === true;
          let typeKey = g.recKey && isRecCell ? g.recKey : g.key;
          const t = TYPES[typeKey] || TYPES.empty;

          const d = document.createElement("div");
          d.className = "cell " + g.key;
          if (g.visual) d.classList.add("visual");
          if (isRecCell) {
            d.classList.add("rec");
            if (g.rank === 1) d.classList.add("rec-best");
          }
          if (isUserSim) {
            d.classList.add("user-sim");
            if (g.anchor) d.classList.add("user-placed");
            if (state.drag?.idx === g.userIdx) d.classList.add("dragging");
          }
          if (g.dragGhost === "ok") d.classList.add("drag-ghost-ok");
          if (g.dragGhost === "bad") d.classList.add("drag-ghost-bad");
          if (g.placePreview === "ok") d.classList.add("preview-ok");
          if (g.placePreview === "bad") d.classList.add("preview-bad");
          if (g.layoutPreview) {
            d.classList.add("layout-preview");
            const pk = g.layoutPreviewKey;
            d.style.background = TYPES[pk]?.c || "var(--rec)";
            d.style.opacity = g.layoutPreviewAnchor ? "0.52" : "0.38";
          }
          const wx = gx + xMin, wy = gy + yMin;
          d.dataset.wx = String(wx);
          d.dataset.wy = String(wy);
          d.style.width = TILE;
          d.style.height = TILE;
          d.style.touchAction = isUserSim && isFreePlaceMode() ? "none" : "";

          if (!g.layoutPreview) {
            if (g.key === "rec" && isRecCell) {
              d.style.background = TYPES[g.recKey]?.c || "var(--rec)";
              d.style.opacity = isRecAnchor ? "0.9" : "0.55";
            } else {
              d.style.background = t.c;
            }
          }

          if (g.layoutPreview && g.layoutPreviewAnchor && g.layoutPreviewLabel) {
            d.textContent = "";
            const lbl = document.createElement("span");
            lbl.className = "layout-label";
            lbl.textContent = g.layoutPreviewLabel;
            d.appendChild(lbl);
          } else {
            d.textContent = (g.anchor || isRecAnchor) ? (TYPES[isRecCell ? g.recKey : g.key]?.s || t.s) : (g.key === "river" || g.key === "path" ? t.s : "");
          }
          if (g.anchor) d.classList.add("anchor");
          if (g.tip) d.setAttribute("data-tip", g.tip);

          if (isRecAnchor) {
            const badge = document.createElement("span");
            badge.className = "rank";
            badge.textContent = g.rank;
            d.appendChild(badge);
          }

          const isErase = state.selected?.erase && isFreePlaceMode();
          const canFreePlace = isFreePlaceMode() && state.selected && !state.selected.erase;
          const clickable =
            (isErase && isUserSim)
            || canFreePlace
            || (g.key === "empty" && (isRecCell || g.freeValid || g.riverValid));
          if (clickable) {
            d.addEventListener("click", () => onCellClick(wx, wy));
          }
          if (canFreePlace) {
            d.addEventListener("mouseenter", () => setHoverFromCell(wx, wy));
          }
          if (isUserSim && isFreePlaceMode() && g.userIdx != null && !isErase) {
            d.addEventListener("pointerdown", (e) => startDrag(e, g.userIdx, wx, wy));
          }

          if (g.padZone && g.key === "empty") d.classList.add("pad-zone");
          if (g.freeValid && isFreePlaceMode()) d.classList.add("free-valid");
          if (g.riverValid && isFreePlaceMode()) d.classList.add("river-valid");
          if (state.selected?.key === "river" && g.key === "river" && !isFreePlaceMode()) {
            d.classList.add("river-pick");
          }
          const ha = state.highlightAnchor;
          if (ha && ha.riverZone) {
            const z = ha.riverZone;
            if (wx >= z.xMin && wx <= z.xMax && wy >= z.yMin && wy <= z.yMax) {
              d.classList.add("rec-best");
            }
          } else if (ha && ha.x === wx && ha.y === wy) {
            d.classList.add("rec-best");
          }

          if (g.key === "river" || isRecCell) {
            d.style.cursor = state.selected ? "pointer" : d.style.cursor;
          }

          map.appendChild(d);
        }
      }
      root.appendChild(map);
    }

    function onCellClick(x, y) {
      if (!state.selected) return;
      if (state.selected.erase && isFreePlaceMode()) {
        if (removeUserPlacementAt(x, y)) renderAll();
        return;
      }
      if (state.selected.terrain) {
        if (isFreePlaceMode()) {
          placeRiverAt(x, y);
          return;
        }
        if (isRiverAt(x, y)) {
          state.highlightAnchor = { x, y };
          renderMap();
        }
        return;
      }
      const b = state.selected;
      const blocked = buildBlocked();

      if (isFreePlaceMode()) {
        const w = b.key === "river" ? 1 : b.w;
        const h = b.key === "river" ? 1 : b.h;
        if (canPlaceFree(blocked, x, y, w, h)) {
          placeBuilding({ ...b, x, y, label: b.label, w, h, key: b.key });
        }
        return;
      }

      const rec = findRecAt(x, y);
      if (rec) {
        placeBuilding(rec);
        return;
      }
      if (canPlaceAt(blocked, x, y, b.w, b.h)) {
        const r = window.PLACEMENT_RULES.scorePlacement(
          b.key, x, y, b.w, b.h, blocked, getHouseForRules(), BIOME
        );
        if (r.score > -9999) {
          placeBuilding({ ...b, x, y, score: r.score, reasons: r.reasons, label: b.label, rule: r.rule, w: b.w, h: b.h, key: b.key });
        }
      }
    }

    function placeBuilding(p) {
      if (isRecommendMode() && p.key !== "rusty" && state.zeroMode && !getUserRusty()) {
        if (!confirm("?ъ뒪??吏묒쓣 ?꾩쭅 ?먯? ?딆븯?듬땲?? 洹몃옒??諛곗튂?좉퉴??")) return;
      }
      const single = ["rusty", "harvest", "haiku", "converter", "well"];
      const exists = p.key !== "river" && state.userPlacements.some((u) => u.key === p.key && single.includes(p.key));
      if (exists && single.includes(p.key)) {
        if (!confirm(`${p.label}?(?? ?대? ?덉뒿?덈떎. 異붽??좉퉴??`)) return;
      }
      state.userPlacements.push({
        key: p.key, label: p.label, w: p.w, h: p.h, x: p.x, y: p.y, source: "user",
      });
      state.hoverPreview = null;
      saveUser();
      if (isFreePlaceMode() && state.selected) {
        renderAll();
        return;
      }
      selectBuilding(state.selected, false);
      renderAll();
    }

    function saveUser() {
      localStorage.setItem(LS_KEY, JSON.stringify(state.userPlacements));
    }

    function getSavedLayouts() {
      try {
        return JSON.parse(localStorage.getItem(LS_SAVES) || "[]");
      } catch (_) {
        return [];
      }
    }

    function persistSavedLayouts(list) {
      localStorage.setItem(LS_SAVES, JSON.stringify(list.slice(0, 24)));
    }

    function saveCurrentLayout(name) {
      const label = (name || "").trim() || `諛곗튂 ${new Date().toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
      const entry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: label,
        savedAt: new Date().toISOString(),
        zeroMode: state.zeroMode,
        placements: JSON.parse(JSON.stringify(state.userPlacements)),
      };
      const saves = getSavedLayouts();
      saves.unshift(entry);
      persistSavedLayouts(saves);
      document.getElementById("save-name").value = "";
      renderSavedLayouts();
      return entry;
    }

    function loadSavedLayout(id) {
      const entry = getSavedLayouts().find((s) => s.id === id);
      if (!entry) return;
      state.userPlacements = JSON.parse(JSON.stringify(entry.placements));
      state.zeroMode = !!entry.zeroMode;
      localStorage.setItem(LS_ZERO, state.zeroMode ? "true" : "false");
      state.fullLayoutPreview = null;
      state.fullLayoutWarnings = [];
      saveUser();
      updateModeUI();
      renderAll();
    }

    function deleteSavedLayout(id) {
      persistSavedLayouts(getSavedLayouts().filter((s) => s.id !== id));
      renderSavedLayouts();
    }

    function renderSavedLayouts() {
      const ul = document.getElementById("saved-list");
      if (!ul) return;
      const saves = getSavedLayouts();
      if (!saves.length) {
        ul.innerHTML = "<li style='color:var(--muted)'>??λ맂 諛곗튂 ?놁쓬</li>";
        return;
      }
      ul.innerHTML = "";
      saves.forEach((s) => {
        const li = document.createElement("li");
        const n = s.placements?.length || 0;
        li.innerHTML = `<span title="${s.savedAt}">${s.name} (${n})</span>`;
        const load = document.createElement("button");
        load.textContent = "遺덈윭";
        load.addEventListener("click", () => {
          if (state.userPlacements.length && !confirm("?꾩옱 ?쒕? 諛곗튂瑜???뼱?멸퉴??")) return;
          loadSavedLayout(s.id);
        });
        const del = document.createElement("button");
        del.textContent = "횞";
        del.addEventListener("click", () => deleteSavedLayout(s.id));
        li.appendChild(load);
        li.appendChild(del);
        ul.appendChild(li);
      });
    }

    function getSkipKeysForFullRec() {
      const s = new Set();
      if (!state.zeroMode) D.fixed.forEach((p) => s.add(p.key));
      state.userPlacements.forEach((p) => {
        if (["rusty", "harvest", "converter", "well", "haiku", "storage"].includes(p.key)) s.add(p.key);
      });
      return [...s];
    }

    function runFullLayoutRecommend() {
      const blocked = buildBlocked();
      const catalog = state.zeroMode ? [RUSTY_DEF, ...CATALOG] : CATALOG;
      const result = window.PLACEMENT_RULES.recommendFullLayout({
        blocked,
        houseBounds: getHouseForRules(),
        biome: BIOME,
        canPlaceAt,
        xMin: D.xMin,
        xMax: D.xMax,
        yMin: D.yMin,
        yMax: D.yMax,
        catalog,
        skipKeys: getSkipKeysForFullRec(),
      });
      state.fullLayoutPreview = result.placements;
      state.fullLayoutWarnings = result.warnings || [];
      document.body.classList.toggle("full-layout-preview", state.fullLayoutPreview.length > 0);
      const hint = result.placements.length
        ? `?쇨큵 異붿쿇 ${result.placements.length}媛???諛섑닾紐??쒖떆 쨌 ?뚯쟻?⒲띿쑝濡??쒕???諛섏쁺`
        : "?쇨큵 異붿쿇 ?ㅽ뙣 ??鍮?移?遺議?;
      if (state.fullLayoutWarnings.length) {
        document.getElementById("mode-hint").textContent = hint + " 쨌 " + state.fullLayoutWarnings.join(", ");
      } else {
        document.getElementById("mode-hint").textContent = hint;
      }
      renderAll();
    }

    function clearFullLayoutPreview() {
      state.fullLayoutPreview = null;
      state.fullLayoutWarnings = [];
      document.body.classList.remove("full-layout-preview");
      renderAll();
    }

    function applyFullLayoutToUser() {
      if (!state.fullLayoutPreview?.length) {
        alert("癒쇱? ?뚯씪愿?異붿쿇?띿쓣 ?ㅽ뻾?섏꽭??");
        return;
      }
      if (state.userPlacements.length && !confirm("異붿쿇?덉쓣 ?쒕? 諛곗튂??異붽??좉퉴?? (湲곗〈 諛곗튂 ?좎?)")) return;
      state.fullLayoutPreview.forEach((p) => {
        state.userPlacements.push({
          key: p.key,
          label: p.label,
          w: p.w,
          h: p.h,
          x: p.x,
          y: p.y,
          source: "user",
          reasons: p.reasons,
        });
      });
      state.fullLayoutPreview = null;
      state.fullLayoutWarnings = [];
      document.body.classList.remove("full-layout-preview");
      saveUser();
      renderAll();
    }

    function applyFullLayoutPreview(grid, xMin, yMin) {
      for (const p of state.fullLayoutPreview || []) {
        for (let dy = 0; dy < p.h; dy++) {
          for (let dx = 0; dx < p.w; dx++) {
            const x = p.x + dx, y = p.y + dy;
            const gx = x - xMin, gy = y - yMin;
            const g = grid[gy]?.[gx];
            if (!g) continue;
            g.layoutPreview = true;
            g.layoutPreviewKey = p.key;
            g.layoutPreviewLabel = p.label;
            g.layoutPreviewAnchor = dx === 0 && dy === 0;
          }
        }
      }
    }

    function selectBuilding(b, rerenderRec = true) {
      state.selected = b;
      state.highlightAnchor = null;
      state.hoverPreview = null;
      document.body.classList.toggle("erase-mode", !!(b?.erase && isFreePlaceMode()));
      if (b?.erase) {
        state.recommendations = [];
        document.getElementById("mode-hint").textContent =
          "?뚯??곌컻?????쒕?濡???嫄대Ъ쨌媛?移몄쓣 ?대┃????젣 (紐⑸줉????젣 踰꾪듉??媛??";
        document.getElementById("rec-title").textContent = "??젣";
      } else if (b?.terrain) {
        state.recommendations = [];
        if (isFreePlaceMode()) {
          const n = state.userPlacements.filter((p) => p.key === "river").length;
          document.getElementById("mode-hint").textContent =
            `?뚭컯????留듭뿉 ?몃쾭(珥덈줉/鍮④컯) ???대┃ 쨌 ?쒕? ${n}移?;
          document.getElementById("rec-title").textContent = "媛?諛곗튂";
        } else {
          const n = getRiverTiles().length;
          document.getElementById("mode-hint").textContent =
            `?뚭컯??${n}移???嫄댁꽕 遺덇? 쨌 留듭뿉???꾩튂 ?뺤씤`;
          document.getElementById("rec-title").textContent = "媛??꾩튂";
        }
      } else if (b) {
        if (isRecommendMode()) {
          state.recommendations = getRecommendations(b);
          const bm = window.PLACEMENT_RULES.biomeMods(BIOME);
          let hint = `??{b.label}??異붿쿇 ${state.recommendations.length}怨?쨌 ${bm.label} 쨌 踰덊샇쨌紐⑸줉 ?대┃`;
          if (state.zeroMode && b.key !== "rusty" && !getUserRusty()) {
            hint += " (吏?誘몃같移???65,0 湲곗?)";
          }
          document.getElementById("mode-hint").textContent = hint;
          document.getElementById("rec-title").textContent = "異붿쿇 ?꾩튂";
        } else {
          state.recommendations = [];
          document.getElementById("mode-hint").textContent =
            `??{b.label}????留??꾨Т 移몄뿉 ?몃쾭(珥덈줉/鍮④컯) ???대┃ 쨌 寃뱀묠쨌留?諛뽰? 諛곗튂 遺덇?`;
          document.getElementById("rec-title").textContent = "?먯쑀 諛곗튂";
        }
      } else {
        state.recommendations = [];
        document.getElementById("mode-hint").textContent = isFreePlaceMode()
          ? "?먯쑀 諛곗튂: 嫄대Ъ ?좏깮 ??鍮?移??대┃. ?앸굹硫??뚢몼 異붿쿇 紐⑤뱶??
          : "異붿쿇 紐⑤뱶: 嫄대Ъ ?좏깮 ??異붿쿇 ?꾩튂 ?뺤씤";
        document.getElementById("rec-title").textContent = isFreePlaceMode() ? "?먯쑀 諛곗튂" : "異붿쿇 ?꾩튂";
      }
      if (rerenderRec) renderRecList();
      renderCatalog();
      renderMap();
    }

    function renderRecList() {
      const ul = document.getElementById("rec-list");
      ul.innerHTML = "";
      if (state.fullLayoutPreview?.length) {
        const li = document.createElement("li");
        li.style.fontWeight = "600";
        li.innerHTML = `?쇨큵 異붿쿇 <strong>${state.fullLayoutPreview.length}</strong>媛?嫄대Ъ`;
        ul.appendChild(li);
        state.fullLayoutPreview.forEach((p) => {
          const item = document.createElement("li");
          item.style.fontSize = "0.65rem";
          item.innerHTML = `<span class="n" style="background:${TYPES[p.key]?.c || "#5a7a4a"}">쨌</span>` +
            `${p.label} (${p.x},${p.y})`;
          if (p.reasons?.[0]) {
            item.title = p.reasons.join(" 쨌 ");
          }
          ul.appendChild(item);
        });
        if (state.fullLayoutWarnings?.length) {
          const w = document.createElement("li");
          w.style.color = "#a44";
          w.style.fontSize = "0.62rem";
          w.textContent = state.fullLayoutWarnings.join(" 쨌 ");
          ul.appendChild(w);
        }
        return;
      }
      if (!state.selected) {
        ul.innerHTML = "<li style='color:var(--muted)'>嫄대Ъ쨌媛뺤쓣 ?좏깮?섏꽭??</li>";
        if (isFreePlaceMode()) {
          const div = document.createElement("div");
          div.className = "rec-panel-muted";
          div.innerHTML = "湲곕낯? <strong>?먯쑀 諛곗튂</strong>?낅땲?? 留듭뿉 ?먰븯???濡??먯꽭??";
          ul.appendChild(div);
        }
        return;
      }
      if (state.selected.erase) {
        const n = state.userPlacements.length;
        const li = document.createElement("li");
        li.innerHTML = `?쒕? 諛곗튂 <strong>${n}</strong>媛???留듭뿉???대┃?섍굅???꾨옒 紐⑸줉?먯꽌 ??젣`;
        ul.appendChild(li);
        return;
      }
      if (isFreePlaceMode() && !state.selected.erase) {
        const li = document.createElement("li");
        li.style.color = "var(--muted)";
        li.innerHTML =
          `??{state.selected.label}????<strong>珥덈줉</strong>=諛곗튂 媛??쨌 <strong>鍮④컯</strong>=寃뱀묠/留?諛?쨌 ?쒕옒洹몃줈 ?대룞`;
        ul.appendChild(li);
        const div = document.createElement("div");
        div.className = "rec-panel-muted";
        div.innerHTML = "諛곗튂 ???뚯씠?꾨씪??異붿쿇:";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "??異붿쿇 紐⑤뱶";
        btn.addEventListener("click", () => setPlacementMode("recommend"));
        div.appendChild(btn);
        ul.appendChild(div);
        return;
      }
      if (state.selected.terrain) {
        const zones = D.riverZones || [];
        if (!zones.length) {
          ul.innerHTML = "<li style='color:var(--muted)'>媛??곗씠???놁쓬 ??export ???덈줈怨좎묠</li>";
          return;
        }
        zones.forEach((z, i) => {
          const li = document.createElement("li");
          li.innerHTML = `<span class="n" style="background:#3a6a9a">~</span>` +
            `<strong>${z.label}</strong><br>` +
            `<span style="color:var(--muted);font-size:0.72rem">嫄댁꽕 遺덇? 쨌 ?대┃ ??留듭뿉??媛뺤“</span>`;
          li.addEventListener("click", () => {
            state.highlightAnchor = { x: z.xMin, y: z.yMin, riverZone: z };
            renderMap();
            document.querySelectorAll(".rec-list li").forEach((el, j) => {
              el.classList.toggle("active", j === i);
            });
          });
          ul.appendChild(li);
        });
        return;
      }
      if (!state.recommendations.length) {
        ul.innerHTML = "<li style='color:var(--muted)'>鍮?移몄씠 ?녾굅??洹쒖튃??諛곗튂 遺덇??낅땲??</li>";
        return;
      }
      state.recommendations.forEach((r) => {
        const li = document.createElement("li");
        const altTag = r.alt ? ' <span style="color:#6a5a3a;font-size:0.68rem">[???</span>' : "";
        li.innerHTML = `<span class="n ${r.rank === 1 ? "best" : ""}">${r.rank}</span>` +
          `<strong>(${r.x},${r.y})</strong> ${r.label}` +
          `<span style="font-size:0.72rem;color:#2a6a2a;margin-left:4px">?⑥쑉 ${r.efficiency ?? "??}%</span>${altTag}` +
          `<br><span style="color:var(--muted);font-size:0.72rem">${r.reasons.join(" 쨌 ")}</span>`;
        li.addEventListener("click", () => {
          state.highlightAnchor = { x: r.x, y: r.y };
          renderRecList();
          document.querySelectorAll(".rec-list li").forEach((el, i) => {
            el.classList.toggle("active", state.recommendations[i] === r);
          });
          renderMap();
        });
        li.addEventListener("dblclick", () => placeBuilding(r));
        ul.appendChild(li);
      });
    }

    function renderCatalog() {
      const el = document.getElementById("catalog");
      el.innerHTML = "";
      const have = existingKeys();
      getCatalog().forEach((b) => {
        const btn = document.createElement("button");
        if (b.erase) {
          btn.classList.add("erase");
          btn.classList.toggle("active", state.selected?.erase === true);
          btn.innerHTML = `<span>??/span><span>${b.label}</span><span class="meta">??젣</span>`;
          btn.addEventListener("click", () => {
            selectBuilding(state.selected?.erase ? null : b);
          });
          el.appendChild(btn);
          return;
        }
        if (b.terrain) {
          btn.classList.add("terrain");
          btn.classList.toggle("active", state.selected?.key === "river");
          btn.innerHTML = `<span class="swatch" style="background:var(--river)"></span>` +
            `<span>${b.label}</span><span class="meta">${isFreePlaceMode() ? "1횞1 諛곗튂" : "?꾩튂留?}</span>`;
          btn.title = isFreePlaceMode() ? "鍮?移??대┃??媛?諛곗튂" : "媛?????꾩튂 ?뺤씤";
          btn.addEventListener("click", () => {
            selectBuilding(state.selected?.key === "river" ? null : b);
          });
          el.appendChild(btn);
          return;
        }
        const single = ["rusty", "harvest", "converter", "well"];
        const disabled = !isFreePlaceMode() && single.includes(b.key) && have.has(b.key);
        btn.disabled = disabled;
        btn.classList.toggle("active", state.selected?.key === b.key);
        btn.innerHTML = `<span class="swatch" style="background:${TYPES[b.key]?.c || "#888"}"></span>` +
          `<span>${b.label}</span><span class="meta">${b.w}횞${b.h}</span>`;
        if (disabled) btn.title = "?대? 諛곗튂??;
        btn.addEventListener("click", () => {
          if (disabled) return;
          selectBuilding(state.selected?.key === b.key ? null : b);
        });
        el.appendChild(btn);
      });
    }

    function renderPlacedList() {
      const ul = document.getElementById("placed-list");
      ul.innerHTML = "";
      if (!state.userPlacements.length) {
        ul.innerHTML = "<li style='color:var(--muted)'>?놁쓬</li>";
        return;
      }
      state.userPlacements.forEach((p, i) => {
        const li = document.createElement("li");
        li.innerHTML = `<span>${p.label} (${p.x},${p.y})</span>`;
        const rm = document.createElement("button");
        rm.textContent = "??젣";
        rm.addEventListener("click", () => {
          state.userPlacements.splice(i, 1);
          saveUser();
          renderAll();
        });
        li.appendChild(rm);
        ul.appendChild(li);
      });
    }

    function renderFixedList() {
      const ul = document.getElementById("fixed-list");
      ul.innerHTML = "";
      const riverItems = D.riverZones || [];
      riverItems.forEach((z) => {
        const li = document.createElement("li");
        li.innerHTML = `<strong>媛?/strong> ${z.label} <span class="tag" style="background:#d0e4f4">吏??/span>`;
        ul.appendChild(li);
      });
      if (state.zeroMode) {
        const userRivers = state.userPlacements.filter((p) => p.key === "river").length;
        ul.innerHTML += `<li style='margin-top:0.35rem;color:var(--muted)'>?쒕줈 ???몄씠釉?嫄대Ъ쨌媛??④? 쨌 ?쒕? 媛?${userRivers}移?/li>`;
        return;
      }
      D.fixed.forEach((p) => {
        const li = document.createElement("li");
        const tag = p.source === "save" ? '<span class="tag">?몄씠釉?/span>' : "";
        li.innerHTML = `${p.label} (${p.x},${p.y}) ${tag}`;
        ul.appendChild(li);
      });
    }

    function renderStats() {
      const h = getHouseBounds();
      const houseTxt = h ? `(${h.x},${h.y})` : state.zeroMode ? "誘몃같移? : `(${saveRusty.x},${saveRusty.y})`;
      const modeTxt = state.zeroMode ? "?쒕줈" : "?몄씠釉?;
      const placeTxt = isFreePlaceMode() ? "?먯쑀" : "異붿쿇";
      const mb = getMapBounds();
      document.getElementById("stats").innerHTML = `
        <div><label>留?/label><strong>${modeTxt}</strong></div>
        <div><label>諛곗튂</label><strong>${placeTxt}</strong></div>
        <div><label>?쒖떆 ??/label><strong>x${mb.xMin}??{mb.xMax}</strong></div>
        <div><label>?닿툑(肄붿뼱)</label><strong>x${D.xMin}??{D.xMax}</strong></div>
        <div><label>吏??/label><strong>${window.PLACEMENT_RULES.biomeMods(BIOME).label}</strong></div>
        <div><label>吏?/label><strong>${houseTxt}</strong></div>
      `;
    }

    function setPlacementMode(mode) {
      state.placementMode = mode;
      localStorage.setItem(LS_PLACE, mode);
      state.highlightAnchor = null;
      state.hoverPreview = null;
      if (mode === "recommend" && state.selected?.erase) state.selected = null;
      if (state.selected && !state.selected.terrain && !state.selected.erase) {
        if (mode === "recommend") state.recommendations = getRecommendations(state.selected);
        else state.recommendations = [];
      } else {
        state.recommendations = [];
      }
      updateModeUI();
      renderAll();
    }

    function updateModeUI() {
      document.body.classList.toggle("zero-mode", state.zeroMode);
      document.body.classList.toggle("free-place-mode", isFreePlaceMode());
      if (!isFreePlaceMode() || !state.selected?.erase) {
        document.body.classList.remove("erase-mode");
      }
      document.body.classList.toggle("recommend-mode", isRecommendMode());
      document.getElementById("btn-zero-mode").classList.toggle("on", state.zeroMode);
      document.getElementById("btn-save-mode").classList.toggle("on", !state.zeroMode);
      document.getElementById("btn-free-place").classList.toggle("on", isFreePlaceMode());
      document.getElementById("btn-recommend-mode").classList.toggle("rec-on", isRecommendMode());
      document.getElementById("fixed-title").textContent =
        state.zeroMode ? "留??곹깭" : "?꾩옱 怨좎젙 (?몄씠釉?";
      document.getElementById("sub-desc").textContent = isFreePlaceMode()
        ? "???먯쑀 諛곗튂 ????異붿쿇 紐⑤뱶濡?理쒖쟻 ?꾩튂 ?뺤씤"
        : "??異붿쿇 紐⑤뱶 ?????먯쑀 諛곗튂濡??꾪솚 媛??;
      document.getElementById("catalog-hint").textContent = isFreePlaceMode()
        ? "?대┃ 諛곗튂 쨌 ?쒕옒洹?쨌 吏?곌컻"
        : "異붿쿇 紐⑤뱶 ??嫄대Ъ ?좏깮";
    }

    function setZeroMode(on, clearPlacements) {
      state.zeroMode = on;
      localStorage.setItem(LS_ZERO, on ? "true" : "false");
      if (clearPlacements) {
        state.userPlacements = [];
        saveUser();
      }
      state.selected = null;
      state.recommendations = [];
      state.hoverPreview = null;
      state.fullLayoutPreview = null;
      state.fullLayoutWarnings = [];
      document.body.classList.remove("full-layout-preview");
      updateModeUI();
      renderAll();
    }

    function startFromZero() {
      if (state.userPlacements.length && !confirm("?쒕? 諛곗튂瑜?紐⑤몢 吏?곌퀬 ?쒕줈 留듭쑝濡??쒖옉?좉퉴??")) return;
      setZeroMode(true, true);
      document.getElementById("mode-hint").textContent = "?쒕줈 留???癒쇱? ?뚮윭?ㅽ떚 吏묆띿쓣 ?좏깮?섏꽭??";
    }

    function renderLegend() {
      const leg = document.getElementById("legend");
      leg.innerHTML = "";
      ["rec-best", "river", "empty", "farm4", "water", "harvest"].forEach((k) => {
        if (k === "rec-best") {
          leg.innerHTML += `<span><i style="border:2px dashed #b8f0a0;background:#3a5a32"></i> 異붿쿇(1??</span>`;
          return;
        }
        const t = TYPES[k];
        if (t) leg.innerHTML += `<span><i style="background:${t.c}"></i> ${t.label}</span>`;
      });
      leg.innerHTML += `<span><i style="outline:2px solid var(--user);background:#8a7a4a"></i> ???쒕? 諛곗튂</span>`;
      if (state.fullLayoutPreview?.length) {
        leg.innerHTML += `<span><i style="opacity:.5;background:var(--farm4)"></i> ?쇨큵 異붿쿇(諛섑닾紐?</span>`;
      }
      if (isFreePlaceMode()) {
        leg.innerHTML += `<span><i style="box-shadow:inset 0 0 0 2px #9ef06a;background:#3a5a32"></i> 諛곗튂 媛??/span>`;
        leg.innerHTML += `<span><i style="box-shadow:inset 0 0 0 2px #e85555;background:#8a4040"></i> 遺덇?</span>`;
        leg.innerHTML += `<span><i style="background:#c4baa8"></i> ?뺤옣(짹30)</span>`;
      }
    }

    let mapCoreScrolled = false;

    function scrollMapToCore() {
      const box = document.getElementById("map-box");
      if (!box) return;
      const anchor = box.querySelector('[data-wx="65"]') || box.querySelector('[data-wx="56"]');
      if (anchor) anchor.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
    }

    function setupMapWheelScroll() {
      const box = document.getElementById("map-box");
      if (!box || box.dataset.wheelBound) return;
      box.dataset.wheelBound = "1";
      box.addEventListener("wheel", (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        box.scrollLeft += e.deltaY;
        e.preventDefault();
      }, { passive: false });
      box.addEventListener("mousemove", (e) => {
        const cell = e.target.closest?.("[data-wx]");
        if (cell?.dataset?.wx) setHoverFromCell(+cell.dataset.wx, +cell.dataset.wy);
      });
      box.addEventListener("mouseleave", () => clearHoverPreview());
    }

    function renderAll() {
      renderStats();
      renderLegend();
      renderCatalog();
      renderRecList();
      renderSavedLayouts();
      renderPlacedList();
      renderMap();
      if (!mapCoreScrolled) {
        mapCoreScrolled = true;
        requestAnimationFrame(scrollMapToCore);
      }
    }

    document.getElementById("btn-undo").addEventListener("click", () => {
      state.userPlacements.pop();
      saveUser();
      if (state.selected && isRecommendMode()) state.recommendations = getRecommendations(state.selected);
      renderAll();
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
      if (!state.userPlacements.length) return;
      if (confirm("?쒕? 諛곗튂瑜?紐⑤몢 吏?멸퉴??")) {
        state.userPlacements = [];
        saveUser();
        if (state.selected && isRecommendMode()) state.recommendations = getRecommendations(state.selected);
        renderAll();
      }
    });

    document.getElementById("btn-free-place").addEventListener("click", () => setPlacementMode("free"));
    document.getElementById("btn-recommend-mode").addEventListener("click", () => setPlacementMode("recommend"));

    document.getElementById("btn-zero-mode").addEventListener("click", () => setZeroMode(true, false));
    document.getElementById("btn-save-mode").addEventListener("click", () => setZeroMode(false, false));
    document.getElementById("btn-start-zero").addEventListener("click", startFromZero);

    document.getElementById("btn-save-layout").addEventListener("click", () => {
      const name = document.getElementById("save-name").value;
      if (!state.userPlacements.length) {
        alert("??ν븷 ?쒕? 諛곗튂媛 ?놁뒿?덈떎.");
        return;
      }
      const entry = saveCurrentLayout(name);
      alert(`??ν뻽?듬땲?? ${entry.name}`);
    });

    document.getElementById("btn-full-rec").addEventListener("click", () => runFullLayoutRecommend());
    document.getElementById("btn-full-apply").addEventListener("click", () => applyFullLayoutToUser());
    document.getElementById("btn-full-clear").addEventListener("click", () => clearFullLayoutPreview());

    document.getElementById("btn-export").addEventListener("click", () => {
      const lines = state.userPlacements.map((p) => {
        const why = p.reasons?.length ? `\t${p.reasons.join("; ")}` : "";
        return `${p.label}\t(${p.x},${p.y})\t${p.w}횞${p.h}${why}`;
      });
      const text = lines.length ? lines.join("\n") : "(?쒕? 諛곗튂 ?놁쓬)";
      navigator.clipboard.writeText(text).then(() => alert("?대┰蹂대뱶??蹂듭궗?덉뒿?덈떎.\n\n" + text)).catch(() => alert(text));
    });

    updateModeUI();
    renderFixedList();
    setupMapWheelScroll();
    renderAll();
    document.addEventListener("pointermove", (e) => {
      if (state.drag && e.buttons) updateDragPreview(e.clientX, e.clientY);
    });
    document.addEventListener("pointerup", (e) => {
      if (state.drag) endDrag(e);
    });

    if (isFreePlaceMode()) {
      document.getElementById("mode-hint").textContent =
        state.zeroMode && !state.userPlacements.length
          ? "?먯쑀 諛곗튂 ??嫄대Ъ ?좏깮 ??鍮?移??대┃ 쨌 諛곗튂 ???쒕옒洹몃줈 ?대룞"
          : "?먯쑀 諛곗튂 ???쒕옒洹몃줈 ?꾩튂 議곗젙 쨌 留덉튂硫??뚢몼 異붿쿇 紐⑤뱶??;
    }
  
