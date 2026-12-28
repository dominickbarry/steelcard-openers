/* =========================================================
   Untapped — script.js
   Vanilla JS. Handles: Buy Now (Stripe Payment Links),
   the Formspree quote form, and the footer year.
   ========================================================= */

(function () {
  "use strict";

  /* =========================================================
     ORDER EMAIL ADDRESS  ← CHANGE THIS to your real email.
     All "Order" buttons and the quote form open the customer's
     email app addressed here, pre-filled with their order.
     ========================================================= */
  var ORDER_EMAIL = "orders@steelcardopeners.com";

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* =========================================================
     ORDER BY EMAIL
     ---------------------------------------------------------
     Each pack's "Order" button builds a mailto: link addressed
     to ORDER_EMAIL, pre-filled with the pack name and whatever
     engraving text the customer typed. Their email app opens so
     they can review and send. No payment is taken here — you
     reply with payment details once you confirm the order.
     ========================================================= */

  var buyButtons = document.querySelectorAll(".btn-buy");

  buyButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var pack = btn.getAttribute("data-pack") || "Opener order";

      var engraveId = btn.getAttribute("data-engrave-target");
      var engraveEl = engraveId && document.getElementById(engraveId);
      var engraving = engraveEl && engraveEl.value.trim();

      // Did the customer add an artwork file? mailto can't attach it,
      // so we ask them to attach it to the email that opens.
      var uploadId = btn.getAttribute("data-upload-target");
      var fileInput = uploadId && document.getElementById(uploadId);
      var file = fileInput && fileInput.files && fileInput.files[0];

      var subject = "Order: " + pack;
      var lines = [
        "Hi — I'd like to order:",
        "",
        "Pack: " + pack,
        "Engraving text: " + (engraving || "(none provided)"),
        ""
      ];
      if (file) {
        lines.push("** I have artwork to engrave: \"" + file.name +
                   "\" — please remember to attach it to this email before sending. **");
        lines.push("");
      }
      lines.push("My name:");
      lines.push("Shipping address:");
      lines.push("Anything else:");

      var href = "mailto:" + ORDER_EMAIL +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(lines.join("\n"));

      if (file) {
        alert("Your email will open now. Please ATTACH your artwork file (" +
              file.name + ") to it before sending — email links can't attach it automatically.");
      }
      window.location.href = href;
    });
  });

  /* =========================================================
     QUOTE FORM — opens a pre-filled email (mailto)
     ---------------------------------------------------------
     No backend. On submit we gather the fields and open the
     customer's email app addressed to ORDER_EMAIL. If they
     attached artwork, we remind them to attach it to the email
     (email links can't carry the file automatically).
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

      var fileInput = document.getElementById("q-art-file");
      var file = fileInput && fileInput.files && fileInput.files[0];

      var lines = [
        "Custom / bulk quote request",
        "",
        "Name: " + name,
        "Email: " + email,
        "Quantity needed: " + (fieldVal("q-qty") || "(not specified)"),
        "Event / deadline: " + (fieldVal("q-date") || "(none)"),
        "",
        "Engraving details / notes:",
        fieldVal("q-notes") || "(none provided)",
        "",
        "Artwork link: " + (fieldVal("q-art") || "(none)")
      ];
      if (file) {
        lines.push("");
        lines.push("** Artwork file to engrave: \"" + file.name +
                   "\" — please remember to attach it to this email before sending. **");
      }

      var href = "mailto:" + ORDER_EMAIL +
        "?subject=" + encodeURIComponent("Custom / bulk quote request — " + name) +
        "&body=" + encodeURIComponent(lines.join("\n"));

      if (file) {
        setStatus("Opening your email… please attach your artwork file (" +
                  file.name + ") before sending.", "ok");
      } else {
        setStatus("Opening your email app to send your request…", "ok");
      }
      window.location.href = href;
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
