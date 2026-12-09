# ================= 디자인 패스 (방송 그래픽 스타일) =================
import re
UIF_DEF='const UIF = \'"Segoe UI Variable Display","Segoe UI","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif\';\n'
i=s.index('<script>')+len('<script>')
s=s[:i]+'\n    '+UIF_DEF+s[i:]
# 모든 캔버스 폰트를 시스템 UI 폰트로 (기본 sans-serif → 세련된 폰트)
s=re.sub(r'px sans-serif"', 'px " + UIF', s)
s=re.sub(r"px sans-serif'", "px ' + UIF", s)
s=s.replace('px sans-serif`','px ${UIF}`')

# --- 도트 글씨 → 3D 화면에선 현대 폰트 ---
R('''    function ptext(str, x, y, px, color, align = "left", outline = 0, target = ctx) {
      const ctx = target;                                // 큰 화면(ctx) 또는 작은 도화지(b)에 쓸 수 있음''','''    function ptext(str, x, y, px, color, align = "left", outline = 0, target = ctx) {
      if (target.canvas && target.canvas.width === 960 && typeof use3D !== "undefined" && use3D) {   // 실사 3D 화면엔 도트 대신 굵은 현대 폰트
        const c = target, size = Math.round(px * 9.6);
        c.save();
        c.font = `800 ${size}px ${UIF}`; c.textAlign = align; c.textBaseline = "top";
        const yy = y - size * 0.1;
        if (outline) { c.lineJoin = "round"; c.strokeStyle = "rgba(0,0,0,0.85)"; c.lineWidth = outline * 2.4; c.strokeText(String(str), x, yy); }
        else { c.shadowColor = "rgba(0,0,0,0.45)"; c.shadowBlur = 6; c.shadowOffsetY = 2; }
        c.fillStyle = color; c.fillText(String(str), x, yy);
        const w = c.measureText(String(str)).width; c.restore(); return w;
      }
      const ctx = target;                                // 큰 화면(ctx) 또는 작은 도화지(b)에 쓸 수 있음''')

# --- 공통 패널: 방송 그래픽 톤 (짙은 남색 유리 + 얇은 하이라이트) ---
R('''      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "rgba(30,40,86,0.95)"); g.addColorStop(1, "rgba(10,14,36,0.95)");
      rrPath(x, y, w, h, 10); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
      rrPath(x + 1, y + 1, w - 2, h - 2, 9);
      ctx.strokeStyle = "rgba(150,170,230,0.45)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#e8c547";
      ctx.fillRect(x + 14, y + 1, w - 28, 2);''','''      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "rgba(22,28,44,0.92)"); g.addColorStop(1, "rgba(9,12,22,0.92)");
      rrPath(x, y, w, h, 8); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
      rrPath(x + 0.5, y + 0.5, w - 1, h - 1, 8);
      ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.06)"; ctx.fillRect(x + 8, y + 1, w - 16, 1);''')

