# 🖥️ 3D 화면을 2D 캔버스에 복사하지 않고 바로 보여줌 (버벅임 원인 제거) + 고해상도
R('''    canvas {
      width: min(100vw, calc(100vh * 16 / 9));          /* 창 크기에 맞춰 16:9로 꽉 차게 */
      height: auto;
      image-rendering: pixelated;
      border-radius: 6px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.6);
    }''', '''    #stage {
      position: relative;
      width: min(100vw, calc(100vh * 16 / 9));          /* 창 크기에 맞춰 16:9로 꽉 차게 */
      aspect-ratio: 16 / 9;
      border-radius: 6px; overflow: hidden;
      box-shadow: 0 10px 40px rgba(0,0,0,0.6);
      background: #0a0a14;
    }
    #stage canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
    #gl3d { filter: contrast(1.07) saturate(1.06) brightness(1.02); will-change: transform; }
    #game.px { image-rendering: pixelated; }''')
R('''  <canvas id="game" width="960" height="540"></canvas>''', '''  <div id="stage"><canvas id="game" width="960" height="540"></canvas></div>''')
R('''        ctx.fillStyle = "#0a0a14";
        ctx.fillRect(0, 0, 960, 540);
        ctx.filter = "contrast(1.07) saturate(1.06) brightness(1.02)";
        ctx.drawImage(Scene3D.canvas, sx, sy, 960, 540);
        ctx.filter = "none";''', '''        // 3D 캔버스는 2D 캔버스 아래 층에 그대로 보임 (복사·필터 없음 → 빠름)
        gl3dLayer(true, sx, sy);
        ctx.clearRect(0, 0, 960, 540);''')
R('''      } else {
        // 1) 작은 도화지에 장면 그리기
        drawSky(t);''', '''      } else {
        gl3dLayer(false);
        // 1) 작은 도화지에 장면 그리기
        drawSky(t);''')
R('''    function loop(ms) {''', '''    // 3D 층: 화면 크기 × 픽셀 밀도에 맞춰 해상도 조절, 느리면 자동으로 낮춤
    const gl3d = { on: null, scale: 1, target: 1, fr: 0, acc: 0, lastMs: 0, w: 0 };
    function gl3dLayer(on, sx = 0, sy = 0) {
      if (typeof Scene3D === "undefined" || !Scene3D || !Scene3D.canvas) return;
      const cv3 = Scene3D.canvas;
      if (!cv3.id) {
        cv3.id = "gl3d";
        canvas.parentNode.insertBefore(cv3, canvas);
        canvas.classList.remove("px");
      }
      if (gl3d.on !== on) { cv3.style.display = on ? "block" : "none"; canvas.classList.toggle("px", !on); gl3d.on = on; }
      if (!on) return;
      const cssW = canvas.clientWidth || 960, k = cssW / 960;
      cv3.style.transform = sx || sy ? `translate(${sx * k}px, ${sy * k}px) scale(1.02)` : "";
      // 해상도: 실제 보이는 픽셀 수 (최대 2560px). 계속 느릴 때만 한 단계 낮추고, 자주 바꾸지 않음
      //   (캔버스 크기를 바꾸면 한 프레임 비는데, 바꾸는 건 다음 프레임 그리기 직전에 해서 깜빡임 없음)
      const want = Math.min(2560, Math.round(cssW * (window.devicePixelRatio || 1)));
      const now_ = performance.now(), d = gl3d.lastMs ? now_ - gl3d.lastMs : 16; gl3d.lastMs = now_;
      if (d < 250) { gl3d.acc += d; gl3d.fr++; }                       // 탭 전환 등 긴 멈춤은 제외
      if (gl3d.fr >= 90) {
        const avg = gl3d.acc / gl3d.fr; gl3d.acc = 0; gl3d.fr = 0;
        gl3d.slow = avg > 24 ? (gl3d.slow || 0) + 1 : 0;
        gl3d.fast = avg < 14 ? (gl3d.fast || 0) + 1 : 0;
        if (gl3d.slow >= 2 && gl3d.scale > 0.5) { gl3d.scale = Math.max(0.5, gl3d.scale - 0.25); gl3d.slow = 0; }
        else if (gl3d.fast >= 4 && gl3d.scale < 1) { gl3d.scale = Math.min(1, gl3d.scale + 0.25); gl3d.fast = 0; }
      }
      const W = Math.max(960, Math.round(want * gl3d.scale / 16) * 16), H = Math.round(W * 9 / 16);
      if (W !== gl3d.w) { gl3d.w = W; gl3d.pending = [W, H]; }
    }
    function gl3dApplySize() {                                      // 그리기 바로 전에 호출
      if (gl3d.pending && typeof Scene3D !== "undefined" && Scene3D.resize) { Scene3D.resize(gl3d.pending[0], gl3d.pending[1]); gl3d.pending = null; }
    }

    function loop(ms) {''')
# 💬 선수 말풍선 제거
R('''    function popup(p, text, sec = 1) { effectPopup[p] = { text, until: now + sec, sec }; }''',
  '''    function popup(p, text, sec = 1) { }                 // 말풍선 표시 안 함 (거슬림)''')
