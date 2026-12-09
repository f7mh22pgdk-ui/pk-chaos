# ---------- 파워 게이지 (꾹 누르면 충전, 톡 = 기본 파워) ----------
R('''      if (e.code === c.shoot && phase === "ready") phase = "runup";''','''      if (e.code === c.shoot && phase === "ready" && !charge.active) { charge.active = true; charge.t0 = now; }   // 꾹 → 파워 충전 시작''')
R('''        if (e.code === c.curve) {
          chipMode = false;''','''        if ((e.code === c.chip || e.code === c.curve) && phase === "ready") {   // 칩슛/감아차기도 꾹 = 파워 충전
          chipMode = e.code === c.chip; curveMode = e.code === c.curve;
          if (!charge.active) { charge.active = true; charge.t0 = now; charge.key = e.code; }
          return;
        }
        if (e.code === c.curve) {
          chipMode = false;''')
R('''    document.addEventListener("keyup", (e) => { if (!blockedHuman(e)) held[e.code] = false; });''','''    document.addEventListener("keyup", (e) => {
      if (blockedHuman(e)) return;
      held[e.code] = false;
      const c1 = CONTROLS.P1;
      if (charge.active && [c1.shoot, c1.chip, c1.curve].includes(e.code)) releaseShot();
    });

    // =============================================
    //  🔋 파워 게이지 (피파처럼 슛 키를 꾹 누르면 차오르고, 떼면 찬다)
    // =============================================
    //  - 톡 누르면(0.12초 미만) 기본 파워 → 예전이랑 똑같이 작동 (밸런스 그대로)
    //  - 약하게(30% 미만): 공이 느려서 막히기 쉬움
    //  - 초록 구간: 정확
    //  - 빨강(80% 넘게): 공이 빨라지지만 크로스바 위로 뜰 확률↑ (끝까지 채우면 40%)
    const POWER = { full: 0.6, base: 0.55, weak: 0.3, strong: 0.8, max: 0.95 };
    // 단계별 성격: 땅볼(느림·낮게·절대 안 빗나감) / 정확(기본) / 강슛(빠름·구석 깊게) / 대포알(최고속·흔들림 큼)
    const POWER_TIERS = [
      { id: "weak",   n: "약",     c: "#7fd3ff", dur: 1.35, reach: 0.60, spread: 0, lift: -1 },
      { id: "normal", n: "중",     c: "#2ecc71", dur: 1.00, reach: 0.73, spread: 0, lift: 0 },
      { id: "strong", n: "강",     c: "#f39c12", dur: 0.78, reach: 0.88, spread: 0, lift: 8 },
      { id: "max",    n: "아웃",   c: "#e74c3c", dur: 0.62, reach: 0.93, spread: 0, lift: 14 }   // 빨간 구간 넘기면 무조건 밖으로,
    ];
    const tierOf = p => p < POWER.weak ? POWER_TIERS[0] : p < POWER.strong ? POWER_TIERS[1] : p < POWER.max ? POWER_TIERS[2] : POWER_TIERS[3];
    const charge = { active: false, t0: 0 };
    let shotPower = POWER.base;
    const chargeLevel = () => Math.min(1, (now - charge.t0) / POWER.full);
    function releaseShot() {
      if (!charge.active) return;
      const held = now - charge.t0;
      shotPower = held < 0.12 ? POWER.base : chargeLevel();
      charge.active = false;
      if (phase === "ready") phase = "runup";
    }

    function drawPowerGauge() {
      if (!["ready", "runup", "pause", "kick"].includes(phase) || isAI(kickerId)) return;
      const x = 18, y = 516, w = 120, h = 7;   // 왼쪽 아래 작게 (상대가 덜 보이게)
      const lvl = charge.active ? chargeLevel() : (phase === "ready" ? 0 : shotPower);
      ctx.save();
      ctx.globalAlpha = 0.95;
      rrPath(x - 3, y - 3, w + 6, h + 6, 8); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      // 파워 게이지: 왼쪽 약 → 오른쪽 셈 (파랑 → 초록 → 주황 → 빨강)
      g.addColorStop(0, "#7fd3ff"); g.addColorStop(0.3, "#2ecc71"); g.addColorStop(0.65, "#f1c40f"); g.addColorStop(0.94, "#f39c12"); g.addColorStop(0.95, "#e74c3c"); g.addColorStop(1, "#e74c3c");   // 빨강 = 아웃 구간
      rrPath(x, y, w, h, 6); ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fill();
      // 빨간 아웃 구간은 항상 보이게 (충전 중 근처면 깜빡)
      const near = charge.active && lvl > POWER.strong;
      ctx.fillStyle = near && Math.floor(now * 12) % 2 ? "rgba(255,70,60,0.95)" : "rgba(231,76,60,0.6)";
      ctx.fillRect(x + w * POWER.max, y, w * (1 - POWER.max), h);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x + w * POWER.max - 1, y - 2, 2, h + 4);   // 아웃 경계선
      ctx.save(); rrPath(x, y, w * lvl, h, 6); ctx.clip(); rrPath(x, y, w, h, 6); ctx.fillStyle = g; ctx.fill(); ctx.restore();
      ctx.fillStyle = "rgba(0,0,0,0.7)";                                  // 단계 구분선
      for (const b of [POWER.weak, POWER.strong, POWER.max]) ctx.fillRect(x + w * b - 1, y - 1, 2, h + 2);
      if (lvl > 0) { ctx.fillStyle = "#fff"; ctx.fillRect(x + w * lvl - 1.5, y - 4, 3, h + 8); }   // 현재 위치 표시
      ctx.font = "bold 10px sans-serif"; ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.restore();
    }''')