# --- 점수판: 방송 승부차기 그래픽 ---
a=s.index('    function drawScoreboard() {'); b=s.index('    function drawTimer(t) {')
s=s[:a]+'''    function drawScoreboard() {
      const x = 22, y = 20, w = 268, rowH = 30, H = rowH * 2 + 4;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      rrPath(x, y, w, H, 7); ctx.fillStyle = "rgba(9,13,24,0.9)"; ctx.fill();
      ctx.restore();
      ctx.save();
      rrPath(x, y, w, H, 7); ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(x, y + rowH + 2, w, 1);
      const sd = isSuddenDeath();
      ["P1", "P2"].forEach((p, i) => {
        const ry = y + 2 + i * rowH, team = p === "P1" ? P1 : P2;
        const active = p === kickerId && phase !== "result" && gameState === "playing";
        if (active) { const ag = ctx.createLinearGradient(x, 0, x + w, 0); ag.addColorStop(0, "rgba(255,255,255,0.10)"); ag.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = ag; ctx.fillRect(x, ry, w, rowH); }
        ctx.fillStyle = team.color; ctx.fillRect(x, ry, active ? 6 : 4, rowH);
        ctx.textBaseline = "middle"; ctx.textAlign = "left";
        ctx.font = `800 15px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText(team.name, x + 16, ry + rowH / 2 + 1);
        const shots = gameState === "over" ? results[p].slice(-5) : sd ? results[p].slice(REG_KICKS).slice(-5) : results[p].slice(0, 5);
        for (let k = 0; k < 5; k++) {
          const cx = x + 84 + k * 22, cy = ry + rowH / 2, r = shots[k];
          ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          if (r === undefined) { ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.5; ctx.stroke(); }
          else {
            ctx.fillStyle = r ? "#27c45f" : "#e5484d"; ctx.fill();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath();
            if (r) { ctx.moveTo(cx - 3, cy); ctx.lineTo(cx - 0.8, cy + 2.4); ctx.lineTo(cx + 3.2, cy - 2.6); }
            else { ctx.moveTo(cx - 2.6, cy - 2.6); ctx.lineTo(cx + 2.6, cy + 2.6); ctx.moveTo(cx + 2.6, cy - 2.6); ctx.lineTo(cx - 2.6, cy + 2.6); }
            ctx.stroke();
          }
        }
        ctx.fillStyle = active ? "#f5c731" : "rgba(255,255,255,0.09)";
        ctx.fillRect(x + w - 46, ry, 46, rowH);
        ctx.font = `900 19px ${UIF}`; ctx.textAlign = "center"; ctx.fillStyle = active ? "#0b0f19" : "#fff";
        ctx.fillText(String(score[p]), x + w - 23, ry + rowH / 2 + 1);
      });
      ctx.restore();
      ctx.textBaseline = "alphabetic";
    }

'''+s[b:]

# --- 라운드/타이머: 가운데 위 알약 + 남은시간 바 ---
a=s.index('    function drawTimer(t) {'); b=s.index('    function drawBoardText() {')
s=s[:a]+'''    function drawTimer(t) {
      const left = shotClockLeft();
      const urgent = left <= 5 && clockRunning();
      const sd = isSuddenDeath();
      const w = 150, h = 54, x = 480 - w / 2, y = 20;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      rrPath(x, y, w, h, 7); ctx.fillStyle = "rgba(9,13,24,0.9)"; ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `700 11px ${UIF}`; ctx.letterSpacing = "2px";
      ctx.fillStyle = sd ? "#ff7b72" : "rgba(255,255,255,0.62)";
      ctx.fillText(roundLabel().toUpperCase(), 480 + 1, y + 14);
      ctx.letterSpacing = "0px";
      ctx.font = `900 24px ${UIF}`;
      ctx.fillStyle = urgent ? (Math.floor(t * 4) % 2 ? "#ff5a4d" : "#ffffff") : "#ffffff";
      ctx.fillText(String(left), 480, y + 35);
      // 남은 시간 바
      const frac = clockRunning() && shotClockEnd > 0 ? Math.max(0, Math.min(1, (shotClockEnd - now) / SHOT_CLOCK)) : left / SHOT_CLOCK;
      ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(x + 10, y + h - 5, w - 20, 2);
      ctx.fillStyle = urgent ? "#ff5a4d" : "#f5c731"; ctx.fillRect(x + 10, y + h - 5, (w - 20) * frac, 2);
      ctx.restore();
    }

'''+s[b:]

