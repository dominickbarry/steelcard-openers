/* =========================================================
   Untapped — script.js
   Vanilla JS. Handles: Buy Now (Stripe Payment Links),
   the Formspree quote form, and the footer year.
   ========================================================= */

(function () {
  "use strict";

  /* =========================================================
     FORMSPREE ENDPOINT  ← your form's URL.
     Orders and quote requests POST here silently; Formspree
     emails the details to the inbox set on your Formspree form.
     The customer never sees an email app — just a thank-you.
     ========================================================= */
  var FORMSPREE_URL = "https://formspree.io/f/xvkrlrba";

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* =========================================================
     PLACE ORDER — posts the order to Formspree (silent)
     ---------------------------------------------------------
     Each pack's button gathers the pack, engraving text, and
     any uploaded artwork, then POSTs to Formspree. The customer
     sees a thank-you; Formspree emails you the details. No
     payment is taken here — you reply to arrange payment.
     ========================================================= */

  function setOrderStatus(el, msg, type) {
    if (!el) return;
    el.textContent = msg;
    el.className = "order-status" + (type ? " " + type : "");
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var buyButtons = document.querySelectorAll(".btn-buy");

  buyButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var pack = btn.getAttribute("data-pack") || "Opener order";
      var engraveId = btn.getAttribute("data-engrave-target");
      var engraveEl = engraveId && document.getElementById(engraveId);
      var engraving = engraveEl ? engraveEl.value.trim() : "";

      var emailId = btn.getAttribute("data-email-target");
      var emailEl = emailId && document.getElementById(emailId);
      var email = emailEl ? emailEl.value.trim() : "";

      var phoneId = btn.getAttribute("data-phone-target");
      var phoneEl = phoneId && document.getElementById(phoneId);
      var phone = phoneEl ? phoneEl.value.trim() : "";

      var statusId = btn.getAttribute("data-status-target");
      var statusEl = statusId && document.getElementById(statusId);

      var uploadId = btn.getAttribute("data-upload-target");
      var fileInput = uploadId && document.getElementById(uploadId);
      var file = fileInput && fileInput.files && fileInput.files[0];

      // Require a valid email so we can confirm the order to the customer.
      if (!email || !EMAIL_RE.test(email)) {
        setOrderStatus(statusEl, "Please enter your email so we can confirm your order.", "err");
        if (emailEl) emailEl.focus();
        return;
      }

      var data = new FormData();
      data.append("_subject", "New order: " + pack);
      // "email" + "_replyto" let Formspree send the customer a confirmation
      // (turn on the autoresponse in your Formspree form settings).
      data.append("email", email);
      data.append("_replyto", email);
      data.append("phone", phone || "(not provided)");
      data.append("order_pack", pack);
      data.append("engraving_text", engraving || "(none provided)");
      if (file) data.append("artwork", file);

      btn.disabled = true;
      var busyLabel = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", busyLabel);
      btn.textContent = "Sending…";
      setOrderStatus(statusEl, "Placing your order…", null);

      fetch(FORMSPREE_URL, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) {
          btn.disabled = false;
          btn.textContent = btn.getAttribute("data-label");
          if (r.ok) {
            if (engraveEl) engraveEl.value = "";
            if (emailEl) emailEl.value = "";
            if (phoneEl) phoneEl.value = "";
            if (fileInput) fileInput.value = "";
            var up = fileInput && fileInput.closest("[data-uploader]");
            var list = up && up.querySelector(".uploader-list");
            if (list) list.innerHTML = "";
            setOrderStatus(statusEl,
              "✓ Order placed! A confirmation is on its way to " + email +
              ". We'll follow up to arrange payment.", "ok");
          } else {
            return r.json().then(function (json) {
              var msg = json && json.errors
                ? json.errors.map(function (e) { return e.message; }).join(", ")
                : "Something went wrong — please try again or use the quote form.";
              setOrderStatus(statusEl, msg, "err");
            });
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = btn.getAttribute("data-label");
          setOrderStatus(statusEl, "Network error — please try again.", "err");
        });
    });
  });

  /* =========================================================
     QUOTE FORM — posts to Formspree (silent, AJAX)
     ---------------------------------------------------------
     Gathers the fields (including any uploaded artwork) and
     POSTs them to Formspree. The customer sees a thank-you;
     Formspree emails you the request. No email app opens.
     ========================================================= */

  var form = document.getElementById("quoteForm");
  var statusEl = document.getElementById("formStatus");

  function setStatus(msg, type) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = "form-status" + (type ? " " + type : "");
  }

  function fieldVal(id) {
    var el = document.getElementById(id);
    return el && el.value ? el.value.trim() : "";
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var name = fieldVal("q-name");
      var email = fieldVal("q-email");
      if (!name || !email) {
        setStatus("Please add your name and email first.", "err");
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      setStatus("Sending…", null);

      // FormData from the form captures name, email, quantity, date,
      // notes, artwork_link, and the uploaded artwork file (name="artwork").
      var data = new FormData(form);
      data.append("_subject", "Custom / bulk quote request — " + name);

      fetch(FORMSPREE_URL, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (response) {
          if (response.ok) {
            form.reset();
            var list = form.querySelector(".uploader-list");
            if (list) list.innerHTML = "";
            setStatus("Thanks! Your request was sent — we'll be in touch soon.", "ok");
          } else {
            return response.json().then(function (json) {
              var msg = json && json.errors
                ? json.errors.map(function (er) { return er.message; }).join(", ")
                : "Something went wrong. Please try again.";
              setStatus(msg, "err");
            });
          }
        })
        .catch(function () {
          setStatus("Network error — please check your connection and try again.", "err");
        })
        .finally(function () {
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* =========================================================
     FADE-IN ON SCROLL (clean/minimal touch)
     ---------------------------------------------------------
     Any element with class "reveal" gently fades + rises into
     view as it scrolls on-screen. Respects reduced-motion and
     degrades gracefully if IntersectionObserver is unavailable.
     ========================================================= */

  var revealEls = document.querySelectorAll(".reveal");
  var prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!("IntersectionObserver" in window) || prefersReduced) {
    // No animation: just show everything.
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var observer = new IntersectionObserver(
      function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach(function (el) { observer.observe(el); });
  }

  /* =========================================================
     DRAG & DROP UPLOADER
     ---------------------------------------------------------
     Enhances any [data-uploader] block: drag/drop or click to
     pick a file, shows a preview + name + size, lets you remove
     it. The real <input type="file"> inside keeps the selection,
     so the quote form submits it to Formspree normally, and the
     Buy flow reads it from the same input.
     ========================================================= */

  var MAX_BYTES = 10 * 1024 * 1024; // 10 MB

  function humanSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function initUploader(wrap) {
    var input = wrap.querySelector(".uploader-input");
    var drop = wrap.querySelector(".uploader-drop");
    var list = wrap.querySelector(".uploader-list");
    if (!input || !drop || !list) return;

    function clearError() {
      var e = wrap.querySelector(".uploader-error");
      if (e) e.remove();
    }
    function showError(msg) {
      clearError();
      var p = document.createElement("p");
      p.className = "uploader-error";
      p.textContent = msg;
      list.parentNode.insertBefore(p, list.nextSibling);
    }

    function render() {
      list.innerHTML = "";
      clearError();
      var files = input.files ? Array.prototype.slice.call(input.files) : [];
      files.forEach(function (file) {
        var li = document.createElement("li");
        li.className = "uploader-file";

        var isImg = /^image\//.test(file.type) && !/svg/.test(file.type);
        if (isImg) {
          var img = document.createElement("img");
          img.className = "uploader-thumb";
          img.alt = "";
          var reader = new FileReader();
          reader.onload = function (e) { img.src = e.target.result; };
          reader.readAsDataURL(file);
          li.appendChild(img);
        } else {
          var box = document.createElement("span");
          box.className = "uploader-thumb is-doc";
          var ext = (file.name.split(".").pop() || "FILE").toUpperCase();
          box.textContent = ext.slice(0, 4);
          li.appendChild(box);
        }

        var meta = document.createElement("div");
        meta.className = "uploader-meta";
        var nm = document.createElement("div");
        nm.className = "uploader-name";
        nm.textContent = file.name;
        var sz = document.createElement("div");
        sz.className = "uploader-size";
        sz.textContent = humanSize(file.size);
        meta.appendChild(nm);
        meta.appendChild(sz);
        li.appendChild(meta);

        var rm = document.createElement("button");
        rm.type = "button";
        rm.className = "uploader-remove";
        rm.setAttribute("aria-label", "Remove " + file.name);
        rm.innerHTML = "&times;";
        rm.addEventListener("click", function () {
          input.value = "";
          render();
        });
        li.appendChild(rm);

        list.appendChild(li);
      });
    }

    function accept(fileList) {
      if (!fileList || !fileList.length) return;
      // Validate size (and count if single-file input).
      var tooBig = Array.prototype.filter.call(fileList, function (f) { return f.size > MAX_BYTES; });
      if (tooBig.length) {
        showError("That file is larger than 10 MB. Please upload a smaller file or send a link instead.");
        return;
      }
      // Assign dropped files to the input via DataTransfer so the form submits them.
      if (window.DataTransfer && input) {
        try {
          var dt = new DataTransfer();
          var limit = input.multiple ? fileList.length : 1;
          for (var i = 0; i < fileList.length && i < limit; i++) dt.items.add(fileList[i]);
          input.files = dt.files;
        } catch (err) {
          // Older browsers: can't programmatically set files from a drop.
          showError("Your browser blocked drag-and-drop here — click to browse instead.");
          return;
        }
      }
      render();
    }

    drop.addEventListener("click", function () { input.click(); });
    drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
    });
    input.addEventListener("change", function () { render(); });

    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); wrap.classList.add("is-dragover"); });
    });
    ["dragleave", "dragend", "drop"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) { e.preventDefault(); wrap.classList.remove("is-dragover"); });
    });
    drop.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files) accept(e.dataTransfer.files);
    });
  }

  document.querySelectorAll("[data-uploader]").forEach(initUploader);
})();
