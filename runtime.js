/* Small standalone runtime for the NormaLive-WHS mockup pages.
   Renders a pre-parsed template tree with Preact. */
(function () {
  var h = preact.h, render = preact.render, Component = preact.Component;

  function literal(p) {
    if (p === 'true') return { ok: true, v: true };
    if (p === 'false') return { ok: true, v: false };
    if (p === 'null') return { ok: true, v: null };
    if (/^-?\d+(\.\d+)?$/.test(p)) return { ok: true, v: Number(p) };
    var m = /^(['"])(.*)\1$/.exec(p);
    if (m) return { ok: true, v: m[2] };
    return { ok: false };
  }

  function lookup(scope, path) {
    path = path.trim();
    var lit = literal(path);
    if (lit.ok) return lit.v;
    var parts = path.split('.');
    var v = scope[parts[0]];
    for (var i = 1; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }

  var WHOLE = /^\s*\{\{\s*([^{}]+?)\s*\}\}\s*$/;
  var HOLE = /\{\{\s*([^{}]+?)\s*\}\}/g;

  function str(v) { return v == null || v === false ? '' : String(v); }
  function interp(s, scope) { return s.replace(HOLE, function (_, p) { return str(lookup(scope, p)); }); }

  function attrVal(s, scope) {
    var m = WHOLE.exec(s);
    if (m) return lookup(scope, m[1]);
    if (s.indexOf('{{') >= 0) return interp(s, scope);
    return s;
  }

  function child(scope, name, val, idx) {
    var c = Object.create(scope);
    c[name] = val;
    c.$index = idx;
    return c;
  }

  function build(node, scope, out) {
    if (typeof node === 'string') {
      out.push(node.indexOf('{{') >= 0 ? interp(node, scope) : node);
      return;
    }
    var t = node.t, a = node.a || {}, kids = node.c || [];
    if (t === 'sc-if') {
      if (attrVal(a.value || '', scope)) kids.forEach(function (k) { build(k, scope, out); });
      return;
    }
    if (t === 'sc-for') {
      var list = attrVal(a.list || '', scope) || [];
      var as = a.as || 'item';
      for (var i = 0; i < list.length; i++) {
        var s = child(scope, as, list[i], i);
        kids.forEach(function (k) { build(k, s, out); });
      }
      return;
    }
    var props = {};
    for (var k in a) {
      if (k.indexOf('hint-') === 0) continue;
      var v = attrVal(a[k], scope);
      if (/^on[A-Za-z]/.test(k)) {
        if (typeof v === 'function') props[k] = v;
        continue;
      }
      if (k === 'className') k = 'class';
      if (k === 'htmlFor') k = 'for';
      props[k] = v;
    }
    var cs = [];
    kids.forEach(function (kk) { build(kk, scope, cs); });
    out.push(h.apply(null, [t, props].concat(cs)));
  }

  function DCLogic(props) {
    Component.call(this, props);
    this.state = this.state || {};
  }
  DCLogic.prototype = Object.create(Component.prototype);
  DCLogic.prototype.constructor = DCLogic;
  DCLogic.prototype.render = function () {
    var vals = this.renderVals() || {};
    var out = [];
    (window.__DC_TPL || []).forEach(function (n) { build(n, vals, out); });
    return out.length === 1 ? out[0] : h(preact.Fragment, null, out);
  };

  window.DCLogic = DCLogic;
  window.DCBoot = function (Comp) {
    render(h(Comp, {}), document.getElementById('dc-root'));
  };
})();