# --- GOAL / SAVE / MISS: 방송 스팅어 (기울어진 띠가 쓱 지나감) ---
a=s.index('    function drawResult() {'); b=s.index('    // 조작 안내 (테스트용)')
s=s[:a]+'''    function drawResult() {
      if (phase !== "result") return;
      const since = Math.max(0, now - (resultUntil - 2.2));
      const goal = resultText === "GOAL!", save = resultText === "SAVE!";
      const col = goal ? kickerTeam.color : save ? keeperTeam.color : "#4b5563";
      const word = goal ? "GOAL" : save ? "SAVE" : "MISS";
      const sub = goal ? `${kickerTeam.name}  득점` : save ? `${keeperTeam.name}  선방` : `${kickerTeam.name}  실축`;
      const k = Math.min(1, since / 0.24), e = 1 - Math.pow(1 - k, 3);
      const a = 1 - Math.min(1, Math.max(0, (since - 1.75) / 0.35));
      if (a <= 0) return;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(480, 372);                                    // 골문·키퍼를 가리지 않게 아래쪽
      ctx.transform(1, 0, -0.22, 1, 0, 0);
      const lvl = goal ? 1 : save ? 0.86 : 0.68;                  // GOAL > SAVE > MISS 위계
      const bw = 700 * e * lvl, bh = 92 * lvl;
      const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.18, col); g.addColorStop(0.82, col); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(-bw / 2, bh / 2 - 18, bw, 18);
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(-bw / 2 * 0.8, -bh / 2 - 6, bw * 0.8, 3); ctx.fillRect(-bw / 2 * 0.8, bh / 2 + 3, bw * 0.8, 3);
      // 글자 (띠 기울기 그대로 = 이탤릭)
      const pop = 1 + Math.max(0, 0.18 - since) * 1.6;
      ctx.scale(pop, pop);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `900 ${Math.round(70 * lvl)}px ${UIF}`; ctx.letterSpacing = "8px";
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#ffffff"; ctx.fillText(word, 6 + (1 - e) * -60, -8);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.font = `800 13px ${UIF}`; ctx.letterSpacing = "3px";
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillText(sub, 0, bh / 2 - 9);
      ctx.restore();
      ctx.letterSpacing = "0px";
    }

'''+s[b:]

# --- 공수 교대: 하단 3분의 1 방송 배너 ---
a=s.index('    function drawSwapBanner() {')
b=s.index('\n    }\n',a)+7
s=s[:a]+'''    function drawSwapBanner() {
      if (now > swapBannerUntil) return;
      const left = swapBannerUntil - now;
      const a = Math.min(1, left * 3);
      ctx.save(); ctx.globalAlpha = a;
      const y = 236;
      ctx.textBaseline = "middle"; ctx.textAlign = "center";
      // 제목 알약
      ctx.font = `800 13px ${UIF}`; ctx.letterSpacing = "3px";
      const tw = ctx.measureText(swapBannerText).width + 34;
      ctx.fillStyle = "rgba(9,13,24,0.92)"; rrPath(480 - tw / 2, y - 14, tw, 26, 4); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillText(swapBannerText, 481, y);
      ctx.letterSpacing = "0px";
      // 두 팀 블록
      const blk = (team, role, cx, dir) => {
        const w = 190, h = 44, x0 = cx - w / 2, y0 = y + 22;
        ctx.save(); ctx.translate(cx, y0 + h / 2); ctx.transform(1, 0, -0.2, 1, 0, 0);
        const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        g.addColorStop(0, team.color); g.addColorStop(1, "rgba(9,13,24,0.95)");
        if (dir < 0) { g.addColorStop(0, "rgba(9,13,24,0.95)"); }
        ctx.fillStyle = dir > 0 ? g : (() => { const g2 = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g2.addColorStop(0, "rgba(9,13,24,0.95)"); g2.addColorStop(1, team.color); return g2; })();
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
        ctx.font = `900 20px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText(team.name, cx, y0 + 16);
        ctx.font = `700 11px ${UIF}`; ctx.letterSpacing = "2px"; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillText(role, cx + 1, y0 + 33); ctx.letterSpacing = "0px";
      };
      blk(kickerTeam, "KICKER", 480 - 112, 1);
      blk(keeperTeam, "KEEPER", 480 + 112, -1);
      ctx.font = `900 15px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText("VS", 480, y + 44);
      ctx.restore();
    }
'''+s[b:]