# 🦶 찰 때 멈칫(히트스톱) 제거 → 킥 동작이 끊기지 않게
R('''      addTrauma(0.12);
      freeze(0.04);
      aiOnLaunch();''', '''      addTrauma(0.06);
      aiOnLaunch();''')
# 🎮 3D로만 플레이: 그래픽 2D/3D 전환 버튼·저장값 제거
R('''      if (gameState === "title") return Object.values(BTN);''', '''      if (gameState === "title") return Object.values(BTN).filter((b) => b !== BTN.gfx);''')
R('''      else if (hit === BTN.gfx) { if (Scene3D.ok) { use3D = !use3D; saveData.gfx = use3D ? "3d" : "2d"; persist(); } }''', '')
R('''      if (Scene3D.ok) { BTN.gfx.label = `그래픽: ${use3D ? "3D" : "2D"}`; drawButton(BTN.gfx, t); }''', '')
R('''    if (saveData.gfx === "2d") use3D = false;''', '''    // (2D 모드 제거: 예전에 2D로 저장해둔 설정도 무시하고 항상 3D)''')

R("""        Scene3D.render(t);""", """        gl3dApplySize();
        Scene3D.render(t);""")
# 🌗 화면 전환이 완전히 검게 덮이지 않게 (시작할 때 검은 깜빡임 제거): 살짝만 어두워지고 더 빨리
R("""        fade.a = Math.min(1, fade.a + dt / 0.22);""", """        fade.a = Math.min(1, fade.a + dt / 0.16);""")
R("""        fade.a = Math.max(0, fade.a - dt / 0.3);""", """        fade.a = Math.max(0, fade.a - dt / 0.22);""")
R("""      ctx.fillStyle = `rgba(5,8,25,${fade.a})`;""", """      ctx.fillStyle = `rgba(5,8,25,${fade.a * 0.5})`;   // 최대 50%만 어둡게""")
# 🩹 해설 자막이 투명도를 바꿔놓고 안 되돌려서, 경기 시작 순간 화면 전환 어둡게 효과가 사라졌다 나타나며 깜빡이던 문제
R("""      const shown = caster.text;
      ctx.globalAlpha = Math.min(1, (now - caster.t0) / 0.15) * (ctx.globalAlpha ?? 1);
      const fade = Math.min(1, (caster.until + 0.4 - now) / 0.4);
      ctx.save();
      ctx.globalAlpha = fade;""", """      const shown = caster.text;
      const fade = Math.min(1, (caster.until + 0.4 - now) / 0.4) * Math.max(0, Math.min(1, (now - caster.t0) / 0.15));
      ctx.save();
      ctx.globalAlpha = fade;""")
# 🤖 CPU 강화: 키커가 톡 한 번(≈1m)만 조준해서 가운데로만 차던 문제 + 키퍼 방향 읽기 정확도 상향
R("""      easy:   { name: "쉬움",   reaction: 0.42, accuracy: 0.35, earlyChance: 0.25, curveFooled: 0.6,""",
  """      easy:   { name: "쉬움",   reaction: 0.42, accuracy: 0.45, earlyChance: 0.25, curveFooled: 0.55, aimWide: [0.45, 0.75], centerChance: 0.3,""")
R("""      normal: { name: "보통",   reaction: 0.26, accuracy: 0.42, earlyChance: 0.3,  curveFooled: 0.4,""",
  """      normal: { name: "보통",   reaction: 0.26, accuracy: 0.66, earlyChance: 0.35, curveFooled: 0.35, aimWide: [0.6, 0.9], centerChance: 0.18,""")
R("""      hard:   { name: "어려움", reaction: 0.17, accuracy: 0.55, earlyChance: 0.3,  curveFooled: 0.25,""",
  """      hard:   { name: "어려움", reaction: 0.17, accuracy: 0.8, earlyChance: 0.4,  curveFooled: 0.2,  aimWide: [0.7, 0.97], centerChance: 0.12,""")
R("""      aiLater(delay - 0.15, () => {           // 조준
        if (phase !== "ready") return;
        if (h === "0") aiTap(k.left);
        if (h === "2") aiTap(k.right);
        if (v === "0") aiTap(k.up);
        if (v === "2") aiTap(k.down);
      });""", """      // 조준: 골대 안 연속 좌표를 직접 고름 (톡 한 번은 1m 정도라 가운데로만 가던 문제)
      const side = Math.random() < L.centerChance ? 0 : (h === "0" ? -1 : h === "2" ? 1 : (Math.random() < 0.5 ? -1 : 1));
      const ax = side === 0 ? rand(-0.15, 0.15) : side * rand(...L.aimWide);
      const ay = v === "0" ? rand(0.6, 0.95) : v === "1" ? rand(0.3, 0.6) : rand(0.0, 0.3);
      aiLater(delay - 0.15, () => {
        if (phase !== "ready") return;
        aim.ax = ax; aim.ay = ay; aim.pressT = now; syncAimCells();
      });""")
R("""        side = side === 0 ? (Math.random() < 0.5 ? -1 : 1) : (Math.random() < 0.5 ? -side : 0); // 잘못 읽음""",
  """        side = side === 0 ? (Math.random() < 0.5 ? -1 : 1) : (Math.random() < 0.75 ? -side : 0); // 잘못 읽음 (가운데 멈춤은 줄임)""")