R('''      ball.miss = false;
      if (!ball.chip && !ball.crazy) {''','''      ball.miss = false;
      // 🔋 파워: 일반슛만 적용 (칩슛·감아차기·괴랄슛은 따로 정해진 궤적)
      ball.power = shotPower; ball.tier = null;
      if ((ball.chip || ball.curve) && !ball.crazy) {                 // 칩슛·감아차기: 파워 = 속도, 빨간 구간 = 아웃
        const p = shotPower, T = tierOf(p); ball.tier = T.id;
        ball.dur *= T.id === "max" ? 0.75 : Math.max(0.75, 1.5 - 0.85 * p);
        if (T.id === "max") {
          ball.miss = true;
          const dirH = aim.h - 1;
          if (ball.chip || dirH === 0) { ball.missKind = "over"; ball.to = { ...ball.to, y: GOAL.top - 22, row: 0 }; }
          else { ball.missKind = "wide"; ball.to = { ...ball.to, x: dirH < 0 ? GOAL.left - 18 : GOAL.right + 18 }; }
        }
      }
      if (!ball.chip && !ball.curve && !ball.crazy) {
        // 🎯 연속 조준: WASD = 방향, 게이지 = 얼마나 구석/높이/빠르게 (9칸 고정 X)
        const p = shotPower, g = GOAL, cx = (g.left + g.right) / 2, half = (g.right - g.left) / 2;
        const dirH = aim.h - 1;
        const T = tierOf(p); ball.tier = T.id;
        const reach = T.id === "max" ? T.reach : 0.5 + Math.min(p, POWER.max) * 0.45, spread = T.spread;   // 파워에 따라 연속적으로 구석까지
        let x = cx + dirH * half * reach + (Math.random() * 2 - 1) * spread * half * (dirH === 0 ? 0.6 : 1);
        const ys = [g.top + 14, (g.top + g.bottom) / 2 + 2, g.bottom - 10];
        let y = T.lift < 0 ? g.bottom - 6 : ys[aim.v] - T.lift + (Math.random() * 2 - 1) * spread * 20;   // 땅볼은 바닥, 셀수록 높게
        y = Math.min(g.bottom - 5, y);
        ball.to = { x, y, row: y < g.top + 26 ? 0 : y < g.bottom - 22 ? 1 : 2 };
        ball.dur *= T.id === "max" ? T.dur : 1.5 - 0.85 * p;          // 파워 = 속도: 약할수록 느리게 (톡 0.55 ≈ 기본 속도)
        if (T.id === "max") {                                          // 파워 과다 → 무조건 밖으로
          ball.miss = true;
          if (aim.v === 0 || dirH === 0) { ball.missKind = "over"; ball.to.y = g.top - 22; }
          else { ball.missKind = "wide"; ball.to.x = dirH < 0 ? g.left - 18 : g.right + 18; }
        }
        else if (y < g.top - 1) { ball.miss = true; ball.missKind = "over"; ball.to.y = g.top - 16; }
        else if (x < g.left + 1 || x > g.right - 1) { ball.miss = true; ball.missKind = "wide"; ball.to.x = x < cx ? g.left - 14 : g.right + 14; }
      }
      if (!ball.miss && !ball.chip && !ball.crazy && ball.tier !== "weak") {''')