# --- 선수 머리 위 이름표: 슬림 알약 + 팀색 밑줄 + 꼬리 ---
R('''    function tag(text, x, y, color) {
      const w = ctx.measureText(text).width + 20;
      ctx.fillStyle = color;
      ctx.fillRect(x - w / 2, y - 22, w, 30);
      ctx.fillStyle = "#fff";
      ctx.fillText(text, x, y);
    }''','''    function tag(text, x, y, color) {
      ctx.save();
      ctx.font = `800 13px ${UIF}`;
      const w = ctx.measureText(text).width + 18, h = 21, bx = x - w / 2, by = y - 16;
      ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      ctx.fillStyle = "rgba(9,13,24,0.88)"; rrPath(bx, by, w, h, 4); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = color; ctx.fillRect(bx, by + h - 3, w, 3);
      ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x + 5, by + h); ctx.lineTo(x, by + h + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, by + h / 2 - 1);
      ctx.restore();
    }''')

# --- 중계 자막: 하단 방송 자막 바 ---
R('''      ctx.font = "bold 17px " + UIF;
      const w = Math.min(820, ctx.measureText(caster.text).width + 80);
      const x = 480 - w / 2, y = 492;
      roundRect(x, y, w, 36, 18, "rgba(10,14,35,0.85)");
      ctx.fillStyle = "#e8c547";
      ctx.fillRect(x + 14, y + 10, 4, 16);
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff";
      ctx.fillText("🎙️ " + shown, x + 26, y + 24);''','''      ctx.font = `600 15px ${UIF}`;
      const w = Math.min(820, ctx.measureText(caster.text).width + 96);
      const x = 480 - w / 2, y = 494;
      ctx.shadowColor = "rgba(0,0,0,0.4)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
      roundRect(x, y, w, 32, 5, "rgba(9,13,24,0.9)");
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = "#e5484d"; ctx.fillRect(x, y, 52, 32);
      ctx.font = `900 11px ${UIF}`; ctx.letterSpacing = "2px"; ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
      ctx.fillText("LIVE", x + 27, y + 20); ctx.letterSpacing = "0px";
      ctx.textAlign = "left"; ctx.font = `600 15px ${UIF}`;
      ctx.fillStyle = "#fff";
      ctx.fillText(shown, x + 66, y + 21);''')

# --- 버튼: 플랫 + 그림자 + 포인트 컬러 ---
a=s.index('    function drawButton(bt, t) {'); b=s.index('    // ---------- 타이틀 로고')
s=s[:a]+'''    function drawButton(bt, t) {
      const hover = inBtn(bt, mouse);
      const big = !!bt.big;
      const pressed = pressedBtn === bt && now - pressT < 0.14;
      const lift = pressed ? 1 : hover ? -2 : 0;
      const x = bt.x, y = bt.y + lift, w = bt.w, h = bt.h;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = hover ? 22 : 12; ctx.shadowOffsetY = hover ? 8 : 4;
      rrPath(x, y, w, h, 8);
      if (big) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, hover ? "#ffe27a" : "#ffd23f"); g.addColorStop(1, hover ? "#f6be2a" : "#eeb01a"); ctx.fillStyle = g; }
      else ctx.fillStyle = hover ? "rgba(30,40,64,0.95)" : "rgba(12,17,30,0.86)";
      ctx.fill();
      ctx.restore();
      if (!big) {
        rrPath(x + 0.5, y + 0.5, w - 1, h - 1, 8); ctx.strokeStyle = hover ? "rgba(245,199,49,0.8)" : "rgba(255,255,255,0.16)"; ctx.lineWidth = 1; ctx.stroke();
      } else {
        ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(x + 10, y + 1, w - 20, 1);
      }
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `${big ? 800 : 700} ${big ? 19 : 15}px ${UIF}`;
      ctx.fillStyle = big ? "#121725" : "#ffffff";
      ctx.fillText(bt.label, x + w / 2, y + h / 2 + 1);
      ctx.textBaseline = "alphabetic";
    }

'''+s[b:]

