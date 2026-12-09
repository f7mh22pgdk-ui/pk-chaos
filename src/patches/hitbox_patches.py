# ================= 키퍼 부위별 판정 (손끝·손·몸·다리) =================
a=s.index('    function keeperSaves() {'); b=s.index('    // ---------- 키퍼 그리기 ----------')
s=s[:a]+'''    // 키퍼 몸까지의 거리 d 와 그 자세의 도달 반경 R (px). R=0 이면 그 자세로는 못 닿음
    function keeperReachInfo() {
      const NO = { d: 999, R: 0, part: "none" };
      if (ball.chip && keeper.committedAt > 0 && keeper.committedAt < ball.t0) return NO;   // 칩슛 카운터
      const bonus = ball.pressured ? PRESSURE_REACH : 0;
      const dx = ball.to.x - keeper.x;
      const row = ball.to.row;
      const ax = Math.max(0, Math.abs(dx) - bonus);
      const e = now - keeper.stateT0;
      const stand = () => {
        if (ball.chip) return { d: ax, R: 16, part: ax < 8 ? "body" : "hand" };
        const R = [10, 20, 14][row];
        return { d: ax, R, part: row === 2 ? (ax < 7 ? "body" : "leg") : (ax < R * 0.45 ? "body" : "hand") };
      };
      switch (keeper.state) {
        case "dive": {
          const rel = Math.max(0, Math.abs(dx - keeper.diveDir * 4) - bonus);
          const de = e - DIVE_WINDUP;
          if (de < DIVE_TIME * 0.25) return stand();
          if (de > DIVE_TIME + DIVE_FALL) return row === 2 ? { d: rel, R: DIVE_REACH - 2, part: "body" } : NO;
          const rows = keeper.diveHigh ? [0, 1] : [1, 2];
          if (!rows.includes(row)) return NO;
          // 늦게 뛰면 팔이 덜 뻗어서 도달 범위가 줄어듦 → 손끝에 걸리는 장면이 자연스럽게 나옴
          const ext = Math.min(1, de / (DIVE_TIME + 0.22)), R = DIVE_REACH * (0.5 + 0.5 * ext);
          return { d: rel, R, part: rel > R * 0.55 ? "hand" : "body" };
        }
        case "slide": {
          if (e < SLIDE_TIME * 0.2) return stand();
          const rel = Math.max(0, Math.abs(dx - keeper.diveDir * 10) - bonus);
          const R = 38 * (0.6 + 0.4 * Math.min(1, e / SLIDE_TIME));
          return row === 2 ? { d: rel, R, part: rel > R * 0.63 ? "foot" : "leg" } : NO;
        }
        case "jump":
          if (e < JUMP_TIME * 0.85) return row !== 2 ? { d: ax, R: 18, part: "hand" } : NO;
          return row === 1 ? { d: ax, R: 20, part: "hand" } : NO;
        case "spread":
          if (ball.chip) return { d: ax, R: 30, part: "hand" };
          return { d: ax, R: [22, 30, 26][row], part: row === 2 ? "leg" : (ax < 10 ? "body" : "hand") };
        case "block":
          if (ball.chip) return { d: ax, R: 32, part: "body" };
          return row !== 0 ? { d: ax, R: 20, part: "body" } : NO;
        default:
          return stand();
      }
    }
    // 판정 구간 (도달 반경 R 대비 거리 비율 f = d / R)
    //   f ≤ 0.5  : 정면 → 약~중간 공은 잡기(catch), 센 공은 쳐내기
    //   f ≤ 0.78 : 확실히 닿음 → 쳐내기(parry) / 몸으로 막기
    //   f ≤ 1.06 : 손끝 → 파워별로 굴절 골(약 12% / 중 28% / 강 45%) 아니면 손끝 세이브
    //   그 밖    : 못 닿음
    const HB = { catchF: 0.5, solidF: 0.78, tipF: 1.15, catchPow: 0.65 };
    function keeperContact() {
      const { d, R, part } = keeperReachInfo();
      if (R <= 0) return { type: "none", part: "none" };
      const f = d / R, pw = ball.power ?? POWER.base;
      if (f <= HB.catchF && pw < HB.catchPow && (part === "body" || part === "hand") && ball.to.row !== 0 && keeper.state !== "slide") return { type: "catch", part };
      if (f <= HB.solidF) return { type: "parry", part };
      if (f <= HB.tipF && part !== "body") {
        let pIn = ball.chip ? 0.18 : pw < POWER.weak ? 0.16 : pw < POWER.strong ? 0.34 : 0.5;
        if (f > 1.0) pIn += (f - 1.0) * 1.5;                            // 끝자락일수록 더 잘 빠짐
        pIn = Math.min(0.65, pIn);                                     // 손에 닿았는데 거의 다 들어가는 일은 없게
        return Math.random() < pIn ? { type: "tipgoal", part } : { type: "tip", part };
      }
      if (f <= HB.tipF) return { type: "parry", part };               // 몸 가장자리는 그냥 막힘
      return { type: "none", part: "none" };
    }
    function keeperSaves() { const c = keeperContact(); ball.contact = c.type; ball.part = c.part; return c.type === "catch" || c.type === "parry" || c.type === "tip"; }

'''+s[b:]