R('''      if (phase === "ready" && now >= shotClockEnd) {         // 시간 초과 → 자동 슛''','''      if (phase === "ready" && now >= shotClockEnd) {         // 시간 초과 → 자동 슛
        if (charge.active) { releaseShot(); return; }''')
R('''      chipMode = false;                     // 칩슛 해제''','''      chipMode = false;                     // 칩슛 해제
      shotPower = POWER.base; charge.active = false;''')
R('''      drawCountdown();
      if (paused && !showControls) drawPauseMenu(t);''','''      drawPowerGauge();
      drawCountdown();
      if (paused && !showControls) drawPauseMenu(t);''')
# ---------- 그래픽 3D/2D 전환 버튼 ----------
R('''      controls: { x: 380, y: 410, w: 200, h: 40, label: "조작법" },''','''      controls: { x: 380, y: 410, w: 200, h: 40, label: "조작법" },
      gfx:      { x: 16, y: 470, w: 150, h: 34, label: "" },''')
R('''      else if (hit === BTN.controls || hit === PAUSE_BTN.controls) showControls = true;''','''      else if (hit === BTN.controls || hit === PAUSE_BTN.controls) showControls = true;
      else if (hit === BTN.gfx) { if (Scene3D.ok) { use3D = !use3D; saveData.gfx = use3D ? "3d" : "2d"; persist(); } }''')
R('''      drawButton(BTN.controls, t);
''','''      drawButton(BTN.controls, t);
      if (Scene3D.ok) { BTN.gfx.label = `그래픽: ${use3D ? "3D ✨" : "2D 도트"}`; drawButton(BTN.gfx, t); }
''')
R('''    // 저장된 설정 불러오기''','''    // 저장된 설정 불러오기
    if (saveData.gfx === "2d") use3D = false;''')
# 킥할 때 잔디 파편 더 많이 (레퍼런스처럼 흙·잔디가 튐)
R('''      FX.grass(BALL_HOME.x, BALL_HOME.y + 3);''','''      FX.grass(BALL_HOME.x, BALL_HOME.y + 3);
      if (use3D) { FX.grass(BALL_HOME.x - 2, BALL_HOME.y + 3); FX.dust(BALL_HOME.x, BALL_HOME.y + 3, 0); }''')

# ---------- 키 단순화: J K L 3개 ----------
R('''    const KICKER_GRID = ["chip", "curve", "taunt",      // U/Ins 칩슛, I/Home 감아차기, O/PgUp 도발
                         "shoot", "stop", "foot"];      // J/Del 슛,   K/End 멈칫,      L/PgDn 주발
    const KEEPER_GRID = ["slide", "spread", "taunt",    // U/Ins 슬라이딩, I/Home 대자 막기, O/PgUp 압박 도발
                         "dive", "fake", "handstand"];  // J/Del 다이빙,   K/End 페이크,     L/PgDn 물구나무''',
'''    // 🎮 간단 조작: J K L (P2: Del End PgDn) 3개만
    const KICKER_GRID = ["_", "_", "_",
                         "shoot", "chip", "curve"];     // J/Del 슛,  K/End 칩슛,     L/PgDn 감아차기
    const KEEPER_GRID = ["_", "_", "_",
                         "dive", "slide", "spread"];    // J/Del 점프(+A/D 날아오르기), K/End 슬라이딩, L/PgDn 펼치기''')
R('''      KICKER_GRID.forEach((f, i) => (kick[f] = ks.grid[i]));''','''      KICKER_GRID.forEach((f, i) => { if (f !== "_") kick[f] = ks.grid[i]; });''')
R('''      const keep = { left: kp.left, right: kp.right, jump: kp.up, block: kp.down }; // W/↑ 위 다이빙 준비, S/↓ 버티기
      KEEPER_GRID.forEach((f, i) => (keep[f] = kp.grid[i]));''','''      const keep = { left: kp.left, right: kp.right };   // 키퍼는 좌우만
      KEEPER_GRID.forEach((f, i) => { if (f !== "_") keep[f] = kp.grid[i]; });''')
