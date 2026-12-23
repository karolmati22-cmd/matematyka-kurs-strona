/* zadania.js — ożywia zadania na stronie lekcji.

   Lekcję pisze się zwykłym HTML-em. Ten skrypt znajduje każdy element z klasą "zadanie"
   i dodaje do niego przyciski, sprawdzanie odpowiedzi i licznik punktów.

   Typy zadań (atrybut data-typ):
     wybor   – lista <ol class="odpowiedzi">, poprawny punkt ma atrybut data-poprawna
     liczba  – jedno lub kilka pól <input class="pole" data-odp="12">
     pf      – lista <ul class="zdania">, każdy punkt ma data-odp="P" albo data-odp="F"
     otwarte – bez sprawdzania, tylko przycisk „Pokaż rozwiązanie” (nie liczy się do punktów)

   W zadaniu mogą też być: <div class="podpowiedz"> i <div class="rozwiazanie">.
   Oba są ukryte, dopóki uczeń nie kliknie odpowiedniego przycisku. */

(function () {
  "use strict";

  var LITERY = ["A", "B", "C", "D", "E", "F"];

  var IKONA_DOBRZE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
  var IKONA_ZLE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var zadania = Array.prototype.slice.call(document.querySelectorAll(".zadanie"));
  var punktowane = zadania.filter(function (z) { return z.dataset.typ !== "otwarte"; });
  var zdobyte = 0;
  var sprawdzone = 0;

  zadania.forEach(function (zadanie, indeks) { przygotuj(zadanie, indeks + 1); });
  odswiezWynik();

  var odNowa = document.getElementById("od-nowa");
  if (odNowa) {
    odNowa.addEventListener("click", function () {
      window.scrollTo(0, 0);
      window.location.reload();
    });
  }

  /* ---------- Przygotowanie jednego zadania ---------- */

  function przygotuj(zadanie, nr) {
    var typ = zadanie.dataset.typ;
    var podpowiedz = zadanie.querySelector(".podpowiedz");
    var rozwiazanie = zadanie.querySelector(".rozwiazanie");

    if (typ === "wybor") { zbudujWybor(zadanie, nr); }
    if (typ === "pf") { zbudujPF(zadanie, nr); }

    var stopka = document.createElement("div");
    stopka.className = "zadanie-stopka";

    var komunikat = document.createElement("div");
    komunikat.className = "komunikat";
    komunikat.setAttribute("role", "status");
    komunikat.setAttribute("aria-live", "polite");

    var sprawdz = nowyPrzycisk(typ === "otwarte" ? "Pokaż rozwiązanie" : "Sprawdź", false);
    stopka.appendChild(sprawdz);

    if (podpowiedz) {
      podpowiedz.hidden = true;
      var przyciskPodpowiedzi = nowyPrzycisk("Podpowiedź", true);
      przyciskPodpowiedzi.setAttribute("aria-expanded", "false");
      przyciskPodpowiedzi.addEventListener("click", function () {
        podpowiedz.hidden = !podpowiedz.hidden;
        przyciskPodpowiedzi.setAttribute("aria-expanded", String(!podpowiedz.hidden));
      });
      stopka.appendChild(przyciskPodpowiedzi);
    }

    if (rozwiazanie) { rozwiazanie.hidden = true; }

    // Kolejność w zadaniu: treść, podpowiedź, przyciski, komunikat, rozwiązanie.
    zadanie.insertBefore(stopka, rozwiazanie);
    zadanie.insertBefore(komunikat, rozwiazanie);

    sprawdz.addEventListener("click", function () {
      if (typ === "otwarte") {
        if (rozwiazanie) { rozwiazanie.hidden = false; }
        sprawdz.hidden = true;
        return;
      }

      var wynik = ocen(zadanie, typ);
      if (wynik === null) {
        pokazKomunikat(komunikat, "info", "", brakOdpowiedzi(typ));
        return;
      }

      zablokuj(zadanie);
      sprawdz.hidden = true;
      sprawdzone += 1;
      if (wynik) {
        zdobyte += 1;
        pokazKomunikat(komunikat, "dobrze", IKONA_DOBRZE, "Dobrze!");
      } else {
        pokazKomunikat(komunikat, "zle", IKONA_ZLE, "Niestety nie. Zobacz rozwiązanie poniżej.");
      }
      if (rozwiazanie) { rozwiazanie.hidden = false; }
      odswiezWynik();
    });
  }

  function nowyPrzycisk(tekst, drugorzedny) {
    var przycisk = document.createElement("button");
    przycisk.type = "button";
    przycisk.className = drugorzedny ? "przycisk drugi" : "przycisk";
    przycisk.textContent = tekst;
    return przycisk;
  }

  /* Zamienia listę <ol class="odpowiedzi"> na klikalne odpowiedzi A, B, C, D. */
  function zbudujWybor(zadanie, nr) {
    var lista = zadanie.querySelector(".odpowiedzi");
    var grupa = document.createElement("div");
    grupa.className = "opcje" + (lista.classList.contains("dwie-kolumny") ? " dwie-kolumny" : "");
    grupa.setAttribute("role", "radiogroup");
    grupa.setAttribute("aria-label", "Odpowiedzi do zadania " + nr);

    Array.prototype.forEach.call(lista.children, function (punkt, i) {
      var opcja = document.createElement("label");
      opcja.className = "opcja";
      opcja.dataset.poprawna = punkt.hasAttribute("data-poprawna") ? "tak" : "nie";

      var pole = document.createElement("input");
      pole.type = "radio";
      pole.name = "zadanie-" + nr;

      var litera = document.createElement("span");
      litera.className = "litera";
      litera.textContent = LITERY[i] + ".";

      var tresc = document.createElement("span");
      tresc.innerHTML = punkt.innerHTML;

      opcja.appendChild(pole);
      opcja.appendChild(litera);
      opcja.appendChild(tresc);
      grupa.appendChild(opcja);
    });

    lista.replaceWith(grupa);
  }

  /* Dodaje do każdego zdania parę przycisków P / F. */
  function zbudujPF(zadanie, nr) {
    var zdania = zadanie.querySelectorAll(".zdania li");
    Array.prototype.forEach.call(zdania, function (zdanie, i) {
      var para = document.createElement("span");
      para.className = "pf";
      para.setAttribute("role", "radiogroup");
      para.setAttribute("aria-label", "Zdanie " + (i + 1) + ": prawda czy fałsz");

      ["P", "F"].forEach(function (wartosc) {
        var etykieta = document.createElement("label");
        var pole = document.createElement("input");
        pole.type = "radio";
        pole.name = "zadanie-" + nr + "-zdanie-" + (i + 1);
        pole.value = wartosc;
        etykieta.appendChild(pole);
        etykieta.appendChild(document.createTextNode(wartosc === "P" ? "Prawda" : "Fałsz"));
        para.appendChild(etykieta);
      });

      zdanie.appendChild(para);
    });
  }

  /* ---------- Ocenianie ---------- */

  /* Zwraca true (dobrze), false (źle) albo null (uczeń jeszcze nie odpowiedział). */
  function ocen(zadanie, typ) {
    if (typ === "wybor") { return ocenWybor(zadanie); }
    if (typ === "liczba") { return ocenLiczby(zadanie); }
    if (typ === "pf") { return ocenPF(zadanie); }
    return null;
  }

  function ocenWybor(zadanie) {
    var zaznaczone = zadanie.querySelector(".opcja input:checked");
    if (!zaznaczone) { return null; }

    var wybrana = zaznaczone.closest(".opcja");
    var dobrze = wybrana.dataset.poprawna === "tak";
    wybrana.classList.add(dobrze ? "dobra" : "zla");
    // Zawsze pokazujemy, która odpowiedź była poprawna.
    zadanie.querySelector('.opcja[data-poprawna="tak"]').classList.add("dobra");
    return dobrze;
  }

  function ocenLiczby(zadanie) {
    var pola = Array.prototype.slice.call(zadanie.querySelectorAll(".pole"));
    var wpisane = pola.map(function (pole) { return naLiczbe(pole.value); });
    if (wpisane.some(function (liczba) { return isNaN(liczba); })) { return null; }

    var wszystkieDobrze = true;
    pola.forEach(function (pole, i) {
      var dobrze = Math.abs(wpisane[i] - Number(pole.dataset.odp)) < 1e-9;
      pole.classList.add(dobrze ? "dobra" : "zla");
      if (!dobrze) { wszystkieDobrze = false; }
    });
    return wszystkieDobrze;
  }

  function ocenPF(zadanie) {
    var zdania = Array.prototype.slice.call(zadanie.querySelectorAll(".zdania li"));
    var wybory = zdania.map(function (zdanie) { return zdanie.querySelector("input:checked"); });
    if (wybory.some(function (wybor) { return !wybor; })) { return null; }

    var wszystkieDobrze = true;
    zdania.forEach(function (zdanie, i) {
      var dobrze = wybory[i].value === zdanie.dataset.odp;
      zdanie.classList.add(dobrze ? "dobra" : "zla");
      if (!dobrze) { wszystkieDobrze = false; }
    });
    return wszystkieDobrze;
  }

  /* Zamienia wpisany tekst na liczbę. Przyjmuje przecinek i kropkę ("2,5" i "2.5"),
     spacje i oba rodzaje minusa. Gdy to nie jest liczba, zwraca NaN. */
  function naLiczbe(tekst) {
    var czysty = tekst.replace(/\s/g, "").replace(",", ".").replace(/−/g, "-");
    if (!/^-?\d+(\.\d+)?$/.test(czysty)) { return NaN; }
    return parseFloat(czysty);
  }

  function brakOdpowiedzi(typ) {
    if (typ === "liczba") { return "Wpisz liczbę w każde pole, np. 12 albo 2,5."; }
    if (typ === "pf") { return "Zaznacz Prawda albo Fałsz przy każdym zdaniu."; }
    return "Najpierw zaznacz jedną odpowiedź.";
  }

  function zablokuj(zadanie) {
    zadanie.classList.add("zablokowane");
    Array.prototype.forEach.call(zadanie.querySelectorAll("input"), function (pole) {
      pole.disabled = true;
    });
  }

  function pokazKomunikat(komunikat, rodzaj, ikona, tekst) {
    komunikat.innerHTML = '<p class="' + rodzaj + '">' + ikona + "<span></span></p>";
    komunikat.querySelector("span").textContent = tekst;
  }

  /* ---------- Licznik punktów na dole lekcji ---------- */

  function odswiezWynik() {
    var wynik = document.getElementById("wynik");
    if (!wynik) { return; }

    var wszystkie = punktowane.length;
    if (sprawdzone < wszystkie) {
      wynik.textContent =
        "Sprawdzone zadania: " + sprawdzone + " z " + wszystkie + ". Punkty: " + zdobyte + ".";
      return;
    }

    var ocena = "Warto wrócić do przykładów i spróbować jeszcze raz.";
    if (zdobyte === wszystkie) { ocena = "Komplet punktów — ten temat masz opanowany."; }
    else if (zdobyte >= wszystkie * 0.7) { ocena = "Dobry wynik. Przejrzyj zadania, w których był błąd."; }
    wynik.textContent = "Twój wynik: " + zdobyte + " z " + wszystkie + " punktów. " + ocena;
  }
})();
