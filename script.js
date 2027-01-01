"use strict";
// Keep navigation usable if the 3D module or WebGL cannot load.
async function startHeroScene() {
  const canvas = document.getElementById("hero-three");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!canvas || motion.matches) return;

  let renderer;
  try {
    // GitHub Pages serves this site as static files, so load the pinned browser
    // module directly instead of relying on a local node_modules/vendor path.
    const THREE = await import(
      "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js"
    );
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 30);
    camera.position.z = 8;
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    const count = window.innerWidth < 760 ? 100 : 240;
    const base = new Float32Array(count * 3);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const twinkleRate = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      base[j] = (Math.random() - 0.5) * 18;
      base[j + 1] = (Math.random() - 0.5) * 12;
      base[j + 2] = (Math.random() - 0.5) * 7;
      phase[i] = Math.random() * Math.PI * 2;
      twinkleRate[i] = 0.25 + Math.random() * 0.3;
    }
    positions.set(base);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffffff,
      vertexColors: true,
      size: 0.045,
      transparent: true,
      opacity: 0.58,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const particles = new THREE.Points(geometry, material);
    scene.add(particles);
    const orbit = new THREE.Group();
    const ringGeometry = new THREE.TorusGeometry(3.4, 0.008, 6, 120);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xe3af7c, transparent: true, opacity: 0.12, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.set(i * 0.7, i * 0.8, i * 0.4);
      orbit.add(ring);
    }
    orbit.position.set(5.2, -1.5, -3);
    scene.add(orbit);

    const cursor = { x: 0, y: 0, active: false };
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      cursor.x = (event.clientX / window.innerWidth) * 2 - 1;
      cursor.y = 1 - (event.clientY / window.innerHeight) * 2;
      cursor.active = true;
    }, { passive: true });
    document.addEventListener("pointerout", (event) => {
      if (!event.relatedTarget) cursor.active = false;
    });

    const resize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    };
    window.addEventListener("resize", resize, { passive: true });
    resize();

    let frame = 0;
    function animate(time) {
      frame = 0;
      if (document.hidden || motion.matches) return;
      const seconds = time * 0.001;
      const viewSlope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      orbit.rotation.y = seconds * 0.08;
      orbit.rotation.z = seconds * 0.035;
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        const depth = camera.position.z - base[j + 2];
        const halfHeight = depth * viewSlope;
        const dx = base[j] - cursor.x * halfHeight * camera.aspect;
        const dy = base[j + 1] - cursor.y * halfHeight;
        const distance = Math.hypot(dx, dy);
        const influence = cursor.active ? Math.max(0, 1 - distance / 1.7) : 0;
        const push = influence * influence * 0.16 / Math.max(distance, 0.1);
        positions[j] = base[j] + Math.sin(seconds * 0.32 + phase[i]) * 0.08 + dx * push;
        positions[j + 1] = base[j + 1] + Math.cos(seconds * 0.27 + phase[i]) * 0.08 + dy * push;
        // Each star brightens briefly at its own slow, random rhythm.
        const sparkle = Math.pow(Math.max(0, Math.sin(seconds * twinkleRate[i] + phase[i])), 16);
        const brightness = 0.55 + sparkle * 0.45;
        colors[j] = 0.78 * brightness;
        colors[j + 1] = 0.66 * brightness;
        colors[j + 2] = brightness;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    }
    const resume = () => {
      if (!document.hidden && !motion.matches && !frame)
        frame = requestAnimationFrame(animate);
    };
    document.addEventListener("visibilitychange", resume);
    motion.addEventListener("change", () => {
      if (motion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        canvas.classList.remove("ready");
      } else {
        canvas.classList.add("ready");
        resume();
      }
    });
    canvas.classList.add("ready");
    frame = requestAnimationFrame(animate);
  } catch (error) {
    renderer?.dispose();
    console.warn("Particle background unavailable", error);
  }
}
if ("requestIdleCallback" in window)
  requestIdleCallback(startHeroScene, { timeout: 1200 });
else setTimeout(startHeroScene, 150);

document.documentElement.classList.add("js-enabled");
const menuButton = document.querySelector(".hamburger");
const navigation = document.getElementById("primary-navigation");
const links = [...document.querySelectorAll(".nav-link")];
function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
  navigation.classList.remove("open");
}
menuButton.addEventListener("click", () => {
  const expanded = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(expanded));
  menuButton.setAttribute(
    "aria-label",
    expanded ? "Close navigation" : "Open navigation",
  );
  navigation.classList.toggle("open", expanded);
});
links.forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    menuButton.getAttribute("aria-expanded") === "true"
  ) {
    closeMenu();
    menuButton.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".nav-container")) closeMenu();
});
window.matchMedia("(min-width: 761px)").addEventListener("change", closeMenu);
document.getElementById("year").textContent = new Date().getFullYear();
const sections = [...document.querySelectorAll("main section[id]")];
let updatePending = false;
function updateNavigation() {
  const offset = document.getElementById("navbar").offsetHeight + 48;
  let current = sections[0].id;
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= offset) current = section.id;
  }
  if (
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 4
  )
    current = sections.at(-1).id;
  for (const link of links) {
    const active = link.hash === `#${current}`;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  updatePending = false;
}
window.addEventListener(
  "scroll",
  () => {
    if (!updatePending) {
      updatePending = true;
      requestAnimationFrame(updateNavigation);
    }
  },
  { passive: true },
);
window.addEventListener("resize", updateNavigation);
window.addEventListener("hashchange", updateNavigation);
updateNavigation();
if (
  "IntersectionObserver" in window &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08 },
  );
  document.documentElement.classList.add("motion-ready");
  document
    .querySelectorAll(".reveal")
    .forEach((element) => observer.observe(element));
}