# --- 타이틀: 새 로고 타이포 + 은은한 비네트 ---
R('''      const vg = ctx.createRadialGradient(480, 250, 120, 480, 270, 620);
      vg.addColorStop(0, "rgba(5,8,25,0.45)"); vg.addColorStop(1, "rgba(5,8,25,0.85)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, 960, 540);''','''      const vg = ctx.createRadialGradient(480, 260, 80, 480, 270, 640);
      vg.addColorStop(0, "rgba(6,9,18,0.35)"); vg.addColorStop(1, "rgba(6,9,18,0.88)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, 960, 540);
      const bg = ctx.createLinearGradient(0, 300, 0, 540); bg.addColorStop(0, "rgba(6,9,18,0)"); bg.addColorStop(1, "rgba(6,9,18,0.75)");
      ctx.fillStyle = bg; ctx.fillRect(0, 300, 960, 240);''')
R('''      const bob = Math.round(Math.sin(t * 2) * 4);
      drawLogo(480, 150 + bob, t);
      ptext("PK CHAOS", 480, 172 + bob, 4, "#fff", "center", 3);
      ctx.font = "bold 18px " + UIF;
      ctx.fillStyle = "#a9c8ff";
      ctx.fillText("⚽ 친구랑 키보드 하나로, 아니면 CPU랑 승부차기 🧤", 480, 240);''','''      drawTitleLogo(t);
      ctx.font = `500 15px ${UIF}`;
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.fillText("키보드 하나로 친구와, 혹은 CPU와 승부차기", 480, 246);''')
R('''    function drawTitle(t) {''','''    function drawTitleLogo(t) {
      const ap = Math.min(1, t / 0.6);
      ctx.save();
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      // 메인 타이틀 (굵은 이탤릭, 흰색 → 살짝 푸른 그라데이션)
      ctx.translate(480, 150); ctx.transform(1, 0, -0.12, 1, 0, 0);
      ctx.font = `900 80px ${UIF}`; ctx.letterSpacing = "2px";
      ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
      const g = ctx.createLinearGradient(0, -70, 0, 0); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#cfd9ec");
      ctx.fillStyle = g; ctx.fillText("철벽 키퍼", 0, 0);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      // 노란 사선 띠 + PK CHAOS
      const bw = 250 * ap;
      ctx.fillStyle = "#f5c731"; ctx.fillRect(-bw / 2, 16, bw, 32);
      ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(-bw / 2, 16, bw, 1);
      ctx.font = `900 18px ${UIF}`; ctx.letterSpacing = "10px"; ctx.fillStyle = "#0b0f19";
      ctx.fillText("PK CHAOS", 6, 39);
      // 빛 반사
      const sx = ((t * 260) % 2600) - 500;                  // 가끔만 지나가는 빛
      const sg = ctx.createLinearGradient(sx - 50, 0, sx + 50, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(0.5, "rgba(255,255,255,0.35)"); sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = sg; ctx.fillRect(-300, 16, 600, 32);
      ctx.restore();
      ctx.letterSpacing = "0px";
    }

    function drawTitle(t) {''')

# --- 3D 화면 색보정 + 비네트 (영상처럼) ---
R('''        ctx.drawImage(Scene3D.canvas, sx, sy, 960, 540);''','''        ctx.filter = "contrast(1.07) saturate(1.06) brightness(1.02)";
        ctx.drawImage(Scene3D.canvas, sx, sy, 960, 540);
        ctx.filter = "none";
        drawVignette();''')
R('''    function drawTitleLogo(t) {''','''    let vignetteCv = null;
    function drawVignette() {
      if (!vignetteCv) {
        vignetteCv = document.createElement("canvas"); vignetteCv.width = 960; vignetteCv.height = 540;
        const v = vignetteCv.getContext("2d");
        const g = v.createRadialGradient(480, 300, 260, 480, 290, 640);
        g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.3)");
        v.fillStyle = g; v.fillRect(0, 0, 960, 540);
        const top = v.createLinearGradient(0, 0, 0, 120); top.addColorStop(0, "rgba(0,0,0,0.28)"); top.addColorStop(1, "rgba(0,0,0,0)");
        v.fillStyle = top; v.fillRect(0, 0, 960, 120);
      }
      ctx.drawImage(vignetteCv, 0, 0);
    }

    function drawTitleLogo(t) {''')