R('''          if (all) {
            crazyMode = true;''','''          if (false) {                                    // 히든 괴랄슛 삭제 (J K L 붙어 있어서 오발 방지)
            crazyMode = true;''')
R('''        keeper.diveHigh = keeperWantsHigh();''','''        keeper.diveHigh = true;                           // J + 방향 = 그쪽 위로 날아오르기 (낮은 공은 슬라이딩)''')
# CPU 키퍼: 낮은 공 = 슬라이딩, 가운데 낮은 공 = 펼치기
R('''      aiDown(dk);
      if (high) aiDown(g.jump);
      aiTap(g.dive);
      aiLater(0.05, () => { aiUp(dk); aiUp(g.jump); });''','''      aiDown(dk);
      aiTap(high ? g.dive : g.slide);
      aiLater(0.05, () => aiUp(dk));''')
R('''          else { aiDown(g.block); aiLater(2.5, () => aiUp(g.block)); } // 가운데 버티기''','''          else aiTap(g.spread);                             // 가운데 = 펼치기''')
R('''        high: Math.random() < 0.35,''','''        high: Math.random() < 0.5,''')
# 조작법 화면
R('''        cells.forEach((name, i) => {
          const cx = x + (i % 3) * 122, cy = 166 + Math.floor(i / 3) * 76;''','''        cells.forEach((name, i) => {
          if (!name) return;
          const cx = x + (i % 3) * 122, cy = 200;''')
R('''      card(80,  "⚽ 키커", "#ffb3ab", ["칩슛", "감아차기", "도발", "슛", "멈칫", "주발 바꾸기"], "방향키 : 이동 + 조준 (톡톡)");
      card(520, "🧤 키퍼", "#a9c8ff", ["슬라이딩", "대자 막기", "압박 도발", "다이빙", "페이크", "물구나무"], "방향키 : 이동 · 위 꾹 = 높이 다이빙 · 아래 꾹 = 버티기");''',
'''      card(80,  "⚽ 키커", "#ffb3ab", ["", "", "", "슛 (꾹=파워)", "칩슛", "감아차기"], "방향키 : 조준 (톡톡)");
      card(520, "🧤 키퍼", "#a9c8ff", ["", "", "", "점프", "슬라이딩", "펼치기"], "← → 누르고 점프 = 날아오르기 · 슬라이딩 = 낮게");''')
R('''"P1 :  W A S D  +  U I O / J K L"''','''"P1 :  W A S D  +  J K L"''')
R('''"P2 :  방향키  +  Ins Home PgUp / Del End PgDn"''','''"P2 :  방향키  +  Del End PgDn"''')
R('''      ctx.fillText("다이빙 방향 = 다이빙 키 누를 때 잡고 있는 방향  ·  15초 안에 안 차면 자동 슛  ·  히든 기술도 있음 🤫", 480, 440);''',
'''      ctx.fillText("높은 공 = 방향 + 점프  ·  낮은 공 = 방향 + 슬라이딩  ·  15초 안에 안 차면 자동 슛", 480, 440);''')

# ---------- 실제 축구 같은 궤적 ----------
R('''      normal: { dur: 0.6,  arc: 10 },''','''      normal: { dur: 0.6,  arc: 5 },''')
R('''        const UP = 0.55;                                   // 55%까지는 올라가면서 이동
        const peakY = GOAL.top - 22;                       // 크로스바보다 한참 위
        if (p < UP) {
          const q = p / UP;
          const ease = 1 - (1 - q) * (1 - q);              // 처음 빠르고 점점 느려짐
          ball.x = ball.from.x + (ball.to.x - ball.from.x) * ease;
          ball.y = ball.from.y + (peakY - ball.from.y) * ease;
        } else {
          const q = (p - UP) / (1 - UP);
          ball.x = ball.to.x;                              // 수직 낙하
          ball.y = peakY + (ball.to.y - peakY) * q * q;    // 점점 빨라지며 떨어짐 (중력)
        }''','''        // 실제 칩슛(파넨카): 둥실 떠올랐다가 포물선으로 골문 안에 떨어짐
        const q = Math.pow(p, 0.8);                        // 정점이 살짝 앞쪽 (공기저항 느낌)
        ball.x = ball.from.x + (ball.to.x - ball.from.x) * p;
        ball.y = ball.from.y + (ball.to.y - ball.from.y) * p - 4 * 62 * q * (1 - q);''')
