# ⚽ 공 물리 엔진 + 연속 조준 + 키퍼 몸(모션캡처 뼈) 충돌
# integrate3d.py 안에서 exec 됨 (R(old,new) 사용)

# ---------- 1) 연속 조준: 꾹 누르면 골대 안 아무 곳이나 ----------
R('''    const aim = { h: 1, v: 1 };            // h: 0왼 1가운데 2오른, v: 0위 1중간 2아래

    function stepAim(code) {
      const c = CONTROLS.P1;
      if (code === c.left)  aim.h = Math.max(0, aim.h - 1);
      if (code === c.right) aim.h = Math.min(2, aim.h + 1);
      if (code === c.up)    aim.v = Math.max(0, aim.v - 1);
      if (code === c.down)  aim.v = Math.min(2, aim.v + 1);
    }''', '''    // ax: -1(왼 끝) ~ 1(오른 끝), ay: 0(땅) ~ 1(크로스바 아래) → 골대 안 어디든 연속으로
    //   톡 누르면 한 칸(1/3)씩, 꾹 누르면 계속 미끄러짐.  h/v 는 예전 코드·AI 호환용 (3칸 근사)
    const aim = { h: 1, v: 1, ax: 0, ay: 0.4 };
    const AIM_RATE = 1.5;                    // 꾹 누를 때 초당 이동량
    function syncAimCells() {
      aim.h = aim.ax < -0.34 ? 0 : aim.ax > 0.34 ? 2 : 1;
      aim.v = aim.ay > 0.66 ? 0 : aim.ay > 0.3 ? 1 : 2;
    }
    function stepAim(code) {
      const c = CONTROLS.P1;
      if (code === c.left)  aim.ax = Math.max(-1, aim.ax - 0.34);
      if (code === c.right) aim.ax = Math.min(1, aim.ax + 0.34);
      if (code === c.up)    aim.ay = Math.min(1, aim.ay + 0.3);
      if (code === c.down)  aim.ay = Math.max(0, aim.ay - 0.3);
      aim.pressT = now; syncAimCells();
    }
    function holdAim(dt) {                   // 꾹 누르고 있으면 연속 이동 (톡 입력 0.15초 뒤부터)
      if (!["ready", "runup", "pause", "kick"].includes(phase)) return;
      if (now - (aim.pressT ?? -9) < 0.15) return;
      const c = CONTROLS.P1;
      const dx = (held[c.right] ? 1 : 0) - (held[c.left] ? 1 : 0), dy = (held[c.up] ? 1 : 0) - (held[c.down] ? 1 : 0);
      if (!dx && !dy) return;
      aim.ax = Math.max(-1, Math.min(1, aim.ax + dx * AIM_RATE * dt));
      aim.ay = Math.max(0, Math.min(1, aim.ay + dy * AIM_RATE * dt));
      syncAimCells();
    }''')
R('''      aim.h = 1; aim.v = 1;                 // 조준 가운데로 초기화''',
  '''      aim.h = 1; aim.v = 1; aim.ax = 0; aim.ay = 0.4;   // 조준 가운데로 초기화''')
R('''    function update(dt) {
      kicker.moving = false;''', '''    function update(dt) {
      kicker.moving = false;
      if (phase === "ready" || phase === "runup" || phase === "pause" || phase === "kick") holdAim(dt);''')