# --- 결과 화면: 이모지 제거 + 방송 풀타임 카드 ---
R('''      const title = human1p ? (winnerId === "P1" ? "승리! 🏆" : "패배... 😭") : `${winnerId === "P1" ? P1.name : P2.name} 승리! 🏆`;''','''      const title = human1p ? (winnerId === "P1" ? "승리" : "패배") : `${winnerId === "P1" ? P1.name : P2.name} 승리`;
      const winCol = winnerId === "P1" ? P1.color : P2.color;''')
R('''        ctx.font = "900 64px " + UIF;
        outlined(title, 0, 18, human1p && winnerId !== "P1" ? "#9aa3c7" : "#e8c547", 12);
        ctx.restore();''','''        ctx.font = `700 12px ${UIF}`; ctx.letterSpacing = "4px"; ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillText("FULL TIME  ·  승부차기", 2, -44);
        ctx.letterSpacing = "0px";
        ctx.font = `900 60px ${UIF}`;
        ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
        ctx.fillStyle = human1p && winnerId !== "P1" ? "#c3cad8" : "#ffffff";
        ctx.fillText(title, 0, 18);
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        const tw = ctx.measureText(title).width;
        ctx.fillStyle = human1p && winnerId !== "P1" ? "#5b6472" : winCol; ctx.fillRect(-tw / 2, 30, tw, 4);
        ctx.restore();''')
R('''          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fillStyle = r ? "#3fd16b" : "#3a1a22";
          ctx.fill();
          ctx.strokeStyle = r ? "#fff" : "#ff5a4d";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.font = "bold 14px " + UIF;
          ctx.fillStyle = r ? "#0b3d1a" : "#ff5a4d";
          ctx.fillText(r ? "⚽" : "✕", 0, 5);''','''          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fillStyle = r ? "#27c45f" : "#e5484d";
          ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.beginPath();
          if (r) { ctx.moveTo(-5, 0); ctx.lineTo(-1.5, 4); ctx.lineTo(5.5, -4.5); }
          else { ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5); ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5); }
          ctx.stroke();''')

# --- 이모지 정리 (OS마다 모양이 달라 싸 보임) ---
s=s.replace('"⚽ GOAL!?"','"FINAL ROUND"')
s=s.replace("lines.push([kickerTeam.color, `⚽ ${kickerTeam.name} 키커","lines.push([kickerTeam.color, `${kickerTeam.name} 키커")
s=s.replace("lines.push([keeperTeam.color, `🧤 ${keeperTeam.name} 키퍼","lines.push([keeperTeam.color, `${keeperTeam.name} 키퍼")
s=s.replace('ctx.fillText("🔇 음소거", 945, 530);','ctx.fillText("음소거", 945, 530);')

# --- 경기장 색감: 차분한 잔디, 푸른 대기, 어두운 관중석 ---
s=s.replace('const FOG = [30, 95], FOGC = [0.70, 0.74, 0.79];','const FOG = [34, 110], FOGC = [0.63, 0.73, 0.85];')


# ===== 2차: 실제 화면 피드백 (ChatGPT·Gemini) 반영 =====
# GOAL/SAVE 띠: 작게, 골대 위(관중석 쪽)로, 장식선 제거
R('''      ctx.translate(480, 372);                                    // 골문·키퍼를 가리지 않게 아래쪽''','''      ctx.translate(480, 150);                                    // 골대 위 관중석 쪽 → 공·키퍼·키커 안 가림''')
R('''      const bw = 700 * e * lvl, bh = 92 * lvl;''','''      const bw = 520 * e * lvl, bh = 66 * lvl;''')
R('''      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(-bw / 2 * 0.8, -bh / 2 - 6, bw * 0.8, 3); ctx.fillRect(-bw / 2 * 0.8, bh / 2 + 3, bw * 0.8, 3);\n''','')
R('''      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(-bw / 2, bh / 2 - 18, bw, 18);''','''      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(-bw / 2, bh / 2 - 16, bw, 16);''')
R('''      ctx.font = `900 ${Math.round(70 * lvl)}px ${UIF}`; ctx.letterSpacing = "8px";''','''      ctx.font = `900 ${Math.round(52 * lvl)}px ${UIF}`; ctx.letterSpacing = "6px";''')
R('''      ctx.fillStyle = "#ffffff"; ctx.fillText(word, 6 + (1 - e) * -60, -8);''','''      ctx.fillStyle = "#ffffff"; ctx.fillText(word, 6 + (1 - e) * -60, -7 * lvl);''')
R('''      ctx.font = `800 13px ${UIF}`; ctx.letterSpacing = "3px";
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillText(sub, 0, bh / 2 - 9);''','''      ctx.font = `800 12px ${UIF}`; ctx.letterSpacing = "2px";
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillText(sub, 0, bh / 2 - 8);''')

