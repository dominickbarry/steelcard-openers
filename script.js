/* =========================================================
   Untapped — script.js
   Vanilla JS. Handles: Buy Now (Stripe Payment Links),
   the Formspree quote form, and the footer year.
   ========================================================= */

(function () {
  "use strict";

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* =========================================================
     BUY NOW — Stripe Payment Links
     ---------------------------------------------------------
     Each "Buy Now" button carries:
       data-stripe-url      -> your Stripe Payment Link URL
       data-engrave-target  -> the id of its engraving textarea

     HOW IT WORKS:
     - Clicking a button opens your Stripe Payment Link.
     - The most reliable way to capture engraving text is to turn
       on a CUSTOM FIELD inside Stripe itself (see the comments in
       index.html). That way the text lives with the paid order.
     - As a convenience, if the shopper typed engraving text here,
       we also append it to the URL as ?client_reference_id=...
       so it shows up in your Stripe payment's metadata. (Stripe
       only accepts letters, numbers, and a few symbols here, so
       the text is lightly cleaned first.)
     ========================================================= */

  var PLACEHOLDER_MARK = "REPLACE_WITH_YOUR"; // detect un-edited links

  function cleanReference(text) {
    // Stripe's client_reference_id allows [A-Za-z0-9_-] and is max 200 chars.
    return text
      .trim()
      .replace(/\s+/g, "_")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .slice(0, 200);
  }

  function buildStripeUrl(btn) {
    var url = btn.getAttribute("data-stripe-url") || "";
    var targetId = btn.getAttribute("data-engrave-target");
    if (targetId) {
      var field = document.getElementById(targetId);
      if (field && field.value.trim()) {
        var ref = cleanReference(field.value);
        if (ref) {
          url += (url.indexOf("?") === -1 ? "?" : "&") +
                 "client_reference_id=" + encodeURIComponent(ref);
        }
      }
    }
    return url;
  }

  var orderArtworkForm = document.getElementById("orderArtworkForm");

  // Send a standard-order artwork file to Formspree before checkout.
  // Returns a promise that resolves whether or not the send succeeded
  // (we never block a paying customer because an upload hiccuped).
  function sendOrderArtwork(btn, file) {
    var action = orderArtworkForm ? orderArtworkForm.getAttribute("action") : "";
    if (!orderArtworkForm || !action || action.indexOf("YOUR_FORM_ID") !== -1) {
      // Not connected yet: tell the buyer plainly, continue to checkout.
      alert(
        "Heads up: file delivery isn't connected yet, so your artwork can't " +
        "be sent automatically.\n\nYou can still check out — we'll email you " +
        "to collect the artwork, or use the Custom & Bulk form which accepts files."
      );
      return Promise.resolve();
    }
    var data = new FormData();
    data.append("artwork", file);
    data.append("pack", btn.getAttribute("data-pack") || "Standard order");
    var engraveId = btn.getAttribute("data-engrave-target");
    var engraveEl = engraveId && document.getElementById(engraveId);
    data.append("engraving_details", engraveEl ? engraveEl.value : "");
    data.append("_subject", "Standard order artwork — " + (btn.getAttribute("data-pack") || ""));
    return fetch(action, { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) {
          alert("Your artwork could not be sent automatically, but you can still " +
                "check out — we'll follow up by email to collect it.");
        }
      })
      .catch(function () {
        alert("Your artwork could not be sent (network issue), but you can still " +
              "check out — we'll follow up by email to collect it.");
      });
  }

  var buyButtons = document.querySelectorAll(".btn-buy");

  buyButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var url = btn.getAttribute("data-stripe-url") || "";

      // Guard: remind the owner if a Payment Link hasn't been pasted in yet.
      if (!url || url.indexOf(PLACEHOLDER_MARK) !== -1) {
        alert(
          "This Buy Now button isn't connected yet.\n\n" +
          "Paste your Stripe Payment Link into the button's " +
          "data-stripe-url attribute in index.html."
        );
        return;
      }

      var finalUrl = buildStripeUrl(btn);

      // Is there an artwork file for this pack? If so, send it first.
      var uploadId = btn.getAttribute("data-upload-target");
      var fileInput = uploadId && document.getElementById(uploadId);
      var file = fileInput && fileInput.files && fileInput.files[0];

      if (file) {
        var orig = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Sending artwork…";
        sendOrderArtwork(btn, file).then(function () {
          btn.disabled = false;
          btn.textContent = orig;
          window.location.href = finalUrl;
        });
        return;
      }

      // No file: straight to checkout.
      window.location.href = finalUrl;
    });
  });

  /* =========================================================
     QUOTE FORM — Formspree (AJAX submit, no page reload)
     ---------------------------------------------------------
     Works as a pure static site. Make sure the form's "action"
     in index.html points at YOUR Formspree endpoint
     (https://formspree.io/f/your_id).
     ========================================================= */

  var form = document.getElementById("quoteForm");
  var statusEl = document.getElementById("formStatus");

  function setStatus(msg, type) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = "form-status" + (type ? " " + type : "");
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var action = form.getAttribute("action") || "";

      // Guard: remind the owner to set their Formspree endpoint.
      if (action.indexOf("YOUR_FORM_ID") !== -1) {
        setStatus(
          "Form not connected yet: paste your Formspree endpoint into the " +
          "form's action attribute in index.html.",
          "err"
        );
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      setStatus("Sending…", null);

      var data = new FormData(form);

      fetch(action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" }
      })
        .then(function (response) {
          if (response.ok) {
            form.reset();
            setStatus("Thanks! Your request was sent — we'll be in touch soon.", "ok");
          } else {
            return response.json().then(function (json) {
              var msg =
                json && json.errors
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
