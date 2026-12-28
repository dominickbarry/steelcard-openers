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

      // Attach the typed engraving note (optional convenience).
      var targetId = btn.getAttribute("data-engrave-target");
      var finalUrl = url;

      if (targetId) {
        var field = document.getElementById(targetId);
        if (field && field.value.trim()) {
          var ref = cleanReference(field.value);
          if (ref) {
            finalUrl += (url.indexOf("?") === -1 ? "?" : "&") +
                        "client_reference_id=" + encodeURIComponent(ref);
          }
        }
      }

      // Open Stripe checkout.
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
})();
