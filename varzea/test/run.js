// carrega os scripts do jogo num só contexto, sem navegador
const vm = require('vm'), fs = require('fs'), path = require('path');
module.exports = (files) => { const ctx = vm.createContext({ console, Math, setTimeout, performance });
  vm.runInContext(files.map(f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8')).join('\n;\n'), ctx); return s => vm.runInContext(s, ctx); };
