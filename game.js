(() => {
  const canvas = document.getElementById("sky");
  const ctx = canvas.getContext("2d", { alpha: false });
  const altEl = document.getElementById("alt");
  const spdEl = document.getElementById("spd");
  const ringsEl = document.getElementById("rings");
  const hdgEl = document.getElementById("hdg");
  const toastEl = document.getElementById("toast");
  const overlay = document.getElementById("overlay");
  const crash = document.getElementById("crash");
  const crashTitle = document.getElementById("crashTitle");
  const crashDetail = document.getElementById("crashDetail");
  const stick = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const throttle = document.getElementById("throttle");
  const thrFill = document.getElementById("thrFill");
  const thrKnob = document.getElementById("thrKnob");
  const brake = document.getElementById("brake");

  const W = { w: 0, h: 0, dpr: 1 };
  const plane = {
    x: 0, y: 86, z: 40,
    yaw: 0, pitch: 0.04, roll: 0,
    speed: 28, throttle: 0.42,
    rings: 0, alive: false, started: false
  };
  const input = { ax: 0, ay: 0, brake: false };
  const rings = [];
  const islands = [];
  const clouds = [];
  let last = 0;
  let toastT = 0;

  function resize() {
    W.dpr = Math.min(devicePixelRatio || 1, 2);
    W.w = innerWidth;
    W.h = innerHeight;
    canvas.width = Math.floor(W.w * W.dpr);
    canvas.height = Math.floor(W.h * W.dpr);
    canvas.style.width = W.w + "px";
    canvas.style.height = W.h + "px";
    ctx.setTransform(W.dpr, 0, 0, W.dpr, 0, 0);
  }

  function seedWorld() {
    islands.length = 0;
    rings.length = 0;
    clouds.length = 0;
    for (let i = 0; i < 18; i++) {
      islands.push({
        x: (Math.random() - 0.5) * 2400,
        z: (Math.random() - 0.5) * 2400,
        r: 70 + Math.random() * 140,
        h: 18 + Math.random() * 42
      });
    }
    islands.push({ x: 0, z: 0, r: 160, h: 28 });
    for (let i = 0; i < 12; i++) {
      const a = i * 0.72;
      rings.push({
        x: Math.sin(a) * (280 + i * 70),
        y: 70 + (i % 4) * 18,
        z: Math.cos(a) * (280 + i * 70),
        hit: false
      });
    }
    for (let i = 0; i < 40; i++) {
      clouds.push({
        x: (Math.random() - 0.5) * 2800,
        y: 140 + Math.random() * 90,
        z: (Math.random() - 0.5) * 2800,
        s: 18 + Math.random() * 28
      });
    }
  }

  function resetFlight() {
    plane.x = 0;
    plane.y = 86;
    plane.z = 40;
    plane.yaw = 0;
    plane.pitch = 0.05;
    plane.roll = 0;
    plane.speed = 28;
    plane.throttle = 0.42;
    plane.rings = 0;
    plane.alive = true;
    rings.forEach((r) => { r.hit = false; });
    setThrottle(0.42);
    crash.classList.add("hidden");
    overlay.classList.add("hidden");
    showToast("CLEARED FOR TAKEOFF");
  }

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("show");
    toastT = 1.6;
  }

  function setThrottle(v) {
    plane.throttle = Math.max(0.08, Math.min(1, v));
    const pct = plane.throttle * 100;
    thrFill.style.height = pct + "%";
    thrKnob.style.bottom = `calc(${pct}% - 5px)`;
  }

  function bindPointer(el, onMove, onEnd) {
    const move = (e) => {
      const t = e.changedTouches ? e.changedTouches[0] : e;
      onMove(t.clientX, t.clientY, e);
    };
    const end = () => onEnd && onEnd();
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      move(e);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.buttons || e.pointerType === "touch") move(e);
    });
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  bindPointer(stick, (x, y) => {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (x - cx) / 58;
    let dy = (y - cy) / 58;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    input.ax = dx;
    input.ay = dy;
    knob.style.left = 43 + dx * 38 + "px";
    knob.style.top = 43 + dy * 38 + "px";
  }, () => {
    input.ax = 0;
    input.ay = 0;
    knob.style.left = "43px";
    knob.style.top = "43px";
  });

  bindPointer(throttle, (x, y) => {
    const r = throttle.getBoundingClientRect();
    setThrottle(1 - (y - r.top) / r.height);
  });

  brake.addEventListener("pointerdown", () => { input.brake = true; brake.classList.add("held"); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => {
    brake.addEventListener(ev, () => { input.brake = false; brake.classList.remove("held"); });
  });

  addEventListener("keydown", (e) => {
    if (e.code === "ArrowUp" || e.code === "KeyW") input.ay = -1;
    if (e.code === "ArrowDown" || e.code === "KeyS") input.ay = 1;
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.ax = -1;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.ax = 1;
    if (e.code === "Space") input.brake = true;
    if (e.code === "Equal") setThrottle(plane.throttle + 0.05);
    if (e.code === "Minus") setThrottle(plane.throttle - 0.05);
  });
  addEventListener("keyup", (e) => {
    if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(e.code)) input.ay = 0;
    if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) input.ax = 0;
    if (e.code === "Space") input.brake = false;
  });

  document.getElementById("startBtn").onclick = () => {
    plane.started = true;
    resetFlight();
  };
  document.getElementById("retryBtn").onclick = resetFlight;

  function terrainHeight(x, z) {
    const ridge = Math.sin(x * 0.008) * Math.cos(z * 0.007) * 16;
    let h = 8 + ridge;
    for (const isle of islands) {
      const d = Math.hypot(x - isle.x, z - isle.z);
      if (d < isle.r) {
        const t = 1 - d / isle.r;
        h = Math.max(h, isle.h * t * t * 1.6);
      }
    }
    return h;
  }

  function project(px, py, pz) {
    const dx = px - plane.x;
    const dy = py - plane.y;
    const dz = pz - plane.z;
    const cy = Math.cos(-plane.yaw), sy = Math.sin(-plane.yaw);
    let x = dx * cy - dz * sy;
    let z = dx * sy + dz * cy;
    const cp = Math.cos(-plane.pitch), sp = Math.sin(-plane.pitch);
    let y = dy * cp - z * sp;
    z = dy * sp + z * cp;
    const cr = Math.cos(-plane.roll), sr = Math.sin(-plane.roll);
    const rx = x * cr - y * sr;
    const ry = x * sr + y * cr;
    if (z < 4) return null;
    const f = 520 / z;
    return { x: W.w / 2 + rx * f, y: W.h * 0.46 - ry * f, z, s: f };
  }

  function die(title, detail) {
    plane.alive = false;
    crashTitle.textContent = title;
    crashDetail.textContent = detail;
    crash.classList.remove("hidden");
  }

  function step(dt) {
    if (!plane.alive) return;
    plane.roll += (input.ax * 0.9 - plane.roll) * Math.min(1, dt * 3.2);
    plane.pitch += (-input.ay * 0.55 - plane.pitch) * Math.min(1, dt * 2.4);
    plane.pitch = Math.max(-0.7, Math.min(0.62, plane.pitch));
    plane.yaw += plane.roll * dt * 1.35;

    const target = 12 + plane.throttle * 78;
    const drag = input.brake ? 38 : 16;
    plane.speed += (target - plane.speed) * Math.min(1, dt * 1.1);
    if (input.brake) plane.speed = Math.max(10, plane.speed - drag * dt);

    const climb = Math.sin(plane.pitch) * plane.speed;
    const forward = Math.cos(plane.pitch) * plane.speed;
    plane.x += Math.sin(plane.yaw) * forward * dt;
    plane.z += Math.cos(plane.yaw) * forward * dt;
    plane.y += climb * dt - 6 * dt;
    if (plane.throttle > 0.55 && plane.pitch > -0.05) plane.y += (plane.throttle - 0.5) * 18 * dt;

    const ground = terrainHeight(plane.x, plane.z);
    if (plane.y < ground + 6) {
      if (plane.speed > 22 || plane.pitch < -0.18) {
        die("TERRAIN IMPACT", `Lost at ${Math.round(plane.speed)} kt after ${plane.rings} rings.`);
        return;
      }
      plane.y = ground + 6;
      plane.pitch = Math.max(plane.pitch, 0.02);
    }
    if (plane.y > 260) plane.y = 260;

    for (const ring of rings) {
      if (ring.hit) continue;
      if (Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z) < 22) {
        ring.hit = true;
        plane.rings += 1;
        showToast(plane.rings === rings.length ? "COURSE COMPLETE" : "RING CLEARED");
      }
    }

    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) toastEl.classList.remove("show");
    }

    const deg = ((plane.yaw * 180 / Math.PI) % 360 + 360) % 360;
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    hdgEl.textContent = `${dirs[Math.round(deg / 45) % 8]} ${String(Math.round(deg)).padStart(3, "0")}`;
    altEl.textContent = String(Math.round(plane.y * 12)).padStart(4, "0");
    spdEl.textContent = String(Math.round(plane.speed * 4.2)).padStart(3, "0");
    ringsEl.textContent = String(plane.rings);
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, W.h);
    g.addColorStop(0, "#1a2433");
    g.addColorStop(0.45, "#4a5d72");
    g.addColorStop(0.72, "#c4a06a");
    g.addColorStop(1, "#6b5340");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W.w, W.h);
  }

  function drawHorizon() {
    const hy = W.h * 0.46 + plane.pitch * 220;
    ctx.save();
    ctx.translate(W.w / 2, hy);
    ctx.rotate(plane.roll);
    ctx.fillStyle = "#2d4a38";
    ctx.fillRect(-W.w * 2, 0, W.w * 4, W.h * 2);
    ctx.restore();
  }

  function drawMesh() {
    const stepN = 18;
    const span = 520;
    ctx.strokeStyle = "rgba(212,176,106,0.16)";
    ctx.lineWidth = 1;
    for (let i = -stepN; i <= stepN; i++) {
      const pts = [];
      for (let j = -stepN; j <= stepN; j++) {
        const wx = plane.x + i * (span / stepN);
        const wz = plane.z + j * (span / stepN);
        const p = project(wx, terrainHeight(wx, wz), wz);
        if (p) pts.push(p);
      }
      ctx.beginPath();
      let started = false;
      for (const p of pts) {
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }

  function drawIslands() {
    for (const isle of islands) {
      const p = project(isle.x, terrainHeight(isle.x, isle.z) + 2, isle.z);
      if (!p) continue;
      const r = Math.max(6, isle.r * p.s * 0.08);
      ctx.fillStyle = "rgba(46, 78, 52, 0.85)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawClouds() {
    ctx.fillStyle = "rgba(244,239,228,0.18)";
    for (const c of clouds) {
      const p = project(c.x, c.y, c.z);
      if (!p) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, c.s * p.s * 0.08, c.s * p.s * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRings() {
    for (const ring of rings) {
      const p = project(ring.x, ring.y, ring.z);
      if (!p) continue;
      ctx.strokeStyle = ring.hit ? "rgba(154,145,131,0.35)" : "#d4b06a";
      ctx.lineWidth = ring.hit ? 2 : 4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 18 * p.s * 0.12, 18 * p.s * 0.12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPlane() {
    const cx = W.w / 2;
    const cy = W.h * 0.62;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.roll * 0.85);
    ctx.fillStyle = "#d8c39a";
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(10, 16);
    ctx.lineTo(0, 10);
    ctx.lineTo(-10, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#b0893e";
    ctx.fillRect(-34, 2, 68, 5);
    ctx.fillRect(-8, 12, 16, 4);
    ctx.restore();
  }

  function frame(t) {
    const dt = Math.min(0.033, (t - last) / 1000 || 0.016);
    last = t;
    if (plane.started) step(dt);
    drawSky();
    drawHorizon();
    drawMesh();
    drawIslands();
    drawClouds();
    drawRings();
    drawPlane();
    requestAnimationFrame(frame);
  }

  addEventListener("resize", resize);
  resize();
  seedWorld();
  setThrottle(0.42);
  requestAnimationFrame(frame);
})();