function setupProjectCarousel(container) {
  const controls = document.querySelector(".project-controls");
  const previous = controls.querySelector(".project-prev");
  const next = controls.querySelector(".project-next");
  container.classList.add("is-carousel");
  controls.hidden = false;
  function updateControls() {
    previous.disabled = container.scrollLeft <= 1;
    next.disabled = container.scrollLeft + container.clientWidth >= container.scrollWidth - 1;
  }
  function move(direction) {
    const card = container.querySelector(".tool-card");
    if (!card) return;
    const gap = parseFloat(getComputedStyle(container).columnGap) || 0;
    container.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  container.addEventListener("scroll", updateControls, { passive: true });
  window.addEventListener("resize", updateControls, { passive: true });
  updateControls();
}

// Keep the public portfolio populated when hosted on static GitHub Pages.
const publishedProjects = [
  { title: "APTLY", summary: "An AI-powered mock interview coach.", language: "Python", url: "https://github.com/Navanee45/APTLY" },
  { title: "PacePilot", summary: "Smart deadline collision detection and task planning.", language: "Task planning", url: null },
  { title: "UPI Safety Coach", summary: "An interactive fraud awareness prototype.", language: "Prototype", url: null },
  { title: "Solar Backpack Charger", summary: "A portable solar charging concept.", language: "Concept", url: null },
  { title: "WorkloadIQ", summary: "A workload management platform with project tracking, employee availability, risk detection, and AI recommendations.", language: "TypeScript", url: "https://github.com/Navanee45/AI_Product" },
  { title: "CarbonX", summary: "A carbon credit verification platform combining document, geospatial, and satellite evidence.", language: "Python", url: "https://github.com/Navanee45/carbonx" },
  { title: "Hospital Management System", summary: "An Oracle Database application with a Node.js and Express API and an interactive query console.", language: "JavaScript", url: "https://github.com/Navanee45/plsql" },
];

async function loadProjects() {
  const container = document.getElementById("github-projects");
  let projects = publishedProjects;
  if (location.hostname !== "navanee45.github.io") {
    try {
      const response = await fetch("/api/projects");
      if (response.ok) projects = await response.json();
    } catch (error) {
      console.warn("Using published project list", error);
    }
  }
  container.querySelector(".projects-loading")?.remove();
  for (const [index, project] of projects.entries()) {
      const card = document.createElement("article");
      card.className = "tool-card";
      const number = document.createElement("span");
      number.className = "card-index";
      number.setAttribute("aria-hidden", "true");
      number.textContent = String(index + 1).padStart(2, "0");
      const eyebrow = document.createElement("span");
      eyebrow.className = "project-number";
      eyebrow.textContent = project.language.toUpperCase();
      const title = document.createElement("h3");
      title.textContent = project.title;
      const summary = document.createElement("p");
      summary.textContent = project.summary;
      card.append(number, eyebrow, title, summary);
      if (project.url) {
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = project.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `View ${project.title} on GitHub ↗`;
        card.append(link);
      } else {
        const label = document.createElement("span");
        label.className = "project-note";
        label.textContent = "Project overview";
        card.append(label);
      }
    container.append(card);
  }
  if (projects.length) setupProjectCarousel(container);
}
loadProjects();

const contactForm = document.getElementById("contact-form");
const contactAccessKey = "7bcd4415-333e-4dc2-9266-c86e51580694";
contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = contactForm.querySelector('button[type="submit"]');
  const status = document.getElementById("contact-status");
  button.disabled = true;
  status.textContent = "Sending…";
  try {
    const data = Object.fromEntries(new FormData(contactForm));
    if (location.hostname === "navanee45.github.io") {
      if (!contactAccessKey) throw new Error("Contact form is being connected. Please try again shortly.");
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: contactAccessKey,
          name: data.name,
          email: data.email,
          message: data.message,
          botcheck: Boolean(data.website),
        }),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true)
        throw new Error(result.message || "Message could not be sent. Please try again.");
      contactForm.reset();
      status.textContent = "Stay connected — message sent. Thanks for reaching out!";
      return;
    }
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "Could not send the message.");
    contactForm.reset();
    status.textContent = "Stay connected — message sent. Thanks for reaching out!";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