# 중계 자막: 타이핑 대신 완성 문장을 부드럽게 (한 글자만 떠 있는 상태 없음)
R('''      const shown = caster.text.slice(0, Math.floor((now - caster.t0) * 45) + 1);''','''      const shown = caster.text;
      ctx.globalAlpha = Math.min(1, (now - caster.t0) / 0.15) * (ctx.globalAlpha ?? 1);''')

# 공수 교대 중엔 머리 위 이름표 숨김 (겹침 방지)
R('''      if (phase === "result") return;                 // 결과 나올 땐 이름표 숨겨서 깔끔하게''','''      if (phase === "result" || now < swapBannerUntil) return;   // 결과·공수교대 땐 이름표 숨김''')
# 교대 블록 15% 작게
R('''        const w = 190, h = 44, x0 = cx - w / 2, y0 = y + 22;''','''        const w = 164, h = 38, x0 = cx - w / 2, y0 = y + 22;''')
R('''        ctx.font = `900 20px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText(team.name, cx, y0 + 16);
        ctx.font = `700 11px ${UIF}`; ctx.letterSpacing = "2px"; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillText(role, cx + 1, y0 + 33); ctx.letterSpacing = "0px";''','''        ctx.font = `900 17px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText(team.name, cx, y0 + 14);
        ctx.font = `700 10px ${UIF}`; ctx.letterSpacing = "2px"; ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillText(role, cx + 1, y0 + 29); ctx.letterSpacing = "0px";''')
R('''      blk(kickerTeam, "KICKER", 480 - 112, 1);
      blk(keeperTeam, "KEEPER", 480 + 112, -1);
      ctx.font = `900 15px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText("VS", 480, y + 44);''','''      blk(kickerTeam, "KICKER", 480 - 98, 1);
      blk(keeperTeam, "KEEPER", 480 + 98, -1);
      ctx.font = `900 13px ${UIF}`; ctx.fillStyle = "#fff"; ctx.fillText("VS", 480, y + 41);''')

# 결과 화면: 경기 중 점수판 숨기고 가운데 결과 카드로 묶기
R('''    function drawScoreboard() {
      const x = 22, y = 20, w = 268, rowH = 30, H = rowH * 2 + 4;''','''    function drawScoreboard() {
      if (gameState === "over") return;                         // 결과 카드에 다 있으니 중복 X
      const x = 22, y = 20, w = 268, rowH = 30, H = rowH * 2 + 4;''')
R('''      ctx.fillStyle = `rgba(5,8,25,${0.82 * ease(e * 2.5)})`;
      ctx.fillRect(0, 0, 960, 540);
      ctx.textAlign = "center";''','''      ctx.fillStyle = `rgba(5,8,25,${0.62 * ease(e * 2.5)})`;
      ctx.fillRect(0, 0, 960, 540);
      {                                                         // 결과 카드
        const a = ease(e * 3), cw = 480, ch = 400, cx = 480 - cw / 2, cy = 60 + (1 - a) * 16;
        ctx.save(); ctx.globalAlpha = a;
        ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
        rrPath(cx, cy, cw, ch, 8); ctx.fillStyle = "rgba(9,13,24,0.9)"; ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        rrPath(cx + 0.5, cy + 0.5, cw - 1, ch - 1, 8); ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = winnerId === "P1" ? P1.color : P2.color; ctx.fillRect(cx, cy, cw, 4);
        ctx.restore();
      }
      ctx.textAlign = "center";''')

