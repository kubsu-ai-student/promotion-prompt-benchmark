const {gsap, ScrollTrigger, SplitText, Flip, MotionPathPlugin} = window;
const diagram = document.querySelector(".diagram");

if (gsap && ScrollTrigger && SplitText && Flip && MotionPathPlugin) {
  gsap.registerPlugin(ScrollTrigger, SplitText, Flip, MotionPathPlugin);
  const motion = gsap.matchMedia();
  const clamp = gsap.utils.clamp(-.5, .5);

  motion.add("(prefers-reduced-motion: no-preference)", () => {
    const intro = gsap.timeline({defaults: {ease: "power3.out"}});
    const split = SplitText.create(document.querySelector(".hero h1"), {type: "words", aria: "auto"});
    intro
      .from(split.words, {y: 17, autoAlpha: 0, duration: .58, stagger: .045})
      .from(".hero-description, .hero-actions", {y: 8, autoAlpha: 0, duration: .36, stagger: .055}, "<.16");
    intro.eventCallback("onComplete", () => split.revert());

    const graph = diagram.querySelector(".diagram-graph");
    const stage = diagram.querySelector(".diagram-stage");
    const flow = gsap.timeline({repeat: -1, paused: true});
    diagram.querySelectorAll(".signal").forEach((dot, index) => {
      const route = document.getElementById(dot.dataset.route);
      const start = index * 1.05;
      flow
        .set(dot, {opacity: 1}, start)
        .to(dot, {motionPath: {path: route}, duration: 1.55, ease: "none"}, start)
        .to(dot, {opacity: 0, duration: .23}, start + 1.32);
    });

    let scene;
    let visible = false;
    let disposed = false;
    let requested = false;
    let quickX;
    let quickY;
    let scroll = 0;

    function syncPlayback() {
      const active = visible && !document.hidden;
      flow.paused(!active);
      if (active) scene?.play();
      else scene?.pause();
    }

    async function prepareScene() {
      if (requested || disposed || !visible) return;
      if (navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2)) return;
      requested = true;
      try {
        const {mountCore} = await import("./core-scene.js");
        if (disposed) return;
        scene = mountCore(document.querySelector("#core-scene"), {
          onLoss: () => {
            scene?.destroy();
            scene = null;
            diagram.removeAttribute("data-renderer");
          }
        });
        if (!scene) return;
        diagram.dataset.renderer = "webgl";
        quickX = gsap.quickTo(scene.tilt, "x", {duration: .5, ease: "power3"});
        quickY = gsap.quickTo(scene.tilt, "y", {duration: .5, ease: "power3"});
        scene.tilt.scroll = scroll;
        syncPlayback();
      } catch {
        diagram.removeAttribute("data-renderer");
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
      if (visible) {
        if (window.requestIdleCallback) requestIdleCallback(prepareScene, {timeout: 550});
        else setTimeout(prepareScene, 100);
      }
    });
    observer.observe(diagram);

    const shift = gsap.quickSetter(graph, "y", "px");
    const linked = ScrollTrigger.create({
      trigger: diagram,
      start: "top top+=92",
      end: "bottom top",
      onUpdate: ({progress}) => {
        scroll = progress;
        shift(progress * 13);
        if (scene) scene.tilt.scroll = progress;
      }
    });

    function steer(event) {
      if (!scene || event.pointerType !== "mouse") return;
      const rect = stage.getBoundingClientRect();
      quickX(-clamp((event.clientY - rect.top) / rect.height - .5) * .34);
      quickY(clamp((event.clientX - rect.left) / rect.width - .5) * .54);
    }
    function center() {
      if (!scene) return;
      quickX(0);
      quickY(0);
    }
    stage.addEventListener("pointermove", steer);
    stage.addEventListener("pointerleave", center);
    document.addEventListener("visibilitychange", syncPlayback);

    return () => {
      disposed = true;
      intro.kill();
      split.revert();
      observer.disconnect();
      linked.kill();
      flow.kill();
      if (scene) gsap.killTweensOf(scene.tilt);
      scene?.destroy();
      shift(0);
      diagram.removeAttribute("data-renderer");
      stage.removeEventListener("pointermove", steer);
      stage.removeEventListener("pointerleave", center);
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  });
}