# ---------- 2) 물리 엔진 ----------
R('''    function launchBall() {''', r'''    // =============================================
    //  ⚽ 공 물리 (미터 단위)  골라인 z=0, 키커 쪽 +z, 땅 y=0
    //   - 중력 + 초기 속도로 포물선, 감아차기는 옆 방향 가속(회전)
    //   - 골대(기둥·크로스바)·땅·그물·키퍼 몸에 실제로 부딪혀 튕김
    //   - 골 판정: 공 전체가 골라인을 넘는 순간, 키퍼 판정도 같은 시간 흐름에서
    // =============================================
    // ★ 물리값은 전부 여기서 조정 ★
    const PHY = {
      g: 9.81,              // 중력 (m/s²)
      R: 0.11,              // 공 반지름 (m)
      drag: 0.0125,         // 공기 저항 계수 k (가속도 = -k·|v|·v).  축구공 ≈ 0.5·ρ·Cd·A/m
      magnus: 0.1,          // 회전(감아차기) 휨 세기: 옆 가속도 = magnus·회전량·|v|
      curveSpin: 1.0,       // 감아차기 기본 회전량 (휘는 정도 배율)
      halfW: 3.66, H: 2.44, postR: 0.06, spotZ: 11, keeperZ: 0.5,
      wood: 0.62,           // 골대 반발 계수
      woodFric: 0.9,        // 골대 마찰 (접선 속도 유지 비율)
      groundE: 0.55, groundF: 0.82,   // 땅 반발 / 바운드 때 수평 속도 유지
      roll: 1.2,            // 굴러갈 때 감속 (m/s²)
      lowMaxVy: 1.2,        // 약한(땅볼) 슛 최대 띄우는 속도 (m/s)
      // 키퍼 부위별 반발(e) · 접선 유지(f) · 기준 속도에서 추가 흡수
      part: {
        hand: { e: 0.55, f: 0.82 },   // 장갑: 잘 튕겨내고 스치면 방향만 꺾임 (손끝 굴절)
        arm:  { e: 0.42, f: 0.7  },
        head: { e: 0.35, f: 0.6  },
        body: { e: 0.22, f: 0.45 },   // 몸통: 힘을 많이 흡수 (정면이면 잡기)
        leg:  { e: 0.32, f: 0.6  },
        foot: { e: 0.45, f: 0.75 },
      },
      absorbV: 40,          // 공이 이 속도(m/s)일 때 반발이 절반 정도로 줄어듦 (세게 찰수록 덜 튕김)
      keeperPush: 0.35,     // 키퍼 손·몸이 움직이는 속도를 공에 얼마나 더할지
      solveIter: 6,         // 목표 지점 맞추는 초기 속도 계산 반복 횟수
      // 🧤 키퍼 반응 (방향을 맞히면 손이 공 쪽으로 뻗고, 몸 쪽 공은 반사적으로 막음)
      assistDive: 0.42,     // 다이빙 방향 맞으면 손이 공 쪽으로 더 뻗는 거리 (m)
      assistStand: 0.36,    // 서 있을 때 몸 근처 공에 손이 반응하는 거리 (m)
      handReach: 0.85,      // 다이빙 때 몸 중심 → 손끝 거리 (m): 몸은 공보다 이만큼 덜 날아감
      bodyBlockDist: 1.7,   // 다이빙 시작점에서 이 거리 안의 공은 몸통으로 막으러 감 (가운데·반각)
      maxUpV: 3.5,          // 키퍼에 맞고 위로 튀는 최대 속도 (m/s) — 머리 위로 수 미터 솟구치는 것 방지
      diveMax: 2.9,         // 다이빙으로 몸이 옆으로 갈 수 있는 최대 거리 (m) → 손끝까지 ≈ 3.75m (구석 기둥 쪽은 아슬아슬)
      bodyOut: 2.6,         // 몸통에 맞은 공은 최소 이 속도로 골대 반대쪽으로 튕겨 나감 (m/s)
      parrySide: 3.2,       // 손으로 쳐낸 공을 옆(골대 밖)으로 보내는 속도 (m/s)
      catchV: 21,           // 이보다 느린 공이 몸통/두 손에 오면 잡음 (m/s)
      reflexT: 0.34,        // 공 도착 이 시간 전부터 서 있는 키퍼가 반사적으로 손을 뻗음 (s)
      reflexR: 1.35,        // 몸 중심에서 이 거리 안으로 오는 공에 반응 (m)
      spreadBody: 0.3,      // 펼치기(L) 중 몸·다리로 막는 범위 추가 (m)
      spreadHand: 0.55,     // 펼치기(L) 중 손으로 막는 범위 (m)
    };
    const w2px = (X) => 160 + X * (GOAL.right - GOAL.left) / 7.32;
    const w2py = (Y) => GOAL.bottom - Y * (GOAL.bottom - GOAL.top) / 2.44;
    const px2w = (x) => (x - 160) * 7.32 / (GOAL.right - GOAL.left);
    const py2w = (y) => (GOAL.bottom - y) * 2.44 / (GOAL.bottom - GOAL.top);
    const rowOfY = (Y) => Y > 1.55 ? 0 : Y > 0.62 ? 1 : 2;
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    function physInit(T) {
      const P = [0, PHY.R, PHY.spotZ];
      const tgt = [px2w(ball.to.x), Math.max(PHY.R, py2w(ball.to.y)), -0.25];    // 골라인 살짝 뒤를 지나도록
      // 회전: 감아차기는 바깥으로 휘었다 안으로 (회전축 = 세로축, 부호 = 휘는 방향)
      const spin = ball.curve ? -(ball.fake || 1) * PHY.curveSpin * 6 : 0;
      // 1차 추정: 저항 없는 포물선 → 실제(저항·회전) 시뮬레이션 결과와 목표의 차이만큼 반복 보정
      let V = [0, 1, 2].map(i => (tgt[i] - P[i] - 0.5 * (i === 1 ? -PHY.g : 0) * T * T) / T);
      for (let it = 0; it < PHY.solveIter; it++) {
        const s = { p: P.slice(), v: V.slice(), spin, air: true };
        const h = 1 / 240;
        for (let t = 0; t < T - 1e-9; t += h) flyStep(s, Math.min(h, T - t));
        for (let i = 0; i < 3; i++) V[i] += (tgt[i] - s.p[i]) / T;
      }
      if (ball.tier === "weak" && !ball.chip && !ball.curve) {   // 땅볼: 거의 안 띄우고 굴러감 → 수평 속도만 보정
        V[1] = Math.min(V[1], PHY.lowMaxVy);
        for (let it = 0; it < PHY.solveIter; it++) {
          const s = { p: P.slice(), v: V.slice(), spin: 0, air: true };
          const h = 1 / 240; let t = 0;
          for (; t < 3 && s.p[2] > tgt[2]; t += h) stepBody(s, h);
          const k = (P[2] - tgt[2]) / Math.max(0.1, P[2] - s.p[2]);
          const tt = t / Math.max(0.3, k);
          V[0] += (tgt[0] - s.p[0]) / Math.max(0.3, t); V[2] *= Math.min(1.5, Math.max(1, (T + 0.05) > t ? 1 : t / T));
        }
      }
      ball.phys = { p: P, v: V, spin, air: true, t: 0, touched: false, res: null, held: false, lastHit: -9, settled: false };
      ball.phys.pred = predictCross(ball.phys);
      ball.speed0 = Math.hypot(V[0], V[1], V[2]);
      ball.angle0 = Math.atan2(V[1], Math.hypot(V[0], V[2])) * 180 / Math.PI;
    }
    // 키퍼 평면(z=keeperZ)을 지나는 지점·시각 예측 (키퍼 제외, 골대 포함)
    function predictCross(ph) {
      const s = { p: ph.p.slice(), v: ph.v.slice(), spin: ph.spin, air: ph.air }, h = 1 / 240;
      for (let t = 0; t < 3; t += h) {
        const pz = s.p[2]; stepBody(s, h); hitWoodwork(s);
        if (pz > PHY.keeperZ && s.p[2] <= PHY.keeperZ) return { x: s.p[0], y: s.p[1], t: ph.t + t };
        if (s.v[2] > 0) break;
      }
      return null;
    }
    // 키퍼 보정: 방향을 맞힌 다이빙은 공 쪽으로 몸·손을 맞춰 날아감, 서 있으면 반사 반응
    function keeperAssist(ph) {
      const pr = ph.pred; if (!pr || ph.res || ph.touched) return;
      if (now < keeper.stunUntil) return;
      const kx = px2w(keeper.x);
      if (keeper.state === "dive" || keeper.state === "slide") {
        const dir = keeper.diveDir || 1, from = px2w(keeper.diveFrom);
        if (Math.sign(pr.x - from) === dir || Math.abs(pr.x - from) < 0.4) {               // 방향 맞음
          // 가까운 공(반각·가운데 쪽)은 몸통으로, 먼 공(구석)은 손끝으로 막으러 감
          const near = Math.abs(pr.x - from) < PHY.bodyBlockDist;
          keeper.aimMode = near ? "body" : "hand";
          const reach = near ? 0.25 : keeper.state === "dive" ? PHY.handReach : 0.55;
          const maxT = keeper.state === "dive" ? PHY.diveMax : 2.4;
          const lo = Math.min(from + dir * 0.15, from + dir * maxT), hi = Math.max(from + dir * 0.15, from + dir * maxT);
          const bodyX = Math.max(lo, Math.min(hi, pr.x - dir * reach));
          const want = w2px(Math.max(-PHY.halfW + 0.25, Math.min(PHY.halfW - 0.25, bodyX)));
          keeper.diveTo += (want - keeper.diveTo) * 0.35;                                  // 부드럽게 공 쪽으로
          keeper.aimY = pr.y;                                                              // 3D 다이빙 높이 맞춤
          keeper.diveArriveE = now + (pr.t - ph.t) - keeper.stateT0;                       // 공 도착 시각 → 팔을 최대로 뻗는 순간을 맞춤
        }
      } else if ((keeper.state === "stand" || keeper.state === "block") && !keeper.reflex) {
        const left = pr.t - ph.t;
        if (left < PHY.reflexT && Math.abs(pr.x - kx) < PHY.reflexR && pr.y < 2.3) {
          keeper.reflex = { t0: now, side: Math.sign(pr.x - kx) || 1, y: pr.y, dx: pr.x - kx };
        }
      }
    }
    // 공중 1스텝: 중력 + 공기저항 + 마그누스(회전 휨)
    function flyStep(s, h) {
      const v = s.v, sp = Math.hypot(v[0], v[1], v[2]);
      const ax = -PHY.drag * sp * v[0] + (s.air ? PHY.magnus * s.spin * sp * (v[2] < 0 ? 1 : -1) : 0);
      const ay = -PHY.g - PHY.drag * sp * v[1];
      const az = -PHY.drag * sp * v[2];
      v[0] += ax * h; v[1] += ay * h; v[2] += az * h;
      for (let i = 0; i < 3; i++) s.p[i] += v[i] * h;
    }
    // 선분(a-b) 위 가장 가까운 점
    function segClosest(p, a, b) {
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const L2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-9;
      let t = ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / L2;
      t = Math.max(0, Math.min(1, t));
      return [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
    }
    function bounceOff(ph, c, r, e, fric, absorb) {   // 구(공) vs 점 c 반경 r. absorb=true면 빠를수록 반발↓
      const d = [ph.p[0] - c[0], ph.p[1] - c[1], ph.p[2] - c[2]];
      const L = Math.hypot(d[0], d[1], d[2]);
      if (L >= PHY.R + r || L < 1e-6) return false;
      const n = d.map(v => v / L);
      for (let i = 0; i < 3; i++) ph.p[i] = c[i] + n[i] * (PHY.R + r + 0.002);
      const vn = ph.v[0] * n[0] + ph.v[1] * n[1] + ph.v[2] * n[2];
      if (vn < 0) {
        const ee = absorb ? e / (1 + Math.abs(vn) / PHY.absorbV) : e;          // 세게 박힐수록 덜 튕김
        for (let i = 0; i < 3; i++) { const vt = ph.v[i] - vn * n[i]; ph.v[i] = vt * fric - ee * vn * n[i]; }
        ph.spin = (ph.spin || 0) * 0.3; ph.air = false;                         // 부딪히면 회전 대부분 사라짐
      }
      return true;
    }
    // 골대: 기둥 2개 + 크로스바
    function hitWoodwork(ph) {
      const p = ph.p, R = PHY.postR;
      let hit = false;
      for (const sx of [-PHY.halfW, PHY.halfW]) {
        if (p[1] < PHY.H + R) hit = bounceOff(ph, [sx, Math.min(p[1], PHY.H), 0], R, PHY.wood, PHY.woodFric) || hit;
      }
      if (Math.abs(p[0]) < PHY.halfW + R) hit = bounceOff(ph, [Math.max(-PHY.halfW, Math.min(PHY.halfW, p[0])), PHY.H, 0], R, PHY.wood, PHY.woodFric) || hit;
      return hit;
    }
    // 키퍼 몸 (3D 모션캡처 뼈에서 만든 캡슐들) — 없으면 null
    const keeperBody = () => (typeof Scene3D !== "undefined" && Scene3D && Scene3D.keeperBody) ? Scene3D.keeperBody() : null;
    function hitKeeper(ph, caps) {
      const kx = px2w(keeper.x), st = keeper.state;
      const okDive = (st === "dive" || st === "slide") && ph.pred && (Math.sign(ph.pred.x - px2w(keeper.diveFrom)) === (keeper.diveDir || 1));
      const okStand = !!keeper.reflex || st === "stand" || st === "spread" || st === "block" || st === "jump";
      const assist = now < keeper.stunUntil ? 0 : okDive ? PHY.assistDive : okStand ? PHY.assistStand : 0;
      for (const c of caps) {
        const q = c.b ? segClosest(ph.p, c.a, c.b) : c.a;
        const before = ph.v.slice(), m = PHY.part[c.part] || PHY.part.body;
        const spreadOn = st === "spread" && assist > 0;            // 펼치기: 팔다리 전체가 넓게 막음
        const r = c.r + (c.part === "hand" ? (spreadOn ? PHY.spreadHand : assist) : c.part === "arm" ? (spreadOn ? PHY.spreadBody : assist * 0.4) : spreadOn && (c.part === "leg" || c.part === "foot" || c.part === "body") ? PHY.spreadBody : (okDive && keeper.aimMode === "body" && (c.part === "body" || c.part === "head")) ? assist * 0.6 : 0);
        if (bounceOff(ph, q, r, m.e, m.f, true)) {
          if (c.vel) for (let i = 0; i < 3; i++) ph.v[i] += c.vel[i] * PHY.keeperPush;   // 다이빙 손에 밀림 = 쳐냄
          const away = Math.sign(ph.p[0] - kx) || (keeper.diveDir || 1);
          if (c.part === "hand" || c.part === "arm") {                                  // 손: 골대 밖(옆·위)으로 쳐냄
            const g = Math.hypot(before[0], before[1], before[2]);
            const k = assist > 0 ? 1 : 0.4;
            ph.v[0] += away * PHY.parrySide * k; ph.v[1] += 1.4 * k;
            if (assist > 0) ph.v[2] = Math.max(ph.v[2], -g * 0.15);                     // 제대로 막은 손은 공을 골 쪽으로 보내지 않음
          } else if (assist > 0 || c.part === "body") {                                // 몸통·다리: 앞으로 튕겨 나옴
            ph.v[2] = Math.max(ph.v[2], PHY.bodyOut);
          }
          ph.v[1] = Math.min(ph.v[1], PHY.maxUpV);
          const sp1 = Math.hypot(ph.v[0], ph.v[1], ph.v[2]), sp0b = Math.hypot(before[0], before[1], before[2]);
          if (sp1 > sp0b * 0.85) for (let i = 0; i < 3; i++) ph.v[i] *= sp0b * 0.85 / sp1;  // 맞고 더 빨라지지 않게
          const sp0 = Math.hypot(before[0], before[1], before[2]);
          const cosA = (before[0] * ph.v[0] + before[1] * ph.v[1] + before[2] * ph.v[2]) / (sp0 * Math.hypot(ph.v[0], ph.v[1], ph.v[2]) + 1e-9);
          return { part: c.part, speed: sp0, glance: cosA > 0.5 };              // glance = 스침 (방향만 꺾이고 계속 감)
        }
      }
      return null;
    }
    // 앞으로 공이 어떻게 될지 미리 계산 (키퍼 제외) → "goal" | "out"
    function physPredict(ph, maxT = 2.5) {
      const s = { p: ph.p.slice(), v: ph.v.slice(), spin: ph.spin, air: ph.air };
      const h = 1 / 240;
      for (let t = 0; t < maxT; t += h) {
        const pz = s.p[2];
        stepBody(s, h);
        hitWoodwork(s);
        if (pz > 0 && s.p[2] <= 0) return (Math.abs(s.p[0]) < PHY.halfW - PHY.postR && s.p[1] < PHY.H - PHY.postR) ? "goal" : "out";
        if (s.v[2] > 0.3 && s.p[2] > 1.2) return "out";
        if (Math.hypot(s.v[0], s.v[1], s.v[2]) < 0.4 && s.p[1] <= PHY.R + 0.01) return s.p[2] < 0 ? "goal" : "out";
      }
      return "out";
    }
    function stepBody(s, h) {
      flyStep(s, h);
      if (s.p[1] < PHY.R) {                                   // 땅
        s.p[1] = PHY.R;
        if (s.v[1] < -0.8) {                                  // 바운드: 튀어오르며 수평 속도 감소
          s.v[1] = -s.v[1] * PHY.groundE; s.v[0] *= PHY.groundF; s.v[2] *= PHY.groundF;
        } else {                                              // 굴러감: 구름 저항
          s.v[1] = 0;
          const hs = Math.hypot(s.v[0], s.v[2]);
          if (hs > 1e-4) { const k = Math.max(0, hs - PHY.roll * h) / hs; s.v[0] *= k; s.v[2] *= k; }
        }
        s.air = false;                                        // 땅에 닿으면 회전(휨) 효과 끝
      }
    }
    // 그물: 골라인 안쪽으로 들어온 공을 붙잡음
    function hitNet(ph) {
      const p = ph.p;
      if (p[2] > 0) return;
      const inside = Math.abs(p[0]) < PHY.halfW && p[1] < PHY.H;
      if (!inside && ph.res !== "goal") return;
      const backZ = -(1.0 + (2.0 - 1.0) * (1 - Math.min(1, p[1] / 2.3)));   // 위쪽 그물은 얕고 아래는 깊음
      if (p[2] < backZ + PHY.R) { p[2] = backZ + PHY.R; ph.v[2] = Math.abs(ph.v[2]) * 0.08; ph.v[0] *= 0.35; ph.v[1] = Math.min(ph.v[1], 0) * 0.3; }
      if (Math.abs(p[0]) > PHY.halfW - PHY.R) { p[0] = Math.sign(p[0]) * (PHY.halfW - PHY.R); ph.v[0] *= -0.2; ph.v[2] *= 0.6; }
      if (p[1] > 2.3 - PHY.R) { p[1] = 2.3 - PHY.R; ph.v[1] = -Math.abs(ph.v[1]) * 0.2; ph.v[2] *= 0.6; }
    }
    function setBallTo2D(p) { ball.to = { x: w2px(p[0]), y: w2py(Math.max(PHY.R, p[1])), row: rowOfY(p[1]) }; }
    // 결과 확정 (한 번만)
    function physDecide(res) {
      const ph = ball.phys;
      if (ph.res) return;
      ph.res = res;
      if (res === "miss") {
        ball.miss = true;
        ball.missKind = ph.p[1] > PHY.H - 0.05 ? "over" : "wide";
      }
      resolveShot();
    }
    function physStep(dt) {
      const ph = ball.phys;
      if (!ph || ph.settled) return;
      if (ph.held) return;                                   // 키퍼 품 안
      const n = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / n;
      if (phase === "flight") keeperAssist(ph);
      const caps = !ph.touched || now - ph.lastHit > 0.12 ? keeperBody() : null;
      for (let k = 0; k < n; k++) {
        const pz = ph.p[2];
        stepBody(ph, h);
        ph.t += h;
        if (hitWoodwork(ph) && now - (ph.woodT ?? -9) > 0.15) {
          ph.woodT = now; ball.woodwork = true;
          addTrauma(0.3); if (sfx.post) sfx.post(); else sfx.kick();
          FX.sparks(w2px(ph.p[0]), w2py(ph.p[1]));
        }
        // ---- 키퍼 몸 충돌 (모션캡처 뼈 기준 = 화면에 보이는 그대로) ----
        if (!ph.res && ph.p[2] < 3 && ph.p[2] > -0.3) {
          let hit = null;
          if (caps) hit = hitKeeper(ph, caps);
          else if (!ph.fallbackChecked && pz > PHY.keeperZ && ph.p[2] <= PHY.keeperZ) {   // 3D 없을 때: 예전 판정
            ph.fallbackChecked = true;
            setBallTo2D(ph.p);
            if (now >= keeper.stunUntil && keeperSaves()) {
              const dir = Math.sign(ph.p[0] - px2w(keeper.x)) || 1;
              ph.v = ball.contact === "catch" ? [0, 0, 0] : [dir * 4, 3, Math.abs(ph.v[2]) * 0.3];
              hit = { part: ball.part, speed: 20, legacy: true };
            }
          }
          if (hit) {
            const first = !ph.touched;
            ph.touched = true; ph.lastHit = now;
            ball.part = hit.part;
            setBallTo2D(ph.p);
            // 잡기: 몸통/손에 정면으로, 공이 느리면 품에 안음
            const sp = hit.speed, nearBoth = caps && caps.handsNear && caps.handsNear(ph.p) ;
            const cv = keeper.state === "dive" ? PHY.catchV * 0.6 : PHY.catchV;
            if (!hit.legacy && (hit.part === "body" || hit.part === "hand") && sp < cv && (nearBoth || hit.part === "body" || keeper.reflex) && ph.p[1] > 0.25) {
              ph.held = true; ph.v = [0, 0, 0]; ball.contact = "catch";
              physDecide("save"); return;
            }
            if (hit.legacy && ball.contact === "catch") { ph.held = true; physDecide("save"); return; }
            if (first) {
              FX.sparks(w2px(ph.p[0]), w2py(ph.p[1]));
              sfx.save && sfx.save();
            }
            // 판정은 아직 안 함: 공은 계속 날아가고, 골라인을 넘는 순간 최종 결정
            const tip = hit.part === "hand" || hit.part === "foot";
            ball.contact = hit.glance && tip ? "tip" : "parry";      // 골로 이어지면 아래에서 tipgoal 로 바뀜
          }
        }
        // ---- 골라인 통과: 공 전체가 넘어가는 순간 ----
        if (!ph.res && pz > -PHY.R && ph.p[2] <= -PHY.R) {
          setBallTo2D(ph.p);
          const inside = Math.abs(ph.p[0]) < PHY.halfW - PHY.postR && ph.p[1] < PHY.H - PHY.postR;
          if (inside && ph.touched) ball.contact = "tipgoal";      // 키퍼에 닿고도 들어감
          physDecide(inside ? "goal" : ph.touched ? "save" : "miss");
          if (inside) netHit = { x: ball.to.x, y: ball.to.y, t0: now };
        }
        if (ph.res === "goal" || ph.p[2] < 0) hitNet(ph);
      }
      // 공이 멈추거나 키커 쪽으로 되돌아가면 판정 (골라인을 못 넘은 공)
      const spd = Math.hypot(ph.v[0], ph.v[1], ph.v[2]);
      if (!ph.res && ((ph.v[2] > 0.5 && ph.p[2] > 0.6) || Math.abs(ph.p[0]) > PHY.halfW + 1.2 || (spd < 0.3 && ph.p[1] <= PHY.R + 0.01) || ph.t > 4)) {
        setBallTo2D(ph.p);
        physDecide(ph.touched ? "save" : "miss");
      }
      if (ph.res && spd < 0.05 && ph.p[1] <= PHY.R + 0.01) ph.settled = true;
      // 2D 화면용 좌표 (원근: 멀어질수록 골대 쪽)
      const depth = Math.max(0, Math.min(1, 1 - ph.p[2] / PHY.spotZ));
      ball.x = BALL_HOME.x + (w2px(ph.p[0]) - BALL_HOME.x) * Math.max(depth, 0.001);
      ball.y = BALL_HOME.y + (w2py(ph.p[1]) - BALL_HOME.y) * depth;
      ball.r = Math.max(2, Math.round(4 - 2 * depth));
    }

    function launchBall() {''')

