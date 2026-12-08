/* Painel de resultados (v2). Lê dados.json (ou dados-local.js quando aberto pelo file:// no Mac). */
(function () {
  "use strict";
  var D, periodo = "7d", aba = "geral";
  var $ = function (id) { return document.getElementById(id); };

  // ---------- formatação
  var brl = function (v) { return "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var brlCurto = function (v) { return v >= 1000 ? "R$ " + (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : "R$ " + Math.round(v).toLocaleString("pt-BR"); };
  var int = function (v) { return Number(v || 0).toLocaleString("pt-BR"); };
  var pct = function (v) { return (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };
  var dataBR = function (iso) { var p = iso.split("-"); return p[2] + "/" + p[1]; };
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  var isoDe = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var dataDe = function (iso) { var p = iso.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var somaDias = function (iso, n) { var d = dataDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var tag = function (ex) { return ex ? '<em class="tag tag-ex">exemplo</em>' : ""; };

  // ---------- carregar
  function carregar() {
    fetch("dados.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(iniciar)
      .catch(function () {               // aberto pelo file:// no Mac
        var s = document.createElement("script");
        s.src = "dados-local.js";
        s.onload = function () { iniciar(window.PAINEL); };
        s.onerror = function () { $("atualizado").textContent = "Não consegui carregar os dados."; };
        document.head.appendChild(s);
      });
  }

  function iniciar(dados) {
    D = dados;
    D.exemplo = D.gasto_fonte === "exemplo";
    // "Ontem" = último dia fechado antes da atualização
    D.ref = somaDias(D.atualizado_em.slice(0, 10), -1);
    var at = D.atualizado_em;
    $("atualizado").textContent = "Atualizado em " + dataBR(at.slice(0, 10)) + " às " + at.slice(11, 16);
    if (D.entradas_com_erro) {
      $("atualizado").textContent += " · contagem do canal com atraso";
      $("atualizado").classList.add("erro");
    }
    $("faixa-exemplo").hidden = !D.exemplo;

    document.querySelectorAll(".periodos button").forEach(function (b) {
      b.addEventListener("click", function () { periodo = b.dataset.p; marcar(".periodos button", b); desenharPeriodo(); });
    });
    document.querySelectorAll(".abas button").forEach(function (b) {
      b.addEventListener("click", function () { trocarAba(b.dataset.a); });
    });
    desenharPeriodo();
    var t; window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(desenharPeriodo, 150); });
    desenharDinheiro();
    desenharDetalhes();
  }

  function marcar(sel, ativo) {
    document.querySelectorAll(sel).forEach(function (x) { x.setAttribute("aria-selected", x === ativo ? "true" : "false"); });
  }

  // ---------- períodos
  function faixa(p) {
    var fim = D.ref;
    if (p === "ontem") return { ini: fim, fim: fim };
    if (p === "7d") return { ini: somaDias(fim, -6), fim: fim };
    return { ini: fim.slice(0, 8) + "01", fim: fim };
  }
  function diasEntre(ini, fim) {
    var out = [], d = ini;
    while (d <= fim) { out.push(d); d = somaDias(d, 1); }
    return out;
  }
  function diaDe(iso) { return D.dias.find(function (x) { return x.data === iso; }); }
  // quantas pessoas entraram no dia: no modo exemplo usa o número de exemplo; no real, só a contagem do canal
  function entradasDia(x) {
    if (!x) return null;
    if (D.exemplo) return x.cliques_botao;
    return x.entradas;
  }

  function desenharPeriodo() {
    var f = faixa(periodo), lista = diasEntre(f.ini, f.fim);
    var txt;
    if (periodo === "ontem") { var d = dataDe(f.fim); txt = "Ontem, " + SEM[d.getDay()] + " " + dataBR(f.fim); }
    else if (periodo === "7d") txt = "Últimos 7 dias: de " + dataBR(f.ini) + " a " + dataBR(f.fim);
    else txt = "Mês de " + MESES[dataDe(f.fim).getMonth()] + ", até " + dataBR(f.fim);
    $("periodo-txt").textContent = txt;

    var gasto = 0, temGasto = false, entr = 0, temEntr = false, gastoComEntr = 0;
    lista.forEach(function (iso) {
      var x = diaDe(iso);
      if (x && x.gasto != null) { gasto += x.gasto; temGasto = true; }
      var e = entradasDia(x);
      if (e != null) { entr += e; temEntr = true; gastoComEntr += (x.gasto || 0); }
    });

    $("n-gasto").innerHTML = temGasto ? brl(gasto) : "—";
    $("tag-gasto").innerHTML = tag(D.exemplo);
    $("n-entradas").innerHTML = temEntr ? int(entr) : "—";
    $("tag-entradas").innerHTML = tag(D.exemplo);

    if (temEntr && entr > 0 && gastoComEntr > 0) {
      $("n-custo").innerHTML = brl(gastoComEntr / entr);
      $("conta-custo").innerHTML = brl(gastoComEntr) + " ÷ " + int(entr) + " pessoas " + tag(D.exemplo);
    } else {
      $("n-custo").innerHTML = "—";
      $("conta-custo").innerHTML = temEntr ? "ninguém entrou neste período" : "ainda sem contagem de entradas";
    }
    if (!D.exemplo && temEntr && gastoComEntr < gasto) {
      $("conta-custo").innerHTML += "<br>conta só os dias com contagem (desde " + dataBR(D.entradas_inicio) + ")";
    }
    if (!D.exemplo && !temEntr) {
      $("n-entradas").innerHTML = "—";
      $("tag-entradas").innerHTML = "<br>a contagem começa em " + dataBR(D.entradas_inicio);
    }

    // No modo exemplo, mostra à parte a contagem REAL do canal (nunca misturada)
    var nota = $("nota-real");
    if (D.exemplo) {
      var reais = D.dias.filter(function (x) { return x.entradas != null && x.data <= D.ref; });
      nota.hidden = false;
      if (reais.length) {
        var e = reais.reduce(function (s, x) { return s + x.entradas; }, 0);
        var sa = reais.reduce(function (s, x) { return s + (x.saidas || 0); }, 0);
        nota.innerHTML = '<em class="tag tag-real">real</em> Contagem do canal desde ' + dataBR(D.entradas_inicio) +
          ": <b>" + int(e) + " entraram</b> e " + int(sa) + " saíram.";
      } else {
        nota.innerHTML = '<em class="tag tag-real">real</em> A contagem real de quem entra no canal começa em ' +
          dataBR(D.entradas_inicio) + ". Aparece aqui no dia seguinte.";
      }
    }
    desenharGraficos(lista, f);
  }

  // ---------- gráficos (SVG simples, sem biblioteca)
  function desenharGraficos(lista, f) {
    // "Ontem" sozinho não dá gráfico: mostra os 7 dias até ontem, com ontem destacado
    var dias = periodo === "ontem" ? diasEntre(somaDias(f.fim, -6), f.fim) : lista;
    $("sub-dia").innerHTML = (periodo === "ontem" ? "Últimos 7 dias (ontem em destaque)" : "Cada barra é um dia") + " " + tag(D.exemplo);
    var dest = periodo === "ontem" ? f.fim : null;
    $("g-gasto").innerHTML = barras(dias, function (x) { return x && x.gasto != null ? x.gasto : null; }, "barra-gasto", brlCurto, dest, $("g-gasto").clientWidth);
    $("g-entradas").innerHTML = barras(dias, entradasDia, "barra-entr", int, dest, $("g-entradas").clientWidth);
  }

  function barras(dias, valorDe, classe, fmt, destaque, largura) {
    var vals = dias.map(function (iso) { return valorDe(diaDe(iso)); });
    if (!vals.some(function (v) { return v != null; })) return '<p class="vazio">Ainda sem números para estes dias.</p>';
    var n = dias.length, W = Math.max(260, Math.round(largura || 320)), H = 170, topo = 22, base = 22, alt = H - topo - base;
    var max = Math.max.apply(null, vals.map(function (v) { return v || 0; })) || 1;
    var passo = W / n, larg = Math.max(4, Math.min(56, passo * 0.62));
    var cabe = Math.floor(W / 40);   // quantos rótulos cabem sem encavalar
    var mostraValor = n <= cabe, cadaRot = n <= cabe ? 1 : Math.ceil(n / cabe);
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfico por dia">';
    s += '<line class="base" x1="0" x2="' + W + '" y1="' + (topo + alt) + '" y2="' + (topo + alt) + '"/>';
    dias.forEach(function (iso, i) {
      var v = vals[i], cx = passo * i + passo / 2, x = cx - larg / 2;
      if (v == null) {
        s += '<rect class="sem" x="' + x + '" y="' + (topo + alt - 3) + '" width="' + larg + '" height="3" rx="1.5"/>';
      } else {
        var h = Math.max(2, (v / max) * alt);
        var cls = classe + (destaque && iso !== destaque ? " barra-hoje" : "");
        s += '<rect class="' + cls + '" x="' + x + '" y="' + (topo + alt - h) + '" width="' + larg + '" height="' + h + '" rx="4"><title>' + dataBR(iso) + ": " + fmt(v) + "</title></rect>";
        if (mostraValor || v === max) s += '<text class="val" x="' + cx + '" y="' + (topo + alt - h - 6) + '" text-anchor="middle">' + fmt(v) + "</text>";
      }
      if (i % cadaRot === 0 || i === n - 1) s += '<text class="rot" x="' + cx + '" y="' + (H - 4) + '" text-anchor="middle">' + dataBR(iso) + "</text>";
    });
    return s + "</svg>";
  }

  // ---------- para onde foi o dinheiro (desde o início)
  var EXPL = {
    geral: "Tudo o que foi gasto, somando fixos e variáveis.",
    fixo: "Fixos: estrutura que existe mesmo sem anúncio rodando (contas, programas, site, IA, equipe).",
    variavel: "Variáveis: sobem e descem junto com os anúncios."
  };
  function trocarAba(a) {
    aba = a;
    marcar(".abas button", document.querySelector('.abas button[data-a="' + a + '"]'));
    desenharDinheiro();
  }

  function itensDinheiro() {
    var fimDados = D.ref, gastoAds = 0;
    D.dias.forEach(function (x) { if (x.data <= fimDados && x.gasto != null) gastoAds += x.gasto; });
    var conf = [{ item: "Anúncios no Instagram e Facebook", categoria: "Anúncios", valor: gastoAds, tipo: "variavel", exemplo: D.exemplo, principal: true }];
    var pend = [];
    D.custos.forEach(function (c) {
      var tipo = c.tipo === "variavel" ? "variavel" : "fixo";
      if (c.status === "confirmado" && c.valor != null) conf.push({ item: c.item, categoria: c.categoria, valor: c.valor, tipo: tipo });
      else pend.push({ item: c.item, valor: c.valor, tipo: tipo });
    });
    return { conf: conf, pend: pend };
  }

  function desenharDinheiro() {
    var tudo = itensDinheiro();
    $("sub-dinheiro").textContent = "Desde o início (" + dataBR(D.inicio) + ") até " + dataBR(D.ref);
    $("aba-expl").textContent = EXPL[aba];

    var soma = function (xs) { return xs.reduce(function (s, x) { return s + (x.valor || 0); }, 0); };
    var fixos = tudo.conf.filter(function (x) { return x.tipo === "fixo"; });
    var vars = tudo.conf.filter(function (x) { return x.tipo === "variavel"; });
    var total = soma(tudo.conf);

    // resumo Fixos x Variáveis (só na visão geral)
    if (aba === "geral" && total > 0) {
      $("resumo-tipos").innerHTML = [["fixo", "Fixos", soma(fixos)], ["variavel", "Variáveis", soma(vars)]].map(function (t) {
        var ex = t[0] === "variavel" && D.exemplo ? " " + tag(true) : "";
        return '<button class="tipo-card" data-ir="' + t[0] + '"><small>' + t[1] + ex + "</small><b>" + brl(t[2]) +
          '</b><span class="pct">' + Math.round((t[2] / total) * 100) + "% do total</span></button>";
      }).join("");
      $("resumo-tipos").querySelectorAll("[data-ir]").forEach(function (b) { b.addEventListener("click", function () { trocarAba(b.dataset.ir); }); });
    } else $("resumo-tipos").innerHTML = "";

    var lista = aba === "geral" ? tudo.conf : aba === "fixo" ? fixos : vars;
    lista = lista.slice().sort(function (a, b) { return b.valor - a.valor; });
    var maxV = Math.max.apply(null, lista.map(function (x) { return x.valor; }).concat([1]));
    $("destinos").innerHTML = lista.length ? lista.map(function (x) {
      var rotTipo = aba === "geral" ? " · " + (x.tipo === "fixo" ? "fixo" : "variável") : "";
      return '<li class="' + (x.principal ? "principal" : "") + '"><div class="linha"><span class="nome">' + esc(x.item) + " " + tag(x.exemplo) +
        '</span><span class="valor">' + (x.valor === 0 ? "grátis" : brl(x.valor)) + '</span></div><div class="cat">' + esc(x.categoria) + rotTipo +
        '</div><div class="trilho"><div class="enchimento" style="width:' + ((x.valor / maxV) * 100).toFixed(1) + '%"></div></div></li>';
    }).join("") : '<li><span class="cat">Nenhum item confirmado aqui ainda.</span></li>';

    var tot = soma(lista);
    var temEx = lista.some(function (x) { return x.exemplo; });
    $("total-rot").textContent = aba === "geral" ? "Total" : aba === "fixo" ? "Total fixos" : "Total variáveis";
    $("total-geral").textContent = brl(tot);
    $("nota-total").hidden = !temEx;
    $("nota-total").innerHTML = temEx ? "Este total inclui o valor de " + tag(true) + " dos anúncios. Vira real quando a conta de anúncios for ligada." : "";

    var pend = tudo.pend.filter(function (x) { return aba === "geral" || x.tipo === aba; });
    $("confirmar").hidden = !pend.length;
    $("lista-confirmar").innerHTML = pend.map(function (x) {
      return "<li><span>" + esc(x.item) + "</span><span>" + (x.valor != null ? brl(x.valor) + "?" : "valor a confirmar") + "</span></li>";
    }).join("");
  }

  // ---------- detalhes técnicos
  function desenharDetalhes() {
    $("det-aviso").innerHTML = D.exemplo ? tag(true) + " Gasto, impressões e cliques abaixo são de exemplo. Entradas e saídas são reais (contagem do canal)." :
      "Gasto, impressões e cliques vêm do Meta. Entradas e saídas vêm da contagem do canal.";
    var linhas = D.dias.filter(function (x) { return x.data <= D.ref; }).slice().reverse();
    var cab = "<thead><tr><th>Dia</th><th>Gasto</th><th>Impressões</th><th>Cliques</th><th>CTR</th><th>CPM</th><th>CPC</th><th>Cliques no botão</th><th>Entradas</th><th>Saídas</th></tr></thead>";
    var cel = function (x) {
      var g = x.gasto || 0;
      return "<td>" + brl(g) + "</td><td>" + int(x.impressoes) + "</td><td>" + int(x.cliques) + "</td><td>" + (x.impressoes ? pct(x.cliques / x.impressoes) : "—") +
        "</td><td>" + (x.impressoes ? brl(g / x.impressoes * 1000) : "—") + "</td><td>" + (x.cliques ? brl(g / x.cliques) : "—") + "</td><td>" + int(x.cliques_botao) + "</td>";
    };
    var tot = linhas.reduce(function (t, x) {
      t.gasto += x.gasto || 0; t.impressoes += x.impressoes; t.cliques += x.cliques; t.cliques_botao += x.cliques_botao;
      if (x.entradas != null) { t.e += x.entradas; t.s += x.saidas || 0; t.temE = true; }
      return t;
    }, { gasto: 0, impressoes: 0, cliques: 0, cliques_botao: 0, e: 0, s: 0, temE: false });
    $("tab-dias").innerHTML = cab + "<tbody>" + linhas.map(function (x) {
      return "<tr><td>" + dataBR(x.data) + "</td>" + cel(x) + "<td>" + (x.entradas == null ? "—" : int(x.entradas)) + "</td><td>" + (x.saidas == null ? "—" : int(x.saidas)) + "</td></tr>";
    }).join("") + "</tbody><tfoot><tr><td>Total</td>" + cel(tot) + "<td>" + (tot.temE ? int(tot.e) : "—") + "</td><td>" + (tot.temE ? int(tot.s) : "—") + "</td></tr></tfoot>";

    var tabela = function (xs) {
      if (!xs.length) return "<tbody><tr><td>Sem dados</td></tr></tbody>";
      return "<thead><tr><th>Nome</th><th>Gasto</th><th>Impressões</th><th>Cliques</th><th>CTR</th><th>CPM</th><th>CPC</th><th>Cliques no botão</th><th>Custo por clique no botão</th></tr></thead><tbody>" +
        xs.map(function (x) { return "<tr><td>" + esc(x.nome) + "</td>" + cel(x) + "<td>" + (x.cliques_botao ? brl(x.gasto / x.cliques_botao) : "—") + "</td></tr>"; }).join("") + "</tbody>";
    };
    $("tab-camp").innerHTML = tabela(D.campanhas);
    $("tab-ads").innerHTML = tabela(D.anuncios);
  }

  carregar();
})();