R('''        ball.ctrl = {
          x: BALL_HOME.x + fake * CURVE_BEND,
          y: (ball.from.y + ball.to.y) / 2 - 10,
        };''','''        ball.ctrl = {                                     // 실제 바나나킥: 바깥으로 살짝 휘었다가 안쪽으로 감겨 들어옴
          x: (ball.from.x + ball.to.x) / 2 + fake * 38,
          y: (ball.from.y + ball.to.y) / 2 - 6,
        };''')

# ---------- QA 정리 ----------
R('''      tag(`${kickerTeam.name} · ${kicker.foot}`, kx, ky, kickerTeam.color);''','''      tag(kickerTeam.name, kx, ky, kickerTeam.color);''')
R('''    const aiTap  = (code) => { aiDown(code); aiUp(code); };''','''    const aiTap  = (code) => { if (!code) return; aiDown(code); aiUp(code); };   // 없어진 키는 무시''')

# 창 전환 때 충전 중이던 슛 취소 (키 떼는 신호를 못 받아 계속 충전되는 문제)
R('''      for (const k in held) held[k] = false;
      if (gameState === "playing") paused = true;''','''      for (const k in held) held[k] = false;
      charge.active = false;
      if (gameState === "playing") paused = true;''')

# 첫 라운드에만 짧은 조작 힌트 (처음 하는 사람 30초 안에 이해)
R('''    function drawPowerGauge() {''','''    function drawFirstHints() {
      if (gameState !== "playing" || phase !== "ready" || now < countdownEnd || paused || showControls) return;
      if (results.P1.length + results.P2.length >= 2 || now < swapBannerUntil) return;
      const k = CONTROLS.P1, g = CONTROLS.P2;
      const lines = [];
      if (!isAI(kickerId)) lines.push([kickerTeam.color, `${kickerTeam.name} 키커  ${L(k.shoot)} 슛 · ${L(k.chip)} 칩슛 · ${L(k.curve)} 감아차기  (꾹 누르면 파워)`]);
      if (!isAI(keeperId())) lines.push([keeperTeam.color, `${keeperTeam.name} 키퍼  ${L(g.left)}/${L(g.right)} + ${L(g.dive)} 점프 · ${L(g.slide)} 슬라이딩 · ${L(g.spread)} 펼치기`]);
      ctx.save(); ctx.font = "600 13px sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      lines.forEach(([c, txt], i) => {                          // 왼쪽 아래 (골대·선수 안 가림)
        const y = 456 + i * 26, w = ctx.measureText(txt).width + 26, x = 22;
        ctx.fillStyle = "rgba(9,13,24,0.9)"; rrPath(x, y - 11, w, 22, 4); ctx.fill();
        ctx.fillStyle = c; ctx.fillRect(x, y - 11, 4, 22);
        ctx.fillStyle = "#fff"; ctx.fillText(txt, x + 14, y + 1);
      });
      ctx.restore();
    }

    function drawPowerGauge() {''')
R('''      drawPowerGauge();
      drawCountdown();''','''      drawPowerGauge();
      drawFirstHints();
      drawCountdown();''')
R('''      ptext(`P1 ${score.P1}-${score.P2} P2`, 163, 56, 3, "#fff", "center");''','''      ptext(`${P1.name} ${score.P1}-${score.P2} ${P2.name}`, 163, 56, 3, "#fff", "center");''')
R('''      ctx.fillText("v1.1", 14, 528);''','''      ctx.fillText("v2.2", 14, 528);''')

# CPU 키커도 게이지 사용 (난이도별 파워: 쉬움은 가끔 과하게 차서 아웃)
R('''        aiTap(type === "chip" ? k.chip : type === "curve" ? k.curve : k.shoot);''','''        const key = type === "chip" ? k.chip : type === "curve" ? k.curve : k.shoot;
        const hold = aiLevel === "easy" ? rand(0.04, 0.6) : aiLevel === "normal" ? rand(0.08, 0.52) : rand(0.3, 0.55);
        aiDown(key); aiLater(hold, () => aiUp(key));''')