# 감아차기 fake 방향 저장
R('''        const fake = aim.h === 0 ? 1 : aim.h === 2 ? -1 : (kicker.foot === "R" ? 1 : -1);''',
  '''        const fake = aim.ax < -0.25 ? 1 : aim.ax > 0.25 ? -1 : (kicker.foot === "R" ? 1 : -1);
        ball.fake = fake;''')

# 일반슛 목표: 연속 조준 + 파워 = 속도, 셀수록 오차
R('''        let x = cx + dirH * half * reach + (Math.random() * 2 - 1) * spread * half * (dirH === 0 ? 0.6 : 1);
        const ys = [g.top + 14, (g.top + g.bottom) / 2 + 2, g.bottom - 10];
        let y = T.lift < 0 ? g.bottom - 6 : ys[aim.v] - T.lift + (Math.random() * 2 - 1) * spread * 20;   // 땅볼은 바닥, 셀수록 높게''',
  '''        // 연속 조준(골대 안 어디든) + 파워가 셀수록 오차가 커짐 (구석은 골대 맞거나 빗나갈 수 있음)
        const err = 0.1 + Math.max(0, p - 0.55) * 0.55;
        const X = aim.ax * (PHY.halfW - 0.28) + gauss() * err;
        let Y = T.lift < 0 ? PHY.R + aim.ay * 0.25 : 0.2 + aim.ay * (PHY.H - 0.42) + (T.id === "strong" ? 0.12 : 0) + gauss() * err * 0.7;
        let x = w2px(X), y = w2py(Math.max(PHY.R, Y));''')
