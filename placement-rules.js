/**
 * Rusty's Retirement — 배치 추천 규칙 엔진
 * 파이프라인: 밭 → 수확 → 저장/집 → 바이오봇 → 전환기 / 밭 ↔ 급수 ↔ 우물
 */
window.PLACEMENT_RULES = (function () {
  const FARM_KEYS = ["farm4", "farm3", "farm2", "pot"];
  const BOT_KEYS = ["water", "harvest", "bio"];
  const STORAGE_KEYS = ["rusty", "storage"];

  function center(p) {
    return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
  }

  function manhattan(ax, ay, bx, by) {
    return Math.abs(ax - bx) + Math.abs(ay - by);
  }

  function distCenters(a, b) {
    return manhattan(a.x, a.y, b.x, b.y);
  }

  function footprintCells(p) {
    const out = [];
    for (let dy = 0; dy < p.h; dy++) {
      for (let dx = 0; dx < p.w; dx++) {
        out.push({ x: p.x + dx, y: p.y + dy });
      }
    }
    return out;
  }

  function minDistToFootprints(x, y, placements, keys) {
    let best = 1e9;
    for (const p of placements) {
      if (keys && !keys.includes(p.key)) continue;
      for (const c of footprintCells(p)) {
        best = Math.min(best, manhattan(x, y, c.x, c.y));
      }
    }
    return best;
  }

  function touchesFootprint(x, y, w, h, p) {
    for (let dy = -1; dy <= h; dy++) {
      for (let dx = -1; dx <= w; dx++) {
        const px = x + dx, py = y + dy;
        for (const c of footprintCells(p)) {
          if (Math.abs(px - c.x) + Math.abs(py - c.y) === 1) return true;
        }
      }
    }
    return false;
  }

  function collectPlacements(blocked, houseBounds) {
    const byKey = {};
    const all = [];
    const seen = new Set();
    for (const [, v] of blocked) {
      const p = v.anchor;
      if (!p || seen.has(`${p.key}@${p.x},${p.y}`)) continue;
      seen.add(`${p.key}@${p.x},${p.y}`);
      all.push(p);
      (byKey[p.key] = byKey[p.key] || []).push(p);
    }
    if (houseBounds && !all.some((p) => p.key === "rusty")) {
      all.push({ key: "rusty", ...houseBounds, label: "러스티 집" });
      byKey.rusty = [{ key: "rusty", ...houseBounds }];
    }
    return { all, byKey };
  }

  function farmCentroid(placements) {
    const farms = placements.filter((p) => FARM_KEYS.includes(p.key));
    if (!farms.length) return null;
    let sx = 0, sy = 0;
    farms.forEach((p) => {
      const c = center(p);
      sx += c.x;
      sy += c.y;
    });
    return { x: sx / farms.length, y: sy / farms.length };
  }

  function storageHub(placements) {
    const hubs = placements.filter((p) => STORAGE_KEYS.includes(p.key));
    if (!hubs.length) return null;
    let sx = 0, sy = 0;
    hubs.forEach((p) => {
      const c = center(p);
      sx += c.x;
      sy += c.y;
    });
    return { x: sx / hubs.length, y: sy / hubs.length };
  }

  function waterBotCentroid(placements) {
    const ws = placements.filter((p) => p.key === "water");
    if (!ws.length) return null;
    let sx = 0, sy = 0;
    ws.forEach((p) => { const c = center(p); sx += c.x; sy += c.y; });
    return { x: sx / ws.length, y: sy / ws.length };
  }

  function buildContext(blocked, houseBounds, biome) {
    const { all: placements } = collectPlacements(blocked, houseBounds);
    return {
      placements,
      farmCenter: farmCentroid(placements),
      storageCenter: storageHub(placements),
      waterCenter: waterBotCentroid(placements),
      converter: placements.find((p) => p.key === "converter"),
      biome: biome || "default",
    };
  }

  function biomeMods(biome) {
    if (biome === "autumn" || biome === "h1") {
      return { waterMult: 1, harvestMult: 1, y7FarmPenalty: 35, y7HarvestBonus: 15, label: "가을 잎" };
    }
    if (biome === "desert") {
      return { waterMult: 1.5, harvestMult: 1.2, y7FarmPenalty: 0, y7HarvestBonus: 0, label: "사막" };
    }
    if (biome === "snow") {
      return { waterMult: 1, harvestMult: 1, converterBonus: 25, label: "눈밭" };
    }
    return { waterMult: 1, harvestMult: 1, y7FarmPenalty: 0, y7HarvestBonus: 0, label: "기본" };
  }

  function scorePlacement(key, x, y, w, h, blocked, houseBounds, biome) {
    const reasons = [];
    let score = 0;
    const ctx = buildContext(blocked, houseBounds, biome);
    const bm = biomeMods(ctx.biome);
    const hse = houseBounds || { L: 65, R: 70, T: 0, B: 7 };
    const houseL = hse.L ?? hse.x;
    const houseR = hse.R ?? (hse.x + hse.w - 1);
    const houseT = hse.T ?? hse.y;
    const houseB = hse.B ?? (hse.y + hse.h - 1);
    const pos = center({ x, y, w, h });
    const placements = ctx.placements;

    const overlapsHouse = () => {
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const px = x + dx, py = y + dy;
          if (px >= houseL && px <= houseR && py >= houseT && py <= houseB) return true;
        }
      }
      return false;
    };

    if (key === "rusty") {
      if (x === 65 && y === 0) { score += 90; reasons.push("① 기준점 (65,0) 6×8"); }
      score += 20; reasons.push("파이프라인 허브");
      return { score, reasons, rule: "priority-1" };
    }

    if (overlapsHouse() && key !== "rusty") {
      return { score: -9999, reasons: [`집 영역(x${houseL}~${houseR}) 겹침`], rule: "block" };
    }

    const leftOfHouse = x + w <= houseL;
    const rightOfHouse = x >= houseR + 1;
    const outsideHouseCol = leftOfHouse || rightOfHouse;

    // —— 2. 밭 클러스터 ——
    if (FARM_KEYS.includes(key)) {
      if (!outsideHouseCol) return { score: -9999, reasons: ["집 열 밖에 밭"], rule: "farm-cluster" };
      if (ctx.farmCenter) {
        const d = distCenters(pos, ctx.farmCenter);
        score += Math.max(0, 50 - d * 4);
        if (d <= 5) reasons.push("기존 밭 클러스터 인접");
      } else if (distCenters(pos, center({ x: houseL, y: houseT, w: houseR - houseL + 1, h: houseB - houseT + 1 })) <= 8) {
        score += 35;
        reasons.push("집 인접 확장(②)");
      }
      if (key === "farm4") { score += 15; reasons.push("4×4 벌브렛 우선"); }
      if (y === 0 || y === 4) { score += 25; reasons.push("밭 2단 배치"); }
      if (y === 7) {
        score -= bm.y7FarmPenalty;
        reasons.push(`y7 감점(${bm.label}: 버섯/빈칸)`);
      }
      return { score, reasons, rule: "farm-cluster" };
    }

    // —— 급수 봇 ——
    if (key === "water") {
      if (!outsideHouseCol) return { score: -9999, reasons: ["집 열 피하기"], rule: "water-farm" };
      const farmDist = minDistToFootprints(pos.x, pos.y, placements, FARM_KEYS);
      const adj = farmDist <= 2;
      score += adj ? 55 * bm.waterMult : Math.max(0, 30 - farmDist * 8);
      if (adj) reasons.push("담당 밭 인접(③)");
      else reasons.push(`밭까지 거리 ${farmDist.toFixed(0)}`);
      if (y >= 2 && y <= 4) { score += 18; reasons.push("밭 사이 세로열"); }
      if (farmDist > 6) { score -= 25; reasons.push("고립 급수(사막 시 위험)"); }
      return { score, reasons, rule: "water-farm" };
    }

    // —— 우물 ——
    if (key === "well") {
      const wc = ctx.waterCenter;
      if (wc) {
        const d = distCenters(pos, wc);
        score += Math.max(0, 60 - d * 5);
        reasons.push(`급수봇 군집 중심 거리 ${d.toFixed(1)}(④)`);
      } else {
        score += 20;
        reasons.push("급수봇 배치 후 재평가");
      }
      if (ctx.farmCenter && distCenters(pos, ctx.farmCenter) < 12) score += 10;
      return { score, reasons, rule: "well-water-cluster" };
    }

    // —— 수확 봇 ——
    if (key === "harvest") {
      const hub = ctx.storageCenter || center({ x: (houseL + houseR) / 2, y: (houseT + houseB) / 2, w: 0, h: 0 });
      const fc = ctx.farmCenter;
      if (fc) {
        const dFarm = distCenters(pos, fc);
        const dStore = distCenters(pos, hub);
        score += Math.max(0, 40 - Math.abs(dFarm - dStore) * 3);
        reasons.push("밭↔저장 중간(⑤)");
        if (dFarm <= 4) { score += 25 * bm.harvestMult; reasons.push("밭 활동 반경"); }
      }
      if (y >= 1 && y <= 3) { score += 20; reasons.push("작물 성숙 행"); }
      if (y === 7 && bm.y7HarvestBonus) { score += bm.y7HarvestBonus; reasons.push("y7 버섯 수홑"); }
      return { score, reasons, rule: "harvest-mid" };
    }

    // —— 저장 유닛 ——
    if (key === "storage") {
      const hub = ctx.storageCenter;
      const fc = ctx.farmCenter;
      const conv = ctx.converter;
      if (fc) {
        const d = distCenters(pos, fc);
        score += Math.max(0, 45 - d * 2);
        reasons.push("밭 클러스터 거점(③)");
      }
      if (conv) {
        const dc = distCenters(pos, center(conv));
        if (dc <= 5) { score += 30; reasons.push("전환기와 인접 허브"); }
      } else if (rightOfHouse) {
        score += 25;
        reasons.push("집 오른쪽 확장 거점");
      }
      return { score, reasons, rule: "storage-hub" };
    }

    // —— 전환기 ——
    if (key === "converter") {
      const hub = ctx.storageCenter;
      if (hub) {
        const d = distCenters(pos, hub);
        const touch = placements.some((p) => STORAGE_KEYS.includes(p.key) && touchesFootprint(x, y, w, h, p));
        score += touch ? 70 : Math.max(0, 55 - d * 4);
        reasons.push(touch ? "저장/집 맞닿음(⑥)" : `저장 허브 거리 ${d.toFixed(1)}`);
      }
      if (bm.converterBonus) score += bm.converterBonus;
      if (x < houseR + 1) return { score: -9999, reasons: ["집 오른쪽 x71+"], rule: "converter" };
      if (y >= 4) score += 15;
      return { score, reasons, rule: "converter-storage" };
    }

    // —— 바이오 봇 ——
    if (key === "bio") {
      const hub = ctx.storageCenter;
      const conv = ctx.converter;
      if (hub && conv) {
        const mid = { x: (hub.x + center(conv).x) / 2, y: (hub.y + center(conv).y) / 2 };
        const d = distCenters(pos, mid);
        score += Math.max(0, 65 - d * 5);
        reasons.push("저장↔전환기 중간(⑦)");
      } else if (hub) {
        score += 30;
        reasons.push("전환기 배치 후 최적화");
      }
      return { score, reasons, rule: "bio-mid" };
    }

    // —— 동료 집 ——
    if (key === "haiku") {
      if (distCenters(pos, center({ x: houseL, y: houseT, w: 6, h: 8 })) <= 10) {
        score += 25;
        reasons.push("러스티 집 인근(⑧)");
      }
      if (x >= houseR + 8) { score += 35; reasons.push("확장 동선 끝(철거불가)"); }
      return { score, reasons, rule: "companion-edge" };
    }

    if (key === "bench" || key === "pot") {
      score += 10;
      reasons.push("여유 공간");
    }

    return { score, reasons, rule: "misc" };
  }

  function rankCandidates(building, blocked, houseBounds, biome, canPlaceAt, xMin, xMax, yMin, yMax) {
    const candidates = [];
    for (let y = yMin; y <= yMax; y++) {
      for (let x = xMin; x <= xMax; x++) {
        if (!canPlaceAt(blocked, x, y, building.w, building.h)) continue;
        const r = scorePlacement(building.key, x, y, building.w, building.h, blocked, houseBounds, biome);
        if (r.score <= -9999) continue;
        candidates.push({
          x, y,
          score: r.score,
          reasons: r.reasons,
          rule: r.rule,
          label: building.label,
          key: building.key,
          w: building.w,
          h: building.h,
        });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const maxScore = candidates[0]?.score || 1;
    return candidates.slice(0, 12).map((c, i) => ({
      ...c,
      rank: i + 1,
      efficiency: Math.round((c.score / maxScore) * 100),
      alt: i > 0 && i <= 2,
    }));
  }

  function detectBiome(data) {
    if (data?.id === "h1-current" || data?.farmId === "h1") return "autumn";
    if (data?.biome) return data.biome;
    return "default";
  }

  function cloneBlocked(blocked) {
    const m = new Map();
    for (const [k, v] of blocked) m.set(k, v);
    return m;
  }

  function stampBlocked(blocked, p, src) {
    for (let dy = 0; dy < p.h; dy++) {
      for (let dx = 0; dx < p.w; dx++) {
        blocked.set(`${p.x + dx},${p.y + dy}`, { key: p.key, src, anchor: p });
      }
    }
  }

  /** 파이프라인 순서로 전체 배치안 생성 (고정·기배치 건너뜀) */
  function recommendFullLayout(opts) {
    const {
      blocked: initialBlocked,
      houseBounds,
      biome,
      canPlaceAt,
      xMin,
      xMax,
      yMin,
      yMax,
      catalog,
      skipKeys,
    } = opts;
    const blocked = cloneBlocked(initialBlocked);
    const skip = new Set(skipKeys || []);
    const placed = [];
    const warnings = [];

    function already(key) {
      if (skip.has(key)) return true;
      for (const [, v] of blocked) {
        if (v.anchor?.key === key) return true;
      }
      return false;
    }

    function placeBest(building, count) {
      const n = count || 1;
      let done = 0;
      for (let i = 0; i < n; i++) {
        if (already(building.key) && ["rusty", "harvest", "converter", "well", "haiku", "storage"].includes(building.key)) {
          break;
        }
        const candidates = rankCandidates(
          building,
          blocked,
          houseBounds,
          biome,
          canPlaceAt,
          xMin,
          xMax,
          yMin,
          yMax
        );
        if (!candidates.length) {
          warnings.push(`${building.label} 배치 불가`);
          break;
        }
        const c = candidates[0];
        const p = {
          key: building.key,
          label: building.label,
          w: building.w,
          h: building.h,
          x: c.x,
          y: c.y,
          score: c.score,
          reasons: c.reasons,
          rule: c.rule,
          source: "full-rec",
        };
        stampBlocked(blocked, p, "plan");
        placed.push(p);
        done++;
        if (["rusty", "harvest", "converter", "well", "haiku", "storage"].includes(building.key)) break;
      }
      return done;
    }

    const findDef = (key) => catalog.find((b) => b.key === key);

    const pipeline = [
      { key: "rusty", count: 1 },
      { key: "farm4", count: 3 },
      { key: "water", count: 3 },
      { key: "harvest", count: 1 },
      { key: "storage", count: 1 },
      { key: "converter", count: 1 },
      { key: "well", count: 1 },
      { key: "bio", count: 1 },
      { key: "haiku", count: 1 },
    ];

    for (const step of pipeline) {
      if (skip.has(step.key)) continue;
      const def = findDef(step.key);
      if (!def) continue;
      placeBest(def, step.count);
    }

    return { placements: placed, warnings, totalScore: placed.reduce((s, p) => s + (p.score || 0), 0) };
  }

  return {
    scorePlacement,
    rankCandidates,
    recommendFullLayout,
    buildContext,
    detectBiome,
    biomeMods,
  };
})();
