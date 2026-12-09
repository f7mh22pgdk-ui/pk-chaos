    // =====================================================================
    //  🎥 3D 엔진 (WebGL2, 외부 라이브러리 없이 직접 구현)
    // =====================================================================
    //  - 게임 로직(판정·밸런스·AI)은 그대로, "화면 그리기"만 3D로 바꿈
    //  - 3D가 안 되는 컴퓨터면 자동으로 예전 2D 도트 화면으로 돌아감
    //  - 단위: 미터. 골대 가운데 = (0,0,0), 골대 앞(키커 쪽)이 +Z, 위가 +Y
    const R3D = (() => {
      const cv = document.createElement("canvas");
      cv.width = 960; cv.height = 540;
      let gl = null;
      try { gl = cv.getContext("webgl2", { antialias: true, stencil: true, preserveDrawingBuffer: false, alpha: false, powerPreference: "high-performance" }); } catch (e) {}
      const api = { ok: !!gl, canvas: cv };
      if (!gl) return api;
      // 화면 해상도에 맞춰 3D 캔버스 크기 변경 (게임 좌표는 계속 960x540 기준)
      api.resize = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };

      // ---------- 행렬 수학 (column-major) ----------
      const M4 = {
        id() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
        mul(a, b) {
          const o = new Float32Array(16);
          for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
            o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
          }
          return o;
        },
        T(x, y, z) { const m = M4.id(); m[12] = x; m[13] = y; m[14] = z; return m; },
        S(x, y, z) { const m = M4.id(); m[0] = x; m[5] = y; m[10] = z; return m; },
        RX(a) { const m = M4.id(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
        RY(a) { const m = M4.id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
        RZ(a) { const m = M4.id(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
        persp(fov, asp, n, f) {
          const m = new Float32Array(16), t = 1 / Math.tan(fov / 2);
          m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
          return m;
        },
        look(e, c, u) {
          let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
          let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
          let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
          l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
          const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
          const m = M4.id();
          m[0] = xx; m[4] = xy; m[8] = xz; m[1] = yx; m[5] = yy; m[9] = yz; m[2] = zx; m[6] = zy; m[10] = zz;
          m[12] = -(xx * e[0] + xy * e[1] + xz * e[2]);
          m[13] = -(yx * e[0] + yy * e[1] + yz * e[2]);
          m[14] = -(zx * e[0] + zy * e[1] + zz * e[2]);
          return m;
        },
        // 법선용 3x3 (역행렬의 전치)
        nrm(m) {
          const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
          const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
          const det = a * A + b * B + c * C || 1;
          return new Float32Array([
            A / det, B / det, C / det,
            -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det,
            (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det,
          ]);
        },
      };
      api.M4 = M4;

      // ---------- 셰이더 ----------
      const VS = `#version 300 es
      in vec3 aPos; in vec3 aNor; in vec2 aUV;
      uniform mat4 uVP, uM; uniform mat3 uN; uniform vec2 uUVS;
      out vec3 vN; out vec3 vW; out vec2 vUV;
      void main(){ vec4 w = uM * vec4(aPos,1.0); vW = w.xyz; vN = uN * aNor; vUV = aUV * uUVS; gl_Position = uVP * w; }`;
      const FS = `#version 300 es
      precision highp float;
      in vec3 vN; in vec3 vW; in vec2 vUV;
      uniform vec3 uColor, uLight, uEye, uFogColor; uniform float uAlpha, uUseTex, uUnlit, uSpec; uniform vec2 uFog;
      uniform sampler2D uTex;
      out vec4 o;
      void main(){
        vec3 base = uColor; float a = uAlpha;
        if (uUseTex > 0.5) { vec4 t = texture(uTex, vUV); base *= t.rgb; a *= t.a; }
        vec3 col;
        if (uUnlit > 0.5) col = base;
        else {
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
          float d = max(dot(n, -uLight), 0.0);
          vec3 amb = mix(vec3(0.30,0.33,0.27), vec3(0.80,0.84,0.92), n.y*0.5+0.5) * 0.62;
          col = base * (amb + vec3(1.0,0.96,0.88) * d * 0.72);
          vec3 v = normalize(uEye - vW); vec3 h = normalize(v - uLight);
          col += vec3(pow(max(dot(n,h),0.0), 28.0) * uSpec);
          float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          col += base * rim * 0.12;
        }
        float f = clamp((length(uEye - vW) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
        o = vec4(mix(col, uFogColor, f * 0.75), a);
      }`;
      // 관중 (인스턴싱: 한 번에 수천 명)
      const VSC = `#version 300 es
      in vec3 aPos; in vec3 aNor; in float aPart; in vec3 iOff; in vec3 iCol; in float iPh;
      uniform mat4 uVP; uniform float uTime, uCheer, uOoh;
      out vec3 vC; out vec3 vN; out vec3 vW;
      void main(){
        vec3 p = aPos;
        float jump = uCheer * max(0.0, sin(uTime*9.0 + iPh*6.0)) * 0.22;
        float idle = sin(uTime*2.0 + iPh*6.0) * 0.015;
        if (aPart > 1.5) { p.y += uCheer * (0.38 + 0.08*sin(uTime*12.0+iPh*9.0)) + uOoh * 0.3 + max(0.0, sin(uTime*0.7+iPh*20.0)-0.93)*4.0; p.x *= 1.0 - uOoh*0.35; }
        p.y += jump + idle;
        vec3 w = p + iOff;
        vW = w;
        vC = aPart < 0.5 ? iCol : (aPart < 1.5 ? vec3(0.86,0.68,0.52) * (0.75 + fract(iPh*7.3)*0.35) : iCol);
        vN = aNor;
        gl_Position = uVP * vec4(w,1.0);
      }`;
      const FSC = `#version 300 es
      precision highp float;
      in vec3 vC; in vec3 vN; in vec3 vW; uniform vec3 uLight, uEye, uFogColor; uniform vec2 uFog; out vec4 o;
      void main(){
        vec3 n = normalize(vN);
        float d = max(dot(n,-uLight),0.0);
        vec3 col = vC * (0.55 + d*0.55);
        float f = clamp((length(uEye - vW) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
        o = vec4(mix(col, uFogColor, f*0.75), 1.0);
      }`;
      function prog(vs, fs) {
        const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
        const p = gl.createProgram();
        gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {};
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
        return { p, u, a: (nm) => gl.getAttribLocation(p, nm) };
      }
      // 스키닝 (한 덩어리 몸: 뼈가 움직이면 피부가 같이 늘어남 → 마디 없음)
      const VSS = `#version 300 es
      in vec3 aPos; in vec3 aNor; in float aSlot; in vec4 aBi; in vec4 aBw;
      uniform mat4 uVP, uPre; uniform mat4 uBones[13]; uniform vec3 uPal[8];
      out vec3 vN; out vec3 vW; out vec3 vCol; out vec3 vB; flat out float vSlot;
      void main(){
        mat4 S = uBones[int(aBi.x)] * aBw.x + uBones[int(aBi.y)] * aBw.y + uBones[int(aBi.z)] * aBw.z + uBones[int(aBi.w)] * aBw.w;
        vec4 w = uPre * (S * vec4(aPos, 1.0));
        vW = w.xyz; vN = normalize(mat3(S) * aNor);
        vCol = uPal[int(aSlot + 0.5)]; vB = aPos; vSlot = aSlot;
        gl_Position = uVP * w;
      }`;
      const FSS = FS.replace("in vec3 vN; in vec3 vW; in vec2 vUV;", "in vec3 vN; in vec3 vW; in vec3 vCol; in vec3 vB; flat in float vSlot; uniform float uStripe, uHem; uniform vec3 uStripeCol;")
                    .replace("vec3 base = uColor; float a = uAlpha;", "vec3 base = uUnlit > 0.5 ? uColor : vCol; float a = uAlpha;" +
                      // 상의 세로 줄무늬: 앞판 전체 + 등판 아랫단
                      " if (uUnlit < 0.5 && uStripe > 0.5 && vSlot > 6.5 && (vB.z > -0.03 || vB.y < uHem)) { float st = smoothstep(0.46, 0.5, fract(vB.x * 11.0 + 0.25)) * (1.0 - smoothstep(0.96, 1.0, fract(vB.x * 11.0 + 0.25))); base = mix(base, uStripeCol, st); }")
                    .replace("if (uUseTex > 0.5) { vec4 t = texture(uTex, vUV); base *= t.rgb; a *= t.a; }", "")
                    .replace("uniform sampler2D uTex;", "");
      // 사진 투사 스키닝: 정면/뒷면/측면 사진을 몸 방향에 따라 섞어서 입힘
      const VST = `#version 300 es
      in vec3 aPos; in vec3 aNor; in vec4 aBi; in vec4 aBw; in vec2 aUF; in vec2 aUB; in vec2 aUS;
      uniform mat4 uVP, uPre; uniform mat4 uBones[13];
      out vec3 vN; out vec3 vW; out vec2 vF; out vec2 vB2; out vec2 vS; out vec3 vBN;
      void main(){
        mat4 S = uBones[int(aBi.x)] * aBw.x + uBones[int(aBi.y)] * aBw.y + uBones[int(aBi.z)] * aBw.z + uBones[int(aBi.w)] * aBw.w;
        vec4 w = uPre * (S * vec4(aPos, 1.0));
        vW = w.xyz; vN = normalize(mat3(S) * aNor); vBN = aNor;
        vF = aUF; vB2 = aUB; vS = aUS;
        gl_Position = uVP * w;
      }`;
      const FST = `#version 300 es
      precision highp float;
      in vec3 vN; in vec3 vW; in vec2 vF; in vec2 vB2; in vec2 vS; in vec3 vBN;
      uniform vec3 uColor, uLight, uEye, uFogColor; uniform float uAlpha, uUnlit; uniform vec2 uFog;
      uniform sampler2D uTex;
      out vec4 o;
      void main(){
        if (uUnlit > 0.5) { o = vec4(uColor, uAlpha); return; }
        vec3 bn = normalize(vBN);
        bool noS = vS.x < 0.0;
        float wf = noS ? max(bn.z, 0.0) + 0.002 : pow(max(bn.z, 0.0), 2.0);
        float wb = noS ? max(-bn.z, 0.0) + 0.002 : pow(max(-bn.z, 0.0), 2.0);
        float ws = noS ? 0.0 : pow(abs(bn.x), 2.0);
        float sum = wf + wb + ws + 1e-4;
        vec3 base = (texture(uTex, vF).rgb * wf + texture(uTex, vB2).rgb * wb + (noS ? vec3(0.0) : texture(uTex, vS).rgb) * ws) / sum;
        base = pow(base, vec3(1.08));
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float d = max(dot(n, -uLight), 0.0);
        vec3 amb = mix(vec3(0.42,0.44,0.40), vec3(0.88,0.9,0.95), n.y*0.5+0.5) * 0.7;
        vec3 col = base * (amb + vec3(1.0,0.97,0.9) * d * 0.55);
        vec3 v = normalize(uEye - vW);
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        col += base * rim * 0.1;
        float f = clamp((length(uEye - vW) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
        o = vec4(mix(col, uFogColor, f * 0.75), uAlpha);
      }`;
      let P, PC, PS, PT;
      try { P = prog(VS, FS); PC = prog(VSC, FSC); PS = prog(VSS, FSS); PT = prog(VST, FST); } catch (e) { console.warn("3D 셰이더 실패 → 2D로", e); api.ok = false; return api; }

      // ---------- 메쉬 ----------
      function mesh(pos, nor, uv, idx, mode = gl.TRIANGLES, extra) {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const buf = (data, loc, size) => {
          if (loc < 0) return null;
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
          return b;
        };
        const prg = extra && extra.prog ? extra.prog : P;
        const pb = buf(pos, prg.a("aPos"), 3);
        buf(nor, prg.a("aNor"), 3);
        if (uv) buf(uv, prg.a("aUV"), 2);
        if (extra && extra.part) buf(extra.part, prg.a("aPart"), 1);
        let count = pos.length / 3;
        if (idx) {
          const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
          count = idx.length;
        }
        gl.bindVertexArray(null);
        return { vao, count, indexed: !!idx, mode, pb };
      }
      // 기본 도형 데이터
      function boxData(w, h, d) {
        const x = w / 2, y = h / 2, z = d / 2, P = [], N = [], U = [], I = [];
        const faces = [
          [[1, 0, 0], [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]]],
          [[-1, 0, 0], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]]],
          [[0, 1, 0], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]],
          [[0, -1, 0], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]],
          [[0, 0, 1], [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]],
          [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
        ];
        faces.forEach(([n, vs], f) => {
          vs.forEach((v) => { P.push(...v); N.push(...n); });
          U.push(0, 1, 1, 1, 1, 0, 0, 0);
          const o = f * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3);
        });
        return [P, N, U, I];
      }
      // 캡슐: 0에서 아래(-Y)로 len만큼. 끝은 반구
      function capsuleData(r, len, seg = 12, ring = 6) {
        const P = [], N = [], I = [];
        const rows = [];
        for (let i = 0; i <= ring; i++) rows.push([Math.PI / 2 * (1 - i / ring), 0]);      // 위 반구
        for (let i = 0; i <= ring; i++) rows.push([-Math.PI / 2 * (i / ring), -len]);      // 아래 반구
        rows.forEach(([lat, oy]) => {
          for (let j = 0; j <= seg; j++) {
            const lon = j / seg * Math.PI * 2;
            const nx = Math.cos(lat) * Math.cos(lon), ny = Math.sin(lat), nz = Math.cos(lat) * Math.sin(lon);
            P.push(nx * r, ny * r + oy, nz * r); N.push(nx, ny, nz);
          }
        });
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) {
          const a = i * (seg + 1) + j, b = a + seg + 1;
          I.push(a, a + 1, b, a + 1, b + 1, b);
        }
        return [P, N, null, I];
      }
      function sphereData(r, seg = 16, ring = 12) {
        const P = [], N = [], U = [], I = [];
        for (let i = 0; i <= ring; i++) {
          const lat = Math.PI / 2 - i / ring * Math.PI;
          for (let j = 0; j <= seg; j++) {
            const lon = j / seg * Math.PI * 2;
            const nx = Math.cos(lat) * Math.cos(lon), ny = Math.sin(lat), nz = Math.cos(lat) * Math.sin(lon);
            P.push(nx * r, ny * r, nz * r); N.push(nx, ny, nz); U.push(j / seg, i / ring);
          }
        }
        for (let i = 0; i < ring; i++) for (let j = 0; j < seg; j++) {
          const a = i * (seg + 1) + j, b = a + seg + 1;
          I.push(a, a + 1, b, a + 1, b + 1, b);
        }
        return [P, N, U, I];
      }
      function cylData(r, h, seg = 10) {   // Y축, 0~h
        const P = [], N = [], I = [];
        for (let j = 0; j <= seg; j++) {
          const a = j / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
          P.push(x * r, 0, z * r, x * r, h, z * r); N.push(x, 0, z, x, 0, z);
        }
        for (let j = 0; j < seg; j++) { const a = j * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
        return [P, N, null, I];
      }
      function quadData(w, h) {           // XY 평면, 앞(+Z)을 봄
        return [[-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
                [0, 1, 1, 1, 1, 0, 0, 0], [0, 1, 2, 0, 2, 3]];
      }
      const cache = {};
      const get = (key, fn) => cache[key] || (cache[key] = mesh(...fn()));
      api.box = (w, h, d) => get(`b${w},${h},${d}`, () => boxData(w, h, d));
      api.cap = (r, l) => get(`c${r},${l}`, () => capsuleData(r, l));
      api.sph = (r) => get(`s${r}`, () => sphereData(r));
      api.cyl = (r, h) => get(`y${r},${h}`, () => cylData(r, h));
      api.quad = (w, h) => get(`q${w},${h}`, () => quadData(w, h));

      // ---------- 텍스처 ----------
      api.tex = (canvas, repeat = false) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
        const ext = gl.getExtension("EXT_texture_filter_anisotropic");
        if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        return t;
      };
      api.updTex = (t, canvas) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.generateMipmap(gl.TEXTURE_2D);
      };

      // ---------- 그리기 ----------
      const LIGHT = (() => { const v = [-0.32, -0.72, 0.62]; const l = Math.hypot(...v); return v.map((x) => x / l); })();
      api.LIGHT = LIGHT;
      // 평면 그림자 행렬: 빛 방향으로 바닥(y=0.012)에 납작하게 눌러 그림
      const SHADOW = (() => { const m = M4.id(); m[4] = -LIGHT[0] / LIGHT[1]; m[5] = 0; m[6] = -LIGHT[2] / LIGHT[1]; m[13] = 0.012; return m; })();
      let VP = M4.id(), EYE = [0, 2, 15];
      const FOG = [30, 95], FOGC = [0.70, 0.74, 0.79];
      api.setCamera = (eye, target, fov = 0.72) => {
        EYE = eye;
        const V = M4.look(eye, target, [0, 1, 0]);
        VP = M4.mul(M4.persp(fov, 960 / 540, 0.1, 220), V);
        api.VP = VP;
      };
      let shadowPass = false;
      api.begin = () => {
        gl.viewport(0, 0, cv.width, cv.height);
        gl.clearColor(FOGC[0], FOGC[1], FOGC[2], 1);
        gl.clearStencil(0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(P.p);
        gl.uniformMatrix4fv(P.u.uVP, false, VP);
        gl.uniform3fv(P.u.uLight, LIGHT);
        gl.uniform3fv(P.u.uEye, EYE);
        gl.uniform3fv(P.u.uFogColor, FOGC);
        gl.uniform2fv(P.u.uFog, FOG);
        gl.uniform1i(P.u.uTex, 0);
      };
      const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
      const colCache = {};
      api.col = (h) => colCache[h] || (colCache[h] = hex(h));
      // 메쉬 하나 그리기 (opt: alpha, tex, unlit, spec, noCull)
      api.draw = (m, M, color, opt = {}) => {
        const MM = shadowPass ? M4.mul(SHADOW, M) : M;
        gl.uniformMatrix4fv(P.u.uM, false, MM);
        gl.uniformMatrix3fv(P.u.uN, false, M4.nrm(M));
        if (shadowPass) {
          gl.uniform3f(P.u.uColor, 0.05, 0.09, 0.04);
          gl.uniform1f(P.u.uAlpha, 0.38 * (opt.alpha ?? 1));
          gl.uniform1f(P.u.uUnlit, 1); gl.uniform1f(P.u.uUseTex, 0); gl.uniform1f(P.u.uSpec, 0);
        } else {
          gl.uniform3fv(P.u.uColor, typeof color === "string" ? api.col(color) : color);
          gl.uniform1f(P.u.uAlpha, opt.alpha ?? 1);
          gl.uniform1f(P.u.uUnlit, opt.unlit ? 1 : 0);
          gl.uniform1f(P.u.uSpec, opt.spec ?? 0.08);
          gl.uniform2fv(P.u.uUVS, opt.uv || [1, 1]);
          if (opt.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, opt.tex); gl.uniform1f(P.u.uUseTex, 1); }
          else gl.uniform1f(P.u.uUseTex, 0);
        }
        if (opt.noCull) gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(m.vao);
        if (m.indexed) gl.drawElements(m.mode, m.count, gl.UNSIGNED_SHORT, 0);
        else gl.drawArrays(m.mode, 0, m.count);
        if (opt.noCull) gl.enable(gl.CULL_FACE);
      };
      // 그림자 그리기 구간: 같은 곳에 두 번 겹쳐 진해지지 않게 스텐실 사용
      api.shadowBegin = () => {
        shadowPass = true;
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL, 0, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        gl.depthMask(false);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
      };
      api.shadowEnd = () => {
        shadowPass = false;
        gl.disable(gl.STENCIL_TEST);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
        gl.disable(gl.POLYGON_OFFSET_FILL);
      };
      api.inShadow = () => shadowPass;

      // 동적 선 (그물)
      api.lines = (maxSeg) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, maxSeg * 6 * 4, gl.DYNAMIC_DRAW);
        const loc = P.a("aPos"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
        const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(maxSeg * 6).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), gl.STATIC_DRAW);
        const nl = P.a("aNor"); gl.enableVertexAttribArray(nl); gl.vertexAttribPointer(nl, 3, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        return { vao, b, count: 0, indexed: false, mode: gl.LINES,
          set(arr) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr); this.count = arr.length / 3; } };
      };

      // ---------- 관중 (인스턴싱) ----------
      api.crowd = (people) => {
        // 사람 1명 모양: 몸통(0) + 머리(1) + 팔(2)
        const P_ = [], N_ = [], K_ = [];
        const add = ([p, n, , idx], ox, oy, oz, part) => {
          for (const i of idx) { P_.push(p[i * 3] + ox, p[i * 3 + 1] + oy, p[i * 3 + 2] + oz); N_.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); K_.push(part); }
        };
        add(boxData(0.42, 0.55, 0.26), 0, 0.5, 0, 0);
        add(sphereData(0.12, 8, 6), 0, 0.92, 0, 1);
        add(boxData(0.09, 0.4, 0.1), -0.25, 0.55, 0, 2);
        add(boxData(0.09, 0.4, 0.1), 0.25, 0.55, 0, 2);
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const attr = (data, name, size, div = 0) => {
          const loc = PC.a(name); if (loc < 0) return;
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
          if (div) gl.vertexAttribDivisor(loc, div);
        };
        attr(P_, "aPos", 3); attr(N_, "aNor", 3); attr(K_, "aPart", 1);
        attr(people.flatMap((q) => q.off), "iOff", 3, 1);
        attr(people.flatMap((q) => q.col), "iCol", 3, 1);
        attr(people.map((q) => q.ph), "iPh", 1, 1);
        gl.bindVertexArray(null);
        const verts = P_.length / 3, n = people.length;
        return (time, cheer, ooh) => {
          gl.useProgram(PC.p);
          gl.uniformMatrix4fv(PC.u.uVP, false, VP);
          gl.uniform3fv(PC.u.uLight, LIGHT); gl.uniform3fv(PC.u.uEye, EYE);
          gl.uniform3fv(PC.u.uFogColor, FOGC); gl.uniform2fv(PC.u.uFog, FOG);
          gl.uniform1f(PC.u.uTime, time); gl.uniform1f(PC.u.uCheer, cheer); gl.uniform1f(PC.u.uOoh, ooh);
          gl.bindVertexArray(vao);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, n);
          gl.useProgram(P.p);
        };
      };

      // ---------- 스킨 메쉬 ----------
      // data: {P, N, slot, bi, bw, I}
      api.skinMesh = (d) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const buf = (arr, name, size) => {
          const loc = PS.a(name); if (loc < 0) return;
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        };
        buf(d.P, "aPos", 3); buf(d.N, "aNor", 3); buf(d.slot, "aSlot", 1); buf(d.bi, "aBi", 4); buf(d.bw, "aBw", 4);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(d.I), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return { vao, count: d.I.length };
      };
      const ID = M4.id();
      api.drawSkin = (m, bones, pal, opt = {}) => {
        gl.useProgram(PS.p);
        gl.uniformMatrix4fv(PS.u.uVP, false, VP);
        gl.uniform3fv(PS.u.uLight, LIGHT); gl.uniform3fv(PS.u.uEye, EYE);
        gl.uniform3fv(PS.u.uFogColor, FOGC); gl.uniform2fv(PS.u.uFog, FOG);
        gl.uniformMatrix4fv(PS.u["uBones[0]"], false, bones);
        gl.uniform3fv(PS.u["uPal[0]"], pal);
        gl.uniformMatrix4fv(PS.u.uPre, false, shadowPass ? SHADOW : ID);
        if (shadowPass) { gl.uniform3f(PS.u.uColor, 0.05, 0.09, 0.04); gl.uniform1f(PS.u.uAlpha, 0.38 * (opt.alpha ?? 1)); gl.uniform1f(PS.u.uUnlit, 1); gl.uniform1f(PS.u.uSpec, 0); }
        else { gl.uniform1f(PS.u.uAlpha, opt.alpha ?? 1); gl.uniform1f(PS.u.uUnlit, 0); gl.uniform1f(PS.u.uSpec, opt.spec ?? 0.1); }
        gl.uniform1f(PS.u.uStripe, opt.stripe ? 1 : 0); gl.uniform1f(PS.u.uHem, opt.hem ?? 0);
        gl.uniform3fv(PS.u.uStripeCol, opt.stripe ? api.col(opt.stripe) : [1, 1, 1]);
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        gl.useProgram(P.p);
      };

      // ---------- 사진 투사 스킨 메쉬 ----------
      api.skinMeshT = (d) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const buf = (arr, name, size) => {
          const loc = PT.a(name); if (loc < 0) return;
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        };
        buf(d.P, "aPos", 3); buf(d.N, "aNor", 3); buf(d.bi, "aBi", 4); buf(d.bw, "aBw", 4);
        buf(d.uf, "aUF", 2); buf(d.ub, "aUB", 2); buf(d.us, "aUS", 2);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(d.I), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return { vao, count: d.I.length };
      };
      api.drawSkinT = (m, bones, tex, opt = {}) => {
        gl.useProgram(PT.p);
        gl.uniformMatrix4fv(PT.u.uVP, false, VP);
        gl.uniform3fv(PT.u.uLight, LIGHT); gl.uniform3fv(PT.u.uEye, EYE);
        gl.uniform3fv(PT.u.uFogColor, FOGC); gl.uniform2fv(PT.u.uFog, FOG);
        gl.uniformMatrix4fv(PT.u["uBones[0]"], false, bones);
        gl.uniformMatrix4fv(PT.u.uPre, false, shadowPass ? SHADOW : ID);
        gl.uniform1i(PT.u.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        if (shadowPass) { gl.uniform3f(PT.u.uColor, 0.05, 0.09, 0.04); gl.uniform1f(PT.u.uAlpha, 0.38 * (opt.alpha ?? 1)); gl.uniform1f(PT.u.uUnlit, 1); }
        else { gl.uniform1f(PT.u.uAlpha, opt.alpha ?? 1); gl.uniform1f(PT.u.uUnlit, 0); }
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
        gl.useProgram(P.p);
      };

      // ---------- 모션캡처 캐릭터 (Mixamo 스킨 메쉬) ----------
      const VSX = `#version 300 es
      in vec3 aPos; in vec3 aNor; in vec2 aUV; in vec4 aJ; in vec4 aW; in float aK;
      uniform mat4 uVP, uPre, uM; uniform mat4 uBones[22];
      out vec3 vN; out vec3 vW; out vec2 vUV; out vec3 vB; flat out float vK;
      void main(){
        mat4 S = uBones[int(aJ.x)] * aW.x + uBones[int(aJ.y)] * aW.y + uBones[int(aJ.z)] * aW.z + uBones[int(aJ.w)] * aW.w;
        vec3 p = aPos * 0.01;
        vec4 w = uPre * (uM * (S * vec4(p, 1.0)));
        vW = w.xyz; vN = normalize(mat3(uM) * (mat3(S) * aNor)); vUV = aUV / 16000.0; vB = p; vK = aK;
        gl_Position = uVP * w;
      }`;
      const FSX = `#version 300 es
      precision highp float;
      in vec3 vN; in vec3 vW; in vec2 vUV; in vec3 vB; flat in float vK;
      uniform vec3 uColor, uLight, uEye, uFogColor; uniform float uAlpha, uUnlit, uHair; uniform vec2 uFog;
      uniform sampler2D uTex;
      uniform vec3 uShirt, uStripe, uShorts, uSocks, uBoots, uGlove, uSkinT; uniform float uStripeOn, uLongSleeve, uGloves;
      out vec4 o;
      float lum(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
      void main(){
        if (uUnlit > 0.5) { o = vec4(uColor, uAlpha); return; }
        vec4 t = texture(uTex, vUV);
        if (uHair > 0.5 && t.a < 0.45) discard;
        vec3 base = t.rgb;
        float k = vK;
        float sh = clamp(lum(texture(uTex, vUV, 3.0).rgb), 0.0, 1.0);     // 흐린 밝기 = 옷 주름만 남김
        float ax = abs(vB.x), y = vB.y;                                     // 바인드(T포즈) 좌표, cm
        bool hand = ax > 67.0 && y > 120.0;
        bool arm = ax > 19.0 && y > 118.0 && !hand;
        if (k < 0.5) {                                                      // 맨살
          if (y < 47.0 && y > 9.0) base = uSocks * (0.55 + 0.6 * sh / 0.62);  // 정강이 → 스타킹
          else if (uGloves > 0.5 && hand) base = uGlove * (0.75 + 0.35 * sh / 0.6);
          else if (uLongSleeve > 0.5 && arm) base = uShirt * (0.6 + 0.55 * sh / 0.55);
          else if (arm || hand || y < 140.0) base = uSkinT * (0.72 + 0.4 * sh / 0.6);   // 문신 제거(손등 포함), 근육 음영은 메쉬가 줌
        } else if (k < 1.5) {                                               // 상의
          vec3 c = uShirt;
          if (uStripeOn > 0.5) { float st = smoothstep(0.42, 0.47, fract(vB.x / 9.0 + 0.25)) * (1.0 - smoothstep(0.92, 0.97, fract(vB.x / 9.0 + 0.25))); c = mix(c, uStripe, st); }
          base = c * (0.5 + 0.75 * sh / 0.3);
        } else if (k < 2.5) base = uShorts * (0.55 + 0.6 * sh / 0.55);   // 반바지
        else if (k < 3.5) base = uBoots * (0.45 + 0.7 * sh / 0.7);       // 축구화
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float d = max(dot(n, -uLight), 0.0);
        vec3 amb = mix(vec3(0.40,0.42,0.40), vec3(0.85,0.88,0.95), n.y*0.5+0.5) * 0.72;
        vec3 col = base * (amb + vec3(1.0,0.97,0.9) * d * 0.62);
        vec3 v = normalize(uEye - vW), h = normalize(v - uLight);
        col += vec3(pow(max(dot(n, h), 0.0), 24.0)) * (k > 0.5 && k < 2.5 ? 0.06 : 0.1);
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        col += base * rim * 0.18;
        float f = clamp((length(uEye - vW) - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
        o = vec4(mix(col, uFogColor, f * 0.75), uAlpha);
      }`;
      let PX_ = null;
      try { PX_ = prog(VSX, FSX); } catch (e) { console.warn("mocap shader", e); }
      api.mocapOk = !!PX_;
      const b64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
      api.b64 = b64;
      api.mocapMesh = (m) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const buf = (data, name, size, type, norm) => {
          const loc = PX_.a(name); if (loc < 0) return;
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
          gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b64(data)), gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
        };
        buf(m.P, "aPos", 3, gl.SHORT, false); buf(m.N, "aNor", 3, gl.BYTE, true); buf(m.U, "aUV", 2, gl.SHORT, false);
        buf(m.J, "aJ", 4, gl.UNSIGNED_BYTE, false); buf(m.W, "aW", 4, gl.UNSIGNED_BYTE, true); buf(m.K, "aK", 1, gl.UNSIGNED_BYTE, false);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b64(m.I)), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        return { vao, count: m.i, type: m.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
      };
      api.drawMocap = (m, bones, M, tex, kit, opt = {}) => {
        gl.useProgram(PX_.p);
        const U = PX_.u;
        gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniformMatrix4fv(U.uM, false, M);
        gl.uniform3fv(U.uLight, LIGHT); gl.uniform3fv(U.uEye, EYE);
        gl.uniform3fv(U.uFogColor, FOGC); gl.uniform2fv(U.uFog, FOG);
        gl.uniformMatrix4fv(U["uBones[0]"], false, bones);
        gl.uniformMatrix4fv(U.uPre, false, shadowPass ? SHADOW : ID);
        gl.uniform1i(U.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1f(U.uHair, opt.hair ? 1 : 0);
        for (const [u, v] of [["uShirt", kit.shirt], ["uStripe", kit.stripe || kit.shirt], ["uShorts", kit.shorts], ["uSocks", kit.socks], ["uBoots", kit.bootBody], ["uGlove", kit.gloves || "#ffffff"], ["uSkinT", kit.skinT || "#c48f6c"]])
          gl.uniform3fv(U[u], api.col(v));
        gl.uniform1f(U.uStripeOn, kit.stripe ? 1 : 0); gl.uniform1f(U.uLongSleeve, kit.longSleeve ? 1 : 0); gl.uniform1f(U.uGloves, kit.gloves ? 1 : 0);
        if (shadowPass) { gl.uniform3f(U.uColor, 0.05, 0.09, 0.04); gl.uniform1f(U.uAlpha, 0.38 * (opt.alpha ?? 1)); gl.uniform1f(U.uUnlit, 1); }
        else { gl.uniform1f(U.uAlpha, opt.alpha ?? 1); gl.uniform1f(U.uUnlit, 0); }
        gl.bindVertexArray(m.vao);
        gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
        gl.useProgram(P.p);
      };

      // 3D 점 → 화면(960x540) 좌표. 카메라 뒤면 null
      api.project = (x, y, z) => {
        const m = VP;
        const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
        const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
        const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (cw <= 0.01) return null;
        return [(cx / cw * 0.5 + 0.5) * 960, (1 - (cy / cw * 0.5 + 0.5)) * 540, cw];
      };
      api.gl = gl;
      return api;
    })();