# 예전 랜덤 실축(구석 15%) 제거: 이제 오차+골대 충돌로 자연스럽게
R('''      if (!ball.miss && !ball.chip && !ball.crazy && ball.tier !== "weak") {''',
  '''      if (false) {                                                    // 예전 확률 실축 → 물리(오차·골대)로 대체''')
# 칩슛·감아차기 목표도 연속 조준
R('''    function aimTarget() {
      const g = GOAL;''', '''    function aimTarget() {
      const g = GOAL;
      if (typeof PHY !== "undefined") {
        const X = aim.ax * (PHY.halfW - 0.4), Y = chipMode ? 0.35 : 0.25 + aim.ay * (PHY.H - 0.6);
        const y = w2py(Y);
        return { x: w2px(X), y, row: rowOfY(Y) };
      }''')

# 발사: 물리 초기화
R('''      ball.t0 = now;
      ball.trail = [];
      phase = "flight";''', '''      ball.t0 = now;
      ball.trail = [];
      ball.woodwork = false;
      ball.phys = null;
      if (!ball.crazy) physInit(ball.dur);
      phase = "flight";''')

# 비행 중 업데이트: 물리
R('''    function updateBall() {
      const p = Math.min(1, (now - ball.t0) / ball.dur);  // 0 → 1 진행도''', '''    function updateBall() {
      if (ball.phys) {
        const dt = Math.min(0.05, Math.max(0, now - (ball.physNow ?? now))); ball.physNow = now;
        physStep(dt);
        if (ball.chip || ball.curve) { ball.trail.push({ x: ball.x, y: ball.y }); if (ball.trail.length > 14) ball.trail.shift(); }
        return;
      }
      const p = Math.min(1, (now - ball.t0) / ball.dur);  // 0 → 1 진행도''')
