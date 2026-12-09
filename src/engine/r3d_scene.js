    // =====================================================================
    //  🏟️ 3D 장면: 경기장 · 공 · 선수 · 카메라 (게임 상태를 읽어서 그리기만 함)
    // =====================================================================
    const Scene3D = (() => {
      if (!R3D.ok) return { ok: false };
      const { M4 } = R3D;
      const mul = (...ms) => ms.reduce((a, b) => M4.mul(a, b));
      const T = M4.T, S = M4.S, RX = M4.RX, RY = M4.RY, RZ = M4.RZ;

      // ---------- 좌표 변환: 2D 게임 좌표(작은 도화지 320x180) → 3D 미터 ----------
      const PX = 7.32 / (GOAL.right - GOAL.left);          // 가로 1px = 약 4cm (골대 폭 기준)
      const PY = 2.44 / (GOAL.bottom - GOAL.top);          // 세로 1px = 약 3.3cm (골대 높이 기준)
      const SPOT_Z = 11;                                   // 페널티 스팟 (골라인에서 11m)
      const gx = (x) => (x - 160) * PX;
      // 키커: 출발점(46,178) → 차는 자리(136,163)를 45도 대각선 도움닫기로
      function kickerWorld() {
        let z;
        if (phase.startsWith("hs_")) z = 1.0 + Math.max(0, (kicker.y - 126) / (178 - 126)) * 12.8;   // 악수하러 키퍼까지
        else z = SPOT_Z + 0.35 + (kicker.y - 163) / 15 * 2.45;
        const x = phase.startsWith("hs_") ? gx(kicker.x) : (kicker.x - 160) * 0.0146;
        return [x, z];
      }
      // 2D 화면 위 아무 점 → 3D (파티클 위치용)
      api_bufToWorld = (x, y) => {
        if (y <= 124) return [gx(x), Math.max(0.05, (124 - y) * PY), -0.1];
        const k = Math.min(1, (y - 124) / (151 - 124));
        return [gx(x) * (1 - k) + (x - 160) * 0.0146 * k, 0.05, k * SPOT_Z];
      };

      // ---------- 텍스처 ----------
      const mkCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
      // 잔디 (줄무늬 + 결)
      const grassC = mkCanvas(512, 512);
      {
        const g = grassC.getContext("2d");
        for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#376f33" : "#3f7b39"; g.fillRect(0, i * 64, 512, 64); }   // 차분한 잔디, 줄무늬 차이 작게
        for (let i = 0; i < 26000; i++) {
          const x = Math.random() * 512, y = Math.random() * 512;
          g.fillStyle = Math.random() < 0.5 ? "rgba(20,60,10,0.09)" : "rgba(190,240,150,0.06)";
          g.fillRect(x, y, 1, 1 + Math.random() * 2);
        }
      }
      const grassTex = R3D.tex(grassC, true);
      const blobTex = (() => { const c = mkCanvas(64, 64), g = c.getContext("2d"); const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.5, "rgba(255,255,255,0.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return R3D.tex(c); })();
      // LED 광고판: 판마다 문구 하나씩 (진짜 경기장처럼), 골/선방 땐 전부 번쩍
      const LED_MSG = ["PK CHAOS", "철벽 키퍼", "PK LEAGUE", "PK CHAOS", "FINAL ROUND", "철벽 키퍼", "PK CHAOS"];
      const ledPanels = LED_MSG.map(() => { const c = mkCanvas(512, 48); return { c, g: c.getContext("2d"), tex: null }; });
      ledPanels.forEach((pn) => (pn.tex = R3D.tex(pn.c)));
      let ledLastKey = "";
      function paintLED() {
        const flashing = now < goalFlashUntil;
        const blink = Math.floor(now * 8) % 2;
        const shine = Math.floor(now * 1.5) % LED_MSG.length;
        const key = flashing ? `f${blink}${flashKind}` : `n${shine}`;
        if (key === ledLastKey) return;                        // 바뀔 때만 다시 그림 (가볍게)
        ledLastKey = key;
        ledPanels.forEach((pn, i) => {
          const g = pn.g;
          if (flashing && i === 3) {                           // 가운데 한 칸만 GOAL/SAVE, 나머지는 은은하게 펄스
            const c2 = flashKind === "save" ? "#2e6fd8" : "#d8342a";
            g.fillStyle = c2; g.fillRect(0, 0, 512, 48);
            g.fillStyle = "#fff"; g.font = "900 32px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText(flashKind === "save" ? "SAVE" : "GOAL", 256, 26);
          } else if (flashing) {
            g.fillStyle = blink ? "#16224a" : "#0c1024"; g.fillRect(0, 0, 512, 48);
            g.fillStyle = blink ? "#ffffff" : "#c9d3ea"; g.font = "900 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText(LED_MSG[i], 256, 25);
          } else {
            const grd = g.createLinearGradient(0, 0, 0, 48);
            grd.addColorStop(0, i % 2 ? "#14306b" : "#0c1024"); grd.addColorStop(1, i % 2 ? "#0b1d44" : "#070a18");
            g.fillStyle = grd; g.fillRect(0, 0, 512, 48);
            g.fillStyle = i === shine ? "#fff4c8" : (i % 2 ? "#ffffff" : "#ffc24a");
            g.font = "900 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText(LED_MSG[i], 256, 25);
          }
          g.fillStyle = "rgba(0,0,0,0.22)";
          for (let y = 0; y < 48; y += 3) g.fillRect(0, y, 512, 1);
          R3D.updTex(pn.tex, pn.c);
        });
      }
      // 등번호
      function backTex(name, num, col) {
        const c = mkCanvas(128, 160), g = c.getContext("2d");
        g.clearRect(0, 0, 128, 160);
        g.fillStyle = col; g.textAlign = "center";
        g.font = "bold 24px sans-serif"; g.fillText(name, 64, 28);
        g.font = "900 104px sans-serif"; g.fillText(String(num), 64, 140);
        return R3D.tex(c);
      }
      const backs = {};
      const backFor = (kit) => backs[kit.key] || (backs[kit.key] = backTex(kit.name, kit.num, kit.numCol));

      // ---------- 관중석 + 관중 ----------
      const STAND = { z0: -5.2, rows: 18, depth: 0.85, step: 0.5, halfW: 30 };
      const people = [];
      {
        const shirts = ["#1b2335", "#262b36", "#3a3f4a", "#7d2a2a", "#1d4479", "#b9bec7", "#4b515e", "#a8892a", "#2f3542", "#d6d9de"];
        const wts = [18, 16, 12, 6, 6, 6, 12, 2, 16, 3];
        const pickShirt = () => { let r = Math.random() * wts.reduce((a, b) => a + b); for (let i = 0; i < wts.length; i++) { if ((r -= wts[i]) < 0) return shirts[i]; } return shirts[0]; };
        for (let r = 0; r < STAND.rows; r++) {
          const z = STAND.z0 - r * STAND.depth - 0.35, y = r * STAND.step + STAND.step;
          for (let x = -STAND.halfW + 0.4; x < STAND.halfW; x += 0.62) {
            if (Math.abs(x) < 1.0) continue;                      // 가운데 통로 계단
            if (Math.abs(((x + 30) % 9.5) - 4.75) > 4.35) continue;  // 구역마다 계단 통로
            if (Math.random() < 0.06) continue;                   // 빈자리
            const dk = 1 - r * 0.028, c0 = R3D.col(pickShirt());     // 뒷줄일수록 어둡게 (공기 원근감)
            people.push({ off: [x + (Math.random() - 0.5) * 0.12, y, z], col: c0.map((v) => v * dk), ph: Math.random() });
          }
        }
      }
      const drawCrowd = R3D.crowd(people);

      // ---------- 그물 (출렁임) ----------
      const NET = { depthTop: 1.0, depthBot: 2.0, hTop: 2.3, step: 0.17 };
      const netLines = R3D.lines(6000);
      let netDirty = true, netLastHit = null;
      // u: 0~1 가로, v: 0(바닥)~1(위) → 뒷그물 위의 점
      function netBack(u, v) {
        const x = -3.66 + u * 7.32;
        const y = v * NET.hTop;
        const z = -(NET.depthBot + (NET.depthTop - NET.depthBot) * v);
        return [x, y, z];
      }
      function bulge(p) {
        if (!netHit) return p;
        const k = now - netHit.t0 - 0.12;
        if (k < 0 || k > 1.4) return p;
        const hx = gx(netHit.x), hy = Math.max(0.1, (124 - netHit.y) * PY);
        const d2 = (p[0] - hx) ** 2 + (p[1] - hy) ** 2;
        const amp = 0.55 * Math.exp(-k * 3.2) * Math.cos(k * 11) * Math.exp(-d2 / (2 * 0.55 * 0.55));
        return [p[0], p[1] + amp * 0.1, p[2] - amp];
      }
      function buildNet() {
        const out = [];
        const seg = (a, b) => { out.push(...bulge(a), ...bulge(b)); };
        const nu = Math.round(7.32 / NET.step), nv = Math.round(2.4 / NET.step);
        for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) seg(netBack(i / nu, j / nv), netBack(i / nu, (j + 1) / nv));
        for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) seg(netBack(i / nu, j / nv), netBack((i + 1) / nu, j / nv));
        // 지붕 그물 (크로스바 → 뒤)
        const nd = 6;
        for (let i = 0; i <= nu; i++) { const x = -3.66 + i / nu * 7.32; seg([x, 2.44, 0], [x, NET.hTop, -NET.depthTop]); }
        for (let k = 0; k <= nd; k++) { const t = k / nd; seg([-3.66, 2.44 + (NET.hTop - 2.44) * t, -NET.depthTop * t], [3.66, 2.44 + (NET.hTop - 2.44) * t, -NET.depthTop * t]); }
        // 옆그물
        for (const sx of [-3.66, 3.66]) {
          for (let j = 0; j <= nv; j++) { const v = j / nv; const b = netBack(sx < 0 ? 0 : 1, v); seg([sx, v * 2.44, 0], b); }
          for (let k = 1; k < 12; k++) { const t = k / 12; const zt = -NET.depthTop * t, zb = -NET.depthBot * t;
            seg([sx, 2.44 + (NET.hTop - 2.44) * t, zt], [sx, 0, zb]); }
        }
        netLines.set(new Float32Array(out));
      }

      // ---------- 정적 장면 ----------
      function drawStadium(time) {
        // 잔디 (줄무늬는 텍스처, 골대 쪽→관중석까지)
        R3D.draw(R3D.box(80, 0.02, 90), T(0, -0.01, 30), "#ffffff", { tex: grassTex, spec: 0, uv: [1, 2.2] });
        // 라인
        const W = "#f4f8f2", line = (x, z, w, d) => R3D.draw(R3D.box(w, 0.012, d), T(x, 0.004, z), W, { unlit: true });
        line(0, 0, 44, 0.12);                                       // 골라인
        line(-9.16, 2.75, 0.12, 5.5); line(9.16, 2.75, 0.12, 5.5); line(0, 5.5, 18.44, 0.12);   // 골 에어리어
        line(-20.16, 8.25, 0.12, 16.5); line(20.16, 8.25, 0.12, 16.5); line(0, 16.5, 40.44, 0.12); // 페널티 박스
        R3D.draw(R3D.cyl(0.12, 0.012), T(0, 0.002, SPOT_Z), W, { unlit: true });                 // 페널티 스팟
        for (let a = -0.92; a < 0.92; a += 0.06) {                                                // 페널티 아크
          const x = Math.sin(a) * 9.15, z = SPOT_Z + Math.cos(a) * 9.15;
          if (z > 16.55) R3D.draw(R3D.box(0.56, 0.012, 0.12), mul(T(x, 0.004, z), RY(a)), W, { unlit: true });
        }
        // 골대 뒤 땅 (살짝 어두운 잔디) + 광고판
        ledPanels.forEach((pn, i) => R3D.draw(R3D.box(9.6, 0.9, 0.25), T((i - 3) * 9.7, 0.45, -3.4), "#ffffff", { tex: pn.tex, unlit: true }));
        R3D.draw(R3D.box(70, 0.06, 0.3), T(0, 0.93, -3.4), "#1a1e2c");
        // 관중석 계단
        for (let r = 0; r < STAND.rows; r++) {
          const z = STAND.z0 - r * STAND.depth, y = r * STAND.step;
          R3D.draw(R3D.box(STAND.halfW * 2, STAND.step, STAND.depth), T(0, y + STAND.step / 2, z - STAND.depth / 2), r % 2 ? "#7c818c" : "#858b96", { spec: 0 });
          R3D.draw(R3D.box(2.0, STAND.step + 0.01, STAND.depth), T(0, y + STAND.step / 2, z - STAND.depth / 2), "#b3b8c2", { spec: 0 }); // 가운데 통로
        }
        // 관중석 앞 벽
        R3D.draw(R3D.box(STAND.halfW * 2, 1.2, 0.3), T(0, 0.6, STAND.z0 + 0.1), "#2a3242");
        // 맨 뒤 벽 + 지붕
        const backZ = STAND.z0 - STAND.rows * STAND.depth;
        R3D.draw(R3D.box(STAND.halfW * 2, 6, 0.4), T(0, STAND.rows * STAND.step + 2, backZ - 0.3), "#3b4150");
        R3D.draw(R3D.box(STAND.halfW * 2, 0.4, 9), T(0, STAND.rows * STAND.step + 4.6, backZ + 3), "#2a2f3a");
      }

      function drawGoalFrame() {
        const POST = "#f6f7fa";
        R3D.draw(R3D.cyl(0.06, 2.44), T(-3.66, 0, 0), POST, { spec: 0.35 });
        R3D.draw(R3D.cyl(0.06, 2.44), T(3.66, 0, 0), POST, { spec: 0.35 });
        R3D.draw(R3D.cyl(0.06, 7.44), mul(T(-3.72, 2.44, 0), RZ(-Math.PI / 2)), POST, { spec: 0.35 });
        // 뒤쪽 받침대 (회색)
        const BAR = "#9aa1ad";
        for (const sx of [-3.66, 3.66]) {
          const a = Math.atan2(NET.depthBot - NET.depthTop, NET.hTop);
          R3D.draw(R3D.cyl(0.025, Math.hypot(NET.hTop, NET.depthBot - NET.depthTop)), mul(T(sx, 0, -NET.depthBot), RX(-a)), BAR);
          R3D.draw(R3D.cyl(0.025, NET.depthTop), mul(T(sx, NET.hTop, 0), RX(-Math.PI / 2)), BAR);
        }
        R3D.draw(R3D.cyl(0.025, 7.32), mul(T(-3.66, 0.02, -NET.depthBot), RZ(-Math.PI / 2)), BAR);
      }

      // ---------- 공 ----------
      const PATCHES = (() => {                                     // 축구공 검은 오각형 12개 (정이십면체 꼭짓점 방향)
        const t = (1 + Math.sqrt(5)) / 2, v = [];
        for (const a of [-1, 1]) for (const b of [-t, t]) { v.push([0, a, b], [a, b, 0], [b, 0, a]); }
        return v.map((p) => { const l = Math.hypot(...p); return p.map((x) => x / l); });
      })();
      let ballSpin = 0, ballPos = [0, 0.11, SPOT_Z], ballVisible = true;
      function drawBall(time) {
        if (!ballVisible) return;
        const [x, y, z] = ballPos;
        const R = 0.11;
        const spinM = mul(RX(ballSpin), RY(ballSpin * 0.37));
        const M = mul(T(x, y, z), spinM);
        R3D.draw(R3D.sph(R), M, "#f7f7f5", { spec: 0.45 });
        if (!R3D.inShadow()) for (const p of PATCHES) R3D.draw(R3D.sph(0.034), mul(M, T(p[0] * 0.084, p[1] * 0.084, p[2] * 0.084)), "#1e2128", { spec: 0.3 });
      }

      // 2D 공 상태 → 3D 위치
      function updateBallPos(dt) {
        if (ball.phys && (phase === "flight" || phase === "result")) {     // 물리 엔진 위치 그대로
          const ph = ball.phys;
          if (ph.held && MXG && MXG.chest) ballPos = [MXG.chest[0], MXG.chest[1] - 0.05, MXG.chest[2] + 0.28];
          else ballPos = ph.p.slice();
          ballSpin += dt * Math.min(30, Math.hypot(ph.v[0], ph.v[1], ph.v[2]) * 1.2);
          return;
        }
        const inFlight = phase === "flight" && ball.from;
        if (inFlight || phase === "result") {
          const p = inFlight ? Math.min(1, (now - ball.t0) / ball.dur) : 1;
          const lineY = ball.from.y + (ball.to.y - ball.from.y) * p;
          const lift = (lineY - ball.y) * PY;                       // 2D에서 포물선으로 뜬 만큼
          const toY = Math.max(0.11, (124 - ball.to.y) * PY);
          let y = 0.11 + (toY - 0.11) * p + Math.max(0, lift);
          let x = gx(ball.x) * Math.min(1, p * 1.0);
          if (ball.chip || ball.crazy) x = gx(ball.x);
          let z = SPOT_Z * (1 - p);
          if (phase === "result") {
            const e = now - (resultUntil - 2.2);                   // 결과 나온 뒤 시간
            x = gx(ball.to.x); y = toY; z = 0;
            if (resultText === "GOAL!") {                           // 그물 뒤로 → 툭 떨어짐
              const k = Math.min(1, e / 0.15);
              z = -1.6 * k - Math.min(0.2, e * 0.2);
              const fall = Math.max(0, e - 0.25);
              y = Math.max(0.11, toY - fall * fall * 9) + (y < 0.2 ? Math.abs(Math.sin(e * 8)) * 0.15 * Math.exp(-e * 3) : 0);
            } else if (resultText === "SAVE!") {                    // 쳐내서 튕겨나감
              const dir = Math.sign(gx(ball.to.x) - gx(keeper.x)) || 1;
              x += dir * e * 3.2;
              z = e * 4.0;
              y = Math.max(0.11, toY + e * 2.6 - e * e * 7) ;
            } else {                                                // 빗나감: 계속 날아감
              const dx = gx(ball.to.x) * 0.15;
              x += dx * e * 6; z = -e * 14; y = toY + e * 4 - e * e * 2;
            }
            ballSpin += dt * 8;
          } else {
            ballSpin += dt * (ball.chip ? 9 : 26);
          }
          ballPos = [x, y, z];
        } else {
          ballPos = [0, 0.11, SPOT_Z];
          ballSpin *= 0.9;
        }
      }

      // ---------- 사람 (관절 인형) ----------
      // 포즈: 각도는 라디안. hip/sh = [앞뒤(앞+), 좌우 벌림(+), 비틀기], kn=무릎 굽힘, el=팔꿈치 굽힘
      const ZERO = () => ({
        y: 0, rx: 0, rz: 0, sx: 1, sy: 1,
        sp: [0, 0, 0], hd: [0, 0, 0],
        shL: [0, 0.12, 0], elL: 0.25, shR: [0, 0.12, 0], elR: 0.25,
        hipL: [0, 0.04, 0], knL: 0.05, ankL: 0, hipR: [0, 0.04, 0], knR: 0.05, ankR: 0,
      });
      const lerp = (a, b, k) => a + (b - a) * k;
      function blendPose(cur, tgt, k) {
        for (const key in tgt) {
          if (Array.isArray(tgt[key])) for (let i = 0; i < 3; i++) cur[key][i] = lerp(cur[key][i], tgt[key][i], k);
          else cur[key] = lerp(cur[key], tgt[key], k);
        }
      }
      const copyPose = (p) => JSON.parse(JSON.stringify(p));

      // 몸 치수 (키 약 1.82m)
      const B = { pelvis: 0.93, thigh: 0.44, shin: 0.43, torso: 0.5, upper: 0.29, fore: 0.27, hipW: 0.1, shW: 0.205 };

      // ---------- 한 덩어리 몸 메쉬 (스키닝) ----------
      // 뼈: 0 골반, 1 가슴, 2 머리, 3 왼어깨, 4 왼팔꿈치, 5 오른어깨, 6 오른팔꿈치, 7 왼엉덩이, 8 왼무릎, 9 왼발목, 10 오른엉덩이, 11 오른무릎, 12 오른발목
      // 색 슬롯: 0 피부, 1 상의(팔), 2 하의, 3 양말, 4 소매단, 5 양말 밴드, 6 손목 테이프, 7 상의 몸판(줄무늬)
      const SKIN = 0, SHIRT = 1, SHORTS = 2, SOCK = 3, TRIM = 4, BAND = 5, TAPE = 6, BODY = 7;
      const BIND = (() => {
        const pv = B.pelvis, ch = pv + 0.08, sh = ch + B.torso - 0.08;
        return [[0, pv, 0], [0, ch, 0], [0, ch + B.torso + 0.08, 0],
          [B.shW, sh, 0], [B.shW, sh - B.upper, 0], [-B.shW, sh, 0], [-B.shW, sh - B.upper, 0],
          [B.hipW, pv, 0], [B.hipW, pv - B.thigh, 0], [B.hipW, pv - B.thigh - B.shin, 0],
          [-B.hipW, pv, 0], [-B.hipW, pv - B.thigh, 0], [-B.hipW, pv - B.thigh - B.shin, 0]];
      })();
      function buildBody(longSleeve) {
        const d = { P: [], N: [], slot: [], bi: [], bw: [], I: [] };
        const SEG = 22;
        // rings: [y, rx, rz, slot, weights[[bone,w],..], zOff]
        function tube(rings, ox, oz, capTop = true, capBot = true) {
          const base = d.P.length / 3;
          const pos = [];
          rings.forEach(([y, rx, rz, sl, ws, zo = 0]) => {
            for (let j = 0; j <= SEG; j++) {
              const a = j / SEG * Math.PI * 2;
              const x = Math.cos(a) * rx + ox, z = Math.sin(a) * rz + oz + zo;
              d.P.push(x, y, z); pos.push([x, y, z]);
              d.slot.push(sl);
              const w4 = [...ws, [0, 0], [0, 0], [0, 0]].slice(0, 4);
              d.bi.push(...w4.map((q) => q[0])); d.bw.push(...w4.map((q) => q[1]));
            }
          });
          // 법선: 이웃 점으로 계산
          const R = rings.length, row = SEG + 1;
          for (let i = 0; i < R; i++) for (let j = 0; j <= SEG; j++) {
            const c = pos[i * row + j], up = pos[Math.max(0, i - 1) * row + j], dn = pos[Math.min(R - 1, i + 1) * row + j];
            const l = pos[i * row + (j + SEG - 1) % SEG], r = pos[i * row + (j + 1) % SEG];
            let tx = r[0] - l[0], ty = r[1] - l[1], tz = r[2] - l[2];
            let vx = up[0] - dn[0], vy = up[1] - dn[1], vz = up[2] - dn[2];
            if (Math.hypot(vx, vy, vz) < 1e-4) { vx = 0; vy = 1; vz = 0; }
            let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
            // 바깥 방향으로
            const ox2 = c[0] - ox, oz2 = c[2] - oz;
            if (nx * ox2 + nz * oz2 < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const L = Math.hypot(nx, ny, nz) || 1;
            d.N.push(nx / L, ny / L, nz / L);
          }
          for (let i = 0; i < R - 1; i++) for (let j = 0; j < SEG; j++) {
            const a = base + i * row + j, b = a + row;
            d.I.push(a, a + 1, b, a + 1, b + 1, b);
          }
          const cap = (ri, top) => {
            const [y, , , sl, ws, zo = 0] = rings[ri];
            const ci = d.P.length / 3;
            d.P.push(ox, y, oz + zo); d.N.push(0, top ? 1 : -1, 0); d.slot.push(sl);
            const w4 = [...ws, [0, 0], [0, 0], [0, 0]].slice(0, 4);
            d.bi.push(...w4.map((q) => q[0])); d.bw.push(...w4.map((q) => q[1]));
            for (let j = 0; j < SEG; j++) {
              const a = base + ri * row + j;
              if (top) d.I.push(ci, a + 1, a); else d.I.push(ci, a, a + 1);
            }
          };
          if (capTop) cap(0, true);
          if (capBot) cap(R - 1, false);
        }
        const mix = (a, b, t) => { t = Math.min(1, Math.max(0, t)); return t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]; };
        const pv = B.pelvis;
        // 몸통 (골반 → 가슴 → 목). y는 위에서 아래 순서로
        const ch = pv + 0.08, hd = BIND[2][1];
        const tw = (y) => y < ch - 0.04 ? [[0, 1]] : y > hd - 0.06 ? mix(1, 2, (y - (hd - 0.06)) / 0.1) : mix(0, 1, (y - (ch - 0.04)) / 0.18);
        const T_ = [
          [0.74, 0.050, 0.052, SKIN], [0.70, 0.054, 0.056, SKIN], [0.64, 0.058, 0.058, SKIN],
          [0.615, 0.066, 0.064, SHIRT], [0.60, 0.088, 0.078, SHIRT], [0.60, 0.088, 0.078, BODY],
          [0.59, 0.12, 0.088, BODY], [0.575, 0.17, 0.10, BODY], [0.555, 0.205, 0.112, BODY], [0.525, 0.228, 0.125, BODY], [0.48, 0.238, 0.135, BODY],
          [0.42, 0.236, 0.142, BODY, 0.008], [0.33, 0.222, 0.14, BODY, 0.006], [0.23, 0.200, 0.132, BODY],
          [0.12, 0.192, 0.128, BODY], [0.03, 0.198, 0.135, BODY], [-0.04, 0.206, 0.142, BODY], [-0.045, 0.204, 0.14, BODY],
          [-0.045, 0.17, 0.12, SHORTS], [-0.065, 0.1, 0.09, SHORTS], [-0.075, 0.03, 0.04, SHORTS],
        ].map(([y, rx, rz, sl, zo]) => [pv + y, rx, rz, sl, tw(pv + y), zo || 0]);
        tube(T_, 0, 0);
        // 다리 (엉덩이 관절 기준 아래로)
        for (const [side, b0] of [[1, 7], [-1, 10]]) {
          const hx = side * B.hipW, kn = -B.thigh, an = -B.thigh - B.shin;
          const lw = (y) => y > -0.02 ? mix(b0, 0, (y + 0.02) / 0.12) : y > kn + 0.06 ? [[b0, 1]] : y > kn - 0.05 ? mix(b0, b0 + 1, (kn + 0.06 - y) / 0.11) : y > an + 0.03 ? [[b0 + 1, 1]] : mix(b0 + 1, b0 + 2, (an + 0.03 - y) / 0.05);
          const L_ = [
            [0.06, 0.07, 0.07, SHORTS], [0.0, 0.112, 0.105, SHORTS], [-0.10, 0.112, 0.108, SHORTS], [-0.22, 0.106, 0.104, SHORTS],
            [-0.24, 0.104, 0.102, SHORTS], [-0.24, 0.082, 0.082, SKIN],
            [-0.30, 0.08, 0.082, SKIN, 0.004], [-0.38, 0.068, 0.07, SKIN], [-0.44, 0.053, 0.056, SKIN], [-0.49, 0.054, 0.058, SKIN],
            [-0.49, 0.06, 0.064, BAND], [-0.545, 0.063, 0.067, BAND], [-0.545, 0.063, 0.067, SOCK],
            [-0.60, 0.066, 0.074, SOCK, 0.002], [-0.68, 0.062, 0.07, SOCK], [-0.75, 0.052, 0.056, SOCK], [-0.82, 0.043, 0.045, SOCK], [-0.87, 0.04, 0.042, SOCK],
          ].map(([y, rx, rz, sl, zo]) => [pv + y, rx, rz, sl, lw(y), zo || 0]);
          tube(L_, hx, 0);
        }
        // 팔 (어깨 관절 기준 아래로)
        for (const [side, b0] of [[1, 3], [-1, 5]]) {
          const sx = side * B.shW, sy = BIND[3][1], el = -B.upper;
          const aw = (y) => y > 0.0 ? mix(b0, 1, y / 0.08 * 0.6) : y > el + 0.04 ? [[b0, 1]] : y > el - 0.05 ? mix(b0, b0 + 1, (el + 0.04 - y) / 0.09) : [[b0 + 1, 1]];
          const sl = longSleeve ? SHIRT : SKIN;
          const A_ = longSleeve ? [
            [0.07, 0.04, 0.04, SHIRT], [0.03, 0.08, 0.077, SHIRT], [-0.06, 0.076, 0.072, SHIRT], [-0.16, 0.066, 0.064, SHIRT],
            [-0.23, 0.064, 0.064, TRIM], [-0.27, 0.07, 0.07, TRIM], [-0.33, 0.066, 0.066, TRIM], [-0.37, 0.054, 0.054, SHIRT],
            [-0.44, 0.05, 0.048, SHIRT], [-0.51, 0.045, 0.041, SHIRT], [-0.53, 0.047, 0.043, TRIM], [-0.55, 0.03, 0.028, TRIM],
          ] : [
            [0.07, 0.04, 0.04, SHIRT], [0.03, 0.082, 0.078, SHIRT], [-0.06, 0.08, 0.075, SHIRT], [-0.15, 0.076, 0.072, SHIRT],
            [-0.15, 0.076, 0.072, TRIM], [-0.17, 0.075, 0.071, TRIM], [-0.17, 0.052, 0.05, SKIN],
            [-0.22, 0.051, 0.05, SKIN], [-0.28, 0.043, 0.042, SKIN], [-0.33, 0.043, 0.043, SKIN], [-0.40, 0.042, 0.038, SKIN],
            [-0.47, 0.035, 0.031, SKIN], [-0.47, 0.037, 0.033, TAPE], [-0.52, 0.033, 0.029, TAPE], [-0.52, 0.03, 0.026, SKIN], [-0.55, 0.02, 0.02, SKIN],
          ];
          tube(A_.map(([y, rx, rz, s2]) => [sy + y, rx, rz, s2, aw(y), 0]), sx, 0);
        }
        return R3D.skinMesh(d);
      }
      // ---------- 사진 투사 몸 (보내준 정면/뒷면/측면 사진 → 체형 + 질감) ----------
      function buildPhotoBody(D) {
        const d = { P: [], N: [], bi: [], bw: [], uf: [], ub: [], us: [], I: [] };
        const SEG = 24;
        const mix = (a, b, t) => { t = Math.min(1, Math.max(0, t)); return t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]; };
        const pv = B.pelvis, ch = pv + 0.08, hd = BIND[2][1], sy = BIND[3][1];
        function tube(rings, ox, wfn, topFirst) {
          const base = d.P.length / 3, row = SEG + 1, pos = [];
          rings.forEach((q) => {
            const ws = wfn(q.h), w4 = [...ws, [0, 0], [0, 0], [0, 0]].slice(0, 4);
            for (let j = 0; j <= SEG; j++) {
              const a = j / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
              const x = ox + ca * q.rx, z = (q.zc || 0) + sa * q.rz;
              d.P.push(x, q.h, z); pos.push([x, q.h, z]);
              d.bi.push(...w4.map((w) => w[0])); d.bw.push(...w4.map((w) => w[1]));
              const t = (ca + 1) / 2, tz = (sa + 1) / 2;
              d.uf.push(q.F[0] + (q.F[1] - q.F[0]) * t, q.F[2]);
              d.ub.push(q.B[0] + (q.B[1] - q.B[0]) * (1 - t), q.B[2]);
              if (q.S) d.us.push(q.S[0] + (q.S[1] - q.S[0]) * tz, q.S[2]); else d.us.push(-1, -1);
            }
          });
          const R = rings.length;
          for (let i = 0; i < R; i++) for (let j = 0; j <= SEG; j++) {
            const c = pos[i * row + j], up = pos[Math.max(0, i - 1) * row + j], dn = pos[Math.min(R - 1, i + 1) * row + j];
            const l = pos[i * row + (j + SEG - 1) % SEG], r = pos[i * row + (j + 1) % SEG];
            const tx = r[0] - l[0], ty = r[1] - l[1], tz = r[2] - l[2];
            let vx = up[0] - dn[0], vy = up[1] - dn[1], vz = up[2] - dn[2];
            if (Math.hypot(vx, vy, vz) < 1e-5) { vx = 0; vy = 1; vz = 0; }
            let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
            if (nx * (c[0] - ox) + nz * c[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const L = Math.hypot(nx, ny, nz) || 1; d.N.push(nx / L, ny / L, nz / L);
          }
          for (let i = 0; i < R - 1; i++) for (let j = 0; j < SEG; j++) {
            const a = base + i * row + j, b = a + row;
            if (topFirst) d.I.push(a, a + 1, b, a + 1, b + 1, b); else d.I.push(a, b, a + 1, a + 1, b, b + 1);   // 바깥면이 앞면이 되게
          }
          const cap = (ri, top) => {               // 끝 막기 (가장자리 정점 재사용)
            const ci = d.P.length / 3, q = rings[ri];
            const k0 = (base + ri * row) * 3;
            let cx = 0, cz = 0; for (let j = 0; j < SEG; j++) { cx += d.P[k0 + j * 3]; cz += d.P[k0 + j * 3 + 2]; }
            d.P.push(cx / SEG, q.h, cz / SEG); d.N.push(0, top ? 1 : -1, 0);
            const ws = wfn(q.h), w4 = [...ws, [0, 0], [0, 0], [0, 0]].slice(0, 4);
            d.bi.push(...w4.map((w) => w[0])); d.bw.push(...w4.map((w) => w[1]));
            d.uf.push((q.F[0] + q.F[1]) / 2, q.F[2]); d.ub.push((q.B[0] + q.B[1]) / 2, q.B[2]);
            if (q.S) d.us.push((q.S[0] + q.S[1]) / 2, q.S[2]); else d.us.push(-1, -1);
            for (let j = 0; j < SEG; j++) { const a = base + ri * row + j; if (top) d.I.push(ci, a + 1, a); else d.I.push(ci, a, a + 1); }
          };
          if (topFirst) { cap(0, true); cap(R - 1, false); } else { cap(0, false); cap(R - 1, true); }
        }
        // 몸통+머리 (아래 → 위)
        const tw = (h) => h < ch - 0.04 ? [[0, 1]] : h > hd - 0.06 ? mix(1, 2, (h - (hd - 0.06)) / 0.1) : mix(0, 1, (h - (ch - 0.04)) / 0.18);
        tube(D.torso, 0, tw, false);
        // 다리 (위 → 아래)
        for (const [side, b0, key] of [[1, 7, "legL"], [-1, 10, "legR"]]) {
          const kn = -B.thigh, an = -B.thigh - B.shin;
          const lw = (h) => { const y = h - pv; return y > -0.02 ? mix(b0, 0, (y + 0.02) / 0.12) : y > kn + 0.06 ? [[b0, 1]] : y > kn - 0.05 ? mix(b0, b0 + 1, (kn + 0.06 - y) / 0.11) : y > an + 0.03 ? [[b0 + 1, 1]] : mix(b0 + 1, b0 + 2, (an + 0.03 - y) / 0.05); };
          tube(D[key], side * B.hipW, lw, true);
        }
        // 팔 (위 → 아래, 손끝까지)
        for (const [side, b0, key] of [[1, 3, "armL"], [-1, 5, "armR"]]) {
          const el = -B.upper;
          const aw = (h) => { const y = h - sy; return y > -0.09 ? mix(b0, 1, (y + 0.09) / 0.17 * 0.65) : y > el + 0.04 ? [[b0, 1]] : y > el - 0.05 ? mix(b0, b0 + 1, (el + 0.04 - y) / 0.09) : [[b0 + 1, 1]]; };
          tube(D[key], side * (B.shW - 0.022), aw, true);   // 어깨폭 ≈ 머리 2개 (팔 축을 살짝 안쪽으로)
        }
        return R3D.skinMeshT(d);
      }
      const photoMesh = {}, photoTex = {};
      const getPhotoBody = (key) => photoMesh[key] || (photoMesh[key] = buildPhotoBody(PLAYER_PHOTOS[key]));
      // 사진 텍스처 (P1 키커는 파랑 → 빨강으로 색만 바꿈). 로딩 전엔 null
      function photoTexFor(k) {
        const id = k.photo + (k.tint || "");
        if (id in photoTex) return photoTex[id];
        photoTex[id] = null;
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
          const x = c.getContext("2d"); x.drawImage(img, 0, 0);
          if (k.tint === "red") {
            const id2 = x.getImageData(0, 0, c.width, c.height), p = id2.data;
            // 파랑 계열 색상만 빨강으로 (채도 기준) → 흰 줄무늬 그림자가 분홍으로 변하지 않게
            for (let i = 0; i < p.length; i += 4) {
              const r = p[i], g = p[i + 1], b = p[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
              const sat = mx > 0 ? (mx - mn) / mx : 0;
              if (b === mx && sat > 0.32 && b - r > 40) {
                const k = Math.min(1, (sat - 0.32) / 0.2);             // 경계는 부드럽게
                const nr = b * 0.95, ng = mn * 0.75, nb = mn * 0.8;
                p[i] = r + (nr - r) * k; p[i + 1] = g + (ng - g) * k; p[i + 2] = b + (nb - b) * k;
              }
            }
            x.putImageData(id2, 0, 0);
          }
          photoTex[id] = R3D.tex(c);
        };
        img.src = PLAYER_PHOTOS[k.photo].tex;
        return null;
      }
      const bodyMesh = {};
      const getBody = (ls) => bodyMesh[ls ? 1 : 0] || (bodyMesh[ls ? 1 : 0] = buildBody(ls));
      const boneBuf = new Float32Array(16 * 13);
      function setBone(i, M) {
        const b = BIND[i];
        const S2 = mul(M, T(-b[0], -b[1], -b[2]));
        boneBuf.set(S2, i * 16);
      }
      const palCache = {};
      function palFor(k) {
        if (palCache[k.key]) return palCache[k.key];
        const c = (h) => R3D.col(h);
        return (palCache[k.key] = new Float32Array([...c(k.skin), ...c(k.shirt), ...c(k.shorts), ...c(k.socks), ...c(k.trim), ...c(k.band), ...c(k.tape), ...c(k.shirt)]));
      }

      function drawHuman(h, alpha = 1) {
        if (h.mx && MX && MX.ok()) { drawMocap(h, h.mx, alpha); return; }
        const k = h.kit, p = h.pose, o = { alpha, spec: 0.12 };
        const SK = k.skin;
        const root = mul(T(h.x, 0, h.z), RY(h.yaw), T(0, B.pelvis + p.y, 0), RZ(p.rz), RX(p.rx), S(p.sx, p.sy, p.sx));
        setBone(0, root);
        const C = mul(root, T(0, 0.08, 0), RX(p.sp[0]), RZ(p.sp[1]), RY(p.sp[2]));
        setBone(1, C);
        const Nk = mul(C, T(0, B.torso, 0));
        const Hd = mul(Nk, T(0, 0.08, 0), RX(p.hd[0]), RZ(p.hd[1]), RY(p.hd[2]));
        setBone(2, Hd);
        const ankles = [], hands = [];
        for (const [side, b0] of [[1, 7], [-1, 10]]) {
          const L = side > 0;
          const hip = L ? p.hipL : p.hipR, kn = L ? p.knL : p.knR, an = L ? p.ankL : p.ankR;
          const H = mul(root, T(side * B.hipW, 0, 0), RY(hip[2] * side), RZ(hip[1] * side), RX(-hip[0]));
          const K = mul(H, T(0, -B.thigh, 0), RX(kn));
          const A = mul(K, T(0, -B.shin, 0), RX(-an));
          setBone(b0, H); setBone(b0 + 1, K); setBone(b0 + 2, A);
          ankles.push(A);
        }
        for (const [side, b0] of [[1, 3], [-1, 5]]) {
          const L = side > 0;
          const sh = L ? p.shL : p.shR, el = L ? p.elL : p.elR;
          const A = mul(C, T(side * B.shW, B.torso - 0.08, 0), RY(sh[2] * side), RZ(sh[1] * side), RX(-sh[0]));
          const E = mul(A, T(0, -B.upper, 0), RX(-el));
          setBone(b0, A); setBone(b0 + 1, E);
          hands.push([E, side]);
        }
        const ptex = (typeof PLAYER_PHOTOS !== "undefined" && k.photo) ? photoTexFor(k) : null;
        if (ptex) R3D.drawSkinT(getPhotoBody(k.photo), boneBuf, ptex, o);
        else R3D.drawSkin(getBody(!!k.longSleeve), boneBuf, palFor(k), { ...o, stripe: k.stripe, hem: B.pelvis + 0.13 });
        // 축구화
        for (const A of ankles) {
          R3D.draw(R3D.sph(0.06), mul(A, T(0, -0.035, 0.07), S(0.85, 0.62, 2.3)), k.bootBody, { ...o, spec: 0.35 });
          R3D.draw(R3D.sph(0.06), mul(A, T(0, -0.012, -0.02), S(0.82, 0.75, 1.05)), k.bootBody, { ...o, spec: 0.35 });
          R3D.draw(R3D.box(0.082, 0.014, 0.2), mul(A, T(0, -0.064, 0.06)), k.boots, o);   // 밑창 포인트 색
        }
        // 손 / 장갑
        for (const [E, side] of hands) {
          if (k.gloves) R3D.draw(R3D.sph(0.06), mul(E, T(0, -B.fore - 0.03, 0.005), S(0.85, 1.25, 0.6)), ptex ? k.photoGlove : k.gloves, o);
          else R3D.draw(R3D.sph(0.042), mul(E, T(0, -B.fore - 0.035, 0.005), S(0.78, 1.35, 0.55)), ptex ? k.photoSkin : SK, o);
        }
        if (ptex) {                                            // 사진 몸: 머리는 사진에 포함, 등번호만 등에 붙임
          if (!R3D.inShadow() && k.name) {
            const rings = PLAYER_PHOTOS[k.photo].torso;
            const q = rings.reduce((a, b) => Math.abs(b.h - 1.31) < Math.abs(a.h - 1.31) ? b : a);
            R3D.draw(R3D.quad(0.26, 0.325), mul(C, T(0, 1.31 - B.pelvis - 0.08, -(q.rz + 0.006)), RY(Math.PI)), "#ffffff", { tex: backFor(k), alpha, spec: 0 });
          }
          return;
        }
        // 등번호 (등 쪽 = -Z, 상의 표면에 맞춤)
        if (!R3D.inShadow() && k.name) R3D.draw(R3D.quad(0.3, 0.375), mul(C, T(0, 0.30, -0.152), RY(Math.PI)), "#ffffff", { tex: backFor(k), alpha, unlit: false, spec: 0 });
        // 머리
        R3D.draw(R3D.sph(0.108), mul(Hd, T(0, 0.115, 0.008), S(0.9, 1.1, 1.02)), SK, o);
        R3D.draw(R3D.sph(0.06), mul(Hd, T(0, 0.045, 0.045), S(1.0, 0.9, 1.0)), SK, o);              // 턱
        R3D.draw(R3D.sph(0.118), mul(Hd, T(0, 0.155, -0.012), S(0.98, 0.86, 1.04)), k.hair, { ...o, spec: 0.03 });   // 숱 많은 검은 머리
        R3D.draw(R3D.sph(0.06), mul(Hd, T(0, 0.2, 0.07), S(1.55, 0.62, 0.85)), k.hair, { ...o, spec: 0.03 });         // 앞머리
        R3D.draw(R3D.sph(0.026), mul(Hd, T(0.1, 0.11, 0), S(0.6, 1, 1)), SK, o);                    // 귀
        R3D.draw(R3D.sph(0.026), mul(Hd, T(-0.1, 0.11, 0), S(0.6, 1, 1)), SK, o);
        R3D.draw(R3D.sph(0.02), mul(Hd, T(0, 0.1, 0.105)), SK, o);                                  // 코
      }

      // 머리 위치 (말풍선용)
      function headPos(h) {
        if (h.mx && MX && MX.ok()) {
          const st = h.mx === "k" ? MXK : MXG;
          if (!st.M) return [h.x, 1.9, h.z];
          const Hm = mul(st.M, st.Ghead, T(0, 24, 0));
          return [Hm[12], Hm[13], Hm[14]];
        }
        const p = h.pose;
        const M = mul(T(h.x, 0, h.z), RY(h.yaw), T(0, B.pelvis + p.y, 0), RZ(p.rz), RX(p.rx), S(p.sx, p.sy, p.sx), T(0, 0.08, 0), RX(p.sp[0]), RZ(p.sp[1]), T(0, B.torso + 0.42, 0));
        return [M[12], M[13], M[14]];
      }

      // ---------- 키트 ----------
      const kitCache = {};
      function kitFor(team, role) {
        const key = team.name + role + team.color;
        if (kitCache[key]) return kitCache[key];
        const red = team === P1;
        const nm = team.name === "CPU" ? "CPU" : (red ? "LEE" : "PARK");
        const base = { skin: red ? "#e6bd98" : "#d9ab84", hair: "#15110e", tape: "#d8c6a4" };
        let kit;
        if (role === "kicker") {
          const c = red ? "#b8282a" : "#2453a6";                 // 세로 줄무늬 유니폼 (P1 빨강, P2 파랑)
          kit = { ...base, shirt: c, stripe: "#f2f2f0", shorts: c, socks: "#efefed", band: c, trim: "#f2f2f0",
                  bootBody: "#f0f0ee", boots: "#c9ccd2", name: nm, num: red ? 7 : 10, numCol: "#16161c", photo: "kicker", tint: red ? "red" : null, photoSkin: "#c48f6c" };
        } else {
          kit = { ...base, shirt: "#78d63a", shorts: "#78d63a", socks: "#78d63a", band: "#6cc430", trim: "#6cc430",
                  bootBody: "#86d84a", boots: "#5aa82a", gloves: "#e6e8dc", longSleeve: true, name: nm, num: 1, numCol: "#1f4d12", photo: "keeper", photoSkin: "#c48f6c", photoGlove: "#dfe6cf" };
        }
        kit.key = key;
        return (kitCache[key] = kit);
      }

      // ---------- 키커 애니메이션 ----------
      const K = { pose: ZERO(), x: -1.6, z: 13.8, yaw: Math.PI, runPh: 0, lastPhase: "ready", kickT0: -9 };
      const G = { pose: ZERO(), x: 0, z: 0.55, yaw: 0, stepPh: 0 };
      const smooth = (dt, rate) => 1 - Math.exp(-rate * dt);
      const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      function keyPose(frames, t) {                         // [[시간, 포즈], ...] 사이 부드럽게
        if (t <= frames[0][0]) return copyPose(frames[0][1]);
        for (let i = 0; i < frames.length - 1; i++) {
          const [t0, a] = frames[i], [t1, b] = frames[i + 1];
          if (t <= t1) { const k = sstep(t0, t1, t); const o = copyPose(a); blendPose(o, b, k); return o; }
        }
        return copyPose(frames[frames.length - 1][1]);
      }
      const P_ = (over) => Object.assign(ZERO(), over);
      // 킥 동작 키프레임 (오른발 기준, 0 = 공 맞는 순간)
      const KICK = [
        [-0.30, P_({ sp: [0.18, 0, 0], hipL: [0.5, 0.05, 0], knL: 0.5, hipR: [-0.4, 0.05, 0], knR: 0.9, shL: [-0.5, 0.3, 0], shR: [0.6, 0.2, 0], elL: 0.9, elR: 0.9 })],
        [-0.14, P_({ y: -0.04, sp: [0.05, -0.12, 0.15], hipL: [0.25, 0.08, 0], knL: 0.3, hipR: [-0.75, 0.12, 0], knR: 1.7, ankR: -0.6, shL: [0.2, 1.0, 0], elL: 0.4, shR: [-0.5, 0.35, 0], elR: 0.5, hd: [0.35, 0, 0] })],
        [0.00, P_({ y: -0.06, sp: [-0.12, -0.14, -0.1], hipL: [0.05, 0.06, 0], knL: 0.32, hipR: [0.35, 0.05, 0], knR: 0.55, ankR: -0.7, shL: [0.2, 1.55, 0], elL: 0.35, shR: [0.5, 0.55, 0], elR: 0.7, hd: [0.45, 0, 0] })],
        [0.16, P_({ y: 0.0, sp: [-0.25, -0.05, -0.3], hipL: [-0.05, 0.05, 0], knL: 0.15, hipR: [1.3, 0.12, -0.25], knR: 0.15, ankR: -0.5, shL: [-0.2, 1.45, 0], elL: 0.35, shR: [0.8, 0.45, 0], elR: 0.6, hd: [0.1, 0, 0] })],
        [0.45, P_({ y: -0.02, sp: [0.1, 0, -0.1], hipL: [-0.1, 0.05, 0], knL: 0.25, hipR: [0.35, 0.05, 0], knR: 0.6, shL: [0.0, 0.45, 0], shR: [0.2, 0.3, 0], elL: 0.5, elR: 0.5 })],
        [0.75, P_({})],
      ];
      // 달리기 / 걷기
      function cyclePose(ph, amp, lean) {
        const s = Math.sin(ph), c = Math.cos(ph);
        return P_({
          y: -0.03 + Math.abs(s) * 0.03 * amp,
          sp: [lean, 0, -s * 0.12 * amp],
          hipL: [s * 0.62 * amp, 0.04, 0], knL: 0.15 + Math.max(0, -c) * 1.25 * amp + 0.15 * amp,
          hipR: [-s * 0.62 * amp, 0.04, 0], knR: 0.15 + Math.max(0, c) * 1.25 * amp + 0.15 * amp,
          ankL: -s * 0.3 * amp, ankR: s * 0.3 * amp,
          shL: [-s * 0.65 * amp, 0.12, 0], elL: 0.4 + 0.9 * amp, shR: [s * 0.65 * amp, 0.12, 0], elR: 0.4 + 0.9 * amp,
          hd: [-lean * 0.5, 0, s * 0.06],
        });
      }
      function updateKicker(dt, time) {
        const [tx, tz] = kickerWorld();
        const prevX = K.x, prevZ = K.z;
        K.x = tx; K.z = tz;
        const speed = Math.hypot(K.x - prevX, K.z - prevZ) / Math.max(dt, 1e-4);
        const foot = kicker.foot;                              // R/L (왼발잡이는 거울처럼)
        let tgt, rate = 10;
        if (phase !== K.lastPhase) { if (phase === "kick") K.kickT0 = now; K.lastPhase = phase; }
        const kickTau = phase === "kick" ? now - kickAt : (phase === "flight" || phase === "result") ? now - ball.t0 : -9;

        if ((phase === "kick" || ((phase === "flight" || phase === "result") && kickTau < 0.75)) && kickTau > -0.35) {
          tgt = keyPose(KICK, kickTau); rate = 60;
          if (phase !== "kick" && kickTau < 0.5) { K.x += 0; }
        } else if (phase === "runup" || (phase.startsWith("hs_") && speed > 0.2)) {
          const run = phase === "runup";
          K.runPh += dt * (run ? 11.5 : 7.5);
          tgt = cyclePose(K.runPh, run ? 1 : 0.55, run ? 0.2 : 0.06);
          rate = 18;
        } else if (phase === "pause") {
          tgt = P_({ y: -0.05, sp: [0.25, 0, 0], hipL: [0.35, 0.05, 0], knL: 0.55, hipR: [-0.1, 0.05, 0], knR: 0.35, shL: [-0.2, 0.5, 0], shR: [0.2, 0.5, 0], elL: 0.5, elR: 0.5, hd: [0.25, 0, 0] });
          rate = 14;
        } else if (phase === "result" && resultText === "GOAL!") {
          const j = Math.abs(Math.sin(time * 6));                // 두 팔 번쩍 + 방방
          tgt = P_({ y: j * 0.12, sp: [-0.15, 0, 0], shL: [0.2, 2.7, 0], shR: [0.2, 2.7, 0], elL: 0.2, elR: 0.2, hipL: [0.2 * j, 0.06, 0], knL: 0.4 * j, hipR: [0.1, 0.06, 0], knR: 0.2, hd: [-0.3, 0, 0] });
          rate = 8;
        } else if (phase === "result") {                       // 아쉬움: 머리 감싸기
          tgt = P_({ sp: [0.2, 0, 0], shL: [1.2, 1.5, 0], shR: [1.2, 1.5, 0], elL: 2.2, elR: 2.2, hd: [-0.25, 0, 0], knL: 0.15, knR: 0.15 });
          rate = 6;
        } else if (now < kicker.tauntUntil) {                  // 도발: 춤
          const s = Math.sin(time * 9);
          tgt = P_({ y: Math.abs(s) * 0.05, sp: [0, s * 0.25, s * 0.3], shL: [0.4 + s * 0.5, 1.6, 0], shR: [0.4 - s * 0.5, 1.6, 0], elL: 1.0, elR: 1.0,
                     hipL: [0.2 * Math.max(0, s), 0.08, 0], knL: 0.5 * Math.max(0, s), hipR: [0.2 * Math.max(0, -s), 0.08, 0], knR: 0.5 * Math.max(0, -s) });
          if (kicker.tauntType === 3) tgt = P_({ y: -0.72, rz: 1.45, sp: [0, 0, 0], shL: [0, 2.8, 0], elL: 2.0, hipR: [0.4, 0.1, 0], knR: 0.9 + Math.sin(time * 6) * 0.3 }); // 드러눕기
          rate = 10;
        } else if (speed > 0.15) {                             // 옆으로 걷기
          K.runPh += dt * 8;
          tgt = cyclePose(K.runPh, 0.45, 0.04);
        } else {                                               // 대기: 숨쉬기 + 체중 이동
          const br = Math.sin(time * 2.2);
          tgt = P_({ y: br * 0.006 - 0.01, sp: [0.06 + br * 0.015, Math.sin(time * 0.7) * 0.03, 0], hipL: [0.02, 0.07, 0], knL: 0.12, hipR: [-0.02, 0.05, 0], knR: 0.08,
                     shL: [0.05, 0.16, 0], shR: [0.0, 0.14, 0], elL: 0.35, elR: 0.3, hd: [0.12, 0, Math.sin(time * 0.5) * 0.15] });
          rate = 6;
        }
        // 왼발잡이: 좌우 거울
        if (foot === "L") {
          [tgt.hipL, tgt.hipR] = [tgt.hipR, tgt.hipL]; [tgt.knL, tgt.knR] = [tgt.knR, tgt.knL]; [tgt.ankL, tgt.ankR] = [tgt.ankR, tgt.ankL];
          [tgt.shL, tgt.shR] = [tgt.shR, tgt.shL]; [tgt.elL, tgt.elR] = [tgt.elR, tgt.elL];
          tgt.sp = [tgt.sp[0], -tgt.sp[1], -tgt.sp[2]]; tgt.rz = -tgt.rz;
        }
        blendPose(K.pose, tgt, smooth(dt, rate));
        // 바라보는 방향: 달릴 땐 진행 방향, 아니면 골대
        let yawT = Math.PI;
        if (phase === "runup" && speed > 0.2) yawT = Math.atan2(K.x - prevX, K.z - prevZ);
        if (phase.startsWith("hs_")) yawT = speed > 0.2 ? Math.atan2(K.x - prevX, K.z - prevZ) : Math.PI;
        let dy = yawT - K.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        K.yaw += dy * smooth(dt, 8);
      }

      // ---------- 키퍼 애니메이션 ----------
      // 준비 자세 (피파 레퍼런스: 무릎 살짝 굽히고, 손은 엉덩이 높이 앞쪽에 벌려서)
      // 레퍼런스: 다리 어깨너비보다 살짝 넓게, 무릎 살짝, 팔은 허벅지 옆에서 바깥으로 살짝
      const READY = () => P_({ y: -0.07, sp: [0.2, 0, 0], hipL: [0.32, 0.24, 0], knL: 0.55, hipR: [0.32, 0.24, 0], knR: 0.55, ankL: -0.2, ankR: -0.2,
                                shL: [0.22, 0.36, 0], shR: [0.22, 0.36, 0], elL: 0.4, elR: 0.4, hd: [-0.12, 0, 0] });
      function updateKeeper3D(dt, time) {
        const st = keeper.state, stunned = now < keeper.stunUntil;
        const e = now - keeper.stateT0;
        G.x = gx(keeper.x);
        let tgt, rate = 12;
        G.pose.sx = 1; G.pose.sy = 1;
        if (stunned && keeper.stunType === "banana") {
          tgt = P_({ y: -0.75, rx: -1.45, hipL: [1.4 + Math.sin(time * 14) * 0.4, 0.2, 0], hipR: [1.4 - Math.sin(time * 14) * 0.4, 0.2, 0], knL: 0.6, knR: 0.6, shL: [1.5, 1.2, 0], shR: [1.5, 1.2, 0] });
        } else if (st === "dive") {
          const d = keeper.diveDir, de = e - DIVE_WINDUP;
          const hi = keeper.diveHigh;
          if (de < 0) {                                           // 준비: 낮추고 기울이기
            tgt = READY(); tgt.y = -0.25; tgt.rz = -d * 0.15; rate = 30;
          } else {
            const fly = Math.min(1, de / DIVE_TIME);
            const fall = Math.min(1, Math.max(0, (de - DIVE_TIME) / DIVE_FALL));
            const peak = hi ? 0.62 : 0.05;
            const yAir = -0.1 + peak * Math.sin(Math.min(1, fly) * Math.PI * 0.5);
            const y = yAir * (1 - fall) + (-0.72) * fall;
            const roll = -d * (hi ? 1.25 : 1.4) * sstep(0, 0.6, fly);
            // 레퍼런스: 다이빙 방향 쪽 팔이 머리 위로 쭉 먼저, 반대 팔도 따라감 / 미는 다리는 쭉, 반대 다리는 굽힘
            const lead = d > 0 ? "L" : "R";
            const reach = sstep(0, 0.5, fly);
            tgt = P_({ y, rz: roll, sp: [0.05, -d * 0.18, 0], hd: [-0.15, -d * 0.2, 0] });
            tgt["sh" + lead] = [0.25, 0.6 + 2.35 * reach, 0]; tgt["el" + lead] = 0.08;
            tgt["sh" + (lead === "L" ? "R" : "L")] = [0.55, 0.5 + 2.0 * reach, 0]; tgt["el" + (lead === "L" ? "R" : "L")] = 0.25;
            tgt["hip" + lead] = [0.1, 0.25, 0]; tgt["kn" + lead] = 0.15;
            tgt["hip" + (lead === "L" ? "R" : "L")] = [0.45, 0.05, 0]; tgt["kn" + (lead === "L" ? "R" : "L")] = 0.95;
            rate = 40;
          }
        } else if (st === "slide") {
          const d = keeper.diveDir;
          tgt = P_({ y: -0.74, rz: d * 1.45, hipL: [0.15, 0.25, 0], hipR: [0.15, 0.05, 0], knL: 0.2, knR: 0.6, shL: [0.4, 1.8, 0], shR: [0.4, 1.8, 0], elL: 0.4, elR: 0.4 });
          rate = 30;
        } else if (st === "jump") {
          const p = Math.min(1, e / JUMP_TIME);
          tgt = P_({ y: Math.sin(p * Math.PI) * 0.55, sp: [0.05, 0, 0], shL: [0.4, 2.9, 0], shR: [0.4, 2.9, 0], elL: 0.15, elR: 0.15, hipL: [0.3, 0.1, 0], hipR: [0.3, 0.1, 0], knL: 0.5, knR: 0.5 });
          rate = 30;
        } else if (st === "block") {
          tgt = READY(); tgt.y = -0.3; tgt.knL = tgt.knR = 1.5; tgt.hipL = [0.95, 0.35, 0]; tgt.hipR = [0.95, 0.35, 0]; tgt.shL = [0.9, 0.9, 0]; tgt.shR = [0.9, 0.9, 0];
        } else if (st === "spread") {
          const hop = Math.abs(Math.sin(time * 6)) * 0.06;
          tgt = P_({ y: hop, shL: [0.1, 2.25, 0], shR: [0.1, 2.25, 0], elL: 0.05, elR: 0.05, hipL: [0.05, 0.5, 0], hipR: [0.05, 0.5, 0], knL: 0.05, knR: 0.05 });
          rate = 18;
        } else if (st === "fake") {
          const p = Math.min(1, e / FAKE_TIME), s = Math.sin(p * Math.PI);
          tgt = READY(); tgt.rz = -keeper.fakeDir * 0.55 * s; tgt.y = -0.2;
          tgt.shL = [0.3 + Math.sin(time * 25) * 0.8, 1.6, 0]; tgt.shR = [0.3 - Math.sin(time * 25) * 0.8, 1.6, 0];
          if (keeper.fakeDir > 0) tgt.hipL = [0.9, 0.5, 0]; else tgt.hipR = [0.9, 0.5, 0];
          rate = 25;
        } else if (st === "taunt") {
          const s = Math.sin(time * 10);
          tgt = P_({ sp: [0, s * 0.2, 0], shL: [0.3, 1.5 + s * 0.4, 0], shR: [0.3, 1.5 - s * 0.4, 0], elL: 1.2 + s * 0.6, elR: 1.2 - s * 0.6, hipL: [0.1, 0.15, 0], hipR: [0.1, 0.15, 0], knL: 0.2, knR: 0.2 });
          if (keeper.tauntType === 1) { G.pose.sx = G.pose.sy = 1.18 + Math.sin(time * 8) * 0.06; tgt.shL = [0.1, 2.2, 0]; tgt.shR = [0.1, 2.2, 0]; }
          if (keeper.tauntType === 2) { G.pose.sx = 1 + Math.sin(time * 12) * 0.18; G.pose.sy = 1 - Math.sin(time * 12) * 0.14; }
          rate = 14;
        } else if (phase === "result" && resultText === "SAVE!") {
          tgt = P_({ sp: [-0.1, 0, 0], shL: [0.3, 2.6, 0], shR: [0.6, 0.4, 0], elL: 0.4, elR: 1.6, hd: [-0.3, 0, 0] });
          rate = 6;
        } else if (phase === "result" && resultText === "GOAL!") {
          tgt = P_({ sp: [0.35, 0, 0], shL: [0.8, 0.4, 0], shR: [0.8, 0.4, 0], elL: 0.3, elR: 0.3, hipL: [0.4, 0.1, 0], hipR: [0.4, 0.1, 0], knL: 0.6, knR: 0.6, hd: [0.5, 0, 0], y: -0.08 }); // 무릎 짚기
          rate = 5;
        } else {                                                // 준비 자세 + 발 동동 + 좌우 스텝
          tgt = READY();
          // 제자리 잔발 (레퍼런스처럼 좌우로 조금씩 체중 옮기며 발 들기)
          const sh = Math.sin(time * 4.2), lift = Math.max(0, Math.sin(time * 8.4));
          tgt.sp[1] = sh * 0.05;
          if (sh > 0) { tgt.hipL = [0.32 + lift * 0.25, 0.24, 0]; tgt.knL = 0.55 + lift * 0.45; }
          else        { tgt.hipR = [0.32 + lift * 0.25, 0.24, 0]; tgt.knR = 0.55 + lift * 0.45; }
          tgt.y += lift * 0.015;
          if (keeper.moving) {
            G.stepPh += dt * 14;
            const s = Math.sin(G.stepPh);
            tgt.hipL = [0.55, 0.22 + s * 0.18, 0]; tgt.hipR = [0.55, 0.22 - s * 0.18, 0];
            tgt.y += Math.abs(s) * 0.03;
          }
          if (stunned) { tgt.sp = [0.2 + Math.sin(time * 6) * 0.2, Math.cos(time * 6) * 0.3, 0]; tgt.hd = [Math.sin(time * 7) * 0.3, Math.cos(time * 7) * 0.3, 0]; }
          tgt.hd[2] = Math.max(-0.5, Math.min(0.5, (gx(kicker.x) * 0.0146 / PX - G.x) * -0.05));
          rate = 12;
        }
        if (keeper.handstand && !["dive", "slide"].includes(st) && !(stunned && keeper.stunType === "banana")) {
          tgt = P_({ y: 0.25, rz: Math.PI + Math.sin(time * 3) * 0.06, shL: [3.05, 0.25, 0], shR: [3.05, 0.25, 0], elL: 0, elR: 0,
                     hipL: [0, 0.2 + (st === "spread" ? 0.4 : 0), 0], hipR: [0, 0.2 + (st === "spread" ? 0.4 : 0), 0], knL: 0.2 + Math.sin(time * 4) * 0.2, knR: 0.2 - Math.sin(time * 4) * 0.2 });
          rate = 10;
        }
        blendPose(G.pose, tgt, smooth(dt, rate));
      }

      // =====================================================================
      //  모션캡처 선수 (Mixamo 실사 모델 + 실제 동작 캡처)
      // =====================================================================
      let mxClock = 0;
      const MX = (() => {
        if (typeof MOCAP_MODEL === "undefined" || !R3D.mocapOk) return null;
        const md = MOCAP_MODEL, NB = md.bones.length;
        const mesh = { body: R3D.mocapMesh(md.mesh.body), hair: md.mesh.hair ? R3D.mocapMesh(md.mesh.hair) : null };
        const tex = { body: null, hair: null };
        for (const k of ["body", "hair"]) {
          const src = k === "body" ? md.texBody : md.texHair; if (!src) continue;
          const im = new Image(); im.onload = () => { tex[k] = R3D.tex(im); }; im.src = src;
        }
        const restT = md.bones.map((b) => [b.rest[3], b.rest[7], b.rest[11]]);
        const parent = md.bones.map((b) => b.parent);
        const invBind = md.invBind.map((a) => new Float32Array(a.length === 16 ? [a[0], a[4], a[8], a[12], a[1], a[5], a[9], a[13], a[2], a[6], a[10], a[14], a[3], a[7], a[11], a[15]] : a));
        // 좌우 대칭 뼈 번호 (왼발잡이·반대 방향 동작용)
        const names = md.bones.map((b) => b.name);
        const mirrorIdx = names.map((n) => { const m = n.startsWith("Left") ? "Right" + n.slice(4) : n.startsWith("Right") ? "Left" + n.slice(5) : n; return names.indexOf(m); });
        const clips = {};
        for (const [k, c] of Object.entries(MOCAP_CLIPS)) {
          clips[k] = { ...c, q: new Int16Array(R3D.b64(c.q)), h: new Int16Array(R3D.b64(c.hips)), dur: (c.n - 1) / c.fps };
        }
        // 클립 샘플 → q[NB*4], hips[3] (cm)
        function sample(cl, t, mirror, outQ, outH) {
          const n = cl.n, fps = cl.fps;
          let ft = t * fps;
          if (cl.loop) { ft %= (n - 1); if (ft < 0) ft += n - 1; } else ft = Math.max(0, Math.min(n - 1, ft));
          const f0 = Math.floor(ft), f1 = Math.min(n - 1, f0 + 1), a = ft - f0;
          for (let b = 0; b < NB; b++) {
            const src = mirror ? mirrorIdx[b] : b;
            const i0 = (f0 * NB + src) * 4, i1 = (f1 * NB + src) * 4;
            let x0 = cl.q[i0], y0 = cl.q[i0 + 1], z0 = cl.q[i0 + 2], w0 = cl.q[i0 + 3];
            let x1 = cl.q[i1], y1 = cl.q[i1 + 1], z1 = cl.q[i1 + 2], w1 = cl.q[i1 + 3];
            if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
            let x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * a, z = z0 + (z1 - z0) * a, w = w0 + (w1 - w0) * a;
            if (mirror) { y = -y; z = -z; }
            const L = Math.hypot(x, y, z, w) || 1;
            outQ[b * 4] = x / L; outQ[b * 4 + 1] = y / L; outQ[b * 4 + 2] = z / L; outQ[b * 4 + 3] = w / L;
          }
          for (let j = 0; j < 3; j++) outH[j] = (cl.h[f0 * 3 + j] + (cl.h[f1 * 3 + j] - cl.h[f0 * 3 + j]) * a) / 10;
          if (mirror) outH[0] = -outH[0];
        }
        function hipsAt(cl, t, mirror) {
          const q = new Float32Array(NB * 4), h = new Float32Array(3); sample(cl, t, mirror, q, h); return h;
        }
        function sampleHips(cl, t, mirror, out) {
          const n = cl.n; let ft = Math.max(0, Math.min(n - 1, t * cl.fps)); const f0 = Math.floor(ft), f1 = Math.min(n - 1, f0 + 1), a = ft - f0;
          for (let j = 0; j < 3; j++) out[j] = (cl.h[f0 * 3 + j] + (cl.h[f1 * 3 + j] - cl.h[f0 * 3 + j]) * a) / 10;
          if (mirror) out[0] = -out[0];
          return out;
        }
        function blendInto(q, h, q2, h2, k) {          // q = q*(1-k) + q2*k (nlerp)
          for (let b = 0; b < NB; b++) {
            const i = b * 4; let s = q[i] * q2[i] + q[i + 1] * q2[i + 1] + q[i + 2] * q2[i + 2] + q[i + 3] * q2[i + 3] < 0 ? -1 : 1;
            let x = q[i] + (q2[i] * s - q[i]) * k, y = q[i + 1] + (q2[i + 1] * s - q[i + 1]) * k, z = q[i + 2] + (q2[i + 2] * s - q[i + 2]) * k, w = q[i + 3] + (q2[i + 3] * s - q[i + 3]) * k;
            const L = Math.hypot(x, y, z, w) || 1; q[i] = x / L; q[i + 1] = y / L; q[i + 2] = z / L; q[i + 3] = w / L;
          }
          for (let j = 0; j < 3; j++) h[j] += (h2[j] - h[j]) * k;
        }
        const qm = (x, y, z, w, tx, ty, tz) => new Float32Array([
          1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
          2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
          2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
          tx, ty, tz, 1]);
        const boneBuf = new Float32Array(16 * NB), glob = new Array(NB);
        function bones(q, h, extra) {
          for (let b = 0; b < NB; b++) {
            const i = b * 4;
            let L = b === 0 ? qm(q[i], q[i + 1], q[i + 2], q[i + 3], h[0], h[1], h[2]) : qm(q[i], q[i + 1], q[i + 2], q[i + 3], restT[b][0], restT[b][1], restT[b][2]);
            if (extra && extra[b]) L = mul(L, extra[b]);
            glob[b] = b === 0 ? L : mul(glob[parent[b]], L);
            boneBuf.set(mul(glob[b], invBind[b]), b * 16);
          }
          return boneBuf;
        }
        // 사람마다 재생 상태
        function newState() { return { clip: null, t0: 0, mirror: false, speed: 1, q: new Float32Array(NB * 4), h: new Float32Array(3), fromQ: new Float32Array(NB * 4), fromH: new Float32Array(3), blendT0: -9, blendDur: 0.15, tmpQ: new Float32Array(NB * 4), tmpH: new Float32Array(3) }; }
        function play(st, name, t0, mirror = false, blend = 0.15) {
          if (st.clip === name && st.mirror === mirror && Math.abs(st.t0 - t0) < 1e-6) return;
          st.fromQ.set(st.q); st.fromH.set(st.h);
          st.clip = name; st.t0 = t0; st.mirror = mirror; st.blendT0 = mxClock; st.blendDur = blend;
        }
        // tt = 클립 안에서의 시간(초). 없으면 now - t0
        function evalState(st, tt) {
          const cl = clips[st.clip]; if (!cl) return;
          sample(cl, tt, st.mirror, st.tmpQ, st.tmpH);
          const k = st.blendDur > 0 ? Math.min(1, (mxClock - st.blendT0) / st.blendDur) : 1;
          st.q.set(st.fromQ); st.h.set(st.fromH);
          if (st.fromQ[3] === 0 && st.fromQ[0] === 0) { st.q.set(st.tmpQ); st.h.set(st.tmpH); }
          else blendInto(st.q, st.h, st.tmpQ, st.tmpH, k * k * (3 - 2 * k));
        }
        const iSp = names.indexOf("Spine2"), iHead = names.indexOf("Head");
        // 한 프레임에 사람당 한 번만 뼈 계산
        function pose(st, w) {
          const hy = st.h[1] / 100;
          st.M = mul(T(w.hx, w.lift || 0, w.hz), RY(w.yaw), T(0, hy, 0), RZ(w.roll || 0), T(0, -hy, 0), S(0.01, 0.01, 0.01), T(-st.h[0], 0, -st.h[2]));
          if (!st.B) st.B = new Float32Array(16 * NB);
          st.B.set(bones(st.q, st.h));
          st.Gsp = glob[iSp]; st.Ghead = glob[iHead];
        }
        // 정해진 자세(펼치기 등)로 특정 뼈만 덮어쓰기 (k: 0~1 섞는 정도)
        const spreadIdx = md.spreadQ ? Object.entries(md.spreadQ).map(([n, q]) => [names.indexOf(n), q]).filter(([i]) => i >= 0) : [];
        function overrideSpread(st, k) {
          if (!spreadIdx.length || k <= 0) return;
          const tmp = new Float32Array(NB * 4), h = new Float32Array(3); tmp.set(st.q); h.set(st.h);
          for (const [i, q] of spreadIdx) for (let j = 0; j < 4; j++) tmp[i * 4 + j] = q[j];
          blendInto(st.q, h, tmp, h, k);
        }
        return { clips, sample, hipsAt, sampleHips, bones, pose, newState, play, evalState, overrideSpread, mesh, tex, names, NB, ok: () => !!tex.body, glob: (i) => glob[i] };
      })();

      // 게임 상태 → 동작 선택
      const MXK = MX && MX.newState(), MXG = MX && MX.newState();
      const MXW = { k: { hx: 0, hz: 0, yaw: Math.PI, lift: 0, roll: 0 }, g: { hx: 0, hz: 0, yaw: 0, lift: 0, roll: 0 } };
      // 클립 속도(m/s): 엉덩이가 클립 동안 움직인 수평 거리 / 길이
      const clipSpeed = (name) => { const c = MX && MX.clips[name]; if (!c) return 1; const a = MX.hipsAt(c, 0, false), b = MX.hipsAt(c, c.dur, false); return Math.max(0.3, Math.hypot(b[0] - a[0], b[2] - a[2]) / 100 / c.dur); };
      const CSPD = MX ? { K_jog: clipSpeed("K_jog"), K_strafeL: clipSpeed("K_strafeL"), K_strafeR: clipSpeed("K_strafeR"), G_step1: clipSpeed("G_step1"), G_step2: clipSpeed("G_step2") } : {};
      // 걷기/뛰기 계열: 이동 속도에 맞춰 재생 속도 조절 (발 미끄러짐 줄임)
      function locomote(st, name, speed, dtR) {
        if (st.clip !== name) { MX.play(st, name, 0, false, 0.18); st.phaseT = 0; }
        st.phaseT = (st.phaseT || 0) + dtR * Math.min(2.2, Math.max(0.5, speed / (CSPD[name] || 1)));
        return st.phaseT;
      }
      let mxLastT = 0;
      const mxTmpA = new Float32Array(3), mxTmpB = new Float32Array(3);
      function mxUpdateKicker() {
        if (!MX) return;
        const dtR = Math.min(0.1, Math.max(0, now - (MXK.lastNow ?? now))); MXK.lastNow = now;
        const w = MXW.k;
        const vx = w.prevKx == null ? 0 : (K.x - w.prevKx) / Math.max(dtR, 1e-4), vz = w.prevKz == null ? 0 : (K.z - w.prevKz) / Math.max(dtR, 1e-4);
        w.prevKx = K.x; w.prevKz = K.z;
        const mir = kicker.foot === "L";
        const type = (phase === "kick" || phase === "runup" || phase === "pause") ? (chipMode ? "K" : curveMode ? "L" : "J") : (ball.chip ? "K" : ball.curve ? "L" : "J");
        const clipName = type === "K" ? "K_chip" : type === "L" ? "K_curl" : "K_shot";
        const cl = MX.clips[clipName], cT = cl.contact / cl.fps;
        // 공에 닿을 때까지 남은 시간 (음수 = 이미 찼음)
        let tau = -9;
        if (phase === "kick") tau = now - kickAt;
        else if (phase === "flight" || phase === "result") tau = now - ball.t0;
        else if (phase === "runup") { const sp = kickSpot(); tau = -(Math.hypot(sp.x - kicker.x, sp.y - kicker.y) / SPEED.runup + 0.12); }
        let tt, yaw = Math.PI, hx = K.x, hz = K.z, mode;
        const lead = Math.min(cT, 0.75);                     // 킥 동작은 접촉 lead초 전부터 (마지막 스텝 포함)
        const kickRoot = (ct) => {                           // 킥 클립 ct초일 때 엉덩이 월드 위치 (접촉 순간 발끝 = 공)
          const fx = (mir ? -cl.foot[0] : cl.foot[0]) / 100, fz = cl.foot[1] / 100;
          MX.sampleHips(cl, cT, mir, mxTmpA); MX.sampleHips(cl, ct, mir, mxTmpB);
          return [fx - (mxTmpB[0] - mxTmpA[0]) / 100, SPOT_Z + fz - (mxTmpB[2] - mxTmpA[2]) / 100];
        };
        if (tau > -lead && tau < 1.3 && phase !== "ready") {
          mode = "kick";
          if (MXK.clip !== clipName || MXK.mirror !== mir) MX.play(MXK, clipName, 0, mir, 0.16);
          tt = cT + tau;
          [hx, hz] = kickRoot(tt);                            // 키커는 -Z(골대)를 봄. 접촉 순간 발끝 = 공 위치
          w.plan = null;
        } else if (phase === "runup" || phase === "pause") {
          mode = "run";
          if (phase === "pause") { MX.play(MXK, "K_idle", MXK.clip === "K_idle" ? MXK.t0 : now, false, 0.2); tt = now - MXK.t0; w.plan = null; hx = w.hx; hz = w.hz; yaw = w.yaw; }
          else {
            // 도움닫기 경로: 지금 위치 → 킥 동작이 시작되는 지점까지 일정한 속도로 (킥 동작과 이음매 없이)
            if (!w.plan || w.plan.clip !== clipName || w.plan.mir !== mir) {
              const Q = kickRoot(cT - lead), Trun = Math.max(0.05, -tau - lead);
              w.plan = { clip: clipName, mir, t0: now, T: Trun, P0: [w.hx, w.hz], Q };
            }
            const pl = w.plan, s = Math.min(1, (now - pl.t0) / pl.T);
            hx = pl.P0[0] + (pl.Q[0] - pl.P0[0]) * s; hz = pl.P0[1] + (pl.Q[1] - pl.P0[1]) * s;
            const dist = Math.hypot(pl.Q[0] - pl.P0[0], pl.Q[1] - pl.P0[1]), spd = dist / pl.T;
            tt = locomote(MXK, "K_jog", spd, dtR);
            const mv = Math.atan2(pl.Q[0] - pl.P0[0], pl.Q[1] - pl.P0[1]);
            const left = pl.T * (1 - s);                               // 끝날 때쯤엔 골대 쪽으로 몸을 돌림
            const k2 = Math.min(1, Math.max(0, (0.25 - left) / 0.25));
            let dy = Math.PI - mv; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
            yaw = dist > 0.05 ? mv + dy * k2 : Math.PI;
          }
        } else if (phase === "result" && tau > 1.3) {
          mode = "react";
          const nm = resultText === "GOAL!" ? "K_win" : "K_sad";
          if (MXK.clip !== nm) MX.play(MXK, nm, now, false, 0.35);
          tt = now - MXK.t0; yaw = K.yaw;
        } else {
          mode = "idle"; w.plan = null;
          const spd = Math.abs(vx);
          if (phase === "ready" && spd > 0.08) tt = locomote(MXK, vx > 0 ? "K_strafeR" : "K_strafeL", spd, dtR);   // 좌우 이동
          else { if (MXK.clip !== "K_idle") MX.play(MXK, "K_idle", now, false, 0.25); tt = now - MXK.t0; }
          yaw = K.yaw;
        }
        MX.evalState(MXK, tt);
        // 루트: 모드가 바뀐 직후엔 부드럽게 이어 붙임
        if (w.mode !== mode) { w.modeT = mxClock; w.mode = mode; }
        const sm = Math.min(1, (mxClock - (w.modeT || 0)) / 0.2);
        if (!w.init) { w.hx = hx; w.hz = hz; w.init = true; }
        const k = (mode === "run" || mode === "kick") ? 1 : sm >= 1 ? 1 : 0.25 + 0.75 * sm;
        w.hx += (hx - w.hx) * k; w.hz += (hz - w.hz) * k;
        let dy = yaw - w.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        w.yaw += dy * Math.min(1, dtR * 9 + (mode === "kick" && tau > -0.3 ? 1 : 0));
        MX.pose(MXK, w);
      }
      function mapFrames(map, e) {
        let f = map[0][1];
        for (let i = 0; i < map.length - 1; i++) if (e >= map[i][0]) { const [a0, f0] = map[i], [a1, f1] = map[i + 1]; f = f0 + (f1 - f0) * Math.min(1, (e - a0) / (a1 - a0)); }
        return f;
      }
      function mxUpdateKeeper() {
        if (!MX) return;
        const dtR = Math.min(0.1, Math.max(0, now - (MXG.lastNow ?? now))); MXG.lastNow = now;
        const w = MXW.g;
        const vx = w.prevGx == null ? 0 : (G.x - w.prevGx) / Math.max(dtR, 1e-4); w.prevGx = G.x;
        const st = keeper.state, e = now - keeper.stateT0;
        let name = "G_idle", tt = null, blend = 0.15;
        // 넘어지는 동작이 끝나면(상태가 바뀌면) 마지막 자세에서 바로 일어나기 시작
        if (st === "dive" || st === "slide") MXG.recover = null;
        else if (MXG.lastFall) {
          const cl = MX.clips[MXG.lastFall.clip];
          MXG.recover = { clip: MXG.lastFall.clip, tt0: MXG.lastFall.tt, t0: now, len: Math.max(0.2, cl.dur - MXG.lastFall.tt - 0.05) };
          MXG.lastFall = null;
        }
        if (MXG.recover && now - MXG.recover.t0 >= MXG.recover.len) MXG.recover = null;
        const dir = keeper.diveDir || 1;     // 키퍼는 +Z(키커)를 봄 → 캐릭터 왼쪽(+X 로컬) = 월드 +X
        if (st === "dive") {
          name = dir > 0 ? "G_dive1" : "G_dive2";
          const cl = MX.clips[name], W = DIVE_WINDUP, D0 = DIVE_TIME, F = DIVE_FALL;
          // 공 도착 순간에 팔이 가장 길게 뻗도록 비행 시간을 늘이거나 줄임 (타이밍 보정)
          const D = keeper.diveArriveE ? Math.max(D0 * 0.6, Math.min(D0 + 0.35, keeper.diveArriveE - W)) : D0;
          tt = mapFrames([[0, 12], [W, 18], [W + D, 39], [W + D + F, 54], [W + D + F + 3, 54 + 90]], e) / cl.fps; blend = 0.08;
        } else if (st === "slide") {
          name = dir > 0 ? "G_block1" : "G_block2";
          const cl = MX.clips[name];
          tt = mapFrames([[0, 8], [SLIDE_TIME + 0.15, cl.lowF], [SLIDE_TIME + 3, cl.lowF + 90]], e) / cl.fps; blend = 0.08;
        } else if (st === "jump") {
          name = "G_jump"; const cl = MX.clips[name];
          tt = (cl.handTopF / cl.fps) * Math.min(1, e / (JUMP_TIME * 0.5)) + Math.max(0, e - JUMP_TIME * 0.5); blend = 0.08;
        } else if (st === "spread") {
          name = "G_idle"; tt = null;                       // 몸통은 대기 자세, 팔다리는 아래에서 별 모양으로 덮어씀
        } else if (keeper.reflex && (st === "stand" || st === "spread" || st === "block") && now - keeper.reflex.t0 < 1.6) {
          // 반사 세이브: 높은 공 = 점프 캐치, 낮은 공 = 몸 던져 막기, 가운데 = 손 내밀어 잡기
          const r = keeper.reflex, re = now - r.t0;
          if (r.y > 1.45) { name = "G_jump"; const cl = MX.clips[name]; tt = (cl.handTopF / cl.fps) * Math.min(1, re / 0.3) + Math.max(0, re - 0.3); }
          else if (r.y < 0.45 && Math.abs(r.dx) > 0.45) { name = r.side > 0 ? "G_block1" : "G_block2"; const cl = MX.clips[name]; tt = mapFrames([[0, 8], [0.3, cl.lowF], [3, cl.lowF + 90]], re) / cl.fps; }
          else { name = "G_catch"; const cl = MX.clips[name]; tt = Math.min(cl.dur, 0.25 + re * 1.8); }
          blend = 0.06;
        } else if (MXG.recover && now - MXG.recover.t0 < MXG.recover.len) {
          // 다이빙·슬라이딩 뒤: 마지막 자세에서 같은 동작을 1배속으로 이어서 자연스럽게 일어남
          name = MXG.recover.clip; tt = MXG.recover.tt0 + (now - MXG.recover.t0); blend = 0.1;
        } else if (phase === "result" && resultText === "SAVE!") {
          name = "G_hold";
        } else if (Math.abs(vx) > 0.08) {                   // 좌우 이동 (사람·AI 모두 실제 이동 속도로 판단)
          name = vx > 0 ? "G_step1" : "G_step2";
          tt = locomote(MXG, name, Math.abs(vx), dtR);
          blend = 0.15;
        }
        if (tt === null) {
          if (MXG.clip !== name) MX.play(MXG, name, now, false, 0.2);
          tt = now - MXG.t0;
        } else if (MXG.clip !== name) {
          MXG.t0Play = now - tt;
          MX.play(MXG, name, 0, false, blend);
        }
        if ((st === "dive" || st === "slide") && (MXG.clip || "").match(/G_(dive|block)/)) MXG.lastFall = { clip: MXG.clip, tt };   // 다음 프레임 일어나기용
        if (phase !== "result") MXG.lastSt = st;
        MX.evalState(MXG, tt);
        // ⭐ 펼치기: 팔은 위로 벌리고 다리는 옆으로 벌린 별 모양 (몸으로 가운데 각을 좁힘)
        const spreadK = st === "spread" ? Math.min(1, e / 0.12) : 0;
        MXG.spreadK = spreadK > 0 ? spreadK : Math.max(0, (MXG.spreadK || 0) - 0.12);
        MX.overrideSpread(MXG, MXG.spreadK);
        w.hx = G.x; w.hz = G.z; w.yaw = 0; w.lift = st === "spread" ? 0.12 * Math.sin(Math.min(1, e / 0.35) * Math.PI) : 0; w.roll = 0;
        if (st === "dive") {                                     // 몸을 띄우고 앞팔이 위로 가게 기울임 (높은 공은 더 크게)
          const DT = keeper.diveArriveE ? Math.max(DIVE_TIME * 0.6, Math.min(DIVE_TIME + 0.35, keeper.diveArriveE - DIVE_WINDUP)) : DIVE_TIME;
          const de = e - DIVE_WINDUP, up = de < 0 ? 0 : de < DT ? Math.sin(de / DT * Math.PI * 0.5) : Math.max(0, 1 - (de - DT) / (DIVE_FALL * 0.8));
          const u = up * up * (3 - 2 * up);
          // 공 높이에 맞춰 날아오름 (공이 아직 안 왔으면 중간 높이)
          const ay = keeper.aimY ?? 1.0;
          const bodyMode = keeper.aimMode === "body";                // 가까운 공: 몸통을 공 높이에 맞춤
          const lift = bodyMode ? Math.max(0, Math.min(0.8, ay - 0.72)) : Math.max(0, Math.min(0.85, (ay - 0.45) * 0.75));
          const roll = bodyMode ? 0.1 : Math.max(0.05, Math.min(0.6, (ay - 0.3) * 0.32));
          w.lift = lift * u; w.roll = dir * roll * u;
        }
        MX.pose(MXG, w);
        // 물리용 키퍼 몸 (화면에 보이는 뼈 위치 그대로)
        const J = (n) => { const m = mul(MXG.M, MX.glob(MX.names.indexOf(n))); return [m[12], m[13], m[14]]; };
        const jp = {};
        for (const n of ["Hips", "Spine2", "Neck", "Head", "LeftArm", "LeftForeArm", "LeftHand", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"]) jp[n] = J(n);
        const ext = (a, b, k) => [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k, b[2] + (b[2] - a[2]) * k];
        const prev = MXG.jPrev, dtJ = Math.max(1e-3, now - (MXG.jPrevT ?? now));
        const vel = (n) => prev && prev[n] && dtJ < 0.2 ? [0, 1, 2].map(i => (jp[n][i] - prev[n][i]) / dtJ) : [0, 0, 0];
        const caps = [
          { a: jp.Hips, b: jp.Spine2, r: 0.15, part: "body", vel: vel("Spine2") },
          { a: jp.Spine2, b: jp.Neck, r: 0.14, part: "body", vel: vel("Spine2") },
          { a: ext(jp.Neck, jp.Head, 0.6), r: 0.115, part: "head", vel: vel("Head") },
        ];
        for (const s of ["Left", "Right"]) {
          caps.push({ a: jp[s + "Arm"], b: jp[s + "ForeArm"], r: 0.065, part: "arm", vel: vel(s + "ForeArm") });
          caps.push({ a: jp[s + "ForeArm"], b: jp[s + "Hand"], r: 0.055, part: "arm", vel: vel(s + "Hand") });
          caps.push({ a: jp[s + "Hand"], b: ext(jp[s + "ForeArm"], jp[s + "Hand"], 0.55), r: 0.075, part: "hand", vel: vel(s + "Hand") });   // 장갑
          caps.push({ a: jp[s + "UpLeg"], b: jp[s + "Leg"], r: 0.085, part: "leg", vel: vel(s + "Leg") });
          caps.push({ a: jp[s + "Leg"], b: jp[s + "Foot"], r: 0.06, part: "leg", vel: vel(s + "Foot") });
          caps.push({ a: jp[s + "Foot"], b: jp[s + "ToeBase"], r: 0.055, part: "foot", vel: vel(s + "Foot") });
        }
        // 손 순서가 앞쪽(공 쪽)부터 검사되게: 손 → 팔 → 몸
        const order = { hand: 0, foot: 1, arm: 2, head: 3, leg: 4, body: 5 };
        caps.sort((a, b) => order[a.part] - order[b.part]);
        caps.handsNear = (p) => ["LeftHand", "RightHand"].every(n => Math.hypot(p[0] - jp[n][0], p[1] - jp[n][1], p[2] - jp[n][2]) < 0.34);
        MXG.caps = caps; MXG.jPrev = jp; MXG.jPrevT = now; MXG.chest = jp.Spine2;
      }
      window.__mxdbg = { MXW, MXK, MXG };
      const h_numY = (k) => k.gloves ? -1 : 3;
      function drawMocap(h, which, alpha = 1) {
        const st = which === "k" ? MXK : MXG, k = h.kit;
        if (!st.B) return;
        const kit = st.kit && st.kitSrc === k ? st.kit : (st.kitSrc = k, st.kit = { ...k, skinT: k.photoSkin || "#c48f6c" });
        R3D.drawMocap(MX.mesh.body, st.B, st.M, MX.tex.body, kit, { alpha });
        if (R3D.inShadow()) return;                          // 그림자엔 몸만 (머리카락·등번호 생략 → 가벼움)
        if (MX.mesh.hair && MX.tex.hair) R3D.drawMocap(MX.mesh.hair, st.B, st.M, MX.tex.hair, kit, { alpha, hair: true });
        if (k.name) R3D.draw(R3D.quad(0.26, 0.325), mul(st.M, st.Gsp, T(0, h_numY(k), -17.8), S(100, 100, 100), RY(Math.PI)), "#ffffff", { tex: backFor(k), alpha, spec: 0 });
      }

      // ---------- 카메라 ----------
      const cam = { e: [-0.7, 1.75, 17], c: [0.4, 1.0, 0] };
      function updateCamera(dt, time) {
        if (window.__camOverride) { const c = window.__camOverride(K, G); R3D.setCamera(c[0], c[1], c[2] || 0.68); return; }
        let e, c;
        if (gameState === "title") {
          const a = Math.sin(time * 0.15) * 0.35;
          e = [Math.sin(a) * 18, 3.2, 8 + Math.cos(a) * 12]; c = [0, 1.2, 0];
        } else {
          // 경기 중엔 정면 고정 카메라 (키퍼가 보기 편하게)
          e = [0, 3.15, 18.3]; c = [0, 0.75, 2.2];
          if (phase.startsWith("hs_")) { e = [K.x + 0.4, 2.0, K.z + 4.5]; c = [G.x, 1.0, 0.5]; }
        }
        const k = smooth(dt, gameState === "title" ? 2 : 3.2);
        for (let i = 0; i < 3; i++) { cam.e[i] += (e[i] - cam.e[i]) * k; cam.c[i] += (c[i] - cam.c[i]) * k; }
        R3D.setCamera(cam.e, cam.c, 0.68);
      }

      // ---------- 한 프레임 그리기 ----------
      let lastT = 0;
      function render(time) {
        const dt = Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
        updateKicker(dt, time);
        updateKeeper3D(dt, time);
        mxClock = time; mxUpdateKicker(); mxUpdateKeeper();
        updateBallPos(dt);
        updateCamera(dt, time);
        paintLED();

        R3D.begin();
        drawStadium(time);
        const cheer = now < crowdMood.until && crowdMood.kind === "cheer" ? 1 : 0;
        const ooh = now < crowdMood.until && crowdMood.kind === "ooh" ? 1 : 0;
        drawCrowd(time, cheer, ooh);
        drawGoalFrame();

        const kick = { kit: kitFor(kickerTeam, "kicker"), x: K.x, z: K.z, yaw: K.yaw, pose: K.pose, mx: "k" };
        const keep = { kit: kitFor(keeperTeam, "keeper"), x: G.x, z: G.z, yaw: G.yaw, pose: G.pose, mx: "g" };
        const clones = now < keeper.cloneUntil ? [-CLONE_GAP, CLONE_GAP].map((off) => ({ ...keep, x: gx(keeper.x + off) })) : [];

        // 그림자 먼저 (바닥에 납작)
        R3D.shadowBegin();
        drawHuman(kick); drawHuman(keep); drawBall(time);
        R3D.draw(R3D.cyl(0.06, 2.44), T(-3.66, 0, 0), "#000"); R3D.draw(R3D.cyl(0.06, 2.44), T(3.66, 0, 0), "#000");
        R3D.draw(R3D.cyl(0.06, 7.44), mul(T(-3.72, 2.44, 0), RZ(-Math.PI / 2)), "#000");
        R3D.shadowEnd();
        // 발밑 접지 그림자 (부드러운 타원) → 선수가 땅에 붙어 보이게
        for (const h of [kick, keep]) {
          let hy = h.pose.y, bx = h.x, bz = h.z;
          if (MX && MX.ok()) { const st = h.mx === "k" ? MXK : MXG; hy = st.h[1] / 100 - 0.95; bx = MXW[h.mx].hx; bz = MXW[h.mx].hz; }
          if (hy < -0.5) continue;                                   // 누워있을 땐 평면 그림자만
          R3D.draw(R3D.quad(1, 1), mul(T(bx, 0.014, bz), RX(-Math.PI / 2), S(0.95, 0.7, 1)), "#000000", { tex: blobTex, alpha: 0.4, unlit: true, noCull: true });
        }

        // 그물 (출렁일 때만 다시 계산)
        const hitting = netHit && now - netHit.t0 < 1.6;
        if (hitting || netDirty || netLastHit !== netHit) { buildNet(); netDirty = hitting; netLastHit = netHit; }
        R3D.draw(netLines, M4.id(), "#f4f6fa", { unlit: true, alpha: 0.55 });

        drawHuman(keep);
        for (const c of clones) drawHuman(c, 0.45);
        drawBall(time);
        if (!phase.startsWith("hs_") || true) drawHuman(kick);
        if (projectile) {                                       // 투척: 공/바나나
          const p = Math.min(1, (now - projectile.t0) / projectile.dur);
          const x = lerp(K.x, G.x, p), z = lerp(K.z, G.z + 0.3, p), y = 1.6 + Math.sin(p * Math.PI) * (projectile.type === "banana" ? 2 : 0.4) - p * (projectile.type === "banana" ? 1.5 : 0);
          R3D.draw(projectile.type === "ball" ? R3D.sph(0.11) : R3D.box(0.25, 0.06, 0.08), mul(T(x, y, z), RZ(now * 12)), projectile.type === "ball" ? "#f7f7f5" : "#f2d024");
        }
        if (bananaOnGround && now < bananaOnGround.until) R3D.draw(R3D.box(0.25, 0.05, 0.08), T(gx(bananaOnGround.x) + 0.4, 0.03, 0.8), "#f2d024");

        api.anchors = { kicker: headPos(kick), keeper: headPos(keep) };
      }

      const api = { ok: true, resize: R3D.resize, keeperBody: () => (MX && MX.ok() && MXG && MXG.caps && phase !== "ready") ? MXG.caps : null, render, project: R3D.project, canvas: R3D.canvas, anchors: null, bufToWorld: (x, y) => api_bufToWorld(x, y) };
      return api;
    })();
    var api_bufToWorld;
