    // 3D 사용 여부 (WebGL2가 되면 기본 3D, 타이틀에서 2D로 바꿀 수 있음)
    let use3D = Scene3D.ok;

    // 3D 화면에서 머리 위 위치 (말풍선·이름표용). 2D면 null
    function anchor3D(who, up = 0) {
      if (!use3D || !Scene3D.anchors) return null;
      const [x, y, z] = Scene3D.anchors[who];
      const p = Scene3D.project(x, y + up, z);
      return p ? [p[0], p[1]] : null;
    }

    // 파티클을 3D 위치로 바꿔서 화면에 찍기
    function drawParticles3D() {
      for (const q of parts) {
        if (!q.alive) continue;
        const w = Scene3D.bufToWorld(q.x, q.y);
        const p = Scene3D.project(w[0], w[1], w[2]);
        if (!p) continue;
        const sz = Math.max(2, Math.min(7, 22 / p[2])) * q.size;
        ctx.globalAlpha = Math.min(1, q.life / q.max * 2);
        ctx.fillStyle = q.color;
        ctx.fillRect(p[0] - sz / 2, p[1] - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    // GPU 문제로 3D가 끊기면 2D 화면으로 자동 전환 (검은 화면 방지)
    if (Scene3D.ok) Scene3D.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); use3D = false; });