# 결과 화면에서도 공은 계속 물리로 움직임
R('''      else if (phase === "result") {
        if (now >= resultUntil) resetRound();''', '''      else if (phase === "result") {
        if (ball.phys) { const d = Math.min(0.05, Math.max(0, now - (ball.physNow ?? now))); ball.physNow = now; physStep(d); }
        if (now >= resultUntil) resetRound();''')
R('''      ball.x = BALL_HOME.x; ball.y = BALL_HOME.y; ball.r = 4; ball.trail = [];''',
  '''      ball.x = BALL_HOME.x; ball.y = BALL_HOME.y; ball.r = 4; ball.trail = []; ball.phys = null; ball.physNow = null; keeper.reflex = null; keeper.aimY = null; keeper.aimMode = null; keeper.diveArriveE = null;''')

# 판정: 물리가 정한 결과 사용
R('''      if ((ball.crazy && ball.space) || ball.miss) {''',
  '''      if (ball.phys ? ball.phys.res === "miss" : ((ball.crazy && ball.space) || ball.miss)) {''')
R('''      const stunned = now < keeper.stunUntil;               // 기절/넘어진 키퍼는 못 막음
      ball.contact = "none"; ball.part = "none";
      let saved = !stunned && keeperSaves();''', '''      const stunned = now < keeper.stunUntil;               // 기절/넘어진 키퍼는 못 막음
      let saved;
      if (ball.phys) saved = ball.phys.res === "save";
      else { ball.contact = "none"; ball.part = "none"; saved = !stunned && keeperSaves(); }''')
