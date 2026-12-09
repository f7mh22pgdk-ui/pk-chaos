p_in='/home/claude/index_v11_2d.html'; p_out='/home/claude/index.html'
s=open(p_in).read()
def R(old,new,cnt=1):
    global s
    if old not in s: raise SystemExit("MISSING: "+old[:70])
    s=s.replace(old,new,cnt)
eng=open('/tmp/r3d_engine.js').read(); scn=open('/tmp/r3d_scene.js').read()
import os
# (사진 방식 예비 선수 데이터 제거) if os.path.exists('/tmp/fit/players.json'): eng='    const PLAYER_PHOTOS = '+open('/tmp/fit/players.json').read()+';\n'+eng
if os.path.exists('/tmp/mx/model_bryce.json'): eng='    const MOCAP_MODEL = '+open('/tmp/mx/model_bryce.json').read()+';\n    const MOCAP_CLIPS = '+open('/tmp/mx/clips.json').read()+';\n'+eng
R('''    // =============================================
    //  🔁 메인 루프 (고정 타임스텝)''', eng+"\n"+scn+open('/tmp/glue3d.js').read()+'''
    // =============================================
    //  🔁 메인 루프 (고정 타임스텝)''')
a=s.index("      // 1) 작은 도화지에 장면 그리기")
b_=s.index("      if (timeScale < 1 && gameState === \"playing\") {")
old_block=s[a:b_]
new_block='''      if (use3D) {
        // 1) 3D 장면
        Scene3D.render(t);
        if (phase === "flight" && ball.crazy) trauma = Math.max(trauma, 0.45);
        const shake = trauma * trauma * 14;
        const sx = Math.round((Math.random() * 2 - 1) * shake), sy = Math.round((Math.random() * 2 - 1) * shake);
        ctx.fillStyle = "#0a0a14";
        ctx.fillRect(0, 0, 960, 540);
        ctx.drawImage(Scene3D.canvas, sx, sy, 960, 540);
        drawParticles3D();
      } else {
'''+"\n".join("  "+ln if ln.strip() else ln for ln in old_block.rstrip("\n").split("\n"))+'''
      }
'''
s=s[:a]+new_block+s[b_:]
R('''      tag(`${kickerTeam.name} · ${kicker.foot}`, Math.round(kicker.x) * SCALE, (kicker.y - kOff(76)) * SCALE, kickerTeam.color);''','''      const ak = anchor3D("kicker", 0.1), ag = anchor3D("keeper", 0.1);
      const kx = ak ? ak[0] : Math.round(kicker.x) * SCALE, ky = ak ? ak[1] : (kicker.y - kOff(76)) * SCALE;
      tag(`${kickerTeam.name} · ${kicker.foot}`, kx, ky, kickerTeam.color);''')
R('''        const fx = Math.round(kicker.x) * SCALE, fy = (kicker.y - kOff(88)) * SCALE;''','''        const fx = kx, fy = ky - 36;''')
R('''      tag(keeperTeam.name, Math.round(keeper.x) * SCALE, 47 * SCALE, keeperTeam.color);''','''      tag(keeperTeam.name, ag ? ag[0] : Math.round(keeper.x) * SCALE, ag ? ag[1] : 47 * SCALE, keeperTeam.color);''')
R('''      const spots = {
        P1: [Math.round(kicker.x) * SCALE, (kicker.y - kOff(92)) * SCALE],
        P2: [Math.round(keeper.x) * SCALE, 36 * SCALE],
      };''','''      const ak = anchor3D("kicker", 0.32), ag = anchor3D("keeper", 0.38);
      const spots = {
        P1: ak || [Math.round(kicker.x) * SCALE, (kicker.y - kOff(92)) * SCALE],
        P2: ag || [Math.round(keeper.x) * SCALE, 36 * SCALE],
      };''')
R('''    function drawBoardText() {
''','''    function drawBoardText() {
      if (use3D) return;                                     // 3D에선 광고판 화면에 직접 나옴
''')
import os
extra='/tmp/extra_patches.py'
if os.path.exists(extra): exec(open(extra).read())
if os.path.exists('/tmp/design_patches.py'): exec(open('/tmp/design_patches.py').read())
if os.path.exists('/tmp/hitbox_patches.py'): exec(open('/tmp/hitbox_patches.py').read())
if os.path.exists('/tmp/physics_patches.py'): exec(open('/tmp/physics_patches.py').read())
if os.path.exists('/tmp/perf_patches.py'): exec(open('/tmp/perf_patches.py').read())
open(p_out,'w').write(s)
print("integrated")
