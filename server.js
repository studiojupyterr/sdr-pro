// ================================================
// Studio Jupyter — SDR Intelligence PRO
// Backend com Login JWT + CRM Compartilhado
// ================================================

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const axios    = require('axios');
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');
const fs       = require('fs');
const path     = require('path');

const app  = express();
const PORT = process.env.PORT || 3001;
const KEY  = process.env.SERPAPI_KEY;
const JWT_SECRET = process.env.JWT_SECRET || 'studiojupyter_secreto_2024';

// ── Validações ─────────────────────────────────
if (!KEY || KEY === 'SUA_CHAVE_SERPAPI_AQUI') {
  console.error('\n❌ SERPAPI_KEY não configurada no .env!\n');
  process.exit(1);
}

// ── Usuários (lidos do .env) ───────────────────
let USERS = {};
try {
  USERS = JSON.parse(process.env.USERS || '{"admin":{"senha":"jupyter2024","nome":"Admin"}}');
} catch(e) {
  console.error('❌ Erro ao ler USERS do .env. Verifique o formato JSON.');
  process.exit(1);
}

// ── Arquivo de CRM compartilhado ───────────────
const CRM_FILE = path.join(__dirname, 'crm_data.json');
function lerCRM() {
  try {
    if (!fs.existsSync(CRM_FILE)) return [];
    return JSON.parse(fs.readFileSync(CRM_FILE, 'utf8'));
  } catch { return []; }
}
function salvarCRM(data) {
  fs.writeFileSync(CRM_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ── CORS ────────────────────────────────────────
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:3001',
  'null',
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    // Em produção no Render, permite qualquer origem Netlify
    if (origin && origin.includes('netlify.app')) return cb(null, true);
    cb(null, true); // libera tudo por enquanto — restrinja após confirmar o domínio
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());

// ── Middleware de autenticação ──────────────────
function autenticar(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token não fornecido. Faça login.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.usuario = decoded;
    next();
  } catch(e) {
    return res.status(401).json({ error: 'Token inválido ou expirado. Faça login novamente.' });
  }
}

// ══════════════════════════════════════════════
// ROTAS DE AUTENTICAÇÃO
// ══════════════════════════════════════════════