R('''      let saved = !stunned && keeperSaves();''','''      ball.contact = "none"; ball.part = "none";
      let saved = !stunned && keeperSaves();''')

# 선방/골 멘트·팝업에 부위별 반영
R('''        if (cloneSave)                 { popup("P2", "분신이 막았다?!", 2); say("saveClone", 3); }''','''        if (ball.contact === "tip")    { popup("P2", "손끝!! 🧤", 2); say("saveTip", 3); }
        else if (ball.contact === "catch") { popup("P2", "꽉 잡았다", 2); say("saveCatch", 3); }
        else if (cloneSave)            { popup("P2", "분신이 막았다?!", 2); say("saveClone", 3); }''')
R('''        if (stunned)        say("goalStun", 3);''','''        if (ball.contact === "tipgoal") { say("goalTip", 3); popup("P2", "닿았는데…!!", 2); }
        else if (stunned)   say("goalStun", 3);''')
R('''      goalCurve: [''','''      goalTip:   ["손끝에 맞았어요! 그래도 들어갑니다!!", "닿았습니다! 닿았는데… 골!", "키퍼 손끝을 스치고 그물로!"],
      saveTip:   ["손끝으로 쳐냈습니다! 밀리미터 싸움!", "와 손톱 끝으로 걷어냅니다!", "닿았다! 막았다!"],
      saveCatch: ["깔끔하게 잡아냅니다", "그대로 품에 안았어요", "정면이었습니다, 키퍼가 웃네요"],
      goalCurve: [''')

# ---------- 3D: 잡기 / 쳐내기 / 손끝 굴절 연출 ----------
R('''            } else if (resultText === "SAVE!") {                    // 쳐내서 튕겨나감
              const dir = Math.sign(gx(ball.to.x) - gx(keeper.x)) || 1;
              x += dir * e * 3.2;
              z = e * 4.0;
              y = Math.max(0.11, toY + e * 2.6 - e * e * 7) ;''','''            } else if (resultText === "SAVE!") {
              const dir = Math.sign(gx(ball.to.x) - gx(keeper.x)) || 1;
              if (ball.contact === "catch") {                         // 잡음: 품에 안고 같이 떨어짐
                const k = Math.min(1, e / 0.12);
                x = gx(ball.to.x) + (G.x - gx(ball.to.x)) * k * 0.6; z = 0.35 * k;
                y = Math.max(0.25, toY - Math.max(0, e - 0.25) * 1.2);
              } else if (ball.contact === "tip") {                    // 손끝: 옆/위로 살짝 꺾여 골대 밖으로
                const high = toY > 1.6;
                x += dir * e * 2.2; z = -e * 1.2;
                y = Math.max(0.11, toY + (high ? e * 2.8 : e * 0.8) - e * e * 3);
                if (high) z = -e * 0.6;
              } else {                                                // 쳐냄: 앞쪽 옆으로 튕겨나감
                x += dir * e * 3.2;
                z = e * 4.0;
                y = Math.max(0.11, toY + e * 2.6 - e * e * 7);
              }''')
R('''            if (resultText === "GOAL!") {                           // 그물 뒤로 → 툭 떨어짐''','''            if (resultText === "GOAL!" && ball.contact === "tipgoal") x += (Math.sign(gx(ball.to.x)) || 1) * Math.min(0.25, e * 1.2);   // 손끝 맞고 살짝 꺾임
            if (resultText === "GOAL!") {                           // 그물 뒤로 → 툭 떨어짐''')

# 매 슛마다 접촉 정보 초기화 (실축 때 이전 값이 남지 않게)
R('''      ball.miss = false;
      // 🔋 파워''','''      ball.miss = false; ball.contact = "none"; ball.part = "none";
      // 🔋 파워''')
# 스팅어 아래 줄에 판정 종류 표시 (운빨이 아니라 판정이란 걸 보여줌)
R('''      const sub = goal ? `${kickerTeam.name}  득점` : save ? `${keeperTeam.name}  선방` : `${kickerTeam.name}  실축`;''','''      const how = { catch: "캐치", parry: ball.part === "body" ? "몸으로 막음" : ball.part === "foot" || ball.part === "leg" ? "발로 막음" : "펀칭", tip: "손끝 세이브", tipgoal: "손끝 맞고 굴절" }[ball.contact] || "";
      const why = !goal && !save ? (ball.tier === "max" ? "파워 과다" : ball.missKind === "over" ? "크로스바 위로" : ball.missKind === "wide" ? "골대 밖으로" : "") : "";
      const sub = (goal ? `${kickerTeam.name}  득점` : save ? `${keeperTeam.name}  선방` : `${kickerTeam.name}  실축`) + (how ? `  ·  ${how}` : why ? `  ·  ${why}` : "");''')