R('''      if (!saved && !stunned && now < keeper.cloneUntil) {''', '''      if (!ball.phys && !saved && !stunned && now < keeper.cloneUntil) {''')
R('''        else if (ball.missKind === "wide") { popup("P1", "아 골대 밖으로!!", 2);''',
  '''        else if (ball.woodwork) { popup("P1", "골대 맞았다!!", 2); popup("P2", "휴…", 2); say("missWide", 3); }
        else if (ball.missKind === "wide") { popup("P1", "아 골대 밖으로!!", 2);''')
R('''        netHit = { x: ball.to.x, y: ball.to.y, t0: now };
        FX.confetti''', '''        if (!ball.phys) netHit = { x: ball.to.x, y: ball.to.y, t0: now };
        FX.confetti''')
R('''        else if (y < g.top - 1) { ball.miss = true; ball.missKind = "over"; ball.to.y = g.top - 16; }
        else if (x < g.left + 1 || x > g.right - 1) { ball.miss = true; ball.missKind = "wide"; ball.to.x = x < cx ? g.left - 14 : g.right + 14; }''',
  '''        // 골대 밖/위 판정은 실제 궤적(물리)으로: 기둥 맞고 들어가거나 나갈 수 있음''')

R("""    const DIVE_DIST = 100;          // 다이빙 거리 (클수록 멀리 날아감)""", """    const DIVE_DIST = 64;           // 다이빙 거리 (몸 중심 기준 ≈ 2.6m, 손끝까지 ≈ 3.5m). 공이 오면 물리 보정으로 공 쪽에 맞춰짐""")
R("""        keeper.diveHigh = true;                           // J + 방향 = 그쪽 위로 날아오르기 (낮은 공은 슬라이딩)""", """        keeper.diveHigh = true;                           // J + 방향 = 그쪽 위로 날아오르기 (낮은 공은 슬라이딩)
        keeper.aimY = null; keeper.diveArriveE = null; keeper.aimMode = null;""")