// POST /api/login
app.post('/api/login', (req, res) => {
  const { usuario, senha } = req.body;

  if (!usuario || !senha) {
    return res.status(400).json({ error: 'Usuário e senha são obrigatórios.' });
  }

  const user = USERS[usuario.toLowerCase()];
  if (!user) {
    return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  }

  // Compara senha (suporte a texto simples e hash bcrypt)
  const senhaCorreta = user.senha.startsWith('$2')
    ? bcrypt.compareSync(senha, user.senha)
    : senha === user.senha;

  if (!senhaCorreta) {
    return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  }

  // Gera token JWT com validade de 7 dias
  const token = jwt.sign(
    { usuario, nome: user.nome },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  console.log(`✅ Login: ${usuario} (${user.nome})`);

  res.json({
    success: true,
    token,
    usuario,
    nome: user.nome,
    expiraEm: '7 dias',
  });
});

// GET /api/me — verifica token
app.get('/api/me', autenticar, (req, res) => {
  res.json({ usuario: req.usuario.usuario, nome: req.usuario.nome });
});

// ══════════════════════════════════════════════
// ROTAS DE CRM COMPARTILHADO
// ══════════════════════════════════════════════

// GET /api/crm — busca todos os contatos
app.get('/api/crm', autenticar, (req, res) => {
  const contatos = lerCRM();
  res.json({ success: true, total: contatos.length, contatos });
});

// POST /api/crm — adiciona ou atualiza contato
app.post('/api/crm', autenticar, (req, res) => {
  const contato = req.body;
  if (!contato || !contato.id) {
    return res.status(400).json({ error: 'Contato inválido.' });
  }

  let contatos = lerCRM();
  const idx = contatos.findIndex(c => c.id === contato.id);

  contato.atualizadoPor = req.usuario.nome;
  contato.atualizadoEm = new Date().toISOString();

  if (idx >= 0) {
    contatos[idx] = { ...contatos[idx], ...contato };
  } else {
    contato.adicionadoPor = req.usuario.nome;
    contato.adicionadoEm  = new Date().toISOString();
    contatos.push(contato);
  }

  salvarCRM(contatos);
  console.log(`📋 CRM: ${req.usuario.nome} salvou "${contato.nome}"`);
  res.json({ success: true, total: contatos.length });
});

// DELETE /api/crm/:id — remove contato
app.delete('/api/crm/:id', autenticar, (req, res) => {
  let contatos = lerCRM();
  const antes = contatos.length;
  contatos = contatos.filter(c => c.id !== req.params.id);

  if (contatos.length === antes) {
    return res.status(404).json({ error: 'Contato não encontrado.' });
  }

  salvarCRM(contatos);
  console.log(`🗑️ CRM: ${req.usuario.nome} removeu contato ${req.params.id}`);
  res.json({ success: true, total: contatos.length });
});

// ══════════════════════════════════════════════
// ROTAS DE BUSCA (SERPAPI)
// ══════════════════════════════════════════════

const SEGMENTOS = {
  restaurantes:'restaurantes', lanchonetes:'lanchonetes', pizzarias:'pizzarias',
  bares:'bares', cafeterias:'cafeterias', padarias:'padarias', sorveterias:'sorveterias',
  clinicas:'clínicas odontológicas', clinicas_medicas:'clínicas médicas',
  psicologos:'psicólogos', saloes:'salões de beleza', barbearias:'barbearias',
  estetica:'estética', spa:'spa', academias:'academias',
  advocacia:'escritórios de advocacia', contabilidade:'contabilidade',
  imobiliarias:'imobiliárias', autoescolas:'autoescolas', oficinas:'oficinas mecânicas',
  pet_shops:'pet shops', veterinarios:'veterinários', lojas_roupas:'lojas de roupas',
  farmácias:'farmácias', oticas:'óticas', floriculturas:'floriculturas',
  escolas:'escolas', cursos:'cursos e escolas de idiomas',
};

const ESTADOS = {
  todo_brasil:'Brasil', SP:'São Paulo, SP', RJ:'Rio de Janeiro, RJ',
  MG:'Belo Horizonte, MG', RS:'Porto Alegre, RS', PR:'Curitiba, PR',
  SC:'Florianópolis, SC', BA:'Salvador, BA', PE:'Recife, PE',
  CE:'Fortaleza, CE', GO:'Goiânia, GO', DF:'Brasília, DF',
  AM:'Manaus, AM', PA:'Belém, PA', ES:'Vitória, ES',
  RN:'Natal, RN', PB:'João Pessoa, PB', AL:'Maceió, AL',
  MA:'São Luís, MA', MT:'Cuiabá, MT', MS:'Campo Grande, MS',
};

function calcularScore(p) {
  let s = 50;
  const r = parseFloat(p.rating) || 0;
  const n = parseInt(String(p.reviews||'0').replace(/\D/g,'')) || 0;
  if (r > 0 && r < 4.0) s += 20; else if (r >= 4.0) s += 10;
  if (n >= 200) s += 10; else if (n >= 50) s += 14; else if (n >= 10) s += 10; else s += 16;
  if (!p.website) s += 18; else s += 4;
  if (p.phone) s += 5;
  return Math.min(99, Math.max(30, s));
}
function tier(score) { return score >= 75 ? 'hot' : score >= 55 ? 'warm' : 'cold'; }

function gerarOps(p) {
  const ops = [];
  const r = parseFloat(p.rating)||0;
  const n = parseInt(String(p.reviews||'0').replace(/\D/g,''))||0;
  if (!p.website)          ops.push({label:'🌐 Sem site',class:'opp-hot'});
  if (r > 0 && r < 4.0)   ops.push({label:'⭐ Avaliação baixa',class:'opp-warm'});
  if (n < 30)              ops.push({label:'📊 Pouca presença',class:'opp-warm'});
  if (!p.phone)            ops.push({label:'📞 Sem telefone',class:'opp-hot'});
                           ops.push({label:'🚀 Marketing digital',class:'opp-cold'});
  return ops.slice(0,4);
}

function gerarAnalise(p, score) {
  const nome = p.title||'Esta empresa';
  const n = parseInt(String(p.reviews||'0').replace(/\D/g,''))||0;
  const r = parseFloat(p.rating)||0;
  const t = tier(score);
  if (t==='hot') {
    if (!p.website) return `${nome} tem ${n} avaliações mas ainda não possui site — alta chance de fechamento com proposta de site + redes sociais.`;
    return `Negócio ativo com ${n} avaliações e nota ${r}. Ideal para tráfego pago e estratégia de conversão.`;
  }
  if (t==='warm') {
    if (r>0&&r<4.0) return `Nota ${r} indica reputação que pode ser trabalhada. Proposta de gestão de reputação + presença digital gera interesse imediato.`;
    return `Empresa com presença básica. Potencial para site, SEO ou gestão de redes sociais.`;
  }
  return `Lead de médio prazo. Iniciar com diagnóstico gratuito da presença digital.`;
}

const CORES = ['#6366f1','#a78bfa','#38bdf8','#34d399','#f59e0b','#f472b6','#818cf8'];
function normalizar(r, i) {
  const score = calcularScore(r);
  const addr  = r.address||'';
  const parts = addr.split(',');
  const cidade = parts.length>=2 ? parts[parts.length-2].trim() : 'Brasil';
  let site = r.website||null;
  if (site) site = site.replace(/^https?:\/\//,'').replace(/\/$/,'');
  return {
    id: r.place_id||`serp_${i}_${Date.now()}`,
    nome: r.title||'Empresa sem nome',
    tipo: r.type||'Estabelecimento',
    endereco: addr, cidade,
    telefone: r.phone||'Não informado',
    email:'N/A', site, instagram:null, linkedin:null,
    avaliacao: parseFloat(r.rating)||0,
    avaliacoes: parseInt(String(r.reviews||'0').replace(/\D/g,''))||0,
    score, tier:tier(score),
    color: CORES[i%CORES.length],
    opportunities: gerarOps(r),
    analise: gerarAnalise(r, score),
    googleMapsUri: r.links?.directions||null,
  };
}

// POST /api/buscar-leads
app.post('/api/buscar-leads', autenticar, async (req, res) => {
  const { segmento, estado, quantidade=20 } = req.body;
  const termo  = SEGMENTOS[segmento]||segmento||'restaurantes';
  const local  = ESTADOS[estado]||'Brasil';
  const query  = `${termo} em ${local}`;
  const limit  = Math.min(Math.max(parseInt(quantidade)||20,5),40);

  console.log(`\n🔍 [${req.usuario.nome}] Buscando: "${query}" — ${limit} resultados`);

  try {
    const response = await axios.get('https://serpapi.com/search', {
      params: { engine:'google_maps', q:query, type:'search', hl:'pt', gl:'br', api_key:KEY },
      timeout: 15000,
    });

    const raw = response.data?.local_results||[];
    if (raw.length===0) return res.json({success:true,total:0,leads:[],meta:{query}});

    let leads = raw.slice(0,limit).map((r,i)=>normalizar(r,i)).sort((a,b)=>b.score-a.score);
    const hot=leads.filter(l=>l.tier==='hot').length;
    const warm=leads.filter(l=>l.tier==='warm').length;
    const cold=leads.filter(l=>l.tier==='cold').length;

    console.log(`✅ ${leads.length} leads | 🔥${hot} hot | 🌡️${warm} warm | ❄️${cold} cold`);
    res.json({success:true,total:leads.length,leads,meta:{segmento,local,query,hot,warm,cold}});

  } catch(err) {
    const status = err.response?.status;
    const msg    = err.response?.data?.error||err.message;
    console.error('❌ Erro SerpApi:', status, msg);
    if (status===401||msg?.includes('Invalid API key'))
      return res.status(401).json({error:'Chave SerpApi inválida.'});
    res.status(500).json({error:'Erro ao buscar leads.',detail:msg});
  }
});

// ── Health ──────────────────────────────────────
app.get('/api/health', (_, res) => {
  res.json({status:'ok',service:'Studio Jupyter SDR Pro',usuarios:Object.keys(USERS).length});
});

// ── Start ───────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n================================================');
  console.log('  🚀  Studio Jupyter SDR PRO — ONLINE');
  console.log(`  🌐  http://localhost:${PORT}`);
  console.log(`  🔐  Login ativo — ${Object.keys(USERS).length} usuário(s)`);
  console.log(`  📋  CRM compartilhado em crm_data.json`);
  console.log('================================================\n');
});