# 타이틀: 이모지·버전 표시 정리
s=s.replace('BTN.gfx.label = `그래픽: ${use3D ? "3D ✨" : "2D 도트"}`','BTN.gfx.label = `그래픽: ${use3D ? "3D" : "2D"}`')
s=s.replace('ctx.fillText("v2.2", 14, 528);','')

# 라운드 카드: 슛 시계가 멈춘 동안엔 숫자를 흐리게
R('''      ctx.fillStyle = urgent ? (Math.floor(t * 4) % 2 ? "#ff5a4d" : "#ffffff") : "#ffffff";
      ctx.fillText(String(left), 480, y + 35);''','''      ctx.fillStyle = urgent ? (Math.floor(t * 4) % 2 ? "#ff5a4d" : "#ffffff") : clockRunning() ? "#ffffff" : "rgba(255,255,255,0.35)";
      ctx.fillText(String(left), 480, y + 35);''')
R('''        const a = ease(e * 3), cw = 480, ch = 400, cx = 480 - cw / 2, cy = 60 + (1 - a) * 16;''','''        const a = ease(e * 3), cw = 480, ch = 424, cx = 480 - cw / 2, cy = 52 + (1 - a) * 16;''')
R('''      ctx.font = `500 15px ${UIF}`;
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.fillText("키보드 하나로 친구와, 혹은 CPU와 승부차기", 480, 246);''','''      ctx.font = `500 15px ${UIF}`;
      { const sw = ctx.measureText("키보드 하나로 친구와, 혹은 CPU와 승부차기").width + 40;
        const bg2 = ctx.createLinearGradient(480 - sw / 2, 0, 480 + sw / 2, 0);
        bg2.addColorStop(0, "rgba(6,9,18,0)"); bg2.addColorStop(0.15, "rgba(6,9,18,0.78)"); bg2.addColorStop(0.85, "rgba(6,9,18,0.78)"); bg2.addColorStop(1, "rgba(6,9,18,0)");
        ctx.fillStyle = bg2; ctx.fillRect(480 - sw / 2, 230, sw, 24); }
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText("키보드 하나로 친구와, 혹은 CPU와 승부차기", 480, 247);''')
# ===== 3차 피드백 =====
R('''      ctx.translate(480, 150);                                    // 골대 위 관중석 쪽 → 공·키퍼·키커 안 가림''','''      ctx.translate(480, 120);                                    // 골대 위 관중석 쪽 (크로스바와 12px 이상 떨어지게)''')
R('''      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.18, col); g.addColorStop(0.82, col); g.addColorStop(1, "rgba(0,0,0,0)");''','''      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.22, col); g.addColorStop(0.78, col); g.addColorStop(1, "rgba(0,0,0,0)");''')
R('''      const y = 236;
      ctx.textBaseline = "middle"; ctx.textAlign = "center";''','''      const y = 112;                                            // 그물·선수 안 가리게 위쪽
      ctx.textBaseline = "middle"; ctx.textAlign = "center";''')
R('''      const w = Math.min(820, ctx.measureText(caster.text).width + 96);''','''      const w = Math.min(600, ctx.measureText(caster.text).width + 96);   // 좌하단 게이지와 안 겹치게''')
R('''        ctx.fillStyle = bg2; ctx.fillRect(480 - sw / 2, 230, sw, 24); }''','''        ctx.fillStyle = bg2; ctx.fillRect(480 - sw / 2 - 30, 229, sw + 60, 26); }''')
R('''bg2.addColorStop(0.15, "rgba(6,9,18,0.78)"); bg2.addColorStop(0.85, "rgba(6,9,18,0.78)");''','''bg2.addColorStop(0.15, "rgba(6,9,18,0.88)"); bg2.addColorStop(0.85, "rgba(6,9,18,0.88)");''')
