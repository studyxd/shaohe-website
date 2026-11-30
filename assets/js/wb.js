/* =========================================================================
   勺禾官网 · 交互脚本（WorkBuddy 风格：克制、极简）
   ========================================================================= */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  /* 1. 入场 */
  const reveal = () => {
    const els = $$("[data-reveal]");
    if (reduce.matches || !("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
      { rootMargin: "0px 0px -6% 0px", threshold: 0.1 }
    );
    els.forEach((e) => io.observe(e));
  };

  /* 2. 导航 */
  const nav = () => {
    const el = $(".nav");
    if (!el) return;
    let raf = null;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        el.classList.toggle("stuck", window.scrollY > 8);
        const top = $(".to-top");
        if (top) top.classList.toggle("on", window.scrollY > window.innerHeight * 0.8);
        raf = null;
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const top = $(".to-top");
    if (top) top.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" }));

    const burger = $(".nav__burger");
    const drawer = $(".nav__drawer");
    if (burger && drawer) {
      burger.addEventListener("click", () => {
        const open = drawer.classList.toggle("open");
        burger.classList.toggle("open", open);
        document.body.style.overflow = open ? "hidden" : "";
      });
      $$("a", drawer).forEach((a) => a.addEventListener("click", () => {
        drawer.classList.remove("open");
        burger.classList.remove("open");
        document.body.style.overflow = "";
      }));
    }
  };

  /* 3. 数字滚动 */
  const counters = () => {
    const els = $$("[data-count]");
    if (!els.length) return;
    if (reduce.matches) { els.forEach((e) => (e.textContent = e.dataset.count)); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target;
      const target = parseFloat(el.dataset.count);
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min((t - t0) / 1200, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target;
      };
      requestAnimationFrame(step);
    }), { threshold: 0.6 });
    els.forEach((e) => io.observe(e));
  };

  /* 4. 表单：由 FormSubmit 转发到收件邮箱，接口确认后才提示提交成功。 */
  const forms = () => {
    $$(".form").forEach((form) => {
      const button = form.querySelector("button[type=submit]");
      const status = form.querySelector(".form__ok");
      const originalText = button ? button.textContent : "提交";
      let sending = false;
      let submitted = false;
      const showStatus = (message, error = false) => {
        if (!status) return;
        status.textContent = message;
        status.style.display = "inline-flex";
        status.style.color = error ? "#b42318" : "";
        status.setAttribute("role", error ? "alert" : "status");
      };
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        if (sending || submitted) return;
        const required = $$("input[type=text], input[type=tel], textarea", form);
        let bad = null;
        required.forEach((input) => {
          const empty = !input.value.trim();
          input.style.borderColor = empty ? "#e56" : "";
          input.setAttribute("aria-invalid", String(empty));
          if (empty && !bad) bad = input;
        });
        if (bad) {
          showStatus("请填写完整后再提交。", true);
          bad.focus();
          return;
        }
        const names = { brand: "品牌名称", contact: "联系人或联系方式", stores: "在营门店数", phone: "联系电话", platform: "入驻外卖平台", type: "反馈类型", content: "反馈内容" };
        const payload = {};
        new FormData(form).forEach((value, key) => {
          const name = names[key] || key;
          payload[name] = payload[name] ? payload[name] + "、" + String(value).trim() : String(value).trim();
        });
        payload["来源页面"] = window.location.href;
        payload["页面标题"] = document.title;
        payload._subject = "勺禾官网｜" + (form.classList.contains("feedback-form") ? "建议反馈" : "试点咨询") + "｜" + (payload["品牌名称"] || "新留言");
        payload._template = "table";
        sending = true;
        form.setAttribute("aria-busy", "true");
        if (button) { button.disabled = true; button.textContent = "正在提交…"; }
        showStatus("正在发送，请稍候…");
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        try {
          const response = await fetch("https://formsubmit.co/ajax/songxuan16@126.com", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          const result = await response.json();
          if (!response.ok || !(result.success === true || result.success === "true")) throw new Error("Submission rejected");
          submitted = true;
          form.classList.add("sent");
          showStatus("信息已提交，请勿重复提交。");
          if (button) button.textContent = "已提交";
        } catch (error) {
          showStatus(error.name === "AbortError"
            ? "提交超时，暂无法确认是否送达。您填写的内容已保留，可稍后重试或致电 15810649136。"
            : "提交未成功，您填写的内容已保留。请稍后重试，或致电 15810649136。", true);
          if (button) { button.disabled = false; button.textContent = originalText; }
        } finally {
          clearTimeout(timeout);
          sending = false;
          form.removeAttribute("aria-busy");
        }
      });
      $$("input, textarea", form).forEach((input) =>
        input.addEventListener("input", () => {
          input.style.borderColor = "";
          input.removeAttribute("aria-invalid");
        }));
    });
  };

  /* 5. 锚点平滑 */
  const anchors = () => {
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.closest(".product-toc")) return;
      const id = a.getAttribute("href");
      if (!/^#[A-Za-z][\w-]*$/.test(id)) return;
      const el = document.getElementById(id.slice(1));
      if (!el) return;
      e.preventDefault();
      const offset = (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 64) + 16;
      const sectionOffset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - offset - sectionOffset, behavior: reduce.matches ? "auto" : "smooth" });
    });
  };

  const productToc = () => {
    const toc = $(".product-toc");
    if (!toc) return;
    const links = $(".product-toc__links", toc);
    const progress = $(".product-toc__progress", toc);
    const footer = $(".footer");
    const sections = $$("a", links).map((link) => ({
      link, section: document.getElementById(link.hash.slice(1))
    }));
    let current = sections[0];
    const compact = matchMedia("(max-width: 1099px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const tocBottom = toc.getBoundingClientRect().bottom;
      toc.toggleAttribute("data-near-footer",
        Boolean(footer && footer.getBoundingClientRect().top <= tocBottom + 12));
      const headerBottom = Math.max($(".nav").getBoundingClientRect().bottom,
        compact.matches ? tocBottom : 0);
      const threshold = headerBottom + Math.min(80, window.innerHeight * 0.12);
      const next = sections.findLast(({ section }) => section.getBoundingClientRect().top <= threshold) || sections[0];
      if (next !== current) {
        current?.link.removeAttribute("aria-current");
        next.link.setAttribute("aria-current", "location");
        current = next;
        if (links.scrollWidth > links.clientWidth) {
          const item = next.link.getBoundingClientRect();
          const row = links.getBoundingClientRect();
          if (item.left < row.left || item.right > row.right) {
            links.scrollLeft += item.left - row.left - (row.width - item.width) / 2;
          }
        }
      }
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      progress.value = distance > 0 ? Math.round(100 * window.scrollY / distance) : 0;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("load", schedule);
    if (footer && "ResizeObserver" in window) {
      new ResizeObserver(schedule).observe(document.body);
    }
    update();
  };

  const boot = () => { reveal(); nav(); counters(); forms(); anchors(); productToc(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
